-- Oddity Cabinet: allow saving exhibits from the newer sources.
-- Run once in Supabase -> SQL Editor (after schema.sql).
-- The first schema only knew 'met', 'aic', ... ; the catalog now also shows
-- Cleveland Museum of Art ('cma') and Wellcome Collection ('wellcome').
-- 'aic' stays allowed so any older rows remain valid.

alter table public.museum_items
  drop constraint if exists museum_items_source_check;

alter table public.museum_items
  add constraint museum_items_source_check
  check (source in ('met', 'cma', 'wellcome', 'inat', 'wiki', 'smithsonian', 'local', 'aic'));
