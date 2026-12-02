import { z } from "zod";

export const deliverySettingsSchema = z.object({
  inside_dhaka_fee: z.coerce
    .number()
    .min(0, "Inside Dhaka charge cannot be negative."),
  outside_dhaka_fee: z.coerce
    .number()
    .min(0, "Outside Dhaka charge cannot be negative."),
  free_delivery_threshold: z.coerce
    .number()
    .min(0, "Free delivery minimum cannot be negative."),
});

export type DeliverySettingsInput = z.input<typeof deliverySettingsSchema>;

export const updateStaffRoleSchema = z.object({
  user_id: z.string().uuid("Invalid user ID."),
  role: z.enum(["customer", "staff", "manager", "admin"]),
});
