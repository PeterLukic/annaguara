begin;

-- F1.1 corrects the F1 worker functions. CREATE OR REPLACE keeps their grants.
do $$
begin
  if to_regprocedure('annaguara_notifications.begin_send(uuid,uuid,jsonb)') is null
     or to_regclass('public.email_notifications') is null then
    raise exception using errcode='55000', message='Apply 20270102000100_email_outbox.sql first.';
  end if;
end $$;

-- A definitively refused request can be rebuilt as a new payload version with its own idempotency key.
-- The history keeps codes and times only. Existing rows stay at version 0 with their original key.
alter table public.email_notifications
  add column payload_version integer not null default 0 check(payload_version >= 0),
  add column recovery_history jsonb not null default '[]' check(jsonb_typeof(recovery_history)='array');

create or replace function annaguara_notifications.guard_notification() returns trigger
language plpgsql set search_path='' as $$
begin
  if (new.id,new.environment,new.dedupe_key,new.kind,new.audience,new.reservation_id,new.status_event_id)
      is distinct from (old.id,old.environment,old.dedupe_key,old.kind,old.audience,old.reservation_id,old.status_event_id)
     or (old.state in ('captured','accepted','cancelled') and new.state <> old.state) then
    raise exception using errcode='55000', message='A notification keeps its identity, environment and final outcome.';
  end if;
  if new.expires_at > old.expires_at or new.payload_version < old.payload_version then
    raise exception using errcode='55000', message='A notification cannot extend its deadline or reuse a payload version.';
  end if;
  -- The provider may already hold this request, so a retry must repeat it exactly.
  if old.uncertain_since is not null and new.uncertain_since is not null and new.state in ('queued','processing')
     and (new.message,new.payload_version) is distinct from (old.message,old.payload_version) then
    raise exception using errcode='55000', message='An unresolved request cannot change.';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;

create or replace function annaguara_notifications.claim(p_environment text) returns jsonb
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
    'message',n.message,'details',details,'idempotency_key',
    'notification-' || n.id || case when n.payload_version > 0 then '-' || n.payload_version else '' end);
end $$;

-- A null result authorises nothing: the lease is gone or a deadline has passed.
create or replace function annaguara_notifications.begin_send(p_id uuid,p_token uuid,p_message jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare n public.email_notifications; address text;
begin
  select * into n from public.email_notifications
  where id=p_id and lease_token=p_token and state='processing' for update;
  -- Read the clock after acquiring the row lock. The wait may have outlasted the lease or a deadline.
  if not found or n.lease_until <= clock_timestamp() then return null; end if;
  if least(n.expires_at, n.uncertain_since + interval '23 hours') <= clock_timestamp() then
    update public.email_notifications set
      state=case when n.uncertain_since is null then 'cancelled' else 'uncertain' end,
      error_code=case when n.uncertain_since is null then 'expired' else 'outcome_unknown' end,
      message=case when n.uncertain_since is null then null else n.message end,
      lease_token=null, lease_until=null, completed_at=clock_timestamp()
    where id=n.id;
    return null;
  end if;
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
-- unresolved (needs review), blocked (current credentials or sender refused, which pauses dispatch) and
-- stale_sender (refused with a stored sender that is no longer configured, which affects this row only).
create or replace function annaguara_notifications.finish(p_id uuid,p_token uuid,p_outcome text,p_provider_id text default null,
  p_code text default null,p_retry_seconds integer default null) returns text
language plpgsql security definer set search_path='' as $$
declare
  n public.email_notifications; target text; code text := p_code; rebuild boolean; due timestamptz;
  backoff constant integer[] := array[60,300,900,3600,10800,21600];
begin
  if p_outcome is null or p_outcome not in
     ('captured','accepted','retry','failed','unknown','unresolved','blocked','stale_sender')
     or (p_outcome='accepted' and coalesce(p_provider_id,'') !~ '^[A-Za-z0-9_-]{1,200}$') then
    raise check_violation;
  end if;
  select * into n from public.email_notifications
  where id=p_id and lease_token=p_token and state='processing' for update;
  if not found then return null; end if;

  -- A refusal settles only its own attempt. An earlier unknown attempt may still have been accepted.
  if p_outcome in ('captured','accepted') or
     (p_outcome in ('retry','failed','blocked','stale_sender') and n.uncertain_attempt=n.attempts) then
    n.uncertain_since := null; n.uncertain_attempt := null;
  end if;
  -- Only a request that was certainly never accepted can be composed again.
  rebuild := p_outcome in ('blocked','stale_sender') and n.uncertain_since is null and n.message is not null;
  target := case
    when p_outcome in ('captured','accepted') then p_outcome
    when p_outcome='unresolved' then 'uncertain'
    when p_outcome='failed' or (p_outcome in ('retry','unknown','stale_sender') and n.attempts >= 10)
      then case when n.uncertain_since is null then 'failed' else 'uncertain' end
    else 'queued' end;
  due := n.next_attempt_at;
  if target='queued' then
    due := clock_timestamp() + make_interval(secs => greatest(coalesce(p_retry_seconds,0),
      case when rebuild or p_outcome='blocked' then 0 else backoff[least(n.attempts,6)] end));
    -- A delay is never shortened. Work that cannot wait that long ends here.
    if due >= least(n.expires_at, n.uncertain_since + interval '23 hours') then
      target := case when n.uncertain_since is null then 'cancelled' else 'uncertain' end;
      code := 'retry_after_deadline';
    end if;
  end if;

  update public.email_notifications set state=target, lease_token=null, lease_until=null,
    attempts=case when p_outcome='blocked' then attempts-1 else attempts end, next_attempt_at=due,
    uncertain_since=n.uncertain_since, uncertain_attempt=n.uncertain_attempt,
    message=case when rebuild or target in ('accepted','cancelled') then null else message end,
    payload_version=payload_version + rebuild::integer,
    recovery_history=case when rebuild then recovery_history || jsonb_build_array(jsonb_build_object(
      'payload_version',n.payload_version,'attempt',n.attempts,'code',p_code,'at',clock_timestamp())) else recovery_history end,
    provider_message_id=coalesce(p_provider_id,provider_message_id), error_code=code,
    completed_at=case when target <> 'queued' then clock_timestamp() end
  where id=n.id;
  if p_outcome='blocked' then
    update public.notification_settings set dispatch_enabled=false, paused_code=coalesce(p_code,'blocked') where singleton;
  end if;
  return target;
end $$;
commit;
