-- Stage 11: server-controlled browser-session enrollment, not hardware attestation.
begin;
create table if not exists public.device_approvals (
  session_id uuid primary key,
  owner_id uuid not null,
  request_id uuid not null unique default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending','approved','rejected','revoked')),
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  check (status <> 'approved' or approved_at is not null)
);
alter table public.device_approvals enable row level security;
revoke all on public.device_approvals from public,anon,authenticated,service_role;

create or replace function public.device_approval_state(p_session uuid,p_owner uuid,p_request boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public
as $$
declare d public.device_approvals%rowtype;
begin
  -- Verify that the Auth session still exists and belongs to the verified user.
  if not exists(select 1 from auth.sessions where id=p_session and user_id=p_owner) then
    return jsonb_build_object('status','unregistered');
  end if;
  if p_request then
    insert into public.device_approvals(session_id,owner_id)
    values(p_session,p_owner) on conflict(session_id) do nothing;
  end if;
  select * into d from public.device_approvals where session_id=p_session and owner_id=p_owner;
  if not found then return jsonb_build_object('status','unregistered'); end if;
  if d.status='approved' and (d.approved_at is null or d.approved_at <= now()-interval '12 hours') then
    return jsonb_build_object('status','expired','requestId',d.request_id);
  end if;
  return jsonb_build_object('status',d.status,'requestId',d.request_id);
end $$;
revoke all on function public.device_approval_state(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.device_approval_state(uuid,uuid,boolean) to service_role;
commit;

-- Administrator ONLY: inspect the request ID shown on the page and its owner.
-- SELECT request_id,owner_id,status,requested_at FROM public.device_approvals ORDER BY requested_at DESC;
-- UPDATE public.device_approvals SET status='approved',approved_at=now()
-- WHERE request_id='<REQUEST_UUID>'::uuid AND owner_id='<TEST_USER_UUID>'::uuid AND status='pending';
-- UPDATE public.device_approvals SET status='revoked' WHERE request_id='<REQUEST_UUID>'::uuid;
