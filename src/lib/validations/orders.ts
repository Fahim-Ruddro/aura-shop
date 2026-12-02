import { z } from "zod";
import type { OrderStatus } from "@/types/database";

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export function getAllowedNextStatuses(current: OrderStatus): OrderStatus[] {
  return ALLOWED_ORDER_TRANSITIONS[current] ?? [];
}

export function isValidOrderTransition(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  return getAllowedNextStatuses(from).includes(to);
}

export const checkoutSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(2, "Full name is required.")
    .max(100, "Name must be 100 characters or less."),
  customer_email: z
    .string()
    .trim()
    .email("Please enter a valid email address."),
  customer_phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid Bangladesh phone number.")
    .max(25, "Phone number is too long."),
  shipping_address: z
    .string()
    .trim()
    .min(8, "Please provide your full house, road, and area address.")
    .max(400, "Address must be 400 characters or less."),
  delivery_city: z
    .string()
    .trim()
    .min(2, "City is required.")
    .max(80, "City name is too long.")
    .default("Dhaka"),
  delivery_area: z
    .string()
    .trim()
    .min(2, "Area / Thana is required.")
    .max(80, "Area name is too long.")
    .default("Dhanmondi"),
  delivery_zone: z.enum(["inside_dhaka", "outside_dhaka"]),
  payment_method: z.enum(["cod", "online", "bkash", "nagad", "card"]),
  coupon_code: z
    .string()
    .trim()
    .max(40, "Coupon code is too long.")
    .optional()
    .nullable()
    .default(null),
  customer_note: z
    .string()
    .trim()
    .max(300, "Note must be 300 characters or less.")
    .default(""),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        variant_id: z.string().uuid().nullable(),
        quantity: z.number().int().min(1).max(99),
      })
    )
    .min(1, "Please add at least one item to your cart."),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const savedAddressSchema = z.object({
  label: z.string().trim().min(1, "Label is required.").max(40).default("Home"),
  full_name: z
    .string()
    .trim()
    .min(2, "Recipient name is required.")
    .max(100),
  phone: z
    .string()
    .trim()
    .min(7, "Valid phone number is required.")
    .max(25),
  address_line: z
    .string()
    .trim()
    .min(8, "Street / house address is required.")
    .max(300),
  city: z.string().trim().min(2, "City is required.").max(80),
  area: z.string().trim().min(2, "Area is required.").max(80),
  delivery_zone: z.enum(["inside_dhaka", "outside_dhaka"]),
  is_default: z.boolean().default(false),
});

export type SavedAddressFormValues = z.infer<typeof savedAddressSchema>;

export const productReviewSchema = z.object({
  product_id: z.string().uuid("Invalid product ID."),
  rating: z.number().int().min(1, "Please select a rating.").max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  comment: z
    .string()
    .trim()
    .min(5, "Please write at least 5 characters for your review.")
    .max(1000),
});

export type ProductReviewFormValues = z.infer<typeof productReviewSchema>;

export const transitionOrderSchema = z.object({
  order_id: z.string().uuid("Invalid order ID."),
  next_status: z.enum([
    "pending",
    "confirmed",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
  ]),
  note: z.string().trim().max(300, "Note must be 300 characters or less."),
});

export const updatePaymentStatusSchema = z.object({
  order_id: z.string().uuid("Invalid order ID."),
  payment_status: z.enum(["unpaid", "paid", "refunded"]),
});

export const addOrderNoteSchema = z.object({
  order_id: z.string().uuid("Invalid order ID."),
  note: z
    .string()
    .trim()
    .min(2, "Internal note cannot be empty.")
    .max(500, "Internal note must be 500 characters or less."),
});