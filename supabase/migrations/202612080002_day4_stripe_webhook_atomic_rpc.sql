-- ============================================================================
-- Day 4 Hardening: Atomic, Row-Locked, Idempotent Stripe Completion RPC
-- ============================================================================

CREATE OR REPLACE FUNCTION public.complete_stripe_checkout_order(
  p_order_id UUID,
  p_stripe_session_id TEXT,
  p_note TEXT DEFAULT 'Online payment confirmed via Stripe Checkout.'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_existing_by_session public.orders%ROWTYPE;
  v_next_status TEXT;
BEGIN
  IF p_stripe_session_id IS NULL OR TRIM(p_stripe_session_id) = '' THEN
    RAISE EXCEPTION 'Stripe session ID is required.';
  END IF;

  -- Idempotency check by unique Stripe session ID
  SELECT * INTO v_existing_by_session
  FROM public.orders
  WHERE stripe_session_id = p_stripe_session_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'order_id', v_existing_by_session.id,
      'order_number', v_existing_by_session.order_number,
      'already_processed', TRUE
    );
  END IF;

  -- Row-level lock prevents concurrent webhook/redirect race conditions
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found.', p_order_id;
  END IF;

  IF v_order.payment_status = 'paid' THEN
    RETURN jsonb_build_object(
      'order_id', v_order.id,
      'order_number', v_order.order_number,
      'already_processed', TRUE
    );
  END IF;

  v_next_status := CASE
    WHEN v_order.status = 'pending' THEN 'confirmed'
    ELSE v_order.status
  END;

  UPDATE public.orders
  SET
    payment_status = 'paid',
    stripe_session_id = p_stripe_session_id,
    status = v_next_status,
    updated_at = NOW()
  WHERE id = v_order.id;

  IF v_order.status = 'pending' THEN
    INSERT INTO public.order_status_history (
      order_id,
      from_status,
      to_status,
      note
    )
    VALUES (
      v_order.id,
      'pending',
      'confirmed',
      COALESCE(
        NULLIF(TRIM(p_note), ''),
        'Online payment confirmed via Stripe Checkout.'
      )
    );
  END IF;

  -- Clear the customer's server-side cart in the same transaction
  IF v_order.customer_id IS NOT NULL THEN
    DELETE FROM public.cart_items
    WHERE user_id = v_order.customer_id;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'already_processed', FALSE
  );
END;
$$;

-- Restrict execution strictly to service_role (never callable directly by browser clients)
REVOKE ALL ON FUNCTION public.complete_stripe_checkout_order(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_stripe_checkout_order(UUID, TEXT, TEXT) TO service_role;
