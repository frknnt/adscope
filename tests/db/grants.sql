-- Everything the client roles may do, one line each. Compared with tests/db/grants.txt.
select line from (
  select format('%s %s %s', g.grantee, lower(g.privilege_type), g.table_name) as line
  from information_schema.role_table_grants g
  where g.table_schema = 'public' and g.grantee in ('anon', 'authenticated', 'PUBLIC')
  union
  -- Column grants that do not come from a grant on the whole table.
  select format('%s %s %s(%s)', c.grantee, lower(c.privilege_type), c.table_name, string_agg(c.column_name, ', ' order by c.column_name))
  from information_schema.role_column_grants c
  where c.table_schema = 'public' and c.grantee in ('anon', 'authenticated', 'PUBLIC')
    and not exists (
      select 1 from information_schema.role_table_grants g
      where g.table_schema = 'public' and g.table_name = c.table_name and g.grantee = c.grantee and g.privilege_type = c.privilege_type
    )
  group by c.grantee, c.privilege_type, c.table_name
  union
  select format('%s execute %s(%s)', r.role, p.proname, pg_get_function_identity_arguments(p.oid))
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
  cross join (values ('anon'), ('authenticated')) r (role)
  where has_function_privilege(r.role, p.oid, 'execute') and p.prorettype <> 'trigger'::regtype
) x order by line collate "C";
