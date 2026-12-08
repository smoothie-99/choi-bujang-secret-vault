-- Stage 5: revoke direct access only on public.notes.
-- Run the two verification queries before and after the transaction.
select grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'notes'
and grantee in ('anon','authenticated','service_role') order by grantee, privilege_type;

select role_name, privilege, has_table_privilege(role_name, 'public.notes', privilege) as allowed
from (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) as p(privilege);

begin;
revoke all on table public.notes from public, anon, authenticated;
commit;

-- Repeat the verification queries above.
-- Expect no CRUD for anon/authenticated and unchanged CRUD for service_role.
-- Existing RLS policies and data are intentionally preserved.
