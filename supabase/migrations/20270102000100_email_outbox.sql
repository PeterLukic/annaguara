begin;

-- F1 follows E3.3. Stop before creating anything if the staff command is still the E1 version.
do $$
begin
  if to_regprocedure('public.manage_reservation(uuid,text,bigint,text,boolean)') is null then
    raise exception using errcode='55000', message='Apply 20270101000100_payment_management.sql first.';
  end if;
end $$;

create schema annaguara_notifications;
revoke all on schema annaguara_notifications from public, anon, authenticated, service_role;

-- An operator names the environment once. Dispatch stays off until then.
create table public.notification_settings (
  singleton boolean primary key default true check(singleton),
  environment text not null default 'unset' check(environment in ('unset','local','qa','production')),
  dispatch_enabled boolean not null default false,
  paused_code text check(paused_code ~ '^[a-z0-9_]{1,60}$'),
  staff_locale text not null default 'sl' check(staff_locale in ('en','sl')),
  message_retention interval not null default interval '7 days' check(message_retention > interval '0'),
  status_retention interval not null default interval '90 days',
  updated_at timestamptz not null default now(),
  check(status_retention >= message_retention),
  check(not dispatch_enabled or environment <> 'unset')
);
insert into public.notification_settings default values;

-- Queued rows refer to the reservation. Only "message" holds personal data, from the first send until
-- acceptance or the end of the retention window.
create table public.email_notifications (
  id uuid primary key default gen_random_uuid(),
  environment text not null check(environment in ('unset','local','qa','production')),
  dedupe_key text not null unique check(length(dedupe_key) between 1 and 200),
  kind text not null constraint email_notifications_kind check(kind in ('reservation_received')),
  audience text not null check(audience in ('customer','staff')),
  locale text not null check(locale in ('en','sl')),
  reservation_id uuid references public.reservations,
  status_event_id bigint references public.reservation_status_history,
  constraint email_notifications_source check(reservation_id is not null and status_event_id is not null),
  state text not null default 'queued'
    check(state in ('queued','processing','accepted','captured','failed','uncertain','cancelled')),
  -- Only production can hold a provider outcome. Only the other environments can hold a capture.
  check(state not in ('accepted','uncertain') or environment='production'),
  check(state <> 'captured' or environment in ('local','qa')),
  attempts integer not null default 0 check(attempts >= 0),
  next_attempt_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  lease_token uuid, lease_until timestamptz,
  check((state='processing') = (lease_token is not null) and (lease_token is null) = (lease_until is null)),
  -- The first attempt whose provider outcome is unknown. It starts the idempotency window.
  uncertain_since timestamptz, uncertain_attempt integer,
  check((uncertain_since is null) = (uncertain_attempt is null)),
  check(uncertain_since is null or environment='production'),
  message jsonb check(jsonb_typeof(message)='object' and length(message::text) <= 65536),
  provider_message_id text unique check(length(provider_message_id) between 1 and 200),
  error_code text check(error_code ~ '^[a-z0-9_]{1,60}$'),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  check((completed_at is not null) = (state in ('accepted','captured','failed','uncertain','cancelled')))
);
create index email_notifications_due on public.email_notifications(next_attempt_at,created_at)
  where state in ('queued','processing');
create index email_notifications_completed on public.email_notifications(completed_at) where completed_at is not null;
create index email_notifications_reservation on public.email_notifications(reservation_id);
create index email_notifications_event on public.email_notifications(status_event_id);

-- These guards also apply to the operator, so QA rows cannot be relabelled for production.
create function annaguara_notifications.guard_settings() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.environment <> 'unset' and new.environment <> old.environment then
    raise exception using errcode='55000', message='The notification environment is permanent for this database.';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger notification_settings_guard before update on public.notification_settings
for each row execute function annaguara_notifications.guard_settings();

create function annaguara_notifications.guard_notification() returns trigger
language plpgsql set search_path='' as $$
begin
  if (new.id,new.environment,new.dedupe_key,new.kind,new.audience,new.reservation_id,new.status_event_id)
      is distinct from (old.id,old.environment,old.dedupe_key,old.kind,old.audience,old.reservation_id,old.status_event_id)
     or (old.state in ('captured','accepted','cancelled') and new.state <> old.state) then
    raise exception using errcode='55000', message='A notification keeps its identity, environment and final outcome.';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger email_notifications_guard before update on public.email_notifications
for each row execute function annaguara_notifications.guard_notification();

-- Runs in the booking transaction. It needs no worker, credential or enabled dispatch.
-- The reasons "guest" and "simulator" identify a new booking. F2 adds kinds for staff transitions here.
create function annaguara_notifications.enqueue_reservation_event() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.reason not in ('guest','simulator') then return null; end if;
  insert into public.email_notifications(environment,dedupe_key,kind,audience,locale,reservation_id,status_event_id,expires_at)
  select coalesce(cfg.environment,'unset'), 'reservation-status:' || new.id || ':reservation_received:' || a.audience,
    'reservation_received', a.audience,
    case a.audience when 'staff' then coalesce(cfg.staff_locale,'sl') else r.locale end,
    r.id, new.id, least(r.starts_at, clock_timestamp() + interval '3 days')
  from public.reservations r
  cross join (values ('customer'),('staff')) a(audience)
  left join public.notification_settings cfg on cfg.singleton
  where r.id=new.reservation_id
  on conflict (dedupe_key) do nothing;
  return null;
end $$;
create trigger reservation_event_notifications after insert on public.reservation_status_history
for each row execute function annaguara_notifications.enqueue_reservation_event();

-- A worker from another environment is refused before it can read or change a row.
create function annaguara_notifications.settings_for(p_environment text) returns public.notification_settings
language plpgsql stable set search_path='' as $$
declare cfg public.notification_settings;
begin
  select * into cfg from public.notification_settings where singleton;
  if not found or cfg.environment='unset' or cfg.environment is distinct from p_environment then
    raise exception using errcode='42501', message='Worker environment does not match this database.';
  end if;
  return cfg;
end $$;

-- Ends work that must no longer be sent and applies retention. It also runs while dispatch is paused.
create function annaguara_notifications.sweep(p_environment text) returns integer
language plpgsql security definer set search_path='' as $$
declare
  cfg public.notification_settings := annaguara_notifications.settings_for(p_environment);
  ended integer;
begin
  with due as (
    select id from public.email_notifications
    where (state='queued' or (state='processing' and lease_until <= clock_timestamp()))
      and (attempts >= 10 or least(expires_at, uncertain_since + interval '23 hours') <= clock_timestamp())
    for update skip locked
  )
  update public.email_notifications n set
    state = case when n.uncertain_since is not null then 'uncertain'
                 when n.expires_at <= clock_timestamp() then 'cancelled' else 'failed' end,
    error_code = case when n.uncertain_since is not null then 'outcome_unknown'
                      when n.expires_at <= clock_timestamp() then 'expired' else 'attempts_exhausted' end,
    message = case when n.uncertain_since is null and n.expires_at <= clock_timestamp() then null else n.message end,
    lease_token=null, lease_until=null, completed_at=clock_timestamp()
  from due where n.id=due.id;
  get diagnostics ended = row_count;

  update public.email_notifications set message=null
  where message is not null and completed_at <= clock_timestamp() - cfg.message_retention;
  delete from public.email_notifications where completed_at <= clock_timestamp() - cfg.status_retention;
  return ended;
end $$;

-- Leases one due notification for two minutes. SKIP LOCKED lets workers run side by side.
create function annaguara_notifications.claim(p_environment text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  cfg public.notification_settings := annaguara_notifications.settings_for(p_environment);
  n public.email_notifications; details jsonb;
begin
  if not cfg.dispatch_enabled then raise exception using errcode='55000', message='Dispatch is paused.'; end if;
  select * into n from public.email_notifications
  where environment=cfg.environment and attempts < 10
    and ((state='queued' and next_attempt_at <= clock_timestamp()) or (state='processing' and lease_until <= clock_timestamp()))
    and least(expires_at, uncertain_since + interval '23 hours') > clock_timestamp()
  order by next_attempt_at,created_at,id limit 1 for update skip locked;
  if not found then return null; end if;

  update public.email_notifications set state='processing', attempts=attempts+1, lease_token=gen_random_uuid(),
    lease_until=clock_timestamp() + interval '2 minutes' where id=n.id returning * into n;

  -- A stored message is reused unchanged. Staff notices leave contact details in the administration.
  if n.message is null then
    select jsonb_build_object('reference',r.reference,'status',h.status,'name_en',r.name_en,'name_sl',r.name_sl,
      'starts_at',r.starts_at,'ends_at',r.ends_at,'count',r.count,'participant_term',r.participant_term,
      'total_cents',r.total_cents,'method',r.method)
      || case n.audience when 'customer' then jsonb_build_object('email',r.customer_email,'policy',r.policy_text)
                         else jsonb_build_object('customer_name',r.customer_name) end
    into details
    from public.reservations r join public.reservation_status_history h on h.id=n.status_event_id
    where r.id=n.reservation_id;
  end if;
  return jsonb_build_object('id',n.id,'token',n.lease_token,'kind',n.kind,'audience',n.audience,'locale',n.locale,
    'message',n.message,'details',details);
end $$;

-- Stores the exact message before the provider request and returns the version to send.
-- A null result means the lease is gone and nothing may be sent.
create function annaguara_notifications.begin_send(p_id uuid,p_token uuid,p_message jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n public.email_notifications; address text;
begin
  select * into n from public.email_notifications
  where id=p_id and lease_token=p_token and state='processing' and lease_until > clock_timestamp() for update;
  if not found then return null; end if;
  if not exists(select 1 from public.notification_settings
                where singleton and dispatch_enabled and environment=n.environment) then
    raise exception using errcode='55000', message='Dispatch is paused.';
  end if;
  n.message := coalesce(n.message,p_message);
  if jsonb_typeof(n.message->'to') is distinct from 'array' or jsonb_array_length(n.message->'to') <> 1
     or n.message ?| array['cc','bcc'] or coalesce(n.message->>'from','')='' or coalesce(n.message->>'subject','')=''
     or coalesce(n.message->>'text','')='' then raise check_violation; end if;
  -- Outside production every address must use the reserved, undeliverable .invalid domain.
  foreach address in array array[n.message->>'from', n.message->'to'->>0, coalesce(n.message->>'reply_to', n.message->>'from')] loop
    if address is null or (address ~* '\.invalid>?$') = (n.environment='production') then
      raise exception using errcode='23514', message='Message addresses do not belong to this environment.';
    end if;
  end loop;
  update public.email_notifications set message=n.message, lease_until=clock_timestamp() + interval '2 minutes',
    uncertain_since=case when environment='production' then coalesce(uncertain_since,clock_timestamp()) end,
    uncertain_attempt=case when environment='production' then coalesce(uncertain_attempt,attempts) end
  where id=n.id;
  return n.message;
end $$;

-- Outcomes: captured, accepted, retry (refused for now), failed (refused), unknown (may have been accepted),
-- unresolved (needs review) and blocked (credentials or sender refused, which pauses dispatch).
create function annaguara_notifications.finish(p_id uuid,p_token uuid,p_outcome text,p_provider_id text default null,
  p_code text default null,p_retry_seconds integer default null) returns text
language plpgsql security definer set search_path='' as $$
declare
  n public.email_notifications; target text;
  backoff constant integer[] := array[60,300,900,3600,10800,21600];
begin
  if p_outcome is null or p_outcome not in ('captured','accepted','retry','failed','unknown','unresolved','blocked') then
    raise check_violation;
  end if;
  select * into n from public.email_notifications
  where id=p_id and lease_token=p_token and state='processing' for update;
  if not found then return null; end if;

  -- A refusal settles only its own attempt. An earlier unknown attempt may still have been accepted.
  if p_outcome in ('captured','accepted') or
     (p_outcome in ('retry','failed','blocked') and n.uncertain_attempt=n.attempts) then
    n.uncertain_since := null; n.uncertain_attempt := null;
  end if;
  target := case
    when p_outcome in ('captured','accepted') then p_outcome
    when p_outcome='unresolved' then 'uncertain'
    when p_outcome='failed' or (p_outcome in ('retry','unknown') and n.attempts >= 10)
      then case when n.uncertain_since is null then 'failed' else 'uncertain' end
    else 'queued' end;

  update public.email_notifications set state=target, lease_token=null, lease_until=null,
    attempts=case when p_outcome='blocked' then attempts-1 else attempts end,
    next_attempt_at=case when target='queued' then clock_timestamp() + make_interval(secs => greatest(
      backoff[least(n.attempts,6)], least(coalesce(p_retry_seconds,0),86400))) else next_attempt_at end,
    uncertain_since=n.uncertain_since, uncertain_attempt=n.uncertain_attempt,
    message=case when target='accepted' then null else message end,
    provider_message_id=coalesce(p_provider_id,provider_message_id), error_code=p_code,
    completed_at=case when target <> 'queued' then clock_timestamp() end
  where id=n.id;
  if p_outcome='blocked' then
    update public.notification_settings set dispatch_enabled=false, paused_code=coalesce(p_code,'blocked') where singleton;
  end if;
  return target;
end $$;

-- The operator grants four worker functions to the mailer login. See docs/transactional-email-setup.md.
revoke all on all functions in schema annaguara_notifications from public, anon, authenticated, service_role;
alter table public.notification_settings enable row level security;
alter table public.email_notifications enable row level security;
revoke all on public.notification_settings, public.email_notifications from public, anon, authenticated, service_role;
-- Staff see outcomes. Message content, lease tokens and provider identifiers stay private.
grant select (id,environment,kind,audience,locale,reservation_id,state,attempts,next_attempt_at,expires_at,error_code,
  created_at,updated_at,completed_at) on public.email_notifications to authenticated;
create policy staff_read on public.email_notifications for select to authenticated
  using ((select annaguara_catalog.is_staff()));
commit;
