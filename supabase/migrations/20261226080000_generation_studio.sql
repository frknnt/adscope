-- Üretimlerim gallery, background generation, provider cost records with a monthly limit, and saved
-- brand reference photos. Users never write costs, jobs or file paths; the server does.

-- 1) Gallery: the owner may name, star and file a generation. Everything else stays read-only.
alter table public.generations
  add column title text check (char_length(title) between 1 and 80),
  add column favorite boolean not null default false,
  add column folder text check (char_length(folder) between 1 and 40);
grant update (title, favorite, folder) on public.generations to authenticated;
create policy "generations: owner can update" on public.generations
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 2) Background generation on the existing queue -------------------------------------------------
alter table public.jobs drop constraint if exists jobs_kind_check;
alter table public.jobs add constraint jobs_kind_check check (kind in ('webhook_delivery', 'genai'));
alter table public.jobs
  -- Credits the job will charge when it succeeds; open jobs hold them back so parallel starts cannot
  -- promise the same credits twice.
  add column credit_cost integer not null default 0 check (credit_cost between 0 and 20),
  -- Set once, right before the paid provider call. A job that has it is never sent again.
  add column dispatched_at timestamptz;
create index jobs_open_genai_idx on public.jobs (user_id) where kind = 'genai' and status in ('queued', 'running');

-- Generation jobs run for minutes and need a longer lock, so the short worker leaves them alone.
create or replace function public.claim_jobs(p_limit integer, p_lock_seconds integer)
returns setof public.jobs
language sql security invoker set search_path = '' as $$
  update public.jobs j set status = 'running', attempts = j.attempts + 1, locked_until = now() + make_interval(secs => p_lock_seconds)
  where j.id in (
    select id from public.jobs
    where kind <> 'genai' and ((status = 'queued' and run_after <= now()) or (status = 'running' and locked_until < now()))
    order by run_after
    limit p_limit
    for update skip locked
  )
  returning j.*;
$$;

create function public.claim_genai_jobs(p_limit integer, p_lock_seconds integer, p_job_id uuid default null)
returns setof public.jobs
language sql security invoker set search_path = '' as $$
  update public.jobs j set status = 'running', attempts = j.attempts + 1, locked_until = now() + make_interval(secs => p_lock_seconds)
  where j.id in (
    select id from public.jobs
    where kind = 'genai' and (p_job_id is null or id = p_job_id)
      and ((status = 'queued' and run_after <= now()) or (status = 'running' and locked_until < now()))
    order by run_after
    limit p_limit
    for update skip locked
  )
  returning j.*;
$$;
revoke all on function public.claim_genai_jobs(integer, integer, uuid) from public, anon, authenticated;
grant execute on function public.claim_genai_jobs(integer, integer, uuid) to service_role;

-- 3) Provider cost records and the monthly limit ---------------------------------------------------
create table public.provider_spend (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  job_id uuid unique references public.jobs (id) on delete set null,
  provider text not null check (provider in ('gemini', 'photoroom')),
  op text not null check (char_length(op) between 1 and 40),
  model text check (char_length(model) <= 60),
  -- Our estimate from the provider's list price, not an invoice.
  usd numeric(10, 4) not null check (usd >= 0),
  credits integer not null default 0 check (credits >= 0),
  -- reserved: job open; uncertain: sent but no answer, so it may have been billed; released: not billed.
  status text not null check (status in ('reserved', 'spent', 'uncertain', 'released')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index provider_spend_created_idx on public.provider_spend (created_at);
create index provider_spend_user_id_idx on public.provider_spend (user_id);
alter table public.provider_spend enable row level security;
revoke all on public.provider_spend from anon, authenticated;

create table public.provider_budget (
  id boolean primary key default true check (id),
  monthly_limit_usd numeric(10, 2) check (monthly_limit_usd >= 0),
  updated_at timestamptz not null default now()
);
insert into public.provider_budget (id) values (true);
alter table public.provider_budget enable row level security;
revoke all on public.provider_budget from anon, authenticated;
-- No policies on either table: only the server and the admin pages use them.

-- True when this much more spending still fits this month's limit (Europe/Istanbul month). Open jobs
-- count with their estimate. The caller holds the budget lock when it inserts right after.
create function public.provider_budget_allows(p_usd numeric)
returns boolean
language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select b.monthly_limit_usd is null or p_usd + coalesce((
      select sum(s.usd) from public.provider_spend s
      where s.status <> 'released'
        and s.created_at >= date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul'
    ), 0) <= b.monthly_limit_usd
    from public.provider_budget b where b.id
  ), true);
$$;
revoke all on function public.provider_budget_allows(numeric) from public, anon, authenticated;
grant execute on function public.provider_budget_allows(numeric) to service_role;

-- Queues one generation: same request id = same job. Checks credits (minus those held by open jobs),
-- the number of open jobs and the monthly limit, and reserves the estimate, all in one transaction.
create function public.enqueue_genai_job(
  p_user_id uuid,
  p_request_id uuid,
  p_op text,
  p_model text,
  p_credit_cost integer,
  p_usd numeric,
  p_payload jsonb
)
returns table (job_id uuid, status text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_key text := 'genai:' || p_user_id::text || ':' || p_request_id::text;
  v_open integer;
  v_held integer;
  v_balance integer;
begin
  -- Same first lock as record_generation: the owner's profile.
  perform 1 from public.profiles p where p.id = p_user_id for update;
  if not found then
    return query select null::uuid, 'error'::text;
    return;
  end if;

  select j.id into v_id from public.jobs j where j.dedupe_key = v_key;
  if found then
    return query select v_id, 'exists'::text;
    return;
  end if;
  if exists (select 1 from public.generations g where g.user_id = p_user_id and g.client_request_id = p_request_id) then
    return query select null::uuid, 'exists'::text;
    return;
  end if;

  select count(*), coalesce(sum(j.credit_cost), 0) into v_open, v_held
  from public.jobs j where j.user_id = p_user_id and j.kind = 'genai' and j.status in ('queued', 'running');
  if v_open >= 5 then
    return query select null::uuid, 'too_many'::text;
    return;
  end if;
  select coalesce(sum(l.delta), 0) into v_balance from public.credit_ledger l where l.user_id = p_user_id;
  if v_balance - v_held < p_credit_cost then
    return query select null::uuid, 'insufficient_credits'::text;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('provider_budget', 0));
  if not public.provider_budget_allows(p_usd) then
    return query select null::uuid, 'budget'::text;
    return;
  end if;

  insert into public.jobs (user_id, kind, payload, dedupe_key, max_attempts, credit_cost)
  values (p_user_id, 'genai', p_payload, v_key, 3, p_credit_cost)
  returning id into v_id;
  insert into public.provider_spend (user_id, job_id, provider, op, model, usd, credits, status)
  values (p_user_id, v_id, 'gemini', p_op, p_model, p_usd, p_credit_cost, 'reserved');
  return query select v_id, 'created'::text;
end;
$$;
revoke all on function public.enqueue_genai_job(uuid, uuid, text, text, integer, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.enqueue_genai_job(uuid, uuid, text, text, integer, numeric, jsonb) to service_role;

-- record_generation: other paid work may not spend the credits an open generation job holds. The job's
-- own delivery (same request id) is not blocked by itself.
create or replace function public.record_generation(
  p_user_id uuid,
  p_client_request_id uuid,
  p_kind text,
  p_credit_cost integer,
  p_brand_id uuid,
  p_platform text,
  p_output jsonb
)
returns table (generation_id uuid, status text)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_balance integer;
  v_held integer;
begin
  if p_credit_cost < 0 or p_credit_cost > 20 then
    raise exception 'invalid_cost' using errcode = '22023';
  end if;
  perform 1 from public.profiles p where p.id = p_user_id for update;

  select g.id into v_id from public.generations g
  where g.user_id = p_user_id and g.client_request_id = p_client_request_id;
  if found then
    return query select v_id, 'exists'::text;
    return;
  end if;

  if p_brand_id is not null and not exists (
    select 1 from public.brands b where b.id = p_brand_id and b.user_id = p_user_id
  ) then
    return query select null::uuid, 'brand_not_found'::text;
    return;
  end if;

  if p_credit_cost > 0 then
    select coalesce(sum(l.delta), 0) into v_balance from public.credit_ledger l where l.user_id = p_user_id;
    select coalesce(sum(j.credit_cost), 0) into v_held from public.jobs j
    where j.user_id = p_user_id and j.kind = 'genai' and j.status in ('queued', 'running')
      and not exists (
        select 1 from public.jobs own
        where own.dedupe_key = 'genai:' || p_user_id::text || ':' || p_client_request_id::text
      );
    if v_balance - v_held < p_credit_cost then
      return query select null::uuid, 'insufficient_credits'::text;
      return;
    end if;
  end if;

  insert into public.generations (user_id, client_request_id, kind, brand_id, platform, credit_cost, output)
  values (p_user_id, p_client_request_id, p_kind, p_brand_id, p_platform, p_credit_cost, p_output)
  returning id into v_id;

  if p_credit_cost > 0 then
    insert into public.credit_ledger (user_id, delta, reason, idempotency_key, generation_id)
    values (p_user_id, -p_credit_cost, 'generation', 'generation:' || v_id::text, v_id);
  end if;

  return query select v_id, 'created'::text;
end;
$$;

-- 4) Saved reference photos of a brand -------------------------------------------------------------
create table public.brand_references (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  brand_id uuid not null references public.brands (id) on delete cascade,
  role text not null check (role in ('urun', 'kisi', 'stil', 'sahne')),
  name text not null check (char_length(name) between 2 and 60),
  storage_path text not null check (char_length(storage_path) <= 300),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  -- The account holder's statement that the adult in the photo agreed to be used in ads.
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  check (role <> 'kisi' or consent_at is not null)
);
create index brand_references_user_id_idx on public.brand_references (user_id);
create index brand_references_brand_id_idx on public.brand_references (brand_id, created_at desc);
alter table public.brand_references enable row level security;
revoke all on public.brand_references from anon, authenticated;
grant select, delete on public.brand_references to authenticated;
create policy "brand_references: owner can read" on public.brand_references
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "brand_references: owner can delete" on public.brand_references
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The server stores the file first and then the row; at most 20 per brand, also when two saves race.
create function public.add_brand_reference(
  p_user_id uuid, p_brand_id uuid, p_role text, p_name text, p_storage_path text, p_mime text, p_consent boolean
)
returns table (reference_id uuid, status text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  perform 1 from public.brands b where b.id = p_brand_id and b.user_id = p_user_id for update;
  if not found then
    return query select null::uuid, 'brand_not_found'::text;
    return;
  end if;
  if (select count(*) from public.brand_references r where r.brand_id = p_brand_id) >= 20 then
    return query select null::uuid, 'limit'::text;
    return;
  end if;
  insert into public.brand_references (user_id, brand_id, role, name, storage_path, mime, consent_at)
  values (p_user_id, p_brand_id, p_role, p_name, p_storage_path, p_mime, case when p_consent then now() end)
  returning id into v_id;
  return query select v_id, 'created'::text;
end;
$$;
revoke all on function public.add_brand_reference(uuid, uuid, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.add_brand_reference(uuid, uuid, text, text, text, text, boolean) to service_role;
