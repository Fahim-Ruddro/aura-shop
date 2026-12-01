import { calculateDeliveryFee } from "@/lib/config";
import type { DeliveryZone } from "@/types/database";

export interface CartLineItem {
  key: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  variantName: string | null;
  imageUrl: string | null;
  unitPrice: number;
  maxStock: number;
  quantity: number;
}

export type AddCartItemPayload = Omit<CartLineItem, "key">;

export type CartAction =
  | { type: "SET_CART"; payload: CartLineItem[] }
  | { type: "ADD_ITEM"; payload: AddCartItemPayload }
  | { type: "UPDATE_QUANTITY"; payload: { key: string; quantity: number } }
  | { type: "REMOVE_ITEM"; payload: { key: string } }
  | { type: "MERGE_GUEST_CART"; payload: CartLineItem[] }
  | { type: "CLEAR_CART" };

export function buildCartLineKey(
  productId: string,
  variantId: string | null | undefined
): string {
  return `${productId}:${variantId ?? "default"}`;
}

export function cartReducer(
  state: CartLineItem[],
  action: CartAction
): CartLineItem[] {
  switch (action.type) {
    case "SET_CART": {
      return action.payload.filter(
        (item) => item.quantity > 0 && item.maxStock > 0
      );
    }

    case "ADD_ITEM": {
      const incoming = action.payload;
      if (incoming.maxStock <= 0 || incoming.quantity <= 0) {
        return state;
      }

      const key = buildCartLineKey(incoming.productId, incoming.variantId);
      const existingIndex = state.findIndex((item) => item.key === key);

      if (existingIndex === -1) {
        const clampedQty = Math.min(incoming.quantity, incoming.maxStock);
        return [
          ...state,
          {
            ...incoming,
            key,
            quantity: clampedQty,
          },
        ];
      }

      return state.map((item, idx) => {
        if (idx !== existingIndex) return item;
        const effectiveMax = Math.max(incoming.maxStock, 0);
        const nextQty = Math.min(item.quantity + incoming.quantity, effectiveMax);
        return {
          ...item,
          unitPrice: incoming.unitPrice,
          maxStock: effectiveMax,
          quantity: nextQty,
        };
      });
    }

    case "UPDATE_QUANTITY": {
      const { key, quantity } = action.payload;
      if (quantity <= 0) {
        return state.filter((item) => item.key !== key);
      }

      return state
        .map((item) => {
          if (item.key !== key) return item;
          if (item.maxStock <= 0) return null;
          return {
            ...item,
            quantity: Math.min(quantity, item.maxStock),
          };
        })
        .filter((item): item is CartLineItem => item !== null);
    }

    case "REMOVE_ITEM": {
      return state.filter((item) => item.key !== action.payload.key);
    }

    case "MERGE_GUEST_CART": {
      let merged = [...state];
      for (const guestItem of action.payload) {
        merged = cartReducer(merged, {
          type: "ADD_ITEM",
          payload: {
            productId: guestItem.productId,
            variantId: guestItem.variantId,
            productName: guestItem.productName,
            productSlug: guestItem.productSlug,
            variantName: guestItem.variantName,
            imageUrl: guestItem.imageUrl,
            unitPrice: guestItem.unitPrice,
            maxStock: guestItem.maxStock,
            quantity: guestItem.quantity,
          },
        });
      }
      return merged;
    }

    case "CLEAR_CART": {
      return [];
    }

    default:
      return state;
  }
}

export function calculateCartItemCount(items: CartLineItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateCartSubtotal(items: CartLineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

export function calculateCartSummary(
  items: CartLineItem[],
  zone: DeliveryZone = "inside_dhaka"
): {
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
} {
  const itemCount = calculateCartItemCount(items);
  const subtotal = calculateCartSubtotal(items);
  const deliveryFee = calculateDeliveryFee(subtotal, zone);
  return {
    itemCount,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
  };
}