-- Add display_order column to hero_banners for admin-controlled banner ordering
ALTER TABLE public.hero_banners
ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;
