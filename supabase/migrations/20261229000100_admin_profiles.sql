begin;

create table public.admin_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  role text not null check (role in ('owner', 'admin')),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_profiles enable row level security;
revoke all on table public.admin_profiles from public, anon, authenticated, service_role;
grant select on table public.admin_profiles to authenticated;

create policy "Staff can read their own active profile"
on public.admin_profiles for select to authenticated
using (id = (select auth.uid()) and is_active);

create function public.touch_admin_profile_updated_at()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.touch_admin_profile_updated_at() from public, anon, authenticated, service_role;
create trigger admin_profiles_updated_at before update on public.admin_profiles
for each row execute function public.touch_admin_profile_updated_at();

commit;
