-- Run separately in Supabase SQL Editor after stage 10 migration.
-- Replace ONLY the placeholder with the verified local test B user's UUID.
-- New dedicated fictional exercise note; never overwrite an existing note or snapshot.
begin;
do $$
declare b uuid := '<B_USER_UUID>'::uuid; n public.notes%rowtype;
begin
  if not exists(select 1 from auth.users where id=b) then raise exception 'test B not found'; end if;
  insert into public.notes(id,owner_id,title,content)
    values('10000000-0000-4000-8000-000000000010',b,'Recovery exercise','Synthetic recovery fixture')
    returning * into n;
  insert into public.recovery_snapshots(note_id,owner_id,run_id,title,content,created_at,digest)
    values(n.id,n.owner_id,null,n.title,n.content,n.created_at,
      public.recovery_digest(n.id,n.owner_id,n.title,n.content,n.created_at));
end $$;
commit;
