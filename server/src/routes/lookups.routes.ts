/**
 * Settings: simple named lists (branches, asset categories, brands, customer categories,
 * expense categories, users). Rename/add everywhere; delete only when nothing uses the entry.
 */
import { assertWithinLimit } from "../services/billing.service.js";
import { currentTenant } from "../lib/tenant.js";
import { Router } from "express";
import { z } from "zod";
import { LOOKUP_KINDS, type LookupItemDTO, type LookupKind } from "@aeoncare/shared";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";

const router = Router();

type Row = { id: number; name: string; role?: string };

interface Kind {
  list: () => Promise<(Row & { usage: number })[]>;
  create: (name: string, role?: string) => Promise<Row>;
  update: (id: number, name: string, role?: string) => Promise<Row>;
  remove: (id: number) => Promise<unknown>;
  usage: (id: number) => Promise<number>;
}

const KINDS: Record<LookupKind, Kind> = {
  branches: {
    list: async () =>
      (await prisma.branch.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { rentouts: true, stocks: { where: { quantity: { gt: 0 } } }, customers: true } } } })).map(
        (b) => ({ id: b.id, name: b.name, usage: b._count.rentouts + b._count.stocks + b._count.customers }),
      ),
    create: async (name) => {
      await assertWithinLimit(currentTenant().organizationId, "branch");
      return prisma.branch.create({ data: { name } });
    },
    update: (id, name) => prisma.branch.update({ where: { id }, data: { name } }),
    remove: (id) => prisma.$transaction([prisma.stock.deleteMany({ where: { branchId: id, quantity: 0 } }), prisma.branch.delete({ where: { id } })]),
    usage: async (id) => {
      const [r, s, c, l] = await Promise.all([
        prisma.rentout.count({ where: { branchId: id } }),
        prisma.stock.count({ where: { branchId: id, quantity: { gt: 0 } } }),
        prisma.customer.count({ where: { homeBranchId: id } }),
        prisma.rentoutLineItem.count({ where: { branchId: id } }),
      ]);
      return r + s + c + l;
    },
  },
  categories: {
    list: async () => (await prisma.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { assets: true } } } })).map((x) => ({ id: x.id, name: x.name, usage: x._count.assets })),
    create: (name) => prisma.category.create({ data: { name } }),
    update: (id, name) => prisma.category.update({ where: { id }, data: { name } }),
    remove: (id) => prisma.category.delete({ where: { id } }),
    usage: (id) => prisma.asset.count({ where: { categoryId: id } }),
  },
  brands: {
    list: async () => (await prisma.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { assets: true } } } })).map((x) => ({ id: x.id, name: x.name, usage: x._count.assets })),
    create: (name) => prisma.brand.create({ data: { name } }),
    update: (id, name) => prisma.brand.update({ where: { id }, data: { name } }),
    remove: (id) => prisma.brand.delete({ where: { id } }),
    usage: (id) => prisma.asset.count({ where: { brandId: id } }),
  },
  "customer-categories": {
    list: async () =>
      (await prisma.customerCategory.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { customers: true } } } })).map((x) => ({ id: x.id, name: x.name, usage: x._count.customers })),
    create: (name) => prisma.customerCategory.create({ data: { name } }),
    update: (id, name) => prisma.customerCategory.update({ where: { id }, data: { name } }),
    remove: (id) => prisma.customerCategory.delete({ where: { id } }),
    usage: (id) => prisma.customer.count({ where: { customerCategoryId: id } }),
  },
  "expense-categories": {
    list: async () =>
      (await prisma.expenseCategory.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { expenses: true } } } })).map((x) => ({ id: x.id, name: x.name, usage: x._count.expenses })),
    create: (name) => prisma.expenseCategory.create({ data: { name } }),
    update: (id, name) => prisma.expenseCategory.update({ where: { id }, data: { name } }),
    remove: (id) => prisma.expenseCategory.delete({ where: { id } }),
    usage: (id) => prisma.expense.count({ where: { categoryId: id } }),
  },
  users: {
    list: async () =>
      (
        await prisma.user.findMany({
          orderBy: { name: "asc" },
          include: { _count: { select: { assignedRentouts: true, createdRentouts: true, expenses: true, payments: true, assignedTasks: true } } },
        })
      ).map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
        usage: u._count.assignedRentouts + u._count.createdRentouts + u._count.expenses + u._count.payments + u._count.assignedTasks,
      })),
    create: (name, role) => prisma.user.create({ data: { name, role: role || "Staff" } }),
    update: (id, name, role) => prisma.user.update({ where: { id }, data: { name, ...(role ? { role } : {}) } }),
    remove: (id) => prisma.user.delete({ where: { id } }),
    usage: async (id) => {
      const u = await prisma.user.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              assignedRentouts: true,
              createdRentouts: true,
              expenses: true,
              payments: true,
              assignedTasks: true,
              createdTasks: true,
              adjustmentOrders: true,
              transferFromOrders: true,
              transferToOrders: true,
              purchaseOrders: true,
              triggeredNotifications: true,
            },
          },
        },
      });
      return u ? Object.values(u._count).reduce((a, b) => a + b, 0) : 0;
    },
  },
};

function kindOf(raw: string): Kind {
  if (!(LOOKUP_KINDS as readonly string[]).includes(raw)) throw new HttpError(404, "Unknown settings list");
  return KINDS[raw as LookupKind];
}

const body = z.object({ name: z.string().trim().min(1, "Name is required").max(100), role: z.string().trim().max(40).optional() });

router.get("/:kind", async (req, res, next) => {
  try {
    const rows: LookupItemDTO[] = await kindOf(req.params.kind).list();
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/:kind", async (req, res, next) => {
  try {
    const { name, role } = body.parse(req.body);
    const row = await kindOf(req.params.kind).create(name, role);
    res.status(201).json({ ...row, usage: 0 });
  } catch (err) {
    next(err);
  }
});

router.patch("/:kind/:id", async (req, res, next) => {
  try {
    const { name, role } = body.parse(req.body);
    const kind = kindOf(req.params.kind);
    const id = Number(req.params.id);
    res.json({ ...(await kind.update(id, name, role)), usage: await kind.usage(id) });
  } catch (err) {
    next(err);
  }
});

router.delete("/:kind/:id", async (req, res, next) => {
  try {
    const kind = kindOf(req.params.kind);
    const id = Number(req.params.id);
    const used = await kind.usage(id);
    if (used > 0) throw new HttpError(409, `Still used by ${used} record${used === 1 ? "" : "s"} — rename it instead, or move those records first`);
    await kind.remove(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
