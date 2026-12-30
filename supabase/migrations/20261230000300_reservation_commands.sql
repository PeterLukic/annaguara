begin;
create or replace function annaguara_schedule.validate_slot() returns trigger
language plpgsql set search_path = '' as $$
declare
  service public.services;
  expected_end timestamptz;
  occupied integer;
begin
  if tg_op = 'UPDATE' then
    if old.withdrawn_at is not null then
      raise exception using errcode = '23514', message = 'This appointment has been withdrawn.';
    end if;
    occupied := annaguara_booking.occupancy(old.id);
    if occupied > 0 then
      if new.withdrawn_at is not null or new.service_id <> old.service_id or new.starts_at <> old.starts_at
         or (new.ends_at is not null and new.ends_at <> old.ends_at)
         or new.capacity is null or new.capacity < occupied or old.ends_at <= clock_timestamp()
         or not exists (select 1 from public.services where id=old.service_id and service_type='group') then
        raise exception using errcode='23514', message='Occupied appointment permits group capacity changes only.';
      end if;
      new.ends_at := old.ends_at;
      return new;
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

create or replace function annaguara_schedule.service_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.service_type <> old.service_type or (new.archived_at is not null and old.archived_at is null))
     and exists (select 1 from public.appointment_slots where service_id = new.id
                 and withdrawn_at is null and ends_at > clock_timestamp()) then
    raise exception using errcode = '23514', message = 'Withdraw outstanding appointments before archiving or changing type.';
  end if;
  if new.duration_min <> old.duration_min then
    update public.appointment_slots set ends_at = null where service_id = new.id
      and withdrawn_at is null and starts_at > clock_timestamp() and annaguara_booking.occupancy(id)=0;
  end if;
  return null;
end;
$$;


-- Private entry points use separate EXECUTE grants for guest intake and trusted QA settlement.
create function annaguara_booking.book(p_key uuid,q jsonb,simulated boolean) returns text
language plpgsql security definer set search_path='' as $$
declare
  a public.appointment_slots; s public.services; cfg public.payment_settings;
  r public.reservations; p public.payments; n integer := (q->>'count')::integer;
  amount bigint; method text := q->>'method'; staff_source text;
  digest text := encode(sha256(convert_to(jsonb_build_array(q,simulated)::text,'UTF8')),'hex');
  en text; sl text;
begin
  perform annaguara_schedule.lock_calendar();
  select * into r from public.reservations where request_key=p_key;
  if found then
    if r.request_digest<>digest then raise exception using errcode='23505',message='Request key reused with different details.'; end if;
    return r.reference;
  end if;
  select * into strict a from public.appointment_slots where id=(q->>'slot_id')::uuid for update;
  select * into strict s from public.services where id=a.service_id for share;
  select * into strict cfg from public.payment_settings where singleton for share;
  if a.withdrawn_at is not null or a.starts_at<=clock_timestamp() or not annaguara_catalog.published(s.id)
    or n is null or n not between 1 and a.capacity-annaguara_booking.occupancy(a.id) then
    raise exception using errcode='23514',message='Appointment unavailable for requested party.';
  end if;
  amount := s.unit_cents::bigint * case when s.pricing_mode='perParticipant' then n else 1 end;
  if (s.slug,a.starts_at,a.ends_at,s.unit_cents,s.pricing_mode,amount,cfg.version,s.participant_term)
    is distinct from (q->>'slug',(q->>'starts_at')::timestamptz,(q->>'ends_at')::timestamptz,
      (q->>'unit_cents')::integer,q->>'pricing_mode',(q->>'total_cents')::bigint,(q->>'policy_version')::bigint,q->>'participant_term') then
    raise exception using errcode='40001',message='Review the current appointment, policy and price.';
  end if;
  if (simulated is distinct from (method is not distinct from 'card')) or
     (amount=0 and method is not null) or (amount>0 and
      (method is null or method not in ('appointment','card') or
       (method='appointment' and not cfg.appointment_enabled) or (method='card' and not cfg.card_enabled))) then
    raise exception using errcode='23514',message='Payment method unavailable.';
  end if;
  if q->'consent' is distinct from 'true'::jsonb or jsonb_typeof(q->'name') is distinct from 'string'
    or jsonb_typeof(q->'email') is distinct from 'string' or jsonb_typeof(q->'phone') is distinct from 'string'
    or btrim(q->>'name') !~ '[^[:space:]]' then raise check_violation; end if;
  select max(name) filter(where locale='en'), max(name) filter(where locale='sl') into en,sl
    from public.service_translations where service_id=s.id;
  staff_source := case when simulated then 'simulator' else 'guest' end;
  insert into public.reservations(request_key,request_digest,slot_id,service_id_at_booking,status,count,participant_term,
    pricing_mode,unit_cents,total_cents,method,name_en,name_sl,starts_at,ends_at,customer_name,customer_email,phone_e164,
    locale,consent_at,policy_version,policy_text)
  values(p_key,digest,a.id,s.id,case when simulated then 'confirmed' else 'pending' end,n,s.participant_term,
    s.pricing_mode,s.unit_cents,amount,method,en,sl,a.starts_at,a.ends_at,btrim(q->>'name'),btrim(q->>'email'),
    q->>'phone',q->>'locale',clock_timestamp(),cfg.version,
    case when q->>'locale'='sl' then cfg.policy_sl else cfg.policy_en end) returning * into r;
  insert into public.reservation_status_history(reservation_id,status,reason) values(r.id,r.status,staff_source);
  if amount>0 then
    insert into public.payments(reservation_id,method,provider,status,due_cents,received_cents)
    values(r.id,method,case when simulated then 'qa_simulator' else 'on_site' end,
      case when simulated then 'paid' else 'unpaid' end,amount,case when simulated then amount else 0 end) returning * into p;
    insert into public.payment_history(payment_id,status,source) values(p.id,p.status,staff_source);
  end if;
  return r.reference;
end $$;
create function annaguara_booking.create_guest_reservation(p_key uuid,q jsonb) returns text
language sql security definer set search_path='' as $$select annaguara_booking.book(p_key,q,false)$$;
create function annaguara_booking.create_qa_card_reservation(p_key uuid,q jsonb) returns text
language sql security definer set search_path='' as $$select annaguara_booking.book(p_key,q,true)$$;

-- Caller already owns the schedule and payment locks. The composite FK binds refunds to gross receipts.
create function annaguara_booking.record_payment(p public.payments,next_status text,actor uuid) returns void
language plpgsql set search_path='' as $$
begin
  if next_status='refunded' then
    insert into public.refunds(payment_id,amount_cents,state,request_key,requested_by,settled_at)
    values(p.id,p.received_cents,'succeeded',gen_random_uuid(),actor,clock_timestamp());
  end if;
  update public.payments set status=next_status,updated_at=clock_timestamp(),
    received_cents=case when next_status='paid' then due_cents else received_cents end where id=p.id;
  insert into public.payment_history(payment_id,status,source,actor_id) values(p.id,next_status,case when actor is null then 'simulator' else 'staff' end,actor);
end $$;

create function public.manage_reservation(p_id uuid,p_action text,p_amount bigint default 0,p_disposition text default 'release')
returns text language plpgsql security definer set search_path='' as $$
declare
  r public.reservations; a public.appointment_slots; p public.payments;
  target text; outcome text; actor uuid := auth.uid();
begin
  perform annaguara_schedule.begin_staff_write();
  select a0.* into strict a from public.appointment_slots a0 join public.reservations r0 on r0.slot_id=a0.id
    where r0.id=p_id for update of a0;
  select * into strict r from public.reservations where id=p_id for update;
  select * into p from public.payments where reservation_id=p_id for update;
  if p_action='collect' then
    if r.status<>'confirmed' or p.method is distinct from 'appointment' or p.status is distinct from 'unpaid'
       or p_amount is distinct from p.due_cents then raise check_violation; end if;
    perform annaguara_booking.record_payment(p,'paid',actor);
    return 'paid';
  elsif p_action='refund' then
    if p.status is distinct from 'paid' or p_amount is distinct from p.received_cents then raise check_violation; end if;
    perform annaguara_booking.record_payment(p,'refunded',actor);
    return 'refunded';
  end if;
  if r.ends_at<=clock_timestamp() then raise check_violation; end if;
  target := case when r.status='pending' and p_action='confirm' then 'confirmed'
                 when r.status='pending' and p_action='reject' then 'rejected'
                 when r.status='confirmed' and p_action='cancel' then 'cancelled' end;
  if target is null then raise check_violation; end if;
  update public.reservations set status=target,updated_at=clock_timestamp() where id=r.id;
  if target<>'confirmed' then
    if p_disposition is null or p_disposition not in ('release','remove') or
       p_amount is distinct from (case when p.status='paid' then p.received_cents else 0::bigint end) then
      raise exception using errcode='23514',message='Review closure disposition and full refund amount.';
    end if;
    if p.status='paid' then perform annaguara_booking.record_payment(p,'refunded',actor);
    elsif p.status in ('pending','unpaid') then perform annaguara_booking.record_payment(p,'cancelled',actor); end if;
    if annaguara_booking.occupancy(a.id)>0 then
      if p_disposition='remove' then raise check_violation; end if;
      outcome := 'retained';
    elsif p_disposition='remove' then outcome := 'removed';
    elsif a.starts_at<=clock_timestamp() then outcome := 'unavailable';
    else
      begin
        update public.appointment_slots set ends_at=null where id=a.id;
        outcome := 'released';
      exception when exclusion_violation or check_violation then outcome := 'unavailable';
      end;
    end if;
    if outcome in ('removed','unavailable') then
      update public.appointment_slots set withdrawn_at=clock_timestamp() where id=a.id;
    end if;
  end if;
  insert into public.reservation_status_history(reservation_id,status,actor_id,reason,disposition)
  values(r.id,target,actor,'staff',outcome);
  return coalesce(outcome,target);
end $$;

revoke all on function annaguara_booking.book(uuid,jsonb,boolean),annaguara_booking.create_guest_reservation(uuid,jsonb),
  annaguara_booking.create_qa_card_reservation(uuid,jsonb),annaguara_booking.record_payment(public.payments,text,uuid),
  public.manage_reservation(uuid,text,bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.manage_reservation(uuid,text,bigint,text) to authenticated;
commit;
