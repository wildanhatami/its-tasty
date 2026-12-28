-- Hanya pemilik aktif boleh mengubah isi dan foto website.
-- Pembacaan konten terbit serta akses katalog tetap memakai kebijakan lama.
alter policy edit_pages on public.site_pages
 using ((select private.is_site_owner()))
 with check ((select private.is_site_owner()));

alter policy site_admin_photos on storage.objects
 using (bucket_id='site-images' and (select private.is_site_owner()));

alter policy site_upload on storage.objects with check (
 bucket_id='site-images' and (select private.is_site_owner()) and owner_id=(select auth.uid())::text
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(480|960|1440)[.]webp$');

alter policy site_cleanup on storage.objects using (
 bucket_id='site-images' and (select private.is_site_owner())
 and private.site_image_unused((storage.foldername(storage.objects.name))[1]));
