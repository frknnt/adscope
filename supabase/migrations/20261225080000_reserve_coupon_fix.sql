-- reserve_coupon returned columns named "status", "kind" and "value"; inside the body those names were
-- ambiguous with the table columns, so every bonus-credit reservation failed (42702) and the buyer saw
-- "invalid coupon". Column names now win; the logic and the grants are unchanged.
create or replace function public.reserve_coupon(p_code text, p_user_id uuid, p_package_id text)
returns table (status text, redemption_id uuid, kind text, value integer)
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  c public.coupons%rowtype;
  v_total integer;
  v_mine integer;
  v_id uuid;
begin
  select * into c from public.coupons where code = upper(p_code) for update;
  if not found or not c.active or c.starts_at > now() or (c.expires_at is not null and c.expires_at <= now()) then
    return query select 'invalid'::text, null::uuid, null::text, null::integer; return;
  end if;
  if cardinality(c.package_ids) > 0 and not (p_package_id = any (c.package_ids)) then
    return query select 'wrong_package'::text, null::uuid, c.kind, c.value; return;
  end if;
  if c.kind <> 'bonus_credits' then
    return query select 'unsupported'::text, null::uuid, c.kind, c.value; return;
  end if;
  -- Stale reservations of this user for this coupon are released so they stop counting.
  update public.coupon_redemptions set status = 'released' where coupon_id = c.id and user_id = p_user_id and status = 'reserved' and created_at <= now() - interval '2 days';
  -- An open reservation of the same user for this coupon is reused (moved to the new package).
  -- Reservations older than two days no longer hold a place (the buyer did not complete the order).
  select r.id into v_id from public.coupon_redemptions r where r.coupon_id = c.id and r.user_id = p_user_id and r.status = 'reserved' and r.created_at > now() - interval '2 days' limit 1;
  if v_id is not null then
    update public.coupon_redemptions set package_id = p_package_id, created_at = now() where id = v_id;
    return query select 'ok'::text, v_id, c.kind, c.value; return;
  end if;
  select count(*) into v_mine from public.coupon_redemptions r where r.coupon_id = c.id and r.user_id = p_user_id and (r.status = 'applied' or (r.status = 'reserved' and r.created_at > now() - interval '2 days'));
  if v_mine >= c.per_user_limit then
    return query select 'used'::text, null::uuid, c.kind, c.value; return;
  end if;
  select count(*) into v_total from public.coupon_redemptions r where r.coupon_id = c.id and (r.status = 'applied' or (r.status = 'reserved' and r.created_at > now() - interval '2 days'));
  if c.max_redemptions is not null and v_total >= c.max_redemptions then
    return query select 'exhausted'::text, null::uuid, c.kind, c.value; return;
  end if;
  insert into public.coupon_redemptions (coupon_id, user_id, package_id) values (c.id, p_user_id, p_package_id) returning id into v_id;
  return query select 'ok'::text, v_id, c.kind, c.value;
end;
$$;
revoke all on function public.reserve_coupon(text, uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_coupon(text, uuid, text) to service_role;
