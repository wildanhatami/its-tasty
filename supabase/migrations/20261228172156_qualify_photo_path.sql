-- Rujuk nama file Storage secara eksplisit, bukan nama produk di subkueri.
alter policy read_catalog_images on storage.objects using (
 bucket_id='catalog' and exists(select 1 from public.catalog c
 where c.published and c.photo::text=(storage.foldername(storage.objects.name))[1]));
alter policy admin_cleanup_images on storage.objects using (
 bucket_id='catalog' and (select private.is_catalog_admin()) and
 not exists(select 1 from public.catalog c
 where c.photo::text=(storage.foldername(storage.objects.name))[1]));
