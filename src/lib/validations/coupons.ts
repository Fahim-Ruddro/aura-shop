import { z } from "zod";

export const couponFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, "Coupon code must be at least 3 characters.")
      .max(30, "Coupon code must be 30 characters or less.")
      .regex(
        /^[A-Za-z0-9_-]+$/,
        "Only letters, numbers, hyphens, and underscores are allowed."
      )
      .transform((val) => val.toUpperCase()),
    discount_type: z.enum(["percentage", "fixed"]),
    discount_value: z.coerce
      .number()
      .positive("Discount value must be greater than 0."),
    min_order_amount: z.coerce
      .number()
      .min(0, "Minimum order amount cannot be negative.")
      .default(0),
    max_discount_amount: z
      .union([z.coerce.number().positive(), z.literal(""), z.null()])
      .optional()
      .transform((val) =>
        val === "" || val === undefined || val === null ? null : Number(val)
      ),
    starts_at: z
      .string()
      .optional()
      .nullable()
      .transform((val) => (val && val.trim() ? new Date(val).toISOString() : null)),
    ends_at: z
      .string()
      .optional()
      .nullable()
      .transform((val) => (val && val.trim() ? new Date(val).toISOString() : null)),
    total_usage_limit: z
      .union([z.coerce.number().int().positive(), z.literal(""), z.null()])
      .optional()
      .transform((val) =>
        val === "" || val === undefined || val === null ? null : Number(val)
      ),
    per_customer_limit: z
      .union([z.coerce.number().int().positive(), z.literal(""), z.null()])
      .optional()
      .transform((val) =>
        val === "" || val === undefined || val === null ? null : Number(val)
      ),
    is_active: z.boolean().default(true),
  })
  .refine(
    (data) =>
      data.discount_type !== "percentage" || data.discount_value <= 100,
    {
      message: "Percentage discount cannot exceed 100%.",
      path: ["discount_value"],
    }
  )
  .refine(
    (data) =>
      !data.starts_at ||
      !data.ends_at ||
      new Date(data.ends_at) >= new Date(data.starts_at),
    {
      message: "End date must be on or after the start date.",
      path: ["ends_at"],
    }
  );

export type CouponFormInput = z.input<typeof couponFormSchema>;
