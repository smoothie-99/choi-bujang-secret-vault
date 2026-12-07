-- Stage 4: apply to public.notes only. Review existing policies before execution.
-- Assumes no unrelated policies; abort if unexpected policies exist.
begin;
alter table public.notes enable row level security;
revoke all on table public.notes from public, anon, authenticated;
grant select, insert, update, delete on table public.notes to authenticated;
do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'notes'
    and policyname not in ('notes_owner_select','notes_owner_insert','notes_owner_update','notes_owner_delete')) then
    raise exception 'Unexpected notes policy; review before applying';
  end if;
end $$;
drop policy if exists notes_owner_select on public.notes;
drop policy if exists notes_owner_insert on public.notes;
drop policy if exists notes_owner_update on public.notes;
drop policy if exists notes_owner_delete on public.notes;
create policy notes_owner_select on public.notes for select to authenticated using (auth.uid() = owner_id);
create policy notes_owner_insert on public.notes for insert to authenticated with check (auth.uid() = owner_id);
create policy notes_owner_update on public.notes for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy notes_owner_delete on public.notes for delete to authenticated using (auth.uid() = owner_id);
commit;

-- Run before and after to compare direct grants and effective privileges.
select grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'notes'
and grantee in ('anon','authenticated','service_role') order by grantee, privilege_type;
select role_name, privilege, has_table_privilege(role_name, 'public.notes', privilege) as allowed
from (values ('anon'), ('authenticated')) as r(role_name)
cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) as p(privilege);
select policyname, roles, cmd, qual, with_check from pg_policies
where schemaname = 'public' and tablename = 'notes' order by policyname;
