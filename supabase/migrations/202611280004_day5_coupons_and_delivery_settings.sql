-- ============================================================================
-- Day 5 Migration: Coupons, Database-Backed Delivery Settings & Customer RLS
-- ============================================================================

-- 1. Coupons table
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  max_discount_amount NUMERIC(10, 2) CHECK (max_discount_amount IS NULL OR max_discount_amount > 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  total_usage_limit INTEGER CHECK (total_usage_limit IS NULL OR total_usage_limit > 0),
  per_customer_limit INTEGER CHECK (per_customer_limit IS NULL OR per_customer_limit > 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coupon_percentage_max CHECK (
    discount_type <> 'percentage' OR discount_value <= 100
  ),
  CONSTRAINT chk_coupon_dates CHECK (
    starts_at IS NULL OR ends_at IS NULL OR ends_at >= starts_at
  )
);

CREATE INDEX IF NOT EXISTS idx_coupons_code ON public.coupons(UPPER(code));
CREATE INDEX IF NOT EXISTS idx_coupons_active ON public.coupons(is_active);

DROP TRIGGER IF EXISTS trg_coupons_updated_at ON public.coupons;
CREATE TRIGGER trg_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Managers and admins can manage coupons" ON public.coupons;
CREATE POLICY "Managers and admins can manage coupons"
  ON public.coupons
  FOR ALL
  USING (public.is_manager_or_above())
  WITH CHECK (public.is_manager_or_above());

-- 2. Singleton Delivery Settings table (admin-managed, read by checkout)
CREATE TABLE IF NOT EXISTS public.delivery_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  inside_dhaka_fee NUMERIC(10, 2) NOT NULL DEFAULT 60 CHECK (inside_dhaka_fee >= 0),
  outside_dhaka_fee NUMERIC(10, 2) NOT NULL DEFAULT 120 CHECK (outside_dhaka_fee >= 0),
  free_delivery_threshold NUMERIC(10, 2) NOT NULL DEFAULT 2000 CHECK (free_delivery_threshold >= 0),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.delivery_settings (id, inside_dhaka_fee, outside_dhaka_fee, free_delivery_threshold)
VALUES (1, 60, 120, 2000)
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_delivery_settings_updated_at ON public.delivery_settings;
CREATE TRIGGER trg_delivery_settings_updated_at
  BEFORE UPDATE ON public.delivery_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.delivery_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read delivery settings" ON public.delivery_settings;
CREATE POLICY "Anyone can read delivery settings"
  ON public.delivery_settings
  FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Only admins can update delivery settings" ON public.delivery_settings;
CREATE POLICY "Only admins can update delivery settings"
  ON public.delivery_settings
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Allow managers and admins to view customer saved addresses on Customer Detail
DROP POLICY IF EXISTS "Managers and admins can view customer addresses" ON public.addresses;
CREATE POLICY "Managers and admins can view customer addresses"
  ON public.addresses
  FOR SELECT
  USING (public.is_manager_or_above());

-- 4. Server-side coupon preview & validation RPC for checkout
CREATE OR REPLACE FUNCTION public.validate_coupon_for_checkout(
  p_code TEXT,
  p_subtotal NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_clean_code TEXT;
  v_coupon public.coupons%ROWTYPE;
  v_customer_uses INTEGER := 0;
  v_discount NUMERIC(10, 2) := 0;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'Please sign in to apply a coupon.');
  END IF;

  v_clean_code := UPPER(TRIM(COALESCE(p_code, '')));
  IF v_clean_code = '' THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'Please enter a coupon code.');
  END IF;

  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE UPPER(code) = v_clean_code;

  IF NOT FOUND OR NOT v_coupon.is_active THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'Invalid or inactive coupon code.');
  END IF;

  IF v_coupon.starts_at IS NOT NULL AND NOW() < v_coupon.starts_at THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'This coupon is not active yet.');
  END IF;

  IF v_coupon.ends_at IS NOT NULL AND NOW() > v_coupon.ends_at THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'This coupon has expired.');
  END IF;

  IF COALESCE(p_subtotal, 0) < v_coupon.min_order_amount THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'error', 'Minimum order of ৳' || ROUND(v_coupon.min_order_amount)::TEXT || ' required for this coupon.'
    );
  END IF;

  IF v_coupon.total_usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.total_usage_limit THEN
    RETURN jsonb_build_object('valid', FALSE, 'error', 'This coupon has reached its total usage limit.');
  END IF;

  IF v_coupon.per_customer_limit IS NOT NULL THEN
    SELECT COUNT(*) INTO v_customer_uses
    FROM public.orders
    WHERE customer_id = v_user_id
      AND UPPER(COALESCE(coupon_code, '')) = v_clean_code
      AND status NOT IN ('cancelled', 'returned');

    IF v_customer_uses >= v_coupon.per_customer_limit THEN
      RETURN jsonb_build_object(
        'valid', FALSE,
        'error', 'You have already reached the usage limit for this coupon.'
      );
    END IF;
  END IF;

  IF v_coupon.discount_type = 'percentage' THEN
    v_discount := ROUND((p_subtotal * v_coupon.discount_value) / 100.0, 2);
    IF v_coupon.max_discount_amount IS NOT NULL AND v_discount > v_coupon.max_discount_amount THEN
      v_discount := v_coupon.max_discount_amount;
    END IF;
  ELSE
    v_discount := v_coupon.discount_value;
  END IF;

  IF v_discount > p_subtotal THEN
    v_discount := p_subtotal;
  END IF;

  RETURN jsonb_build_object(
    'valid', TRUE,
    'code', v_coupon.code,
    'discount_type', v_coupon.discount_type,
    'discount_value', v_coupon.discount_value,
    'discount_amount', v_discount
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_coupon_for_checkout(TEXT, NUMERIC) TO authenticated;

-- 5. Update place_customer_order to enforce coupon rules and read delivery_settings from DB
DROP FUNCTION IF EXISTS public.place_customer_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.place_customer_order(
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_phone TEXT,
  p_shipping_address TEXT,
  p_delivery_zone TEXT,
  p_payment_method TEXT,
  p_customer_note TEXT,
  p_items JSONB,
  p_coupon_code TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_is_blocked BOOLEAN;
  v_order_id UUID;
  v_order_number TEXT;
  v_item JSONB;
  v_product_id UUID;
  v_variant_id UUID;
  v_qty INTEGER;
  v_prod_name TEXT;
  v_prod_slug TEXT;
  v_prod_status TEXT;
  v_prod_price NUMERIC(10, 2);
  v_prod_sale NUMERIC(10, 2);
  v_prod_stock INTEGER;
  v_var_name TEXT;
  v_var_sku TEXT;
  v_var_price NUMERIC(10, 2);
  v_var_sale NUMERIC(10, 2);
  v_var_stock INTEGER;
  v_var_active BOOLEAN;
  v_unit_price NUMERIC(10, 2);
  v_line_total NUMERIC(10, 2);
  v_subtotal NUMERIC(10, 2) := 0;
  v_discount_amount NUMERIC(10, 2) := 0;
  v_applied_coupon_code TEXT := NULL;
  v_clean_coupon TEXT;
  v_coupon public.coupons%ROWTYPE;
  v_customer_uses INTEGER := 0;
  v_inside_fee NUMERIC(10, 2) := 60;
  v_outside_fee NUMERIC(10, 2) := 120;
  v_free_threshold NUMERIC(10, 2) := 2000;
  v_net_subtotal NUMERIC(10, 2);
  v_delivery_charge NUMERIC(10, 2);
  v_total_amount NUMERIC(10, 2);
  v_variant_count INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in before placing an order.';
  END IF;

  SELECT is_blocked INTO v_is_blocked
  FROM public.profiles
  WHERE id = v_user_id;

  IF COALESCE(v_is_blocked, FALSE) THEN
    RAISE EXCEPTION 'Your account has been suspended. Please contact Aura Shop support.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Your cart is empty.';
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
    delivery_zone,
    payment_method,
    payment_status,
    status,
    subtotal,
    discount_amount,
    delivery_charge,
    total_amount,
    customer_note
  )
  VALUES (
    v_order_number,
    v_user_id,
    TRIM(p_customer_name),
    TRIM(p_customer_email),
    TRIM(p_customer_phone),
    TRIM(p_shipping_address),
    p_delivery_zone,
    p_payment_method,
    'unpaid',
    'pending',
    0,
    0,
    0,
    0,
    TRIM(COALESCE(p_customer_note, ''))
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_variant_id := NULLIF(v_item->>'variant_id', '')::UUID;
    v_qty := (v_item->>'quantity')::INTEGER;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be at least 1.';
    END IF;

    SELECT name, slug, status, price, sale_price, stock
    INTO v_prod_name, v_prod_slug, v_prod_status, v_prod_price, v_prod_sale, v_prod_stock
    FROM public.products
    WHERE id = v_product_id
    FOR UPDATE;

    IF NOT FOUND OR v_prod_status <> 'active' THEN
      RAISE EXCEPTION 'One or more products in your cart are no longer available.';
    END IF;

    IF v_variant_id IS NOT NULL THEN
      SELECT name, sku, price, sale_price, stock, is_active
      INTO v_var_name, v_var_sku, v_var_price, v_var_sale, v_var_stock, v_var_active
      FROM public.product_variants
      WHERE id = v_variant_id AND product_id = v_product_id
      FOR UPDATE;

      IF NOT FOUND OR NOT v_var_active THEN
        RAISE EXCEPTION 'Selected size variant for % is unavailable.', v_prod_name;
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
        'Order ' || v_order_number || ' placed',
        v_user_id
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
      SELECT COUNT(*) INTO v_variant_count
      FROM public.product_variants
      WHERE product_id = v_product_id AND is_active = TRUE;

      IF v_variant_count > 0 THEN
        RAISE EXCEPTION 'Please choose a size option for %.', v_prod_name;
      END IF;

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
        'Order ' || v_order_number || ' placed',
        v_user_id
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

  -- Server-side coupon validation & calculation inside transaction
  v_clean_coupon := UPPER(TRIM(COALESCE(p_coupon_code, '')));
  IF v_clean_coupon <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = v_clean_coupon
    FOR UPDATE;

    IF NOT FOUND OR NOT v_coupon.is_active THEN
      RAISE EXCEPTION 'Coupon "%" is invalid or no longer active.', v_clean_coupon;
    END IF;

    IF v_coupon.starts_at IS NOT NULL AND NOW() < v_coupon.starts_at THEN
      RAISE EXCEPTION 'Coupon "%" is not active yet.', v_clean_coupon;
    END IF;

    IF v_coupon.ends_at IS NOT NULL AND NOW() > v_coupon.ends_at THEN
      RAISE EXCEPTION 'Coupon "%" has expired.', v_clean_coupon;
    END IF;

    IF v_subtotal < v_coupon.min_order_amount THEN
      RAISE EXCEPTION 'Minimum order of ৳% is required for coupon "%".', ROUND(v_coupon.min_order_amount), v_clean_coupon;
    END IF;

    IF v_coupon.total_usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.total_usage_limit THEN
      RAISE EXCEPTION 'Coupon "%" has reached its total usage limit.', v_clean_coupon;
    END IF;

    IF v_coupon.per_customer_limit IS NOT NULL THEN
      SELECT COUNT(*) INTO v_customer_uses
      FROM public.orders
      WHERE customer_id = v_user_id
        AND UPPER(COALESCE(coupon_code, '')) = v_clean_coupon
        AND status NOT IN ('cancelled', 'returned');

      IF v_customer_uses >= v_coupon.per_customer_limit THEN
        RAISE EXCEPTION 'You have already reached your usage limit for coupon "%".', v_clean_coupon;
      END IF;
    END IF;

    IF v_coupon.discount_type = 'percentage' THEN
      v_discount_amount := ROUND((v_subtotal * v_coupon.discount_value) / 100.0, 2);
      IF v_coupon.max_discount_amount IS NOT NULL AND v_discount_amount > v_coupon.max_discount_amount THEN
        v_discount_amount := v_coupon.max_discount_amount;
      END IF;
    ELSE
      v_discount_amount := v_coupon.discount_value;
    END IF;

    IF v_discount_amount > v_subtotal THEN
      v_discount_amount := v_subtotal;
    END IF;

    v_applied_coupon_code := v_coupon.code;

    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = v_coupon.id;
  END IF;

  -- Read delivery fees from database settings
  SELECT inside_dhaka_fee, outside_dhaka_fee, free_delivery_threshold
  INTO v_inside_fee, v_outside_fee, v_free_threshold
  FROM public.delivery_settings
  WHERE id = 1;

  v_inside_fee := COALESCE(v_inside_fee, 60);
  v_outside_fee := COALESCE(v_outside_fee, 120);
  v_free_threshold := COALESCE(v_free_threshold, 2000);

  v_net_subtotal := GREATEST(v_subtotal - v_discount_amount, 0);

  IF v_net_subtotal >= v_free_threshold THEN
    v_delivery_charge := 0;
  ELSIF p_delivery_zone = 'outside_dhaka' THEN
    v_delivery_charge := v_outside_fee;
  ELSE
    v_delivery_charge := v_inside_fee;
  END IF;

  v_total_amount := v_net_subtotal + v_delivery_charge;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      discount_amount = v_discount_amount,
      coupon_code = v_applied_coupon_code,
      delivery_charge = v_delivery_charge,
      total_amount = v_total_amount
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
    'pending',
    CASE
      WHEN v_applied_coupon_code IS NOT NULL
      THEN 'Order placed by customer with coupon ' || v_applied_coupon_code || '.'
      ELSE 'Order placed by customer.'
    END,
    v_user_id
  );

  RETURN v_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_customer_order(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT
) TO authenticated;
