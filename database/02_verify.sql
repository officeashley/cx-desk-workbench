-- Post-deploy checks. SQL Editor is privileged; does not itself prove cross-user isolation.
select table_name, row_security_active('public.cx_cases'::regclass) as active_for_current_role
from information_schema.tables where table_schema='public' and table_name='cx_cases';
select relname, relrowsecurity from pg_class where oid='public.cx_cases'::regclass;
select policyname, cmd, roles, qual, with_check from pg_policies where schemaname='public' and tablename='cx_cases';
select grantee, privilege_type from information_schema.role_table_grants
where table_schema='public' and table_name='cx_cases' order by grantee,privilege_type;
