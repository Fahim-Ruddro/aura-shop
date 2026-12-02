export interface DeliveryFeeConfig {
  insideDhakaFee: number;
  outsideDhakaFee: number;
  freeDeliveryThreshold: number;
}

export const SHOP_CONFIG = {
  name: "Aura Shop",
  tagline: "Organic & Specialty Foods — Purely Sourced Across Bangladesh",
  currencySymbol: "৳",
  currencyCode: "BDT",
  stripeCurrency: "bdt",
  lowStockThreshold: 5,
  delivery: {
    insideDhakaFee: 60,
    outsideDhakaFee: 120,
    freeDeliveryThreshold: 2000,
  },
  pagination: {
    catalogPageSize: 12,
    adminPageSize: 10,
  },
  uploads: {
    maxFileSizeBytes: 2 * 1024 * 1024, // 2 MB
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  },
} as const;

export function calculateDeliveryFee(
  subtotal: number,
  zone: "inside_dhaka" | "outside_dhaka",
  fees: DeliveryFeeConfig = SHOP_CONFIG.delivery
): number {
  if (subtotal <= 0) return 0;
  if (subtotal >= fees.freeDeliveryThreshold) return 0;
  return zone === "outside_dhaka"
    ? fees.outsideDhakaFee
    : fees.insideDhakaFee;
}

export function calculateCouponDiscount(params: {
  subtotal: number;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
}): { valid: boolean; discount: number; error?: string } {
  const {
    subtotal,
    discountType,
    discountValue,
    minOrderAmount = 0,
    maxDiscountAmount = null,
  } = params;

  if (subtotal <= 0) {
    return { valid: false, discount: 0, error: "Cart is empty." };
  }

  if (subtotal < minOrderAmount) {
    return {
      valid: false,
      discount: 0,
      error: `Minimum order of ৳${Math.round(minOrderAmount)} required.`,
    };
  }

  let discount =
    discountType === "percentage"
      ? Math.round(subtotal * discountValue) / 100
      : discountValue;

  if (
    discountType === "percentage" &&
    maxDiscountAmount !== null &&
    maxDiscountAmount > 0 &&
    discount > maxDiscountAmount
  ) {
    discount = maxDiscountAmount;
  }

  if (discount > subtotal) {
    discount = subtotal;
  }

  return { valid: true, discount: Math.max(0, Number(discount.toFixed(2))) };
}
