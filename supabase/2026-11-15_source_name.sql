-- Oddity Cabinet: readable source name for the Zapier email (Notion Nr. 43)
-- Run once in Supabase -> SQL Editor.
--
-- museum_items.source holds a short code ("inat", "cma"…); the email showed
-- "Šaltinis: inat". source_name is a GENERATED column: Postgres fills it from
-- source on every insert/update, so the browser can neither set nor fake it,
-- and old rows get it at once. The webhook sends it with the rest of the row.
-- Keep the names in sync with SOURCE_NAME in src/pages/MyMuseum.jsx.

alter table public.museum_items
  add column source_name text generated always as (
    case source
      when 'met'         then 'The Met'
      when 'cma'         then 'Cleveland Museum of Art'
      when 'wellcome'    then 'Wellcome Collection'
      when 'inat'        then 'iNaturalist'
      when 'wiki'        then 'Wikipedia'
      when 'smithsonian' then 'Smithsonian'
      when 'aic'         then 'Art Institute of Chicago'
      when 'local'       then 'Oddity Cabinet'
      else source
    end
  ) stored;
