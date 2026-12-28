-- Hanya di Preview berisi produk dan paket. Tidak menyentuh berkas fisik.
begin;
do $$ begin
  if not exists (select from public.catalog where kind = 'choice' and published)
    then raise exception 'Terbitkan paket bebas pilih di Preview terlebih dahulu'; end if;
end $$;
create temp table test_photos on commit drop as
  select photo::text as folder, kind from public.catalog where published;
grant select on test_photos to anon;
update public.catalog set published=false where kind='choice' and published;
set local role anon;
do $$ begin
  if exists(select from storage.objects o join test_photos t
    on t.folder=(storage.foldername(o.name))[1] where o.bucket_id='catalog' and t.kind='choice')
    then raise exception 'Foto draf terbaca'; end if;
  if exists(select from test_photos t where t.kind<>'choice' and
    (select count(*) from storage.objects o where bucket_id='catalog'
    and t.folder=(storage.foldername(o.name))[1])<>2)
    then raise exception 'Foto terbit tidak lengkap'; end if;
end $$;
reset role;
select 'lulus' as hasil;
rollback;
