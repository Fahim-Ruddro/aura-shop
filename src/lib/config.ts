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
  zone: "inside_dhaka" | "outside_dhaka"
): number {
  if (subtotal <= 0) return 0;
  if (subtotal >= SHOP_CONFIG.delivery.freeDeliveryThreshold) return 0;
  return zone === "outside_dhaka"
    ? SHOP_CONFIG.delivery.outsideDhakaFee
    : SHOP_CONFIG.delivery.insideDhakaFee;
}