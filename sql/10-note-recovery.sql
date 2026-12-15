-- Stage 10: server-only immutable exercise snapshots and append-only recovery audit.
begin;
create table if not exists public.recovery_snapshots (
  note_id uuid primary key,
  owner_id uuid not null,
  run_id uuid,
  title text not null,
  content text not null,
  created_at timestamptz not null,
  digest text not null,
  backed_up_at timestamptz not null default now()
);
create unique index if not exists recovery_one_per_judge_run
  on public.recovery_snapshots(owner_id,run_id) where run_id is not null;
create unique index if not exists recovery_one_local
  on public.recovery_snapshots(owner_id) where run_id is null;
create table if not exists public.recovery_audit (
  audit_id uuid primary key default gen_random_uuid(),
  note_id uuid not null,
  restored_at timestamptz not null default now(),
  digest text not null
);
alter table public.recovery_snapshots enable row level security;
alter table public.recovery_audit enable row level security;
revoke all on public.recovery_snapshots,public.recovery_audit from public,anon,authenticated,service_role;

-- Hash includes identity, title, content and original creation time.
create or replace function public.recovery_digest(p_id uuid,p_owner uuid,p_title text,p_content text,p_created timestamptz)
returns text language sql stable set search_path = pg_catalog
as $$ select encode(sha256(convert_to(jsonb_build_array(p_id,p_owner,p_title,p_content,
  extract(epoch from p_created))::text,'UTF8')),'hex') $$;

-- Only the verified judge B create path calls this RPC. Snapshot and insert are atomic.
create or replace function public.recovery_create_judge_note(p_id uuid,p_owner uuid,p_run uuid,p_title text,p_content text)
returns uuid language plpgsql security definer set search_path = pg_catalog,public
as $$
declare n public.notes%rowtype;
begin
  if p_run is null or p_owner is null or p_id is null then raise exception 'invalid recovery scope'; end if;
  insert into public.notes(id,owner_id,title,content) values(p_id,p_owner,p_title,p_content) returning * into n;
  insert into public.recovery_snapshots(note_id,owner_id,run_id,title,content,created_at,digest)
  values(n.id,n.owner_id,p_run,n.title,n.content,n.created_at,
    public.recovery_digest(n.id,n.owner_id,n.title,n.content,n.created_at))
  on conflict do nothing;
  return n.id;
end $$;

create or replace function public.recovery_restore_note(p_id uuid,p_owner uuid,p_run uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog,public
as $$
declare s public.recovery_snapshots%rowtype; n public.notes%rowtype;
begin
  select * into s from public.recovery_snapshots
    where note_id=p_id and owner_id=p_owner and run_id is not distinct from p_run;
  if not found then return jsonb_build_object('status','not_found'); end if;
  if s.digest <> public.recovery_digest(s.note_id,s.owner_id,s.title,s.content,s.created_at) then
    return jsonb_build_object('status','integrity_failed');
  end if;
  insert into public.notes(id,owner_id,title,content,created_at)
    values(s.note_id,s.owner_id,s.title,s.content,s.created_at)
    on conflict(id) do update set title=excluded.title,content=excluded.content,created_at=excluded.created_at
      where notes.owner_id=excluded.owner_id
    returning * into n;
  if not found then return jsonb_build_object('status','owner_conflict'); end if;
  if public.recovery_digest(n.id,n.owner_id,n.title,n.content,n.created_at) <> s.digest then
    raise exception 'restore verification failed';
  end if;
  insert into public.recovery_audit(note_id,digest) values(n.id,s.digest);
  return jsonb_build_object('status','restored','id',n.id,'sha256',s.digest);
end $$;
revoke all on function public.recovery_digest(uuid,uuid,text,text,timestamptz) from public,anon,authenticated,service_role;
revoke all on function public.recovery_create_judge_note(uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;
revoke all on function public.recovery_restore_note(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.recovery_create_judge_note(uuid,uuid,uuid,text,text) to service_role;
grant execute on function public.recovery_restore_note(uuid,uuid,uuid) to service_role;
commit;
