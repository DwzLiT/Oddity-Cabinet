-- Oddity Cabinet: email links of the similar exhibits lead to OUR exhibit pages
-- Run once in Supabase -> SQL Editor (after 2026-11-15_similar_html.sql).
--
-- The browser now sends links to our own pages (/eksponatas/...). While testing they
-- start with http://localhost, so the trigger accepts those too; everything else must
-- still be https://. Pictures stay https:// only. Only the function changes: the
-- trigger already points to it.

create or replace function public.museum_items_build_similar_html()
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
  -- Links lead to our own exhibit pages: https, or http://localhost while testing.
  safe_link constant text := '^(https://|http://localhost(:[0-9]+)?/)[^[:space:]"''<>]+$';
begin
  new.similar_html := null; -- whatever the browser sent is thrown away

  if new.similar_cards is null or jsonb_typeof(new.similar_cards) <> 'array' then
    return new;
  end if;

  for card in select value from jsonb_array_elements(new.similar_cards) limit 5 loop
    continue when jsonb_typeof(card) <> 'object';

    link := card ->> 'url';
    continue when link is null or link !~ safe_link or length(link) > 500;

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
