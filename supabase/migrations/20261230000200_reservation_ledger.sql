begin;
create schema annaguara_booking;
revoke all on schema annaguara_booking from public, anon, authenticated, service_role;

create table public.payment_settings (
  singleton boolean primary key default true check(singleton),
  card_enabled boolean not null default true,
  appointment_enabled boolean not null default true,
  policy_en text not null default '' check(length(policy_en)<=500),
  policy_sl text not null default '' check(length(policy_sl)<=500),
  version bigint not null default 1 check(version>0),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.admin_profiles
);
insert into public.payment_settings default values;

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('AG-' || gen_random_uuid()::text),
  request_key uuid not null unique, request_digest text not null check(request_digest ~ '^[0-9a-f]{64}$'),
  slot_id uuid not null references public.appointment_slots,
  service_id_at_booking uuid not null references public.services,
  status text not null check(status in ('pending','confirmed','rejected','cancelled')),
  count integer not null check(count between 1 and 1000),
  participant_term text not null check(participant_term in ('children','participants')),
  pricing_mode text not null check(pricing_mode in ('perBooking','perParticipant')),
  unit_cents integer not null check(unit_cents between 0 and 99999999),
  total_cents bigint not null check(total_cents = unit_cents::bigint *
    case when pricing_mode='perParticipant' then count else 1 end),
  method text check(method in ('appointment','card')),
  check ((total_cents=0) = (method is null)),
  name_en text not null, name_sl text not null,
  starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
  customer_name text check(length(btrim(customer_name)) between 2 and 100),
  customer_email text check(length(customer_email)<=254 and customer_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  phone_e164 text check(phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  locale text not null check(locale in ('en','sl')), consent_at timestamptz not null,
  policy_version bigint not null check(policy_version>0), policy_text text not null check(length(policy_text)<=500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id,method,total_cents)
);
create index reservations_slot_status on public.reservations(slot_id,status);
create index reservations_schedule on public.reservations(status,starts_at);

create table public.reservation_status_history (
  id bigint generated always as identity primary key,
  reservation_id uuid not null references public.reservations,
  status text not null check(status in ('pending','confirmed','cancelled','rejected')),
  changed_at timestamptz not null default clock_timestamp(), actor_id uuid references public.admin_profiles,
  reason text not null check(reason in ('guest','simulator','staff')),
  disposition text check(disposition in ('retained','removed','released','unavailable'))
);
create index reservation_history_order on public.reservation_status_history(reservation_id,changed_at,id);

create table public.payments (
  id uuid primary key default gen_random_uuid(), reservation_id uuid not null unique,
  method text not null check(method in ('card','appointment')), provider text not null,
  check((method='card' and provider='qa_simulator') or (method='appointment' and provider='on_site')),
  status text not null check(status in ('pending','unpaid','paid','refunded','cancelled')),
  due_cents bigint not null check(due_cents>0), received_cents bigint not null,
  check(received_cents=case when status in ('paid','refunded') then due_cents else 0 end),
  foreign key(reservation_id,method,due_cents) references public.reservations(id,method,total_cents),
  currency text not null default 'EUR' check(currency='EUR'),
  provider_payment_id text unique, checkout_id text unique, hold_until timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(id,received_cents)
);
create index payments_status_hold on public.payments(status,hold_until);
create index payments_method_status on public.payments(method,status);
create table public.payment_history (
  id bigint generated always as identity primary key, payment_id uuid not null references public.payments,
  status text not null check(status in ('pending','unpaid','paid','refunded','cancelled')),
  changed_at timestamptz not null default clock_timestamp(), actor_id uuid references public.admin_profiles,
  source text not null check(source in ('guest','simulator','staff'))
);
create index payment_history_order on public.payment_history(payment_id,changed_at,id);

create table public.refunds (
  id uuid primary key default gen_random_uuid(), payment_id uuid not null,
  amount_cents bigint not null check(amount_cents>0),
  foreign key(payment_id,amount_cents) references public.payments(id,received_cents),
  state text not null check(state in ('requested','processing','succeeded','failed')),
  request_key uuid not null unique, provider_refund_id text unique, requested_by uuid references public.admin_profiles,
  requested_at timestamptz not null default clock_timestamp(), settled_at timestamptz, error_code text,
  check((state='succeeded')=(settled_at is not null))
);
create unique index refunds_one_live on public.refunds(payment_id) where state in ('requested','processing','succeeded');
create index refunds_queue on public.refunds(state,requested_at);

do $$
declare t text;
begin
  foreach t in array array['reservations','reservation_status_history','payments','payment_history','refunds','payment_settings'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy staff_read on public.%I for select to authenticated using ((select annaguara_catalog.is_staff()))',t);
  end loop;
end $$;
revoke all on sequence public.reservation_status_history_id_seq, public.payment_history_id_seq from public,anon,authenticated,service_role;

create function public.read_booking_settings() returns table(card_enabled boolean,appointment_enabled boolean,
  policy_en text,policy_sl text,version bigint) language sql stable security definer set search_path='' as $$
  select s.card_enabled,s.appointment_enabled,s.policy_en,s.policy_sl,s.version from public.payment_settings s where s.singleton
$$;
create function public.update_booking_settings(p_version bigint,p_card boolean,p_appointment boolean,p_en text,p_sl text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform annaguara_schedule.begin_staff_write();
  update public.payment_settings set version=version+1,card_enabled=p_card,appointment_enabled=p_appointment,
    policy_en=p_en,policy_sl=p_sl,updated_at=clock_timestamp(),updated_by=auth.uid() where singleton and version=p_version;
  if not found then raise exception using errcode='40001', message='Reload payment settings.'; end if;
end $$;

create function annaguara_booking.occupancy(p_slot uuid) returns integer language sql stable set search_path='' as $$
  select coalesce(sum(count),0)::integer from public.reservations where slot_id=p_slot and status in ('pending','confirmed')
$$;
create function annaguara_booking.public_places(p_slot uuid) returns integer language sql stable security definer set search_path='' as $$
  select a.capacity-annaguara_booking.occupancy(a.id) from public.appointment_slots a where a.id=p_slot
    and a.withdrawn_at is null and a.starts_at>statement_timestamp() and annaguara_catalog.published(a.service_id)
$$;
alter policy published_future_appointments on public.appointment_slots using (annaguara_booking.public_places(id)>0);
create or replace view public.public_appointment_slots with (security_invoker=true,security_barrier=true) as
select a.id as slot_id,s.slug as service_slug,a.starts_at,a.ends_at,annaguara_booking.public_places(a.id) as available_places
from public.appointment_slots a join public.services s on s.id=a.service_id
where annaguara_booking.public_places(a.id)>0;

revoke all on all functions in schema annaguara_booking from public,anon,authenticated,service_role;
grant usage on schema annaguara_booking to anon,authenticated;
grant execute on function annaguara_booking.public_places(uuid) to anon,authenticated;
revoke all on function public.read_booking_settings(),public.update_booking_settings(bigint,boolean,boolean,text,text) from public,anon,authenticated,service_role;
grant execute on function public.read_booking_settings() to anon,authenticated;
grant execute on function public.update_booking_settings(bigint,boolean,boolean,text,text) to authenticated;
commit;
