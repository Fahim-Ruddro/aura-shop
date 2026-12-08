import { describe, expect, it } from "vitest";
import {
  buildCartLineKey,
  calculateCartSummary,
  cartReducer,
  type AddCartItemPayload,
} from "@/lib/cart-reducer";
import { calculateDeliveryFee } from "@/lib/config";

const honeyItem: AddCartItemPayload = {
  productId: "11111111-1111-1111-1111-111111111111",
  variantId: "22222222-2222-2222-2222-222222222222",
  productName: "Sundarbans Raw Honey",
  productSlug: "sundarbans-raw-honey",
  variantName: "500g Glass Jar",
  imageUrl: null,
  unitPrice: 850,
  maxStock: 5,
  quantity: 2,
};

const mustardOilItem: AddCartItemPayload = {
  productId: "33333333-3333-3333-3333-333333333333",
  variantId: null,
  productName: "Cold-Pressed Mustard Oil",
  productSlug: "cold-pressed-mustard-oil",
  variantName: null,
  imageUrl: null,
  unitPrice: 420,
  maxStock: 10,
  quantity: 1,
};

describe("Cart Reducer & Stock Clamping", () => {
  it("adds items and clamps quantity to available maxStock", () => {
    let state = cartReducer([], { type: "ADD_ITEM", payload: honeyItem });
    expect(state).toHaveLength(1);
    expect(state[0].quantity).toBe(2);

    // Adding 10 more should clamp to maxStock (5)
    state = cartReducer(state, {
      type: "ADD_ITEM",
      payload: { ...honeyItem, quantity: 10 },
    });
    expect(state[0].quantity).toBe(5);
  });

  it("updates quantity and removes line item when quantity reaches 0", () => {
    const key = buildCartLineKey(honeyItem.productId, honeyItem.variantId);
    let state = cartReducer([], { type: "ADD_ITEM", payload: honeyItem });

    state = cartReducer(state, {
      type: "UPDATE_QUANTITY",
      payload: { key, quantity: 3 },
    });
    expect(state[0].quantity).toBe(3);

    state = cartReducer(state, {
      type: "UPDATE_QUANTITY",
      payload: { key, quantity: 0 },
    });
    expect(state).toHaveLength(0);
  });

  it("merges guest cart items into authenticated user cart on login", () => {
    const dbCart = cartReducer([], { type: "ADD_ITEM", payload: honeyItem });
    const guestCart = cartReducer(
      cartReducer([], {
        type: "ADD_ITEM",
        payload: { ...honeyItem, quantity: 2 },
      }),
      { type: "ADD_ITEM", payload: mustardOilItem }
    );

    const merged = cartReducer(dbCart, {
      type: "MERGE_GUEST_CART",
      payload: guestCart,
    });

    expect(merged).toHaveLength(2);
    expect(merged[0].quantity).toBe(4);
    expect(merged[1].productName).toBe("Cold-Pressed Mustard Oil");
  });

  it("ignores out-of-stock additions and filters invalid items on SET_CART", () => {
    const unchanged = cartReducer([], {
      type: "ADD_ITEM",
      payload: { ...honeyItem, maxStock: 0 },
    });
    expect(unchanged).toHaveLength(0);

    const hydrated = cartReducer([], {
      type: "SET_CART",
      payload: [
        {
          ...honeyItem,
          key: buildCartLineKey(honeyItem.productId, honeyItem.variantId),
          quantity: 2,
        },
        {
          ...mustardOilItem,
          key: buildCartLineKey(mustardOilItem.productId, mustardOilItem.variantId),
          maxStock: 0,
          quantity: 1,
        },
      ],
    });
    expect(hydrated).toHaveLength(1);
    expect(hydrated[0].productId).toBe(honeyItem.productId);
  });

  it("removes a specific line item and clears the entire cart", () => {
    let state = cartReducer([], { type: "ADD_ITEM", payload: honeyItem });
    state = cartReducer(state, { type: "ADD_ITEM", payload: mustardOilItem });
    expect(state).toHaveLength(2);

    const honeyKey = buildCartLineKey(honeyItem.productId, honeyItem.variantId);
    state = cartReducer(state, { type: "REMOVE_ITEM", payload: { key: honeyKey } });
    expect(state).toHaveLength(1);
    expect(state[0].productId).toBe(mustardOilItem.productId);

    state = cartReducer(state, { type: "CLEAR_CART" });
    expect(state).toEqual([]);
  });
});

describe("Bangladesh Delivery Zone & Free Shipping Rules", () => {
  it("charges ৳60 inside Dhaka and ৳120 outside Dhaka below ৳2,000", () => {
    expect(calculateDeliveryFee(850, "inside_dhaka")).toBe(60);
    expect(calculateDeliveryFee(850, "outside_dhaka")).toBe(120);
  });

  it("grants free delivery when subtotal is ৳2,000 or more", () => {
    expect(calculateDeliveryFee(2000, "inside_dhaka")).toBe(0);
    expect(calculateDeliveryFee(2550, "outside_dhaka")).toBe(0);

    const state = cartReducer([], {
      type: "ADD_ITEM",
      payload: { ...honeyItem, quantity: 3 }, // 3 * 850 = 2550
    });
    const summary = calculateCartSummary(state, "outside_dhaka");
    expect(summary).toEqual({
      itemCount: 3,
      subtotal: 2550,
      deliveryFee: 0,
      total: 2550,
    });
  });
});
