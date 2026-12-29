-- QA only. The entire batch succeeds or rolls back. Slot UUIDs belong to one Ljubljana anchor day.
begin;
do $$
declare
  anchor_day date := (statement_timestamp() at time zone 'Europe/Ljubljana')::date;
  f record;
  service public.services;
  existing public.appointment_slots;
  slot_id uuid;
  start_instant timestamptz;
  end_instant timestamptz;
begin
  perform annaguara_schedule.lock_calendar();
  for f in select * from (values
    (1, 'individual',       2, time '08:00'),
    (2, 'children',         3, time '14:00'),
    (3, 'growth',           7, time '16:00'),
    (4, 'group-meditation', 5, time '18:00'),
    (5, 'harmony',         10, time '10:30'),
    (6, 'harmony',         10, time '12:30')
  ) as fixtures(sequence, slug, day_offset, local_time) order by sequence loop
    select * into service from public.services where slug = f.slug for share;
    if not found or not annaguara_catalog.published(service.id) then
      raise exception 'Missing or unpublished QA service: %', f.slug;
    end if;
    if f.slug = 'group-meditation' and service.unit_cents <> 0 then
      raise exception 'The free QA fixture requires group-meditation to cost zero. Review its edited price.';
    end if;
    slot_id := ('ad100000-0000-4000-8000-' || to_char(anchor_day, 'YYYYMMDD') || lpad(f.sequence::text, 4, '0'))::uuid;
    start_instant := annaguara_schedule.resolve_start((anchor_day + f.day_offset) + f.local_time);
    end_instant := start_instant + make_interval(mins => service.duration_min);

    select * into existing from public.appointment_slots where id = slot_id;
    if found then
      if existing.withdrawn_at is not null or
         (existing.service_id, existing.starts_at, existing.ends_at, existing.capacity)
          is distinct from (service.id, start_instant, end_instant, service.default_capacity) then
        raise exception 'Edited or withdrawn QA fixture % for % on % at %. Batch cancelled.',
                        slot_id, f.slug, anchor_day + f.day_offset, f.local_time;
      end if;
      continue;
    end if;

    select * into existing from public.appointment_slots where withdrawn_at is null
      and tstzrange(starts_at, ends_at, '[)') && tstzrange(start_instant, end_instant, '[)')
      order by starts_at limit 1;
    if found then
      raise exception 'QA fixture % on % at % conflicts with slot %. Batch cancelled.',
                      f.slug, anchor_day + f.day_offset, f.local_time, existing.id;
    end if;
    insert into public.appointment_slots(id, service_id, starts_at, capacity)
      values (slot_id, service.id, start_instant, service.default_capacity);
  end loop;
  raise notice 'Verified six appointment fixtures for Ljubljana anchor %.', anchor_day;
end;
$$;
commit;
