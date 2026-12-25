-- Rules every table must follow, and who may do what with generations, jobs, costs and references.
-- Any failed check raises an error and stops the run. Nothing is kept: the file ends with a rollback.
begin;

create schema t;
grant usage on schema t to anon, authenticated, service_role;
create function t.ok(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FAILED: %', p_what; end if;
  raise notice 'ok: %', p_what;
end $$;
/* Runs one statement as the current role and returns the error code, or null when it worked. */
create function t.code(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlstate;
end $$;
create function t.count(p_sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on all functions in schema t to anon, authenticated, service_role;

-- 1) Rules for every table and function ------------------------------------------------------------
select t.ok(
  not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  'row level security is on for every public table');
select t.ok(
  not exists (select 1 from pg_policies where schemaname in ('public', 'storage') and 'public' = any (roles)),
  'every policy names its role');
select t.ok(
  not exists (
    select 1 from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL') and 'anon' = any (roles)),
  'signed-out visitors have no write policy');
select t.ok(
  not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(p.proconfig) c where c like 'search\_path=%')),
  'security definer functions fix their search_path');

-- 2) Two accounts with their own data ----------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.com'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.com');
insert into public.credit_ledger (user_id, delta, reason, idempotency_key)
  select id, 20, 'admin_adjustment', 'test:' || id from auth.users;
insert into public.brands (id, user_id, name, sector) values
  ('00000000-0000-4000-8000-0000000000aa', '00000000-0000-4000-8000-00000000000a', 'A markası', 'genel'),
  ('00000000-0000-4000-8000-0000000000bb', '00000000-0000-4000-8000-00000000000b', 'B markası', 'genel');

set local role service_role;
select t.ok((select status from public.record_generation('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000c1', 'ai_image', 1, null, null, '{"op":"ai_image"}')) = 'created', 'the server records a generation');
select t.ok((select status from public.record_generation('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000c1', 'ai_image', 1, null, null, '{}')) = 'exists', 'the same request is recorded once');
select t.ok((select sum(delta) from public.credit_ledger where user_id = '00000000-0000-4000-8000-00000000000a' and reason = 'generation') = -1, 'and charged once');
select t.ok((select status from public.add_brand_reference('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000aa', 'urun', 'Şişe', 'x/y.png', 'image/png', false)) = 'created', 'the server saves a reference photo');
select t.ok((select status from public.add_brand_reference('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-0000000000aa', 'urun', 'Şişe', 'x/z.png', 'image/png', false)) = 'brand_not_found', 'no reference on another account''s brand');
select t.ok(t.code($q$select public.add_brand_reference('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000aa', 'kisi', 'Manken', 'x/k.png', 'image/png', false)$q$) = '23514', 'a person needs the consent statement');

-- Queue: held credits, open jobs, monthly limit.
select t.ok((select status from public.enqueue_genai_job('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000d1', 'ai_video', 'm', 16, 0.56, '{"requestId":"d1"}')) = 'created', 'a generation is queued');
select t.ok((select status from public.enqueue_genai_job('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000d1', 'ai_video', 'm', 16, 0.56, '{}')) = 'exists', 'the same request is queued once');
select t.ok((select status from public.enqueue_genai_job('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000d2', 'ai_video', 'm', 16, 0.56, '{}')) = 'insufficient_credits', 'credits of an open job are held for the next job');
select t.ok((select status from public.record_generation('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000c2', 'copy', 16, null, null, '{}')) = 'insufficient_credits', 'and for other paid work');
select t.ok((select status from public.record_generation('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000d1', 'ai_video', 16, null, null, '{}')) = 'created', 'the job itself can use the credits it held');
update public.provider_budget set monthly_limit_usd = 0.60;
select t.ok((select status from public.enqueue_genai_job('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-0000000000d3', 'ai_image', 'm', 2, 0.0672, '{}')) = 'budget', 'nothing is queued above the monthly limit');
update public.provider_spend set status = 'released', usd = 0;
select t.ok((select status from public.enqueue_genai_job('00000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-0000000000d3', 'ai_image', 'm', 2, 0.0672, '{}')) = 'created', 'released cost makes room again');
select t.ok((select count(*) from public.claim_jobs(50, 60) where kind = 'genai') = 0, 'the short worker leaves generations alone');
reset role;

-- 3) The owner -----------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
select t.ok((select count(*) from public.generations) = 2, 'the owner sees their own generations');
select t.ok(t.count($q$update public.generations set title = 'Bahar', favorite = true, folder = 'Kampanya'$q$) = 2, 'the owner names, stars and files them');
select t.ok(t.code($q$update public.generations set output = '{}'$q$) = '42501', 'but cannot change the output');
select t.ok(t.code($q$update public.generations set credit_cost = 0$q$) = '42501', 'or the price');
select t.ok(t.code($q$update public.generations set user_id = '00000000-0000-4000-8000-00000000000b'$q$) = '42501', 'or the owner');
select t.ok(t.code($q$update public.generations set title = repeat('a', 81)$q$) = '23514', 'names have a limit');
select t.ok((select count(*) from public.brand_references) = 1, 'the owner sees their reference photos');
select t.ok(t.code($q$insert into public.brand_references (user_id, brand_id, role, name, storage_path, mime) values ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000aa', 'urun', 'Sahte', '00000000-0000-4000-8000-00000000000b/x.png', 'image/png')$q$) = '42501', 'file paths are written by the server only');
select t.ok(t.code('select payload from public.jobs') = '42501', 'job contents stay on the server');
select t.ok(t.code('select * from public.provider_spend') = '42501', 'costs are not readable');
select t.ok(t.code('update public.provider_budget set monthly_limit_usd = null') = '42501', 'the monthly limit is not writable');
select t.ok(t.code($q$insert into public.credit_ledger (user_id, delta, reason, idempotency_key) values ('00000000-0000-4000-8000-00000000000a', 100, 'admin_adjustment', 'x')$q$) = '42501', 'nobody gives themselves credits');
select t.ok(t.code($q$select public.record_generation('00000000-0000-4000-8000-00000000000a', gen_random_uuid(), 'copy', 0, null, null, '{}')$q$) = '42501', 'server functions are closed: record_generation');
select t.ok(t.code($q$select public.enqueue_genai_job('00000000-0000-4000-8000-00000000000a', gen_random_uuid(), 'ai_image', 'm', 0, 0, '{}')$q$) = '42501', 'server functions are closed: enqueue_genai_job');
select t.ok(t.code('select public.claim_genai_jobs(1, 60)') = '42501', 'server functions are closed: claim_genai_jobs');
select t.ok(t.code($q$select public.add_brand_reference('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-0000000000aa', 'urun', 'Şişe', 'x', 'image/png', true)$q$) = '42501', 'server functions are closed: add_brand_reference');

-- 4) Someone else ----------------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
select t.ok((select count(*) from public.generations where user_id <> auth.uid()) = 0, 'another account sees no generation of the owner');
select t.ok(t.count($q$update public.generations set title = 'Ele geçirildi'$q$) = 0, 'and changes none');
select t.ok((select count(*) from public.brand_references) = 0, 'or reference photo');
select t.ok(t.count('delete from public.brand_references') = 0, 'and deletes none');
select t.ok((select count(*) from public.jobs where user_id <> auth.uid()) = 0, 'or job');
select t.ok((select count(*) from public.brands) = 1 and (select count(*) from public.credit_ledger where user_id <> auth.uid()) = 0, 'or brand or credit row');

-- 5) Every table with an owner column, read by a third account that has nothing ------------------------
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}';
do $$
declare r record; n bigint;
begin
  for r in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'user_id' and has_column_privilege('public.' || c.table_name, 'user_id', 'select')
  loop
    execute format('select count(user_id) from public.%I', r.table_name) into n;
    perform t.ok(n = 0, 'a stranger reads nothing from ' || r.table_name);
  end loop;
end $$;

-- 6) Signed out ----------------------------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '';
select t.ok(t.code('select * from public.generations') = '42501', 'signed-out visitors cannot read generations');
select t.ok(t.code('select * from public.brand_references') = '42501', 'or reference photos');
select t.ok(t.code('select id from public.jobs') = '42501', 'or jobs');
select t.ok(t.count('select 1 from storage.objects') = 0, 'or stored files');

rollback;
