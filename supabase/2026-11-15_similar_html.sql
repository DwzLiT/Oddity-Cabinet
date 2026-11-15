-- Oddity Cabinet: pictures of the similar exhibits in the Zapier email
-- Run once in Supabase -> SQL Editor.
--
-- similar_cards: up to 5 similar exhibits as JSON, sent by the browser at save time:
--   [{ "title": "...", "url": "https://...", "image": "https://..." }, ...]
-- similar_html:  a ready HTML table (picture + linked title) for the Gmail body.
--   ALWAYS built here by a trigger, never taken from the browser: the trigger
--   escapes the titles and keeps only plain https:// addresses, so nobody can
--   slip their own HTML or a javascript: link into an email.
-- similar_items (plain text) stays as it was.

alter table public.museum_items
  add column similar_cards jsonb check (
    case
      when similar_cards is null then true
      when jsonb_typeof(similar_cards) <> 'array' then false
      else jsonb_array_length(similar_cards) <= 5 and octet_length(similar_cards::text) <= 8000
    end
  ),
  add column similar_html text;

-- & < > " ' -> HTML entities, so text is shown as text and never read as HTML.
create function public.html_escape(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(replace(replace(t,
    '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
$$;

create function public.museum_items_build_similar_html()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  card     jsonb;
  link     text;
  pic      text;
  label    text;
  pic_cell text;
  html_rows text := '';
  safe_url constant text := '^https://[^[:space:]"''<>]+$';
begin
  new.similar_html := null; -- whatever the browser sent is thrown away

  if new.similar_cards is null or jsonb_typeof(new.similar_cards) <> 'array' then
    return new;
  end if;

  for card in select value from jsonb_array_elements(new.similar_cards) limit 5 loop
    continue when jsonb_typeof(card) <> 'object';

    link := card ->> 'url';
    continue when link is null or link !~ safe_url or length(link) > 500;

    label := left(coalesce(nullif(btrim(card ->> 'title'), ''), 'Be pavadinimo'), 150);

    pic := card ->> 'image';
    if pic is not null and (pic !~ safe_url or length(pic) > 500) then
      pic := null;
    end if;

    pic_cell := case when pic is null then '' else
      '<a href="' || public.html_escape(link) || '"><img src="' || public.html_escape(pic)
      || '" width="96" alt="" style="display:block;width:96px;height:auto;border:0;border-radius:6px"></a>'
    end;

    html_rows := html_rows
      || '<tr><td style="width:96px;padding:8px 12px 8px 0;vertical-align:top">' || pic_cell || '</td>'
      || '<td style="padding:8px 0;vertical-align:top;font-family:Georgia,serif;font-size:15px;line-height:1.4">'
      || '<a href="' || public.html_escape(link) || '" style="color:#7a5a1e">'
      || public.html_escape(label) || '</a></td></tr>';
  end loop;

  if html_rows <> '' then
    new.similar_html := '<table role="presentation" cellpadding="0" cellspacing="0" border="0">'
      || html_rows || '</table>';
  end if;
  return new;
end;
$$;

create trigger museum_items_build_similar_html
  before insert or update on public.museum_items
  for each row execute function public.museum_items_build_similar_html();
