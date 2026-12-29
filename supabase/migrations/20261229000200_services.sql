begin;

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(slug) <= 100 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  service_type text not null check (service_type in ('individual','group')),
  default_capacity integer not null check (default_capacity between 1 and 1000),
  pricing_mode text not null check (pricing_mode in ('perParticipant','perBooking')),
  participant_term text not null check (participant_term in ('participants','children')),
  unit_cents integer not null check (unit_cents between 0 and 99999999),
  duration_min integer not null check (duration_min between 1 and 1440),
  image_path text not null check (
    image_path in ('/images/annaguara-hero.png','/images/individual-session.png','/images/creative-children.png',
                   '/images/personal-growth.png','/images/relaxation-harmony.png')
    or image_path ~ '^/service-images/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$'
  ),
  position integer not null check (position > 0),
  active boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (service_type = 'group' or (default_capacity = 1 and pricing_mode = 'perBooking' and participant_term = 'participants')),
  check (archived_at is null or not active),
  live_position integer generated always as (case when archived_at is null then position end) stored,
  unique (live_position) deferrable initially deferred
);

create index services_visible_position on public.services (position) where active and archived_at is null;

create table public.service_translations (
  service_id uuid not null references public.services(id) on delete restrict,
  locale text not null check (locale in ('en','sl')),
  name text not null,
  short_description text not null,
  full_description text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (service_id, locale),
  check (name !~ '^[[:space:]]|[[:space:]]$' and length(name) between 1 and 100),
  check (short_description !~ '^[[:space:]]|[[:space:]]$' and length(short_description) between 1 and 300),
  check (full_description !~ '^[[:space:]]|[[:space:]]$' and length(full_description) between 1 and 3000)
);

create schema annaguara_catalog;
revoke all on schema annaguara_catalog from public, anon, authenticated, service_role;
grant usage on schema annaguara_catalog to anon, authenticated;

create function annaguara_catalog.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  return new;
end;
$$;
create trigger services_updated before update on public.services
for each row execute function annaguara_catalog.touch();
create trigger service_translations_updated before update on public.service_translations
for each row execute function annaguara_catalog.touch();

-- A trusted operator editing a translation directly must also invalidate open staff drafts.
create function annaguara_catalog.translation_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    update public.services set updated_at = clock_timestamp() where id = old.service_id;
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.service_id <> old.service_id) then
    update public.services set updated_at = clock_timestamp() where id = new.service_id;
  end if;
  return null;
end;
$$;
create trigger service_text_revision after insert or update or delete on public.service_translations
for each row execute function annaguara_catalog.translation_changed();

-- Evaluates the parent and both locale rows without recursively invoking their policies.
create function annaguara_catalog.published(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.services s where s.id = target and s.active and s.archived_at is null
    and (select count(*) from public.service_translations t where t.service_id = target) = 2
  )
$$;

alter table public.services enable row level security;
alter table public.service_translations enable row level security;
revoke all on public.services, public.service_translations from public, anon, authenticated, service_role;
grant select (id, slug, service_type, default_capacity, pricing_mode, participant_term, unit_cents, duration_min, image_path, position)
  on public.services to anon, authenticated;
grant select (service_id, locale, name, short_description, full_description)
  on public.service_translations to anon, authenticated;
create policy published_services on public.services for select to anon, authenticated
  using (annaguara_catalog.published(id));
create policy published_translations on public.service_translations for select to anon, authenticated
  using (annaguara_catalog.published(service_id));

create view public.public_services with (security_invoker = true, security_barrier = true) as
select s.slug as id, s.service_type as "serviceType", s.default_capacity as "defaultCapacity",
       s.pricing_mode as "pricingMode", s.participant_term as "participantTerm",
       s.unit_cents as "priceCents", s.duration_min as duration, s.image_path as image, s.position as "order",
       jsonb_build_object('en', coalesce(en.name, ''), 'sl', coalesce(sl.name, '')) as name,
       jsonb_build_object('en', coalesce(en.short_description, ''), 'sl', coalesce(sl.short_description, '')) as "shortDescription",
       jsonb_build_object('en', coalesce(en.full_description, ''), 'sl', coalesce(sl.full_description, '')) as "fullDescription"
from public.services s
left join public.service_translations en on en.service_id = s.id and en.locale = 'en'
left join public.service_translations sl on sl.service_id = s.id and sl.locale = 'sl';
revoke all on public.public_services from public, anon, authenticated, service_role;
grant select on public.public_services to anon, authenticated;

create function public.published_service_catalog() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(v) order by v."order"), '[]'::jsonb) from public.public_services v
$$;
revoke all on function public.published_service_catalog() from public, anon, authenticated, service_role;
grant execute on function public.published_service_catalog() to anon, authenticated;

create function annaguara_catalog.is_staff() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.admin_profiles where id = (select auth.uid())
                 and is_active and role in ('owner','admin'))
$$;

-- Privileged reads/writes recheck the caller. Direct table writes have no grants or policies.
create function public.admin_service_catalog() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not annaguara_catalog.is_staff() then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('active', s.active, 'version', s.updated_at)
                                   order by s.position), '[]'::jsonb)
          from public.public_services v join public.services s on s.slug = v.id where s.archived_at is null);
end;
$$;

create function public.manage_service(operation text, target_slug text, expected_version timestamptz, draft jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  item public.services;
  target_position integer;
  last_position integer;
  language text;
  photo text;
begin
  perform 1 from public.admin_profiles where id = (select auth.uid()) and is_active and role in ('admin','owner') for share;
  if not found then raise insufficient_privilege; end if;
  lock table public.services in share row exclusive mode;
  select count(*) into last_position from public.services where archived_at is null;
  if operation = 'create' then
    if expected_version is not null or target_slug !~ '^service-[0-9a-f-]{36}$' then raise invalid_parameter_value; end if;
    last_position := last_position + 1;
  else
    select * into item from public.services where slug = target_slug and archived_at is null;
    if item.id is null or item.updated_at is distinct from expected_version then
      raise exception using errcode = '40001', message = 'Service changed. Reload the catalog.';
    end if;
  end if;

  -- Each demo browser starts with future fixtures for these slugs until Phase D.
  if target_slug in ('individual','children','growth','harmony','group-meditation') and
     (operation = 'archive' or (operation = 'save' and draft->>'serviceType' is distinct from item.service_type)) then
    raise check_violation using message = 'Service has demo appointments.';
  end if;

  if operation in ('create','save') then
    photo := draft->>'image';
    if photo like '/service-images/%' and photo is distinct from item.image_path and not exists (
      select 1 from storage.objects where bucket_id = 'service-images' and name = substr(photo, 17)
    ) then raise check_violation using message = 'Service image missing.'; end if;
    if operation = 'create' then
      insert into public.services (slug, service_type, default_capacity, pricing_mode, participant_term,
        unit_cents, duration_min, image_path, active, position)
      values (target_slug, draft->>'serviceType', (draft->>'defaultCapacity')::integer, draft->>'pricingMode',
        draft->>'participantTerm', (draft->>'priceCents')::integer, (draft->>'duration')::integer,
        photo, (draft->>'active')::boolean, last_position) returning * into item;
    else
      update public.services set service_type = draft->>'serviceType', default_capacity = (draft->>'defaultCapacity')::integer,
        pricing_mode = draft->>'pricingMode', participant_term = draft->>'participantTerm', unit_cents = (draft->>'priceCents')::integer,
        duration_min = (draft->>'duration')::integer, image_path = photo, active = (draft->>'active')::boolean where id = item.id;
    end if;
    foreach language in array array['en','sl'] loop
      insert into public.service_translations(service_id, locale, name, short_description, full_description)
      values (item.id, language, regexp_replace(draft->'name'->>language, '^[[:space:]]+|[[:space:]]+$', '', 'g'), regexp_replace(draft->'shortDescription'->>language, '^[[:space:]]+|[[:space:]]+$', '', 'g'),
              regexp_replace(draft->'fullDescription'->>language, '^[[:space:]]+|[[:space:]]+$', '', 'g'))
      on conflict (service_id,locale) do update set name = excluded.name,
        short_description = excluded.short_description, full_description = excluded.full_description;
    end loop;
  elsif operation = 'archive' then
    update public.services set archived_at = now(), active = false where id = item.id;
    update public.services set position = position - 1 where archived_at is null and position > item.position;
    return;
  elsif operation = 'status' then
    update public.services set active = (draft->>'active')::boolean where id = item.id;
    return;
  elsif operation is distinct from 'move' then
    raise invalid_parameter_value;
  end if;

  target_position := (draft->>'order')::integer;
  if target_position is null or target_position not between 1 and last_position then raise invalid_parameter_value; end if;
  if item.position <> target_position then
    update public.services set position = case when id = item.id then target_position
        when target_position < item.position then position + 1 else position - 1 end
      where archived_at is null and position between least(item.position,target_position) and greatest(item.position,target_position);
  end if;
end;
$$;

revoke all on all functions in schema annaguara_catalog from public, anon, authenticated, service_role;
grant execute on function annaguara_catalog.published(uuid) to anon, authenticated;
grant execute on function annaguara_catalog.is_staff() to authenticated;
revoke all on function public.admin_service_catalog(), public.manage_service(text,text,timestamptz,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_service_catalog(), public.manage_service(text,text,timestamptz,jsonb) to authenticated;
commit;
