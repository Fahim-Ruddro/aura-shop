"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import {
  buildCartLineKey,
  calculateCartItemCount,
  calculateCartSubtotal,
  cartReducer,
  type AddCartItemPayload,
  type CartLineItem,
} from "@/lib/cart-reducer";

const GUEST_CART_STORAGE_KEY = "aura_shop_guest_cart_v1";

interface CartContextValue {
  items: CartLineItem[];
  itemCount: number;
  subtotal: number;
  userId: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  addItem: (item: AddCartItemPayload) => Promise<void>;
  updateQuantity: (key: string, quantity: number) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function readGuestCart(): CartLineItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartLineItem =>
        Boolean(item) &&
        typeof item.productId === "string" &&
        typeof item.quantity === "number" &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartLineItem[]) {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify(items)
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface RawDbCartRow {
  id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  products: {
    id: string;
    name: string;
    slug: string;
    price: number;
    sale_price: number | null;
    stock: number;
    image_url: string | null;
    status: string;
  } | null;
  product_variants: {
    id: string;
    name: string;
    price: number;
    sale_price: number | null;
    stock: number;
    is_active: boolean;
  } | null;
}

function mapDbRowsToCartItems(rows: RawDbCartRow[]): CartLineItem[] {
  const mapped: CartLineItem[] = [];

  for (const row of rows) {
    const prod = row.products;
    if (!prod || prod.status !== "active") continue;

    if (row.variant_id) {
      const variant = row.product_variants;
      if (!variant || !variant.is_active || variant.stock <= 0) continue;

      const unitPrice =
        variant.sale_price !== null
          ? Number(variant.sale_price)
          : Number(variant.price);

      mapped.push({
        key: buildCartLineKey(prod.id, variant.id),
        productId: prod.id,
        variantId: variant.id,
        productName: prod.name,
        productSlug: prod.slug,
        variantName: variant.name,
        imageUrl: prod.image_url,
        unitPrice,
        maxStock: variant.stock,
        quantity: Math.min(row.quantity, variant.stock),
      });
    } else {
      if (prod.stock <= 0) continue;

      const unitPrice =
        prod.sale_price !== null
          ? Number(prod.sale_price)
          : Number(prod.price);

      mapped.push({
        key: buildCartLineKey(prod.id, null),
        productId: prod.id,
        variantId: null,
        productName: prod.name,
        productSlug: prod.slug,
        variantName: null,
        imageUrl: prod.image_url,
        unitPrice,
        maxStock: prod.stock,
        quantity: Math.min(row.quantity, prod.stock),
      });
    }
  }

  return mapped;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const itemsRef = useRef<CartLineItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const supabase = useMemo(() => createClient(), []);

  const persistLineToDb = useCallback(
    async (
      uid: string,
      productId: string,
      variantId: string | null,
      quantity: number
    ) => {
      let existingQuery = supabase
        .from("cart_items")
        .select("id")
        .eq("user_id", uid)
        .eq("product_id", productId);

      existingQuery = variantId
        ? existingQuery.eq("variant_id", variantId)
        : existingQuery.is("variant_id", null);

      const { data: existing } = await existingQuery.maybeSingle();

      if (quantity <= 0) {
        if (existing?.id) {
          await supabase.from("cart_items").delete().eq("id", existing.id);
        }
        return;
      }

      if (existing?.id) {
        await supabase
          .from("cart_items")
          .update({ quantity })
          .eq("id", existing.id);
      } else {
        await supabase.from("cart_items").insert({
          user_id: uid,
          product_id: productId,
          variant_id: variantId,
          quantity,
        });
      }
    },
    [supabase]
  );

  const loadAndSyncForUser = useCallback(
    async (uid: string | null) => {
      if (!uid) {
        const guest = readGuestCart();
        dispatch({ type: "SET_CART", payload: guest });
        setIsLoading(false);
        return;
      }

      setIsSyncing(true);
      try {
        const { data } = await supabase
          .from("cart_items")
          .select(
            "id, product_id, variant_id, quantity, products(id, name, slug, price, sale_price, stock, image_url, status), product_variants(id, name, price, sale_price, stock, is_active)"
          )
          .eq("user_id", uid)
          .order("created_at", { ascending: true });

        const dbItems = mapDbRowsToCartItems(
          (data ?? []) as unknown as RawDbCartRow[]
        );
        const guestItems = readGuestCart();

        if (guestItems.length > 0) {
          const merged = cartReducer(dbItems, {
            type: "MERGE_GUEST_CART",
            payload: guestItems,
          });
          dispatch({ type: "SET_CART", payload: merged });

          for (const line of merged) {
            await persistLineToDb(
              uid,
              line.productId,
              line.variantId,
              line.quantity
            );
          }

          writeGuestCart([]);
        } else {
          dispatch({ type: "SET_CART", payload: dbItems });
        }
      } finally {
        setIsSyncing(false);
        setIsLoading(false);
      }
    },
    [persistLineToDb, supabase]
  );

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      const uid = data.user?.id ?? null;
      setUserId(uid);
      void loadAndSyncForUser(uid);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const uid = session?.user?.id ?? null;
      setUserId(uid);
      void loadAndSyncForUser(uid);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAndSyncForUser, supabase]);

  // Persist guest cart to localStorage whenever guest cart changes
  useEffect(() => {
    if (!isLoading && !userId) {
      writeGuestCart(items);
    }
  }, [items, isLoading, userId]);

  const addItem = useCallback(
    async (incoming: AddCartItemPayload) => {
      const nextItems = cartReducer(itemsRef.current, {
        type: "ADD_ITEM",
        payload: incoming,
      });
      dispatch({ type: "ADD_ITEM", payload: incoming });

      if (userId) {
        const key = buildCartLineKey(incoming.productId, incoming.variantId);
        const updatedLine = nextItems.find((line) => line.key === key);
        if (updatedLine) {
          setIsSyncing(true);
          try {
            await persistLineToDb(
              userId,
              updatedLine.productId,
              updatedLine.variantId,
              updatedLine.quantity
            );
          } finally {
            setIsSyncing(false);
          }
        }
      }
    },
    [persistLineToDb, userId]
  );

  const updateQuantity = useCallback(
    async (key: string, quantity: number) => {
      const target = itemsRef.current.find((line) => line.key === key);
      const nextItems = cartReducer(itemsRef.current, {
        type: "UPDATE_QUANTITY",
        payload: { key, quantity },
      });
      dispatch({ type: "UPDATE_QUANTITY", payload: { key, quantity } });

      if (userId && target) {
        const updatedLine = nextItems.find((line) => line.key === key);
        setIsSyncing(true);
        try {
          await persistLineToDb(
            userId,
            target.productId,
            target.variantId,
            updatedLine ? updatedLine.quantity : 0
          );
        } finally {
          setIsSyncing(false);
        }
      }
    },
    [persistLineToDb, userId]
  );

  const removeItem = useCallback(
    async (key: string) => {
      const target = itemsRef.current.find((line) => line.key === key);
      dispatch({ type: "REMOVE_ITEM", payload: { key } });

      if (userId && target) {
        setIsSyncing(true);
        try {
          await persistLineToDb(userId, target.productId, target.variantId, 0);
        } finally {
          setIsSyncing(false);
        }
      }
    },
    [persistLineToDb, userId]
  );

  const clearCart = useCallback(async () => {
    dispatch({ type: "CLEAR_CART" });
    if (userId) {
      setIsSyncing(true);
      try {
        await supabase.from("cart_items").delete().eq("user_id", userId);
      } finally {
        setIsSyncing(false);
      }
    } else {
      writeGuestCart([]);
    }
  }, [supabase, userId]);

  const refreshCart = useCallback(async () => {
    await loadAndSyncForUser(userId);
  }, [loadAndSyncForUser, userId]);

  const itemCount = useMemo(() => calculateCartItemCount(items), [items]);
  const subtotal = useMemo(() => calculateCartSubtotal(items), [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      userId,
      isLoading,
      isSyncing,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      refreshCart,
    }),
    [
      items,
      itemCount,
      subtotal,
      userId,
      isLoading,
      isSyncing,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      refreshCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}