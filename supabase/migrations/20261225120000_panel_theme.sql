-- Panel appearance chosen in the settings (P19.4). Read by the server so the first paint already has
-- the right colours. Row access stays with the existing profile policies; only this column is granted.
alter table public.profiles
  add column panel_theme text not null default 'koyu' check (panel_theme in ('koyu', 'acik', 'sistem'));
grant update (panel_theme) on public.profiles to authenticated;
