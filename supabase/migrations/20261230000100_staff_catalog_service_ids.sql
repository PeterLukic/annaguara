begin;
-- D1's staff schedule references service UUIDs, including services hidden by public RLS.
-- Preserve the existing signature, grants and staff authorization.
create or replace function public.admin_service_catalog() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not annaguara_catalog.is_staff() then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object(
            'databaseId', s.id, 'active', s.active, 'version', s.updated_at) order by s.position), '[]'::jsonb)
          from public.public_services v join public.services s on s.slug = v.id where s.archived_at is null);
end;
$$;
commit;
