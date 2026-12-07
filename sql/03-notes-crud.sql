-- Run in Supabase SQL Editor as the project administrator.
-- Preserve RLS and prohibit direct browser-role access.
begin;
alter table public.notes enable row level security;
revoke all on table public.notes from public, anon, authenticated;
grant select, insert, update, delete on table public.notes to service_role;
commit;

-- Existing stage-2 rows have no owner. To preserve them in account A's list,
-- replace the placeholder with A's UUID from Authentication > Users and run
-- the following separately after verifying the account.
-- update public.notes set owner_id = '<A_USER_UUID>'::uuid where owner_id is null;
