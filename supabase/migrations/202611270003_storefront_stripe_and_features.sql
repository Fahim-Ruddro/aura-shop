-- ============================================================================
-- Migration 202611270003: Storefront Features, Saved Cart, Addresses,
--                           Stripe Checkout RPC, Wishlist, Reviews & Indexes
-- ============================================================================

-- 1. Add featured flag & catalog search indexes on public.products
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

-- Composite index supporting /search & /categories/[slug] (active status, category, price & newest sort)
CREATE INDEX IF NOT EXISTS idx_products_status_category_price
  ON public.products (status, category_id, price, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_status_featured
  ON public.products (status, is_featured, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_name_lower
  ON public.products (LOWER(name));

CREATE INDEX IF NOT EXISTS idx_product_variants_product_active
  ON public.product_variants (product_id, is_active, display_order);

-- 2. Update orders status ('processing' -> 'packed'), payment_method ('online'), and Stripe columns
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%status%'
        OR pg_get_constraintdef(oid) ILIKE '%payment_method%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

UPDATE public.orders
SET status = 'packed'
WHERE status = 'processing';

UPDATE public.order_status_history
SET from_status = 'packed'
WHERE from_status = 'processing';

UPDATE public.order_status_history
SET to_status = 'packed'
WHERE to_status = 'processing';

ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'));

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('cod', 'online', 'bkash', 'nagad', 'card'));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS stripe_session_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS delivery_city TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivery_area TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_orders_customer_created
  ON public.orders (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_stripe_session
  ON public.orders (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

-- 3. Saved Cart Items Table (with strict owner-only RLS)
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 99),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_items_unique_line
  ON public.cart_items (
    user_id,
    product_id,
    COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::UUID)
  );

DROP TRIGGER IF EXISTS trg_cart_items_updated_at ON public.cart_items;
CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own cart items" ON public.cart_items;
CREATE POLICY "Users can view own cart items"
  ON public.cart_items FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own cart items" ON public.cart_items;
CREATE POLICY "Users can insert own cart items"
  ON public.cart_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own cart items" ON public.cart_items;
CREATE POLICY "Users can update own cart items"
  ON public.cart_items FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own cart items" ON public.cart_items;
CREATE POLICY "Users can delete own cart items"
  ON public.cart_items FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cart_items TO authenticated;
GRANT ALL ON TABLE public.cart_items TO service_role;

-- 4. Saved Customer Addresses Table (with strict owner-only RLS)
CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Dhaka',
  area TEXT NOT NULL DEFAULT '',
  delivery_zone TEXT NOT NULL DEFAULT 'inside_dhaka'
    CHECK (delivery_zone IN ('inside_dhaka', 'outside_dhaka')),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user_id
  ON public.addresses (user_id, is_default DESC, created_at DESC);

DROP TRIGGER IF EXISTS trg_addresses_updated_at ON public.addresses;
CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own addresses" ON public.addresses;
CREATE POLICY "Users can view own addresses"
  ON public.addresses FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own addresses" ON public.addresses;
CREATE POLICY "Users can insert own addresses"
  ON public.addresses FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own addresses" ON public.addresses;
CREATE POLICY "Users can update own addresses"
  ON public.addresses FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own addresses" ON public.addresses;
CREATE POLICY "Users can delete own addresses"
  ON public.addresses FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.addresses TO authenticated;
GRANT ALL ON TABLE public.addresses TO service_role;

-- 5. Wishlist Table (owner-only RLS)
CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlist_user_id
  ON public.wishlist_items (user_id, created_at DESC);

ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own wishlist" ON public.wishlist_items;
CREATE POLICY "Users can view own wishlist"
  ON public.wishlist_items FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can add to own wishlist" ON public.wishlist_items;
CREATE POLICY "Users can add to own wishlist"
  ON public.wishlist_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove from own wishlist" ON public.wishlist_items;
CREATE POLICY "Users can remove from own wishlist"
  ON public.wishlist_items FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, DELETE ON TABLE public.wishlist_items TO authenticated;
GRANT ALL ON TABLE public.wishlist_items TO service_role;

-- 6. Verified Buyer Product Reviews Table
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product
  ON public.product_reviews (product_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_product_reviews_updated_at ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_updated_at
  BEFORE UPDATE ON public.product_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read product reviews" ON public.product_reviews;
CREATE POLICY "Anyone can read product reviews"
  ON public.product_reviews FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Verified buyers can insert reviews" ON public.product_reviews;
CREATE POLICY "Verified buyers can insert reviews"
  ON public.product_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.order_items oi ON oi.order_id = o.id
      WHERE o.customer_id = auth.uid()
        AND oi.product_id = product_reviews.product_id
        AND (o.status = 'delivered' OR o.payment_status = 'paid')
    )
  );

DROP POLICY IF EXISTS "Users can update own reviews" ON public.product_reviews;
CREATE POLICY "Users can update own reviews"
  ON public.product_reviews FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or managers can delete reviews" ON public.product_reviews;
CREATE POLICY "Users or managers can delete reviews"
  ON public.product_reviews FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_manager_or_above());

GRANT SELECT ON TABLE public.product_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_reviews TO authenticated;
GRANT ALL ON TABLE public.product_reviews TO service_role;

-- 7. Backfill: Ensure every existing product has at least one variant
INSERT INTO public.product_variants (
  product_id,
  name,
  sku,
  price,
  sale_price,
  stock,
  display_order,
  is_active
)
SELECT
  p.id,
  'Standard Pack',
  'AURA-' || UPPER(SUBSTRING(REPLACE(p.id::TEXT, '-', '') FROM 1 FOR 8)),
  GREATEST(p.price, 1),
  p.sale_price,
  p.stock,
  0,
  TRUE
FROM public.products p
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_variants pv WHERE pv.product_id = p.id
);

-- 8. Update Order Status Transition RPC (enforces 'packed' and restores stock on Cancel/Return)
CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id UUID,
  p_next_status TEXT,
  p_note TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_current_status TEXT;
  v_order_number TEXT;
  v_payment_method TEXT;
  v_payment_status TEXT;
  v_allowed BOOLEAN := FALSE;
  v_item RECORD;
  v_prev_stock INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL OR NOT public.is_staff_or_above() THEN
    RAISE EXCEPTION 'Unauthorized: only staff, managers, and admins can update order status.';
  END IF;

  SELECT status, order_number, payment_method, payment_status
  INTO v_current_status, v_order_number, v_payment_method, v_payment_status
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_current_status = p_next_status THEN
    RAISE EXCEPTION 'Order is already in % status.', p_next_status;
  END IF;

  IF v_current_status = 'pending' AND p_next_status IN ('confirmed', 'cancelled') THEN
    v_allowed := TRUE;
  ELSIF v_current_status = 'confirmed' AND p_next_status IN ('packed', 'cancelled') THEN
    v_allowed := TRUE;
  ELSIF v_current_status = 'packed' AND p_next_status IN ('shipped', 'cancelled') THEN
    v_allowed := TRUE;
  ELSIF v_current_status = 'shipped' AND p_next_status IN ('delivered', 'returned') THEN
    v_allowed := TRUE;
  ELSIF v_current_status = 'delivered' AND p_next_status = 'returned' THEN
    v_allowed := TRUE;
  END IF;

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Invalid status transition from % to %.', v_current_status, p_next_status;
  END IF;

  -- Restore stock and log stock_movements when transitioning into cancelled or returned
  IF p_next_status IN ('cancelled', 'returned')
     AND v_current_status NOT IN ('cancelled', 'returned') THEN
    FOR v_item IN
      SELECT product_id, variant_id, quantity
      FROM public.order_items
      WHERE order_id = p_order_id
    LOOP
      IF v_item.variant_id IS NOT NULL THEN
        SELECT stock INTO v_prev_stock
        FROM public.product_variants
        WHERE id = v_item.variant_id
        FOR UPDATE;

        IF FOUND THEN
          UPDATE public.product_variants
          SET stock = v_prev_stock + v_item.quantity
          WHERE id = v_item.variant_id;

          INSERT INTO public.stock_movements (
            product_id,
            variant_id,
            movement_type,
            quantity_change,
            previous_stock,
            new_stock,
            reason,
            performed_by
          )
          VALUES (
            v_item.product_id,
            v_item.variant_id,
            'return',
            v_item.quantity,
            v_prev_stock,
            v_prev_stock + v_item.quantity,
            'Order ' || v_order_number || ' ' || p_next_status,
            v_user_id
          );
        END IF;
      ELSIF v_item.product_id IS NOT NULL THEN
        SELECT stock INTO v_prev_stock
        FROM public.products
        WHERE id = v_item.product_id
        FOR UPDATE;

        IF FOUND THEN
          UPDATE public.products
          SET stock = v_prev_stock + v_item.quantity
          WHERE id = v_item.product_id;

          INSERT INTO public.stock_movements (
            product_id,
            variant_id,
            movement_type,
            quantity_change,
            previous_stock,
            new_stock,
            reason,
            performed_by
          )
          VALUES (
            v_item.product_id,
            NULL,
            'return',
            v_item.quantity,
            v_prev_stock,
            v_prev_stock + v_item.quantity,
            'Order ' || v_order_number || ' ' || p_next_status,
            v_user_id
          );
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- Automatically mark COD orders as paid once delivered
  IF p_next_status = 'delivered' AND v_payment_method = 'cod' AND v_payment_status = 'unpaid' THEN
    v_payment_status := 'paid';
  END IF;

  UPDATE public.orders
  SET status = p_next_status,
      payment_status = v_payment_status
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (
    order_id,
    from_status,
    to_status,
    note,
    changed_by
  )
  VALUES (
    p_order_id,
    v_current_status,
    p_next_status,
    TRIM(COALESCE(p_note, '')),
    v_user_id
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.transition_order_status(UUID, TEXT, TEXT) TO authenticated;

-- 9. Idempotent Atomic RPC for Stripe Checkout Webhook Completion
CREATE OR REPLACE FUNCTION public.create_order_from_stripe_session(
  p_stripe_session_id TEXT,
  p_user_id UUID,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_phone TEXT,
  p_shipping_address TEXT,
  p_delivery_city TEXT DEFAULT 'Dhaka',
  p_delivery_area TEXT DEFAULT '',
  p_delivery_zone TEXT DEFAULT 'inside_dhaka',
  p_customer_note TEXT DEFAULT '',
  p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.orders%ROWTYPE;
  v_order_id UUID;
  v_order_number TEXT;
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery_charge NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_item JSONB;
  v_product_id UUID;
  v_variant_id UUID;
  v_qty INTEGER;
  v_prod_name TEXT;
  v_prod_slug TEXT;
  v_prod_price NUMERIC(10, 2);
  v_prod_sale NUMERIC(10, 2);
  v_prod_stock INTEGER;
  v_var_name TEXT;
  v_var_sku TEXT;
  v_var_price NUMERIC(10, 2);
  v_var_sale NUMERIC(10, 2);
  v_var_stock INTEGER;
  v_unit_price NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
BEGIN
  -- Idempotency check: if Stripe retries the webhook, return the existing order without duplicating
  SELECT * INTO v_existing
  FROM public.orders
  WHERE stripe_session_id = p_stripe_session_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'total_amount', v_existing.total_amount,
      'already_processed', TRUE
    );
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cannot create Stripe order with empty items.';
  END IF;

  v_order_number :=
    'ORD-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Dhaka', 'YYYYMMDD') || '-' ||
    UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 5));

  INSERT INTO public.orders (
    order_number,
    customer_id,
    customer_name,
    customer_email,
    customer_phone,
    shipping_address,
    delivery_city,
    delivery_area,
    delivery_zone,
    payment_method,
    payment_status,
    status,
    subtotal,
    discount_amount,
    delivery_charge,
    total_amount,
    customer_note,
    stripe_session_id
  )
  VALUES (
    v_order_number,
    p_user_id,
    TRIM(p_customer_name),
    TRIM(p_customer_email),
    TRIM(p_customer_phone),
    TRIM(p_shipping_address),
    TRIM(COALESCE(p_delivery_city, 'Dhaka')),
    TRIM(COALESCE(p_delivery_area, '')),
    COALESCE(NULLIF(p_delivery_zone, ''), 'inside_dhaka'),
    'online',
    'paid',
    'confirmed',
    0,
    0,
    0,
    0,
    TRIM(COALESCE(p_customer_note, '')),
    p_stripe_session_id
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_variant_id := NULLIF(v_item->>'variant_id', '')::UUID;
    v_qty := (v_item->>'quantity')::INTEGER;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity.';
    END IF;

    SELECT name, slug, price, sale_price, stock
    INTO v_prod_name, v_prod_slug, v_prod_price, v_prod_sale, v_prod_stock
    FROM public.products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found during Stripe fulfillment.';
    END IF;

    IF v_variant_id IS NOT NULL THEN
      SELECT name, sku, price, sale_price, stock
      INTO v_var_name, v_var_sku, v_var_price, v_var_sale, v_var_stock
      FROM public.product_variants
      WHERE id = v_variant_id AND product_id = v_product_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Variant not found during Stripe fulfillment.';
      END IF;

      IF v_var_stock < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for % (%). Available: %.', v_prod_name, v_var_name, v_var_stock;
      END IF;

      v_unit_price := COALESCE(v_var_sale, v_var_price);
      v_line_total := v_unit_price * v_qty;
      v_subtotal := v_subtotal + v_line_total;

      UPDATE public.product_variants
      SET stock = v_var_stock - v_qty
      WHERE id = v_variant_id;

      INSERT INTO public.stock_movements (
        product_id,
        variant_id,
        movement_type,
        quantity_change,
        previous_stock,
        new_stock,
        reason,
        performed_by
      )
      VALUES (
        v_product_id,
        v_variant_id,
        'order',
        -v_qty,
        v_var_stock,
        v_var_stock - v_qty,
        'Stripe Order ' || v_order_number || ' paid',
        p_user_id
      );

      INSERT INTO public.order_items (
        order_id,
        product_id,
        variant_id,
        product_name,
        variant_name,
        sku,
        unit_price,
        quantity,
        line_total
      )
      VALUES (
        v_order_id,
        v_product_id,
        v_variant_id,
        v_prod_name,
        v_var_name,
        v_var_sku,
        v_unit_price,
        v_qty,
        v_line_total
      );
    ELSE
      IF v_prod_stock < v_qty THEN
        RAISE EXCEPTION 'Insufficient stock for %. Available: %.', v_prod_name, v_prod_stock;
      END IF;

      v_unit_price := COALESCE(v_prod_sale, v_prod_price);
      v_line_total := v_unit_price * v_qty;
      v_subtotal := v_subtotal + v_line_total;

      UPDATE public.products
      SET stock = v_prod_stock - v_qty
      WHERE id = v_product_id;

      INSERT INTO public.stock_movements (
        product_id,
        variant_id,
        movement_type,
        quantity_change,
        previous_stock,
        new_stock,
        reason,
        performed_by
      )
      VALUES (
        v_product_id,
        NULL,
        'order',
        -v_qty,
        v_prod_stock,
        v_prod_stock - v_qty,
        'Stripe Order ' || v_order_number || ' paid',
        p_user_id
      );

      INSERT INTO public.order_items (
        order_id,
        product_id,
        variant_id,
        product_name,
        variant_name,
        sku,
        unit_price,
        quantity,
        line_total
      )
      VALUES (
        v_order_id,
        v_product_id,
        NULL,
        v_prod_name,
        NULL,
        UPPER(v_prod_slug),
        v_unit_price,
        v_qty,
        v_line_total
      );
    END IF;
  END LOOP;

  IF v_subtotal >= 2000 THEN
    v_delivery_charge := 0;
  ELSIF p_delivery_zone = 'outside_dhaka' THEN
    v_delivery_charge := 120;
  ELSE
    v_delivery_charge := 60;
  END IF;

  v_total := v_subtotal + v_delivery_charge;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      delivery_charge = v_delivery_charge,
      total_amount = v_total
  WHERE id = v_order_id;

  INSERT INTO public.order_status_history (
    order_id,
    from_status,
    to_status,
    note,
    changed_by
  )
  VALUES (
    v_order_id,
    NULL,
    'confirmed',
    'Online payment confirmed via Stripe Checkout.',
    p_user_id
  );

  IF p_user_id IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE user_id = p_user_id;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'total_amount', v_total,
    'already_processed', FALSE
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_order_from_stripe_session(
  TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB
) TO service_role;