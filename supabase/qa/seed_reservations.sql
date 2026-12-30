-- QA only. Dedicated IDs persist across runs; a rerun never moves the original anchor.
begin;
do $$
declare
  d date := (now() at time zone 'Europe/Ljubljana')::date;
  f record; s public.services; a public.appointment_slots; p public.payments; k uuid; aid uuid;
  q jsonb; ref text; v bigint;
begin
  perform annaguara_schedule.lock_calendar();
  select version into strict v from public.payment_settings;
  for f in select * from (values
    (1,'children',4,2,'appointment'), (2,'individual',1,1,'card'),
    (3,'growth',3,1,'card'), (4,'group-meditation',5,1,null)
  ) as fixtures(i,slug,capacity,participants,method) loop
    aid := ('ae100000-0000-4000-8000-' || lpad(f.i::text,12,'0'))::uuid;
    k := ('ae110000-0000-4000-8000-' || lpad(f.i::text,12,'0'))::uuid;
    if exists(select from public.appointment_slots where id=aid) then
      if not exists(select from public.reservations where slot_id=aid and request_key=k) then
        raise exception 'Unexpected existing QA slot %. Review before retrying.',aid;
      end if;
      continue;
    end if;
    select * into strict s from public.services where slug=f.slug;
    insert into public.appointment_slots(id,service_id,starts_at,capacity)
    values(aid,s.id,annaguara_schedule.resolve_start((d+60+f.i)+time '08:00'),f.capacity) returning * into a;
    q := jsonb_build_object('slot_id',aid,'slug',s.slug,'starts_at',a.starts_at,'ends_at',a.ends_at,
      'unit_cents',s.unit_cents,'pricing_mode',s.pricing_mode,'participant_term',s.participant_term,
      'total_cents',s.unit_cents::bigint * case when s.pricing_mode='perParticipant' then f.participants else 1 end,
      'count',f.participants,'method',f.method,'locale','en','name','QA Fictional Visitor','email','fixture@example.invalid',
      'phone','+12025550144','policy_version',v,'consent',true);
    if f.method='card' then ref := annaguara_booking.create_qa_card_reservation(k,q);
    else ref := annaguara_booking.create_guest_reservation(k,q); end if;
    if f.i=3 then
      select pay.* into strict p from public.payments pay join public.reservations r on r.id=pay.reservation_id
        where r.reference=ref for update of pay;
      perform annaguara_booking.record_payment(p,'refunded',null);
    end if;
  end loop;
end $$;
commit;
