-- Run in Supabase SQL Editor (PostgreSQL). No real customer data is included.
begin;
create table if not exists public.cx_cases (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 case_id text not null check (case_id ~ '^[a-zA-Z0-9_-]{1,80}$'),
 title text not null check (length(title)<=50000),
 payload jsonb not null check (
  jsonb_typeof(payload)='object' and payload ? 'id' and payload->>'id'=case_id
  and payload ? 'meta' and payload ? 'kpi' and payload ? 'obs' and payload ? 'itv'
  and payload ? 'mat' and payload ? 'init' and payload ? 'biz'
  and octet_length(payload::text)<=1048576
 ),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(owner_id,case_id)
);
create index if not exists cx_cases_owner_updated_idx on public.cx_cases(owner_id,updated_at desc);
alter table public.cx_cases enable row level security;
revoke all on public.cx_cases from public, anon, authenticated;
grant select,insert,update,delete on public.cx_cases to authenticated;
drop policy if exists cx_cases_select on public.cx_cases;
drop policy if exists cx_cases_insert on public.cx_cases;
drop policy if exists cx_cases_update on public.cx_cases;
drop policy if exists cx_cases_delete on public.cx_cases;
create policy cx_cases_select on public.cx_cases for select to authenticated using ((select auth.uid())=owner_id);
create policy cx_cases_insert on public.cx_cases for insert to authenticated with check ((select auth.uid())=owner_id);
create policy cx_cases_update on public.cx_cases for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create policy cx_cases_delete on public.cx_cases for delete to authenticated using ((select auth.uid())=owner_id);
commit;
