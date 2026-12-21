import { AsyncLocalStorage } from "node:async_hooks";
import { can, type Permission, type Role } from "@aeoncare/shared";

/**
 * Who the current code is running for. Set once per request by the auth middleware and read
 * by the Prisma tenant extension, so services never pass organisation ids around by hand.
 */
export interface TenantContext {
  organizationId: number;
  userId: number | null;
  role: Role | null;
  /** What this user may do (a custom role's set, or the built-in role's). Missing → the built-in role's. */
  permissions?: readonly Permission[];
}

type Store = TenantContext | { system: true };

const storage = new AsyncLocalStorage<Store>();

/**
 * Run `fn` as a member of one organisation: every query is limited to its data.
 * Awaits inside the context on purpose — Prisma queries are lazy and only execute when awaited,
 * so returning an un-awaited query would run it after the context is gone.
 */
export function runAsTenant<T>(ctx: TenantContext, fn: () => T | Promise<T>): Promise<T> {
  return storage.run(ctx, async () => await fn());
}

/** Synchronous variant for Express middleware: everything `next()` starts inherits the context. */
export function enterTenant(ctx: TenantContext, fn: () => void): void {
  storage.run(ctx, fn);
}

/**
 * Run `fn` with no tenant filter. Only for code that must look across organisations before
 * one is known: login by email, session lookup, signup, the scheduler that loops over tenants.
 */
export function runAsSystem<T>(fn: () => T | Promise<T>): Promise<T> {
  return storage.run({ system: true }, async () => await fn());
}

export function currentStore(): Store | undefined {
  return storage.getStore();
}

export function currentTenant(): TenantContext {
  const s = storage.getStore();
  if (!s || "system" in s) throw new Error("No tenant context: this code must run inside an authenticated request");
  return s;
}

/** Whether the signed-in user has a permission (custom roles included). */
export function tenantCan(permission: Permission): boolean {
  const t = currentTenant();
  return t.permissions ? t.permissions.includes(permission) : can(t.role, permission);
}
