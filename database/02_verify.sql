-- Post-deploy checks. The SQL Editor is privileged, so this does not by itself prove isolation between users;
-- also sign in as two test users in the app and confirm neither sees the other's cases.
select relname, relrowsecurity from pg_class where oid = 'public.suite_docs'::regclass;
select policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'public' and tablename = 'suite_docs' order by policyname;
select grantee, privilege_type from information_schema.role_table_grants where table_schema = 'public' and table_name = 'suite_docs' order by grantee, privilege_type;
select count(*) as docs, count(distinct owner_id) as users, max(updated_at) as last_update from public.suite_docs;
