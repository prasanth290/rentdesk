import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import type { SupplierDTO } from "@aeoncare/shared";

export async function listSuppliers(q?: string): Promise<SupplierDTO[]> {
  const suppliers = await prisma.supplier.findMany({
    where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
    orderBy: { name: "asc" },
  });
  return suppliers;
}

export async function createSupplier(input: { name: string; contactInfo?: string | null }): Promise<SupplierDTO> {
  return prisma.supplier.create({ data: { name: input.name, contactInfo: input.contactInfo ?? null } });
}

export async function updateSupplier(id: number, input: { name?: string; contactInfo?: string | null }): Promise<SupplierDTO> {
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Supplier not found");
  return prisma.supplier.update({ where: { id }, data: input });
}

export async function deleteSupplier(id: number): Promise<void> {
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Supplier not found");
  await prisma.supplier.delete({ where: { id } });
}
