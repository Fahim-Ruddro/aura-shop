"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/context/cart-context";

export function ClearCartOnSuccess({ shouldClear }: { shouldClear: boolean }) {
  const { clearCart } = useCart();
  const clearedRef = useRef(false);

  useEffect(() => {
    if (shouldClear && !clearedRef.current) {
      clearedRef.current = true;
      void clearCart();
    }
  }, [clearCart, shouldClear]);

  return null;
}