-- ============================================================================
-- Migration 202612080001: Trigram GIN Index for Storefront Substring Search
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_products_search_trgm
  ON public.products
  USING GIN ((name || ' ' || short_description || ' ' || full_description) gin_trgm_ops);
