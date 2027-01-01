begin;

-- Replace the E1 signature so a legacy "release" cannot be mistaken for a reviewed last party.
drop function public.manage_reservation(uuid,text,bigint,text);
create function public.manage_reservation(p_id uuid,p_action text,p_amount bigint,p_disposition text,p_reimbursed boolean)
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
  -- Require the operator's acknowledgement on every path that records a cash refund.
  if p_action in ('refund','reject','cancel') and p.status='paid' and p.provider='on_site'
     and p_reimbursed is not true then raise check_violation; end if;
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

  if target<>'confirmed' then
    if p_disposition is null or p_disposition not in ('shared','release','remove') or
       p_amount is distinct from (case when p.status='paid' then p.received_cents else 0::bigint end) then
      raise exception using errcode='23514',message='Review closure disposition and full refund amount.';
    end if;
    -- The calendar and target rows are locked. Exclude the party being closed.
    if (p_disposition='shared') is distinct from exists (
      select 1 from public.reservations where slot_id=a.id and id<>r.id and status in ('pending','confirmed')
    ) then
      raise exception using errcode='40001',message='Review the current parties and slot disposition.';
    end if;
  end if;
  update public.reservations set status=target,updated_at=clock_timestamp() where id=r.id;
  if target<>'confirmed' then
    if p.status='paid' then perform annaguara_booking.record_payment(p,'refunded',actor);
    elsif p.status in ('pending','unpaid') then perform annaguara_booking.record_payment(p,'cancelled',actor); end if;
    if p_disposition='shared' then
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

revoke all on function public.manage_reservation(uuid,text,bigint,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.manage_reservation(uuid,text,bigint,text,boolean) to authenticated;

-- Resolve blank policies before booking reads them. E1 snapshots the same stored text the visitor sees.
create function annaguara_booking.apply_default_policies() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.policy_en ~ '^[[:space:]]*$' then
    new.policy_en := 'The studio reviews each cancellation request before deciding whether to refund the payment.';
  end if;
  if new.policy_sl ~ '^[[:space:]]*$' then
    new.policy_sl := 'Studio pregleda vsako zahtevo za odpoved, preden se odloči o vračilu plačila.';
  end if;
  return new;
end $$;
revoke all on function annaguara_booking.apply_default_policies() from public,anon,authenticated,service_role;
create trigger booking_policy_defaults before insert or update of policy_en,policy_sl on public.payment_settings
for each row execute function annaguara_booking.apply_default_policies();

-- Invalidate open quotes only if the displayed policy changes on upgrade.
update public.payment_settings set policy_en=policy_en,policy_sl=policy_sl,version=version+1,updated_at=clock_timestamp()
where policy_en ~ '^[[:space:]]*$' or policy_sl ~ '^[[:space:]]*$';

-- Dashboard needs lifetime balances, independent of its upcoming schedule. RLS applies to each input.
create function public.staff_payment_totals() returns table(gross_cents bigint, refunded_cents bigint,
  outstanding_cents bigint, includes_simulated boolean)
language plpgsql stable security invoker set search_path='' as $$
begin
  if not annaguara_catalog.is_staff() then raise insufficient_privilege; end if;
  return query select coalesce(sum(p.received_cents),0)::bigint, coalesce(sum(f.amount_cents),0)::bigint,
    coalesce(sum(p.due_cents) filter (where p.method='appointment' and p.status='unpaid'
      and r.status in ('pending','confirmed')),0)::bigint,
    coalesce(bool_or(p.provider='qa_simulator'),false)
  from public.payments p join public.reservations r on r.id=p.reservation_id
  left join public.refunds f on f.payment_id=p.id and f.state='succeeded';
end $$;
revoke all on function public.staff_payment_totals() from public,anon,authenticated,service_role;
grant execute on function public.staff_payment_totals() to authenticated;
commit;
