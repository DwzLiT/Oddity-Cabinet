-- Oddity Cabinet: "at most one email per user per day"
-- Run once in Supabase -> SQL Editor.
--
-- Every new museum_items row gets first_save_today = true only if it is the
-- user's first saved exhibit today (Europe/Vilnius date). The Zapier Filter
-- lets the webhook through only when this is true, so a user gets at most
-- one "similar exhibits" email per day.
-- The browser cannot fake it: the trigger always overwrites the value.

alter table public.museum_items
  add column first_save_today boolean not null default false;

create function public.museum_items_mark_first_save_today()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.first_save_today := not exists (
    select 1
    from public.museum_items m
    where m.user_id = new.user_id
      and (m.created_at at time zone 'Europe/Vilnius')::date
          = (now() at time zone 'Europe/Vilnius')::date
  );
  return new;
end;
$$;

create trigger museum_items_mark_first_save_today
  before insert on public.museum_items
  for each row execute function public.museum_items_mark_first_save_today();
