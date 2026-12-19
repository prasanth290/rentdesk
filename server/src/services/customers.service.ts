import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/httpError.js";
import type { CustomerDTO, CustomerType } from "@aeoncare/shared";

const customerWithRelations = {
  include: {
    customerCategory: true,
    addresses: true,
    documents: { orderBy: { uploadedAt: "desc" as const } },
    rentouts: { select: { id: true } },
  },
} satisfies Prisma.CustomerDefaultArgs;

type CustomerWithRelations = Prisma.CustomerGetPayload<typeof customerWithRelations>;

function formatAddress(a: { addressLine1: string; addressLine2: string | null; city: string | null; state: string | null; zipCode: string | null }): string {
  return [a.addressLine1, a.addressLine2, a.city, a.state, a.zipCode].filter(Boolean).join(", ");
}

function toCustomerDTO(c: CustomerWithRelations): CustomerDTO {
  const billing = c.addresses.find((a) => a.isBillingAddress);
  const shipping = c.addresses.find((a) => a.isShippingAddress);
  return {
    id: c.id,
    customerType: c.customerType as CustomerType,
    name: c.name,
    mobile: c.mobile,
    alternateMobile1: c.alternateMobile1,
    alternateMobile2: c.alternateMobile2,
    email: c.email,
    dateOfBirth: c.dateOfBirth ? c.dateOfBirth.toISOString() : null,
    customerCategoryId: c.customerCategoryId,
    customerCategoryName: c.customerCategory?.name ?? null,
    customerImageUrl: c.customerImageUrl,
    gstNumber: c.gstNumber,
    aadhaarNumber: c.aadhaarNumber,
    isActive: c.isActive,
    verified: c.verified,
    signatureUrl: c.signatureUrl,
    homeBranchId: c.homeBranchId,
    billingAddress: billing ? formatAddress(billing) : null,
    shippingAddress: shipping ? formatAddress(shipping) : null,
    addresses: c.addresses.map((a) => ({
      id: a.id,
      addressLine1: a.addressLine1,
      addressLine2: a.addressLine2,
      landmark: a.landmark,
      city: a.city,
      state: a.state,
      country: a.country,
      zipCode: a.zipCode,
      addressType: a.addressType,
      isBillingAddress: a.isBillingAddress,
      isShippingAddress: a.isShippingAddress,
    })),
    documents: c.documents.map((d) => ({ id: d.id, label: d.label, url: d.url, uploadedAt: d.uploadedAt.toISOString() })),
    totalRentals: c.rentouts.length,
    createdAt: c.createdAt.toISOString(),
  };
}

export interface CustomerListFilters {
  q?: string;
  isActive?: boolean;
  customerType?: string;
}

export async function listCustomers(filters: CustomerListFilters): Promise<CustomerDTO[]> {
  const customers = await prisma.customer.findMany({
    where: {
      ...(filters.q
        ? { OR: [{ name: { contains: filters.q, mode: "insensitive" } }, { mobile: { contains: filters.q, mode: "insensitive" } }, { email: { contains: filters.q, mode: "insensitive" } }] }
        : {}),
      ...(filters.isActive !== undefined ? { isActive: filters.isActive } : {}),
      ...(filters.customerType ? { customerType: filters.customerType } : {}),
    },
    orderBy: { name: "asc" },
    take: 200,
    ...customerWithRelations,
  });
  return customers.map(toCustomerDTO);
}

export async function getCustomer(id: number): Promise<CustomerDTO> {
  const customer = await prisma.customer.findUnique({ where: { id }, ...customerWithRelations });
  if (!customer) throw new HttpError(404, "Customer not found");
  return toCustomerDTO(customer);
}

export interface CustomerAddressInput {
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  zipCode?: string | null;
  addressType?: string | null;
  isBillingAddress?: boolean;
  isShippingAddress?: boolean;
}

function addressData(a: CustomerAddressInput) {
  return {
    addressLine1: a.addressLine1,
    addressLine2: a.addressLine2 ?? null,
    landmark: a.landmark ?? null,
    city: a.city ?? null,
    state: a.state ?? null,
    country: a.country ?? null,
    zipCode: a.zipCode ?? null,
    addressType: a.addressType ?? null,
    isBillingAddress: a.isBillingAddress ?? false,
    isShippingAddress: a.isShippingAddress ?? false,
  };
}

export interface CustomerInput {
  customerType?: CustomerType;
  name: string;
  mobile?: string | null;
  alternateMobile1?: string | null;
  alternateMobile2?: string | null;
  email?: string | null;
  dateOfBirth?: string | null;
  customerCategoryId?: number | null;
  customerImageUrl?: string | null;
  gstNumber?: string | null;
  aadhaarNumber?: string | null;
  isActive?: boolean;
  verified?: boolean;
  signatureUrl?: string | null;
  homeBranchId?: number | null;
  addresses?: CustomerAddressInput[];
}

export async function createCustomer(input: CustomerInput): Promise<CustomerDTO> {
  const customer = await prisma.customer.create({
    data: {
      customerType: input.customerType ?? "individual",
      name: input.name,
      mobile: input.mobile ?? null,
      alternateMobile1: input.alternateMobile1 ?? null,
      alternateMobile2: input.alternateMobile2 ?? null,
      email: input.email ?? null,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      customerCategoryId: input.customerCategoryId ?? null,
      customerImageUrl: input.customerImageUrl ?? null,
      gstNumber: input.gstNumber ?? null,
      aadhaarNumber: input.aadhaarNumber ?? null,
      isActive: input.isActive ?? true,
      verified: input.verified ?? false,
      signatureUrl: input.signatureUrl ?? null,
      homeBranchId: input.homeBranchId ?? null,
      addresses: input.addresses?.length ? { create: input.addresses.map(addressData) } : undefined,
    },
    ...customerWithRelations,
  });
  return toCustomerDTO(customer);
}

export async function updateCustomer(id: number, input: Partial<CustomerInput>): Promise<CustomerDTO> {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Customer not found");

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id },
      data: {
        ...(input.customerType !== undefined ? { customerType: input.customerType } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.mobile !== undefined ? { mobile: input.mobile } : {}),
        ...(input.alternateMobile1 !== undefined ? { alternateMobile1: input.alternateMobile1 } : {}),
        ...(input.alternateMobile2 !== undefined ? { alternateMobile2: input.alternateMobile2 } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.dateOfBirth !== undefined ? { dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null } : {}),
        ...(input.customerCategoryId !== undefined ? { customerCategoryId: input.customerCategoryId } : {}),
        ...(input.customerImageUrl !== undefined ? { customerImageUrl: input.customerImageUrl } : {}),
        ...(input.gstNumber !== undefined ? { gstNumber: input.gstNumber } : {}),
        ...(input.aadhaarNumber !== undefined ? { aadhaarNumber: input.aadhaarNumber } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.verified !== undefined ? { verified: input.verified } : {}),
        ...(input.signatureUrl !== undefined ? { signatureUrl: input.signatureUrl } : {}),
        ...(input.homeBranchId !== undefined ? { homeBranchId: input.homeBranchId } : {}),
      },
    });
    if (input.addresses) {
      await tx.customerAddress.deleteMany({ where: { customerId: id } });
      if (input.addresses.length) {
        await tx.customerAddress.createMany({ data: input.addresses.map((a) => ({ customerId: id, ...addressData(a) })) });
      }
    }
  });

  return getCustomer(id);
}

export async function deleteCustomer(id: number): Promise<void> {
  const existing = await prisma.customer.findUnique({ where: { id } });
  if (!existing) throw new HttpError(404, "Customer not found");
  const rentoutCount = await prisma.rentout.count({ where: { customerId: id } });
  if (rentoutCount > 0) throw new HttpError(400, "Cannot delete a customer with existing rentouts/quotations");
  await prisma.customer.delete({ where: { id } });
}

export async function addCustomerDocument(customerId: number, url: string, label?: string | null): Promise<CustomerDTO> {
  const customer = await prisma.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw new HttpError(404, "Customer not found");
  await prisma.customerDocument.create({ data: { customerId, url, label: label ?? null } });
  return getCustomer(customerId);
}

export async function deleteCustomerDocument(customerId: number, documentId: number): Promise<CustomerDTO> {
  await prisma.customerDocument.deleteMany({ where: { id: documentId, customerId } });
  return getCustomer(customerId);
}
