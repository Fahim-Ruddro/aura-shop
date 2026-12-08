-- ============================================================================
-- Stretch Feature: Storefront Home Page Banner Management
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.home_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  badge_text TEXT NOT NULL DEFAULT '100% Authentic Bangladesh Origin',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT 'Shop All Products',
  cta_href TEXT NOT NULL DEFAULT '/search',
  secondary_cta_label TEXT NOT NULL DEFAULT '',
  secondary_cta_href TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_home_banners_active_order
  ON public.home_banners(is_active, display_order ASC, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_home_banners_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_home_banners_updated_at ON public.home_banners;
CREATE TRIGGER trg_home_banners_updated_at
  BEFORE UPDATE ON public.home_banners
  FOR EACH ROW
  EXECUTE FUNCTION public.set_home_banners_updated_at();

ALTER TABLE public.home_banners ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read active home banners" ON public.home_banners;
CREATE POLICY "Anyone can read active home banners"
  ON public.home_banners
  FOR SELECT
  USING (is_active = TRUE OR public.is_manager_or_above());

DROP POLICY IF EXISTS "Managers and admins can insert home banners" ON public.home_banners;
CREATE POLICY "Managers and admins can insert home banners"
  ON public.home_banners
  FOR INSERT
  WITH CHECK (public.is_manager_or_above());

DROP POLICY IF EXISTS "Managers and admins can update home banners" ON public.home_banners;
CREATE POLICY "Managers and admins can update home banners"
  ON public.home_banners
  FOR UPDATE
  USING (public.is_manager_or_above())
  WITH CHECK (public.is_manager_or_above());

DROP POLICY IF EXISTS "Managers and admins can delete home banners" ON public.home_banners;
CREATE POLICY "Managers and admins can delete home banners"
  ON public.home_banners
  FOR DELETE
  USING (public.is_manager_or_above());

-- Seed default storefront hero & promo banners if none exist
INSERT INTO public.home_banners (
  badge_text,
  title,
  subtitle,
  cta_label,
  cta_href,
  secondary_cta_label,
  secondary_cta_href,
  display_order,
  is_active
)
SELECT
  '100% Authentic Bangladesh Origin',
  'Pure Organic Pantry Staples, Delivered Across Bangladesh.',
  'Sundarbans raw honey, wood-pressed mustard oil, aromatic Chinigura rice, and pure spices—sourced directly from trusted growers in BDT (৳). Free delivery on orders over ৳2,000.',
  'Shop All Products',
  '/search',
  'Filter & Search Catalog',
  '/search?inStock=true',
  1,
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.home_banners);