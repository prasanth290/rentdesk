import { z } from "zod";

export const notificationQuerySchema = z.object({
  read: z.coerce.boolean().optional(),
  category: z.enum(["rent", "payment"]).optional(),
});
