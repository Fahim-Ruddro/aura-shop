-- ============================================================================
-- Day 6 Migration (M3): Activity Log, Dashboard KPIs & Sales Report RPCs
-- ============================================================================

-- 1. Admin Activity Log Table
CREATE TABLE IF NOT EXISTS public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  entity_label TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  old_values JSONB,
  new_values JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON public.activity_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_actor_id ON public.activity_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_entity_type ON public.activity_log(entity_type);
CREATE INDEX IF NOT EXISTS idx_activity_log_action_type ON public.activity_log(action_type);

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Only admins can read activity log" ON public.activity_log;
CREATE POLICY "Only admins can read activity log"
  ON public.activity_log
  FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Staff and above can insert activity log" ON public.activity_log;
CREATE POLICY "Staff and above can insert activity log"
  ON public.activity_log
  FOR INSERT
  WITH CHECK (public.is_staff_or_above());

-- 2. Database-computed Dashboard KPIs & Chart Series
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_metrics()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Dhaka')::DATE;
  v_week_start DATE := v_today - INTERVAL '6 days';
  v_thirty_days_start DATE := v_today - INTERVAL '29 days';
  v_todays_orders INTEGER := 0;
  v_todays_sales NUMERIC(12, 2) := 0;
  v_pending_orders INTEGER := 0;
  v_low_stock_variants INTEGER := 0;
  v_low_stock_standalone INTEGER := 0;
  v_new_customers_week INTEGER := 0;
  v_sales_last_30_days JSONB;
  v_orders_by_status JSONB;
BEGIN
  IF NOT public.is_staff_or_above() THEN
    RAISE EXCEPTION 'Forbidden: admin panel role required.';
  END IF;

  -- Today's orders & today's non-cancelled sales in Asia/Dhaka
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(
      SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END),
      0
    )
  INTO v_todays_orders, v_todays_sales
  FROM public.orders
  WHERE (created_at AT TIME ZONE 'Asia/Dhaka')::DATE = v_today;

  -- Orders waiting for confirmation
  SELECT COUNT(*)::INTEGER
  INTO v_pending_orders
  FROM public.orders
  WHERE status = 'pending';

  -- Low-stock active variants (stock <= 5)
  SELECT COUNT(*)::INTEGER
  INTO v_low_stock_variants
  FROM public.product_variants pv
  JOIN public.products p ON p.id = pv.product_id
  WHERE pv.is_active = TRUE
    AND p.status = 'active'
    AND pv.stock <= 5;

  -- Low-stock active standalone products (without variants, stock <= 5)
  SELECT COUNT(*)::INTEGER
  INTO v_low_stock_standalone
  FROM public.products p
  WHERE p.status = 'active'
    AND p.stock <= 5
    AND NOT EXISTS (
      SELECT 1 FROM public.product_variants pv
      WHERE pv.product_id = p.id AND pv.is_active = TRUE
    );

  -- New customers registered this week (last 7 days)
  SELECT COUNT(*)::INTEGER
  INTO v_new_customers_week
  FROM public.profiles
  WHERE role = 'customer'
    AND (created_at AT TIME ZONE 'Asia/Dhaka')::DATE >= v_week_start;

  -- Last 30 days daily sales (continuous 30-day series filled with 0s)
  WITH days AS (
    SELECT generate_series(v_thirty_days_start, v_today, '1 day'::INTERVAL)::DATE AS day
  ),
  daily_orders AS (
    SELECT
      (created_at AT TIME ZONE 'Asia/Dhaka')::DATE AS day,
      COUNT(*)::INTEGER AS order_count,
      COALESCE(
        SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END),
        0
      ) AS revenue
    FROM public.orders
    WHERE (created_at AT TIME ZONE 'Asia/Dhaka')::DATE >= v_thirty_days_start
    GROUP BY 1
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', TO_CHAR(d.day, 'YYYY-MM-DD'),
        'label', TO_CHAR(d.day, 'Mon DD'),
        'orders', COALESCE(o.order_count, 0),
        'sales', COALESCE(o.revenue, 0)
      )
      ORDER BY d.day ASC
    ),
    '[]'::JSONB
  )
  INTO v_sales_last_30_days
  FROM days d
  LEFT JOIN daily_orders o ON o.day = d.day;

  -- Orders count grouped by status
  WITH statuses AS (
    SELECT unnest(ARRAY[
      'pending',
      'confirmed',
      'packed',
      'shipped',
      'delivered',
      'cancelled',
      'returned'
    ]) AS status
  ),
  counts AS (
    SELECT status, COUNT(*)::INTEGER AS total
    FROM public.orders
    GROUP BY status
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'status', s.status,
        'label', INITCAP(s.status),
        'count', COALESCE(c.total, 0)
      )
    ),
    '[]'::JSONB
  )
  INTO v_orders_by_status
  FROM statuses s
  LEFT JOIN counts c ON c.status = s.status;

  RETURN jsonb_build_object(
    'todays_orders', v_todays_orders,
    'todays_sales', v_todays_sales,
    'pending_orders', v_pending_orders,
    'low_stock_items', v_low_stock_variants + v_low_stock_standalone,
    'new_customers_week', v_new_customers_week,
    'sales_last_30_days', v_sales_last_30_days,
    'orders_by_status', v_orders_by_status
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_metrics() TO authenticated;

-- 3. Database-computed Date-Range Sales Report RPC
CREATE OR REPLACE FUNCTION public.get_admin_sales_report(
  p_start_date DATE,
  p_end_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_start DATE := COALESCE(p_start_date, ((NOW() AT TIME ZONE 'Asia/Dhaka')::DATE - INTERVAL '29 days')::DATE);
  v_end DATE := COALESCE(p_end_date, (NOW() AT TIME ZONE 'Asia/Dhaka')::DATE);
  v_total_orders INTEGER := 0;
  v_valid_orders INTEGER := 0;
  v_gross_sales NUMERIC(12, 2) := 0;
  v_total_discounts NUMERIC(12, 2) := 0;
  v_delivery_collected NUMERIC(12, 2) := 0;
  v_daily_sales JSONB;
  v_top_by_quantity JSONB;
  v_top_by_revenue JSONB;
  v_sales_by_category JSONB;
BEGIN
  IF NOT public.is_manager_or_above() THEN
    RAISE EXCEPTION 'Forbidden: manager or admin role required for reports.';
  END IF;

  IF v_end < v_start THEN
    v_end := v_start;
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::INTEGER,
    COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN discount_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN delivery_charge ELSE 0 END), 0)
  INTO
    v_total_orders,
    v_valid_orders,
    v_gross_sales,
    v_total_discounts,
    v_delivery_collected
  FROM public.orders
  WHERE (created_at AT TIME ZONE 'Asia/Dhaka')::DATE BETWEEN v_start AND v_end;

  -- Daily breakdown across selected date range
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'date', TO_CHAR(day, 'YYYY-MM-DD'),
        'label', TO_CHAR(day, 'Mon DD'),
        'orders', order_count,
        'valid_orders', valid_count,
        'revenue', revenue,
        'discounts', discounts
      )
      ORDER BY day ASC
    ),
    '[]'::JSONB
  )
  INTO v_daily_sales
  FROM (
    SELECT
      (created_at AT TIME ZONE 'Asia/Dhaka')::DATE AS day,
      COUNT(*)::INTEGER AS order_count,
      COUNT(*) FILTER (WHERE status NOT IN ('cancelled', 'returned'))::INTEGER AS valid_count,
      COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN total_amount ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN status NOT IN ('cancelled', 'returned') THEN discount_amount ELSE 0 END), 0) AS discounts
    FROM public.orders
    WHERE (created_at AT TIME ZONE 'Asia/Dhaka')::DATE BETWEEN v_start AND v_end
    GROUP BY 1
  ) sub;

  -- Top 10 products by quantity sold
  SELECT COALESCE(
    jsonb_agg(row_to_json(t)),
    '[]'::JSONB
  )
  INTO v_top_by_quantity
  FROM (
    SELECT
      COALESCE(oi.product_id::TEXT, oi.product_name) AS product_key,
      oi.product_id,
      oi.product_name,
      SUM(oi.quantity)::INTEGER AS total_quantity,
      COALESCE(SUM(oi.line_total), 0) AS total_revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE (o.created_at AT TIME ZONE 'Asia/Dhaka')::DATE BETWEEN v_start AND v_end
      AND o.status NOT IN ('cancelled', 'returned')
    GROUP BY 1, 2, 3
    ORDER BY total_quantity DESC, total_revenue DESC
    LIMIT 10
  ) t;

  -- Top 10 products by revenue
  SELECT COALESCE(
    jsonb_agg(row_to_json(t)),
    '[]'::JSONB
  )
  INTO v_top_by_revenue
  FROM (
    SELECT
      COALESCE(oi.product_id::TEXT, oi.product_name) AS product_key,
      oi.product_id,
      oi.product_name,
      SUM(oi.quantity)::INTEGER AS total_quantity,
      COALESCE(SUM(oi.line_total), 0) AS total_revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE (o.created_at AT TIME ZONE 'Asia/Dhaka')::DATE BETWEEN v_start AND v_end
      AND o.status NOT IN ('cancelled', 'returned')
    GROUP BY 1, 2, 3
    ORDER BY total_revenue DESC, total_quantity DESC
    LIMIT 10
  ) t;

  -- Sales by category
  SELECT COALESCE(
    jsonb_agg(row_to_json(t)),
    '[]'::JSONB
  )
  INTO v_sales_by_category
  FROM (
    SELECT
      COALESCE(c.name, 'Uncategorized') AS category_name,
      COALESCE(SUM(oi.quantity), 0)::INTEGER AS units_sold,
      COALESCE(SUM(oi.line_total), 0) AS revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    LEFT JOIN public.products p ON p.id = oi.product_id
    LEFT JOIN public.categories c ON c.id = p.category_id
    WHERE (o.created_at AT TIME ZONE 'Asia/Dhaka')::DATE BETWEEN v_start AND v_end
      AND o.status NOT IN ('cancelled', 'returned')
    GROUP BY 1
    ORDER BY revenue DESC, units_sold DESC
  ) t;

  RETURN jsonb_build_object(
    'start_date', TO_CHAR(v_start, 'YYYY-MM-DD'),
    'end_date', TO_CHAR(v_end, 'YYYY-MM-DD'),
    'total_orders', v_total_orders,
    'valid_orders', v_valid_orders,
    'gross_sales', v_gross_sales,
    'total_discounts', v_total_discounts,
    'delivery_collected', v_delivery_collected,
    'average_order_value', CASE WHEN v_valid_orders > 0 THEN ROUND(v_gross_sales / v_valid_orders, 2) ELSE 0 END,
    'daily_sales', v_daily_sales,
    'top_by_quantity', v_top_by_quantity,
    'top_by_revenue', v_top_by_revenue,
    'sales_by_category', v_sales_by_category
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_sales_report(DATE, DATE) TO authenticated;
