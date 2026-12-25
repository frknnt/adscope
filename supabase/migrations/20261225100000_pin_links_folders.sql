-- Inspiration board (P13.3): links saved from the browser extension, folders and tags.
-- A saved link never carries the other advertiser's name, text or picture; the check enforces it.
alter table public.inspiration_pins
  alter column ad_archive_id drop not null,
  alter column country drop not null,
  add column source_url text check (char_length(source_url) <= 2048 and source_url ~ '^https?://'),
  add column platform text not null default 'meta' check (platform in ('meta', 'google', 'tiktok', 'other')),
  add column folder text not null default '' check (char_length(folder) <= 60),
  add column tags text[] not null default '{}' check (cardinality(tags) <= 8 and char_length(array_to_string(tags, '')) <= 240),
  add constraint inspiration_pins_one_source check ((ad_archive_id is null) <> (source_url is null)),
  add constraint inspiration_pins_link_has_no_copy check (source_url is null or (page_name = '' and title = '' and body = ''));
create unique index inspiration_pins_user_url_idx on public.inspiration_pins (user_id, source_url) where source_url is not null;

-- Only the user's own words can be changed later.
grant update (note, folder, tags) on public.inspiration_pins to authenticated;
create policy "inspiration_pins: owner can edit" on public.inspiration_pins
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
