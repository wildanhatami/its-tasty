-- Hanya di Preview. Seluruh perubahan peran dan isi dibatalkan.
begin;
insert into auth.users(id,email) select ('30000000-0000-4000-8000-00000000000'||n)::uuid,'site'||n||'@example.invalid' from generate_series(1,3) n;
insert into auth.identities(provider_id,user_id,identity_data,provider)
select id::text,id,jsonb_build_object('sub',id::text,'email',email,'email_verified',true),'google'
from auth.users where email in ('site1@example.invalid','site2@example.invalid','site3@example.invalid');
update public.catalog_admins set is_owner=false where is_owner;
insert into public.catalog_admins(email,is_owner) values('site1@example.invalid',true),('site2@example.invalid',false);
set local role authenticated;
do $$
declare n int; old_revision int;
begin
 select revision into old_revision from public.site_pages where section='about';
 for n in 1..3 loop
 perform set_config('request.jwt.claims',jsonb_build_object('sub','30000000-0000-4000-8000-00000000000'||n,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 if public.authorize_catalog_admin() is distinct from (n<3) then raise exception 'akses %',n; end if;
 if public.site_owner() is distinct from (n=1) then raise exception 'hak pemilik %',n; end if;
 update public.site_contacts set instagram='uji_'||n where id=1;
 if found is distinct from (n=1) then raise exception 'izin kontak %',n; end if;
 update public.site_pages set title='Halaman '||n where section='home';
 if found is distinct from (n<3) then raise exception 'izin halaman %',n; end if;
 if n=2 then
  update public.site_pages set title='Cerita' where section='about' and revision=old_revision;
  if not found then raise exception 'simpan halaman'; end if;
  update public.site_pages set title='Suntingan lama' where section='about' and revision=old_revision;
  if found then raise exception 'konflik'; end if;
  begin
   update public.site_pages set photo=gen_random_uuid(),alt='Belum ada' where section='about';
   raise exception 'foto tidak ditolak';
  exception when raise_exception then if sqlerrm<>'Foto belum lengkap' then raise; end if; end;
 end if;
 if has_table_privilege('public.catalog_admins','UPDATE') or has_table_privilege('private.site_backup','SELECT') then raise exception 'akses privat'; end if;
 end loop;
end $$;
reset role;
update public.catalog_admins set active=false where email='site1@example.invalid';
set local role authenticated;
set local request.jwt.claims='{"sub":"30000000-0000-4000-8000-000000000001","app_metadata":{"provider":"google"}}';
do $$ begin
 update public.site_contacts set slogan='ditolak';
 if found or public.site_owner() then raise exception 'pemilik dicabut'; end if;
 update public.site_pages set title='ditolak';
 if found then raise exception 'akses dicabut'; end if;
end $$;
set local role anon;
do $$ begin
 if has_any_column_privilege('public.site_contacts','UPDATE') or has_any_column_privilege('public.site_pages','UPDATE')
 or public.site_snapshot()->'contacts'->>'instagram' is distinct from 'uji_1'
 or public.site_snapshot()->'about'->>'title' is distinct from 'Cerita'
 then raise exception 'kontak tertimpa atau izin publik'; end if;
end $$;
select 'lulus' as hasil;
rollback;
