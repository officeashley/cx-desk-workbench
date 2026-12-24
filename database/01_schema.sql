-- CX Advisory Suite: cloud documents (Supabase / PostgreSQL). Run once in the Supabase SQL Editor.
-- One row per document: cases, the playbook. Each user sees and writes only their own rows (RLS).
-- No real customer data is included. Personal data must not be stored (see the suite's terms, art. 6).
begin;
create table if not exists public.suite_docs (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null check (path ~ '^data/users/[0-9a-f-]{36}/[A-Za-z0-9/_-]{1,200}$'),
  body jsonb not null check (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 1048576),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, path)
);
create index if not exists suite_docs_owner_updated_idx on public.suite_docs(owner_id, updated_at desc);
alter table public.suite_docs enable row level security;
revoke all on public.suite_docs from public, anon, authenticated;
grant select, insert, update, delete on public.suite_docs to authenticated;
drop policy if exists suite_docs_select on public.suite_docs;
drop policy if exists suite_docs_insert on public.suite_docs;
drop policy if exists suite_docs_update on public.suite_docs;
drop policy if exists suite_docs_delete on public.suite_docs;
-- a user may only touch rows they own, under their own folder data/users/<their id>/
create policy suite_docs_select on public.suite_docs for select to authenticated using ((select auth.uid()) = owner_id);
create policy suite_docs_insert on public.suite_docs for insert to authenticated with check ((select auth.uid()) = owner_id and path like 'data/users/' || (select auth.uid())::text || '/%');
create policy suite_docs_update on public.suite_docs for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id and path like 'data/users/' || (select auth.uid())::text || '/%');
create policy suite_docs_delete on public.suite_docs for delete to authenticated using ((select auth.uid()) = owner_id);
commit;
