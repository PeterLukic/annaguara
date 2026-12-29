begin;
-- Refuse an existing bucket of the same name so an operator can review its policies and contents.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-images', 'service-images', true, 5242880, array['image/jpeg','image/png','image/webp']);

create policy "Active staff can add immutable service images" on storage.objects
for insert to authenticated with check (
  bucket_id = 'service-images' and (select annaguara_catalog.is_staff())
  and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$'
);
commit;
