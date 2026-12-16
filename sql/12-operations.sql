-- Read-only, owner-independent aggregates for the explicitly designated operations administrator.
begin;
create or replace function public.operations_summary()
returns jsonb language sql stable security definer set search_path=pg_catalog,public
as $$
select jsonb_build_object(
 'approvals', (select jsonb_build_object(
   'pending',count(*) filter(where status='pending'),
   'approved',count(*) filter(where status='approved' and approved_at>now()-interval '12 hours' and exists(select 1 from auth.sessions a where a.id=d.session_id and a.user_id=d.owner_id)),
   'revoked',count(*) filter(where status='revoked'),
   'rejected',count(*) filter(where status='rejected'),
   'inactive',count(*) filter(where status='approved' and (approved_at<=now()-interval '12 hours' or not exists(select 1 from auth.sessions a where a.id=d.session_id and a.user_id=d.owner_id))))
   from public.device_approvals d),
 'recovery', (select jsonb_build_object(
   'snapshots',count(*),
   'verified',count(*) filter(where s.digest=public.recovery_digest(s.note_id,s.owner_id,s.title,s.content,s.created_at)),
   'latestBackupAt',max(s.backed_up_at),
   'restores',(select count(*) from public.recovery_audit),
   'latestRestoreAt',(select max(restored_at) from public.recovery_audit))
   from public.recovery_snapshots s)
)
$$;
revoke all on function public.operations_summary() from public,anon,authenticated,service_role;
grant execute on function public.operations_summary() to service_role;
commit;
