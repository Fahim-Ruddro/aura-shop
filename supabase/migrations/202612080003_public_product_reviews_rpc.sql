-- ============================================================================
-- Expose product reviews with reviewer display name safely to anon & customers
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_product_reviews_with_author(
  p_product_id UUID
)
RETURNS TABLE (
  id UUID,
  product_id UUID,
  user_id UUID,
  rating INTEGER,
  title TEXT,
  comment TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  author_full_name TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.id,
    r.product_id,
    r.user_id,
    r.rating,
    r.title,
    r.comment,
    r.created_at,
    r.updated_at,
    COALESCE(NULLIF(p.full_name, ''), 'Verified Customer') AS author_full_name
  FROM public.product_reviews r
  LEFT JOIN public.profiles p ON p.id = r.user_id
  WHERE r.product_id = p_product_id
  ORDER BY r.created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_product_reviews_with_author(UUID)
  TO anon, authenticated, service_role;