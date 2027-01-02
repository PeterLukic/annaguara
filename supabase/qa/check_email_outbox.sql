-- Read-only check of the F1 and F1.1 installation, for the SQL Editor or psql. It works before, during and after
-- the rollout and returns one row. docs/transactional-email-setup.md explains every result.
with login as (
  select 'annaguara_mailer_v2' as name, to_regrole('annaguara_mailer_v2') as id
), fn as (
  select f.name, f.worker, f.f11_text, p.oid, p.prosrc, p.prosecdef, p.proowner, p.proacl
  from (values ('claim(text)',true,'idempotency_key'), ('begin_send(uuid,uuid,jsonb)',true,'outcome_unknown'),
    ('finish(uuid,uuid,text,text,text,integer)',true,'stale_sender'), ('sweep(text)',true,null),
    ('guard_notification()',false,'payload_version'), ('guard_settings()',false,null), ('settings_for(text)',false,null),
    ('enqueue_reservation_event()',false,null)) f(name,worker,f11_text)
  left join pg_proc p on p.oid=to_regprocedure('annaguara_notifications.' || f.name)
), trg as (
  select t.name, g.tgenabled, coalesce(pg_get_triggerdef(g.oid) = 'CREATE TRIGGER ' || t.name || t.event
      || ' FOR EACH ROW EXECUTE FUNCTION annaguara_notifications.' || t.target, false) as correct
  from (values
    ('reservation_event_notifications','public.reservation_status_history',' AFTER INSERT ON public.reservation_status_history','enqueue_reservation_event()'),
    ('email_notifications_guard','public.email_notifications',' BEFORE UPDATE ON public.email_notifications','guard_notification()'),
    ('notification_settings_guard','public.notification_settings',' BEFORE UPDATE ON public.notification_settings','guard_settings()')
  ) t(name,source,event,target)
  left join pg_trigger g on g.tgrelid=to_regclass(t.source) and g.tgname=t.name and not g.tgisinternal
), tbl as (
  select t.name, c.* from (values ('email_notifications'),('notification_settings')) t(name)
  left join pg_class c on c.oid=to_regclass('public.' || t.name)
), f11 as (
  select (select count(*) from pg_attribute where attrelid=to_regclass('public.email_notifications')
      and attname in ('payload_version','recovery_history') and not attisdropped)
    + (select count(*) from fn where position(f11_text in prosrc) > 0) as parts
), settings as (
  -- Read through XML so that the query also parses before the table exists.
  select case when to_regclass('public.notification_settings') is not null then (xpath('/row/value/text()', query_to_xml(
    'select max(environment || case when dispatch_enabled then '', dispatch on'' else '', dispatch paused'' end) as value
     from public.notification_settings where singleton', false, true, '')))[1]::text end as value
), report as (
  select
    (select string_agg(name, ', ') from (
      select name from tbl where oid is null
      union all select name from fn where oid is null or (name='enqueue_reservation_event()' and not prosecdef)
      union all select name || ' trigger' from trg where not correct
      union all select 'notification_settings row' from settings where value is null) x(name)) as missing,
    (select parts from f11) as f11_parts,
    -- O and A fire for ordinary writes. R fires only on a replica and D never.
    (select string_agg(name || ' (' || tgenabled::text || ')', ', ') from trg where tgenabled not in ('O','A')) as inactive_triggers,
    -- The trigger function writes as its owner. Without these rights bookings fail or create no notices.
    (select bool_and(has_table_privilege(proowner, to_regclass('public.email_notifications'), 'insert')
        and has_table_privilege(proowner, to_regclass('public.email_notifications'), 'select')
        and has_table_privilege(proowner, to_regclass('public.notification_settings'), 'select')
        and has_table_privilege(proowner, to_regclass('public.reservations'), 'select')
        and (r.rolsuper or r.rolbypassrls or not exists(select 1 from pg_class c where c.relrowsecurity
          and c.oid in (to_regclass('public.email_notifications'),to_regclass('public.notification_settings'),to_regclass('public.reservations'))
          and (c.relforcerowsecurity or c.relowner <> proowner))))
      from fn join pg_roles r on r.oid=proowner where name='enqueue_reservation_event()') as outbox_writable,
    (select value from settings) as settings,
    (select rolcanlogin from pg_roles join login on oid=id) as mailer_login,
    (select string_agg(what, ', ') from login, lateral (
      select 'CONNECT' where not has_database_privilege(id, current_database(), 'connect')
      union all select 'schema USAGE' where not has_schema_privilege(id, to_regnamespace('annaguara_notifications'), 'usage')
      union all select fn.name from fn where worker and not has_function_privilege(id, oid, 'execute')) x(what)) as missing_access,
    (select string_agg(distinct what, ', ') from login, lateral (
      -- Everyone except the owner and the mailer, including PUBLIC and the earlier login.
      select coalesce(pg_get_userbyid(nullif(a.grantee,0)),'PUBLIC') || ' executes ' || fn.name
        from fn, aclexplode(coalesce(proacl, acldefault('f',proowner))) a
        where a.grantee <> proowner and (worker and a.grantee=id::oid) is not true
      union all select coalesce(pg_get_userbyid(nullif(a.grantee,0)),'PUBLIC') || ' uses the schema'
        from pg_namespace n, aclexplode(n.nspacl) a where n.oid=to_regnamespace('annaguara_notifications')
        and a.grantee <> n.nspowner and (a.privilege_type='USAGE' and a.grantee=id::oid) is not true
      union all select coalesce(pg_get_userbyid(nullif(a.grantee,0)),'PUBLIC') || ' accesses ' || tbl.name
        from tbl, aclexplode(tbl.relacl) a where a.grantee <> tbl.relowner
      union all select tbl.name || ' has no row security' from tbl where not relrowsecurity
      union all select login.name || ' accesses ' || t from unnest(array['reservations','email_notifications','notification_settings']) t
        where has_any_column_privilege(id, to_regclass('public.' || t), 'select,insert,update')
      union all select login.name || ' is privileged' from pg_roles where oid=id and (rolsuper or rolbypassrls or rolcreaterole)
      ) x(what)) as unexpected_access
)
select case
    when to_regnamespace('annaguara_notifications') is null and to_regclass('public.email_notifications') is null then 'F1 missing'
    when missing is not null then 'F1 incomplete'
    when f11_parts=0 then 'F1.1 missing'
    when f11_parts < 6 then 'F1.1 incomplete'
    when inactive_triggers is not null then 'trigger inactive'
    when outbox_writable is not true then 'outbox not writable'
    when settings like 'unset%' then 'environment not named'
    when unexpected_access is not null then 'unexpected access'
    when mailer_login is not true then 'mailer login missing'
    when missing_access is not null then 'mailer access missing'
    else 'installed' end as result, *
from report;
