import { describe, expect, it } from "vitest";
import {
  checkoutSchema,
  getAllowedNextStatuses,
  isValidOrderTransition,
  productReviewSchema,
  savedAddressSchema,
} from "@/lib/validations/orders";

describe("Order Fulfillment Status State Machine", () => {
  it("allows valid forward fulfillment steps: pending -> confirmed -> packed -> shipped -> delivered", () => {
    expect(isValidOrderTransition("pending", "confirmed")).toBe(true);
    expect(isValidOrderTransition("confirmed", "packed")).toBe(true);
    expect(isValidOrderTransition("packed", "shipped")).toBe(true);
    expect(isValidOrderTransition("shipped", "delivered")).toBe(true);
  });

  it("blocks invalid status jumps and transitions from terminal states", () => {
    expect(isValidOrderTransition("pending", "delivered")).toBe(false);
    expect(isValidOrderTransition("delivered", "packed")).toBe(false);
    expect(getAllowedNextStatuses("cancelled")).toEqual([]);
    expect(getAllowedNextStatuses("returned")).toEqual([]);
  });
});

describe("Checkout, Saved Address & Review Schemas", () => {
  it("validates a complete Bangladesh COD checkout payload", () => {
    const result = checkoutSchema.safeParse({
      customer_name: "Nusrat Jahan",
      customer_email: "nusrat@example.com",
      customer_phone: "01712345678",
      shipping_address: "House 14, Road 7, Dhanmondi, Dhaka",
      delivery_city: "Dhaka",
      delivery_area: "Dhanmondi",
      delivery_zone: "inside_dhaka",
      payment_method: "cod",
      customer_note: "Ring bell on arrival",
      items: [
        {
          product_id: "11111111-1111-4111-8111-111111111111",
          variant_id: null,
          quantity: 2,
        },
      ],
    });

    expect(result.success).toBe(true);
  });

  it("rejects checkout when cart items array is empty", () => {
    const result = checkoutSchema.safeParse({
      customer_name: "Nusrat Jahan",
      customer_email: "nusrat@example.com",
      customer_phone: "01712345678",
      shipping_address: "House 14, Road 7, Dhanmondi, Dhaka",
      delivery_zone: "inside_dhaka",
      payment_method: "cod",
      items: [],
    });

    expect(result.success).toBe(false);
  });

  it("validates saved addresses and verified product reviews", () => {
    expect(
      savedAddressSchema.safeParse({
        label: "Home",
        full_name: "Nusrat Jahan",
        phone: "01712345678",
        address_line: "House 14, Road 7, Block B",
        city: "Dhaka",
        area: "Dhanmondi",
        delivery_zone: "inside_dhaka",
        is_default: true,
      }).success
    ).toBe(true);

    expect(
      productReviewSchema.safeParse({
        product_id: "11111111-1111-4111-8111-111111111111",
        rating: 5,
        title: "Authentic Sundarbans aroma",
        comment: "Rich, pure raw honey with great packaging.",
      }).success
    ).toBe(true);
  });
});