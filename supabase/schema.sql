-- Oddity Cabinet: database schema
-- Run once in Supabase -> SQL Editor. Safe to read top to bottom.
-- A = collections (user's halls), B = museum_items (saved exhibits, webhook fires here),
-- plus ratings (Rarity Rating) and a public aggregate view.

-- ---------------------------------------------------------------
-- A: collections
-- ---------------------------------------------------------------
create table public.collections (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- B: museum_items
-- Item data is copied in at save time because the webhook only sends this row.
-- ---------------------------------------------------------------
create table public.museum_items (
  id            uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  user_email    text default (auth.jwt() ->> 'email'),
  type          text not null check (type in ('illusion', 'oddity')),
  source        text not null check (source in ('met', 'cma', 'wellcome', 'inat', 'wiki', 'smithsonian', 'local', 'aic')),
  external_id   text not null,
  title         text not null check (char_length(title) <= 300),
  image_url     text,
  source_url    text,
  license       text,
  creator       text,
  note          text check (char_length(note) <= 500),
  similar_items text check (char_length(similar_items) <= 2000),
  first_save_today boolean not null default false, -- set by trigger; Zapier emails only when true
  created_at    timestamptz not null default now(),
  unique (collection_id, source, external_id)
);

-- Never trust an email sent by the browser: Zapier mails this address,
-- so a forged value would let anyone use our Gmail to email strangers.
-- This trigger always overwrites it with the signed-in user's own email.
create function public.museum_items_force_owner_email()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_email := auth.jwt() ->> 'email';
  return new;
end;
$$;

create trigger museum_items_force_owner_email
  before insert or update on public.museum_items
  for each row execute function public.museum_items_force_owner_email();

-- At most one email per user per day: only the user's first save today
-- (Europe/Vilnius date) gets first_save_today = true; the Zapier Filter checks it.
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

create index museum_items_collection_idx on public.museum_items (collection_id);
create index museum_items_user_idx on public.museum_items (user_id);

-- ---------------------------------------------------------------
-- ratings (Rarity Rating 1-5)
-- ---------------------------------------------------------------
create table public.ratings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_key   text not null check (char_length(item_key) <= 200), -- "source:external_id"
  score      smallint not null check (score between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, item_key)
);

-- ---------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------
alter table public.collections  enable row level security;
alter table public.museum_items enable row level security;
alter table public.ratings      enable row level security;

-- collections: only your own
create policy "collections select own" on public.collections
  for select to authenticated using (user_id = auth.uid());
create policy "collections insert own" on public.collections
  for insert to authenticated with check (user_id = auth.uid());
create policy "collections update own" on public.collections
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "collections delete own" on public.collections
  for delete to authenticated using (user_id = auth.uid());

-- museum_items: only your own, and only into a collection you own
create policy "items select own" on public.museum_items
  for select to authenticated using (user_id = auth.uid());
create policy "items insert own" on public.museum_items
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.collections c
                where c.id = collection_id and c.user_id = auth.uid())
  );
create policy "items update own" on public.museum_items
  for update to authenticated using (user_id = auth.uid()) with check (
    user_id = auth.uid()
    and exists (select 1 from public.collections c
                where c.id = collection_id and c.user_id = auth.uid())
  );
create policy "items delete own" on public.museum_items
  for delete to authenticated using (user_id = auth.uid());

-- ratings: only your own
create policy "ratings select own" on public.ratings
  for select to authenticated using (user_id = auth.uid());
create policy "ratings insert own" on public.ratings
  for insert to authenticated with check (user_id = auth.uid());
create policy "ratings update own" on public.ratings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ratings delete own" on public.ratings
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------
-- Public rating averages (no user ids exposed)
-- The view runs with its owner's rights, so it can average everyone's
-- scores even though each user can only read their own rows.
-- ---------------------------------------------------------------
create view public.rating_stats as
  select item_key,
         round(avg(score)::numeric, 1) as avg_score,
         count(*)::int                 as votes
  from public.ratings
  group by item_key;

grant select on public.rating_stats to anon, authenticated;
