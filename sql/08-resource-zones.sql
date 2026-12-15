-- Stage 8: a separate server-only class announcement resource.
begin;
create table if not exists public.announcements (
  id text primary key check (id = 'class-notice'),
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) <= 10000)
);
alter table public.announcements enable row level security;
revoke all on table public.announcements from public, anon, authenticated;
grant select, update on table public.announcements to service_role;
insert into public.announcements(id,title,body)
values ('class-notice','실습용 반 공지','가상 자료실 공지입니다.')
on conflict (id) do nothing;
commit;
