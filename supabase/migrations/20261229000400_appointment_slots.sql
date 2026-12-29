begin;

create table public.appointment_slots (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity between 1 and 1000),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (isfinite(starts_at) and isfinite(ends_at) and ends_at > starts_at
         and ends_at - starts_at <= interval '1440 minutes'
         and mod(extract(epoch from (ends_at - starts_at)), 60) = 0),
  constraint appointment_slots_no_overlap exclude using gist
    (tstzrange(starts_at, ends_at, '[)') with &&) where (withdrawn_at is null)
);

create index appointment_slots_service_start on public.appointment_slots (service_id, starts_at)
  where withdrawn_at is null;
create index appointment_slots_start on public.appointment_slots (starts_at);

create schema annaguara_schedule;
revoke all on schema annaguara_schedule from public, anon, authenticated, service_role;

-- Resolve the offsets on either side of the requested wall time, as in appointmentStart.
create function annaguara_schedule.resolve_start(wall_time timestamp) returns timestamptz
language plpgsql stable set search_path = '' as $$
declare
  result timestamptz;
begin
  if wall_time is null or not isfinite(wall_time) or date_trunc('minute', wall_time) <> wall_time then
    raise exception using errcode = '22007', message = 'Expected a Ljubljana date and whole minute.';
  end if;
  select min(candidate) into result
  from (values ((wall_time - interval '24 hours') at time zone 'UTC'),
               ((wall_time + interval '24 hours') at time zone 'UTC')) as probes(instant)
  cross join lateral (select (wall_time - ((instant at time zone 'Europe/Ljubljana') -
                                           (instant at time zone 'UTC'))) at time zone 'UTC') as resolved(candidate)
  where candidate at time zone 'Europe/Ljubljana' = wall_time;
  if result is null then
    raise exception using errcode = '22007', message = 'This Ljubljana wall time does not exist.';
  end if;
  return result;
end;
$$;

create function annaguara_schedule.lock_calendar() returns void
language plpgsql set search_path = '' as $$
begin
  -- A transaction-wide snapshot can miss a slot committed while this writer waited.
  if current_setting('transaction_isolation') not in ('read committed', 'read uncommitted') then
    raise exception using errcode = '25001', message = 'Schedule writes require READ COMMITTED.';
  end if;
  -- Phase C locks this table before changing the catalog. Keep the same order here.
  lock table public.services in row exclusive mode;
  perform pg_advisory_xact_lock(74011, 1);
end;
$$;

create function annaguara_schedule.lock_statement() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform annaguara_schedule.lock_calendar();
  return null;
end;
$$;
create trigger appointment_calendar_lock before insert or update on public.appointment_slots
for each statement execute function annaguara_schedule.lock_statement();
create trigger service_calendar_lock before update of active, archived_at, service_type, duration_min on public.services
for each statement execute function annaguara_schedule.lock_statement();

create function annaguara_schedule.validate_slot() returns trigger
language plpgsql set search_path = '' as $$
declare
  service public.services;
  expected_end timestamptz;
begin
  if tg_op = 'UPDATE' then
    if old.withdrawn_at is not null then
      raise exception using errcode = '23514', message = 'This appointment has been withdrawn.';
    end if;
    if new.withdrawn_at is not null then
      if (new.service_id, new.starts_at, new.ends_at, new.capacity)
          is distinct from (old.service_id, old.starts_at, old.ends_at, old.capacity) then
        raise exception using errcode = '23514', message = 'Withdraw the original interval without editing it.';
      end if;
      return new;
    end if;
    if old.starts_at <= clock_timestamp() then
      raise exception using errcode = '23514', message = 'A started appointment cannot be rescheduled.';
    end if;
  end if;

  if new.withdrawn_at is not null or not isfinite(new.starts_at) or new.starts_at <= clock_timestamp() then
    raise exception using errcode = '23514', message = 'A new or rescheduled appointment must start in the future.';
  end if;
  if new.starts_at <> annaguara_schedule.resolve_start(new.starts_at at time zone 'Europe/Ljubljana') then
    raise exception using errcode = '22007', message = 'Use the earlier occurrence of a repeated Ljubljana time.';
  end if;
  select * into strict service from public.services where id = new.service_id for share;
  if service.archived_at is not null or (not service.active and
     (tg_op = 'INSERT' or new.service_id is distinct from old.service_id)) then
    raise exception using errcode = '23514', message = 'Choose an active, unarchived service.';
  end if;
  new.capacity := coalesce(new.capacity, service.default_capacity);
  if service.service_type = 'individual' and new.capacity <> 1 then
    raise exception using errcode = '23514', message = 'Individual appointments require one place.';
  end if;
  expected_end := new.starts_at + make_interval(mins => service.duration_min);
  if new.ends_at is not null and new.ends_at <> expected_end then
    raise exception using errcode = '23514', message = 'Appointment length must match the service duration.';
  end if;
  new.ends_at := expected_end;
  return new;
end;
$$;
create trigger appointment_validate before insert or update on public.appointment_slots
for each row execute function annaguara_schedule.validate_slot();
create trigger appointment_updated before update on public.appointment_slots
for each row execute function annaguara_catalog.touch();

-- In D1 every future slot is empty. Phase E must exclude occupied slots from duration changes.
create function annaguara_schedule.service_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.service_type <> old.service_type or (new.archived_at is not null and old.archived_at is null))
     and exists (select 1 from public.appointment_slots where service_id = new.id
                 and withdrawn_at is null and ends_at > clock_timestamp()) then
    raise exception using errcode = '23514', message = 'Withdraw outstanding appointments before archiving or changing type.';
  end if;
  if new.duration_min <> old.duration_min then
    update public.appointment_slots set ends_at = null where service_id = new.id
      and withdrawn_at is null and starts_at > clock_timestamp();
  end if;
  return null;
end;
$$;
create trigger service_appointment_intervals after update of archived_at, service_type, duration_min on public.services
for each row when ((old.archived_at, old.service_type, old.duration_min) is distinct from
                   (new.archived_at, new.service_type, new.duration_min))
execute function annaguara_schedule.service_changed();

alter table public.appointment_slots enable row level security;
revoke all on public.appointment_slots from public, anon, authenticated, service_role;
grant select (id, service_id, starts_at, ends_at, capacity) on public.appointment_slots to anon, authenticated;
create policy published_future_appointments on public.appointment_slots for select to anon, authenticated
  using (withdrawn_at is null and starts_at > statement_timestamp() and annaguara_catalog.published(service_id));

create view public.public_appointment_slots with (security_invoker = true, security_barrier = true) as
select a.id as slot_id, s.slug as service_slug, a.starts_at, a.ends_at, a.capacity as available_places
from public.appointment_slots a join public.services s on s.id = a.service_id;
revoke all on public.public_appointment_slots from public, anon, authenticated, service_role;
grant select on public.public_appointment_slots to anon, authenticated;

create function public.read_public_availability(p_from timestamptz, p_until timestamptz, p_service_slug text default null)
returns setof public.public_appointment_slots language sql stable security invoker set search_path = '' as $$
  select v.* from public.public_appointment_slots v
  where v.starts_at >= p_from and v.starts_at < p_until and (p_service_slug is null or v.service_slug = p_service_slug)
  order by v.starts_at, v.slot_id
$$;

create function public.read_staff_schedule(p_from timestamptz, p_until timestamptz)
returns setof public.appointment_slots language plpgsql stable security definer set search_path = '' as $$
begin
  if not annaguara_catalog.is_staff() then raise insufficient_privilege; end if;
  return query select a.* from public.appointment_slots a
    where p_from < p_until and a.starts_at < p_until and a.ends_at > p_from order by a.starts_at, a.id;
end;
$$;

create function annaguara_schedule.begin_staff_write() returns void
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.admin_profiles where id = (select auth.uid()) for share;
  if not found or not annaguara_catalog.is_staff() then raise insufficient_privilege; end if;
  perform annaguara_schedule.lock_calendar();
end;
$$;

create function public.create_appointment(p_service_id uuid, p_local_start timestamp, p_capacity integer default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  slot_id uuid;
begin
  perform annaguara_schedule.begin_staff_write();
  insert into public.appointment_slots(service_id, starts_at, capacity)
    values (p_service_id, annaguara_schedule.resolve_start(p_local_start), p_capacity)
    returning id into slot_id;
  return slot_id;
end;
$$;

create function public.update_appointment(p_id uuid, p_expected_version timestamptz, p_service_id uuid,
                                          p_local_start timestamp, p_capacity integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform annaguara_schedule.begin_staff_write();
  update public.appointment_slots set service_id = p_service_id, starts_at = annaguara_schedule.resolve_start(p_local_start),
    ends_at = null, capacity = p_capacity where id = p_id and withdrawn_at is null and updated_at = p_expected_version;
  if not found then raise exception using errcode = '40001', message = 'Appointment changed. Reload the schedule.'; end if;
end;
$$;

create function public.withdraw_appointment(p_id uuid, p_expected_version timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform annaguara_schedule.begin_staff_write();
  update public.appointment_slots set withdrawn_at = clock_timestamp()
    where id = p_id and withdrawn_at is null and updated_at = p_expected_version;
  if not found then raise exception using errcode = '40001', message = 'Appointment changed. Reload the schedule.'; end if;
end;
$$;

revoke all on all functions in schema annaguara_schedule from public, anon, authenticated, service_role;
revoke all on function public.create_appointment(uuid,timestamp,integer),
  public.update_appointment(uuid,timestamptz,uuid,timestamp,integer), public.withdraw_appointment(uuid,timestamptz),
  public.read_staff_schedule(timestamptz,timestamptz), public.read_public_availability(timestamptz,timestamptz,text)
  from public, anon, authenticated, service_role;
grant execute on function public.create_appointment(uuid,timestamp,integer),
  public.update_appointment(uuid,timestamptz,uuid,timestamp,integer), public.withdraw_appointment(uuid,timestamptz),
  public.read_staff_schedule(timestamptz,timestamptz) to authenticated;
grant execute on function public.read_public_availability(timestamptz,timestamptz,text) to anon, authenticated;
commit;
