import { z } from "zod";
import { CUSTOMER_TYPES } from "@aeoncare/shared";

const addressSchema = z.object({
  addressLine1: z.string().min(1),
  addressLine2: z.string().nullable().optional(),
  landmark: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  zipCode: z.string().nullable().optional(),
  addressType: z.string().nullable().optional(),
  isBillingAddress: z.boolean().optional(),
  isShippingAddress: z.boolean().optional(),
});

export const customerInputSchema = z.object({
  customerType: z.enum(CUSTOMER_TYPES).optional(),
  name: z.string().min(1, "Name is required"),
  mobile: z.string().nullable().optional(),
  alternateMobile1: z.string().nullable().optional(),
  alternateMobile2: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  customerCategoryId: z.coerce.number().int().nullable().optional(),
  customerImageUrl: z.string().nullable().optional(),
  gstNumber: z.string().nullable().optional(),
  aadhaarNumber: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  verified: z.boolean().optional(),
  signatureUrl: z.string().nullable().optional(),
  homeBranchId: z.coerce.number().int().nullable().optional(),
  addresses: z.array(addressSchema).optional(),
});

export const customerUpdateSchema = customerInputSchema.partial();

export const customerQuerySchema = z.object({
  q: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
  customerType: z.string().optional(),
});
