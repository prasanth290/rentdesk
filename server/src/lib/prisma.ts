import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, PrismaClient } from "@prisma/client";
import { currentStore } from "./tenant.js";
import { HttpError } from "./httpError.js";

/**
 * Multi-tenant Prisma client.
 *
 * Every query on a tenant table is limited to the current organisation (from AsyncLocalStorage,
 * see tenant.ts), and every row created gets that organisation's id. A query on a tenant table
 * with no context at all throws: a forgotten context fails loudly instead of leaking data.
 *
 * - ROOT tables have their own organizationId column.
 * - CHILD tables belong to a tenant through their parent, so they are filtered via the relation.
 * - Everything else (Organization, Session, AuthToken, Counter) is global and never filtered.
 */
const ROOT = new Set<string>([
  "Branch", "Category", "Brand", "User", "CustomerCategory", "Customer", "Asset", "Supplier",
  "AdjustmentOrder", "TransferOrder", "PurchaseOrder", "ReturnOrder", "Rentout", "Payment",
  "ExpenseCategory", "Expense", "Notification", "AuditLog", "Task", "BillingEvent", "SubscriptionInvoice", "ListItem", "EmailTemplate", "EmailLog", "CustomRole",
]);

const CHILD: Record<string, (org: number) => object> = {
  CustomerAddress: (o) => ({ customer: { organizationId: o } }),
  CustomerDocument: (o) => ({ customer: { organizationId: o } }),
  AssetImage: (o) => ({ asset: { organizationId: o } }),
  CalculationMethod: (o) => ({ asset: { organizationId: o } }),
  PackageItem: (o) => ({ asset: { organizationId: o } }),
  AssetLink: (o) => ({ asset: { organizationId: o } }),
  Stock: (o) => ({ asset: { organizationId: o } }),
  AdjustmentOrderItem: (o) => ({ adjustmentOrder: { organizationId: o } }),
  TransferOrderItem: (o) => ({ transferOrder: { organizationId: o } }),
  PurchaseOrderItem: (o) => ({ purchaseOrder: { organizationId: o } }),
  PurchaseOrderPayment: (o) => ({ purchaseOrder: { organizationId: o } }),
  ReturnOrderItem: (o) => ({ returnOrder: { organizationId: o } }),
  RentoutDocument: (o) => ({ rentout: { organizationId: o } }),
  RentoutHandover: (o) => ({ rentout: { organizationId: o } }),
  RentoutLineItem: (o) => ({ rentout: { organizationId: o } }),
  RentoutMovement: (o) => ({ rentout: { organizationId: o } }),
  RentoutPricing: (o) => ({ rentout: { organizationId: o } }),
  ExpenseBill: (o) => ({ expense: { organizationId: o } }),
  AssetAttributeValue: (o) => ({ asset: { organizationId: o } }),
};

const WHERE_OPS = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate",
  "groupBy", "update", "updateMany", "delete", "deleteMany", "upsert",
]);

type AnyArgs = { where?: Record<string, unknown>; data?: unknown; create?: unknown };

function withFilter(where: Record<string, unknown> | undefined, filter: object) {
  const and = where?.AND === undefined ? [] : Array.isArray(where.AND) ? where.AND : [where.AND];
  return { ...(where ?? {}), AND: [...and, filter] };
}

/** "Created by" columns filled from the signed-in user when the caller leaves them empty. */
const CREATOR: Record<string, { field: string; relation?: string }> = {
  Rentout: { field: "createdById", relation: "createdBy" },
  Payment: { field: "createdById", relation: "createdBy" },
  Task: { field: "createdById", relation: "createdBy" },
  AdjustmentOrder: { field: "createdById", relation: "createdBy" },
  Notification: { field: "triggeredById", relation: "triggeredBy" },
  AuditLog: { field: "userId" },
};

function stamp(data: unknown, org: number, model?: string, userId?: number | null): unknown {
  const one = (d: Record<string, unknown>) => {
    const out: Record<string, unknown> = { ...d, organizationId: org };
    const c = model ? CREATOR[model] : undefined;
    if (c && userId && out[c.field] == null && !(c.relation && c.relation in out)) out[c.field] = userId;
    return out;
  };
  if (Array.isArray(data)) return data.map(one);
  return one((data ?? {}) as Record<string, unknown>);
}

function unstamp(data: unknown): unknown {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const { organizationId: _ignored, ...rest } = data as Record<string, unknown>;
  return rest;
}

/**
 * Foreign keys that point at tenant data. On every create/update the referenced row must belong to
 * the same organisation, so one business can't attach another's customer, asset, branch or user
 * to its records by guessing ids.
 */
const REFS: Record<string, Record<string, string>> = {
  Customer: { customerCategoryId: "CustomerCategory", homeBranchId: "Branch" },
  CustomerAddress: { customerId: "Customer" },
  CustomerDocument: { customerId: "Customer" },
  Asset: { brandId: "Brand", categoryId: "Category" },
  AssetImage: { assetId: "Asset" },
  CalculationMethod: { assetId: "Asset" },
  PackageItem: { assetId: "Asset" },
  AssetLink: { assetId: "Asset" },
  AssetAttributeValue: { assetId: "Asset", attributeId: "ListItem" },
  Stock: { assetId: "Asset", branchId: "Branch" },
  AdjustmentOrder: { branchId: "Branch", createdById: "User" },
  AdjustmentOrderItem: { adjustmentOrderId: "AdjustmentOrder", assetId: "Asset" },
  TransferOrder: { fromBranchId: "Branch", toBranchId: "Branch", fromBranchResponsibleId: "User", toBranchResponsibleId: "User" },
  TransferOrderItem: { transferOrderId: "TransferOrder", assetId: "Asset" },
  PurchaseOrder: { supplierId: "Supplier", branchId: "Branch", responsibleId: "User" },
  PurchaseOrderItem: { purchaseOrderId: "PurchaseOrder", assetId: "Asset" },
  PurchaseOrderPayment: { purchaseOrderId: "PurchaseOrder" },
  ReturnOrder: { supplierId: "Supplier", branchId: "Branch", purchaseOrderId: "PurchaseOrder" },
  ReturnOrderItem: { returnOrderId: "ReturnOrder", assetId: "Asset" },
  Rentout: { customerId: "Customer", assignedToId: "User", driverId: "User", createdById: "User", branchId: "Branch", convertedFromId: "Rentout" },
  RentoutDocument: { rentoutId: "Rentout" },
  RentoutHandover: { rentoutId: "Rentout", createdById: "User" },
  RentoutLineItem: { rentoutId: "Rentout", assetId: "Asset", branchId: "Branch" },
  RentoutMovement: { rentoutId: "Rentout" },
  RentoutPricing: { rentoutId: "Rentout" },
  Payment: { rentoutId: "Rentout", createdById: "User" },
  Expense: { categoryId: "ExpenseCategory", userId: "User", rentoutId: "Rentout" },
  ExpenseBill: { expenseId: "Expense" },
  Notification: { relatedRentoutId: "Rentout", relatedCustomerId: "Customer", relatedPaymentId: "Payment", triggeredById: "User" },
  Task: { assignedToId: "User", createdById: "User", rentoutId: "Rentout", branchId: "Branch" },
};

/** Nested `create` lists the services use, so their rows get the same reference check. */
const NESTED: Record<string, Record<string, string>> = {
  Asset: { stocks: "Stock", attributeValues: "AssetAttributeValue" },
  PurchaseOrder: { items: "PurchaseOrderItem" },
  ReturnOrder: { items: "ReturnOrderItem" },
  TransferOrder: { items: "TransferOrderItem" },
  AdjustmentOrder: { items: "AdjustmentOrderItem" },
  Rentout: { lineItems: "RentoutLineItem" },
};

const LABEL: Record<string, string> = {
  CustomerCategory: "Customer category", ExpenseCategory: "Expense category", PurchaseOrder: "Purchase order",
  TransferOrder: "Transfer order", ListItem: "Attribute", ReturnOrder: "Return order", AdjustmentOrder: "Adjustment order", User: "Team member",
};

// Hosted databases are far from the server (each query is a round trip), so give transactions
// more room than Prisma's 5 s default.
const base = new PrismaClient({ transactionOptions: { maxWait: 10_000, timeout: 20_000 } });

/**
 * The interactive transaction running in this call chain, if any. The ownership check below must
 * query through it: on a separate connection it would wait for the transaction's connection to come
 * free, which never happens when the pool has one connection (as on Vercel), and the save times out.
 */
const activeTx = new AsyncLocalStorage<unknown>();

const delegate = (model: string) =>
  ((activeTx.getStore() ?? base) as unknown as Record<string, { count: (a: object) => Promise<number> }>)[model[0].toLowerCase() + model.slice(1)];

function collectRefs(model: string, data: unknown, out: { model: string; id: unknown }[]) {
  if (!data || typeof data !== "object") return;
  for (const row of Array.isArray(data) ? data : [data]) {
    const r = row as Record<string, unknown>;
    for (const [field, target] of Object.entries(REFS[model] ?? {})) {
      const v = r[field];
      if (typeof v === "number" || typeof v === "string") out.push({ model: target, id: v });
    }
    for (const [rel, childModel] of Object.entries(NESTED[model] ?? {})) {
      const nested = r[rel] as { create?: unknown; createMany?: { data?: unknown } } | undefined;
      if (nested?.create) collectRefs(childModel, nested.create, out);
      if (nested?.createMany?.data) collectRefs(childModel, nested.createMany.data, out);
    }
  }
}

async function assertRefsInOrg(model: string, data: unknown, org: number) {
  const refs: { model: string; id: unknown }[] = [];
  collectRefs(model, data, refs);
  const seen = new Set<string>();
  for (const ref of refs) {
    const key = `${ref.model}:${ref.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const n = await delegate(ref.model).count({ where: { id: ref.id, organizationId: org } });
    if (n === 0) throw new HttpError(404, `${LABEL[ref.model] ?? ref.model} not found`);
  }
}

const extended = base.$extends({
  name: "tenant",
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const isRoot = ROOT.has(model);
        const child = CHILD[model];
        if (!isRoot && !child) return query(args);

        const store = currentStore();
        if (!store) throw new Error(`Tenant context missing for ${model}.${operation}`);
        if ("system" in store) return query(args);

        const org = store.organizationId;
        const a = { ...((args ?? {}) as AnyArgs) };
        const filter = isRoot ? { organizationId: org } : child!(org);

        if (WHERE_OPS.has(operation)) a.where = withFilter(a.where, filter);
        if (["create", "createMany", "createManyAndReturn", "update", "updateMany"].includes(operation)) await assertRefsInOrg(model, a.data, org);
        if (operation === "upsert") {
          await assertRefsInOrg(model, a.create, org);
          await assertRefsInOrg(model, (a as { update?: unknown }).update, org);
        }
        if (isRoot) {
          if (operation === "create" || operation === "createMany" || operation === "createManyAndReturn") a.data = stamp(a.data, org, model, store.userId);
          if (operation === "upsert") a.create = stamp(a.create, org, model, store.userId);
          // Never let a caller move a row to another organisation.
          if (operation === "update" || operation === "updateMany" || operation === "upsert") a.data = unstamp(a.data);
          if (operation === "upsert") (a as { update?: unknown }).update = unstamp((a as { update?: unknown }).update);
        }
        return query(a as typeof args);
      },
    },
  },
});

type TxFn = (tx: unknown) => Promise<unknown>;
const runTransaction = extended.$transaction.bind(extended) as (arg: unknown, options?: unknown) => Promise<unknown>;
/** `prisma.$transaction(async (tx) => …)` records `tx` so the ownership check runs inside it. */
function transaction(arg: unknown, options?: unknown) {
  if (typeof arg !== "function") return runTransaction(arg, options);
  return runTransaction((tx: unknown) => activeTx.run(tx, () => (arg as TxFn)(tx)), options);
}

export const prisma = new Proxy(extended, {
  get: (target, prop) => (prop === "$transaction" ? transaction : Reflect.get(target, prop)),
}) as typeof extended;

export type DB = typeof prisma;
export { Prisma };
/** Client usable inside an interactive transaction (what `prisma.$transaction(async (tx) => …)` passes). */
export type Tx = Omit<DB, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;
