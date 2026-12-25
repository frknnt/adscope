-- Calibration of the quality sub-scores with opted-in performance reports (P13.2).
-- Server only: runs hold totals and correlations, never an account, an ad or a text.
create table public.calibration_runs (
  id uuid primary key default gen_random_uuid(),
  period text not null unique check (period ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  status text not null check (status in ('ok', 'insufficient')),
  ad_count integer not null check (ad_count >= 0),
  account_count integer not null check (account_count >= 0),
  results jsonb not null default '{}'::jsonb,
  suggested_weights jsonb,
  created_at timestamptz not null default now()
);

-- Version 1 (equal weights) lives in the code; every later version is an administrator's decision.
create table public.quality_weight_versions (
  version integer primary key check (version >= 2),
  weights jsonb not null check (weights ?& array['hook', 'readability', 'cta', 'brand']),
  -- One decision per run.
  run_id uuid not null unique references public.calibration_runs (id) on delete restrict,
  -- Plain id: the version must survive the deletion of the administrator's account.
  approved_by uuid not null,
  approved_at timestamptz not null default now()
);

alter table public.calibration_runs enable row level security;
alter table public.quality_weight_versions enable row level security;
revoke all on public.calibration_runs from anon, authenticated;
revoke all on public.quality_weight_versions from anon, authenticated;
-- No policies: client roles cannot read or write them.

-- One entry per matched ad of imports whose owner opted in. The account is only a running number, so no
-- user id, ad name or text leaves the database. Returned as one JSON value because the API caps row counts.
create function public.calibration_samples()
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with per_ad as (
    select r.user_id, r.analysis_id, i.currency,
      sum(r.spend) as spend, sum(r.impressions) as impressions, sum(r.clicks) as clicks,
      sum(r.conversions) as conversions, sum(r.revenue) as revenue
    from public.performance_rows r
    join public.performance_imports i on i.id = r.import_id
    where i.share_consent and r.analysis_id is not null
    group by r.user_id, r.analysis_id, i.currency
  ), numbered as (
    select p.*, dense_rank() over (order by p.user_id) as account,
      a.meta_risk_level, a.score_breakdown -> 'quality' -> 'items' as quality
    from per_ad p
    join public.analyses a on a.id = p.analysis_id
    where a.status = 'completed' and jsonb_typeof(a.score_breakdown -> 'quality' -> 'items') = 'array'
    limit 20000
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'account', n.account, 'currency', n.currency, 'risk', n.meta_risk_level, 'spend', n.spend,
    'impressions', n.impressions, 'clicks', n.clicks, 'conversions', n.conversions, 'revenue', n.revenue,
    'scores', (select jsonb_object_agg(q ->> 'key', q -> 'score') from jsonb_array_elements(n.quality) q where q ? 'key')
  )), '[]'::jsonb)
  from numbered n
$$;
revoke all on function public.calibration_samples() from public, anon, authenticated;
grant execute on function public.calibration_samples() to service_role;
