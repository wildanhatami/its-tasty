-- Hanya untuk database uji. Tidak mengubah akun asli atau memerlukan produk terbit.
begin;
update private.menu_config set writable=true;
insert into auth.users(id,email) select ('41000000-0000-4000-8000-00000000000'||n)::uuid,'studio'||n||'@example.invalid' from generate_series(1,2) n;
insert into auth.identities(provider_id,user_id,identity_data,provider)
 select id::text,id,jsonb_build_object('sub',id::text,'email',email,'email_verified',true),'google'
 from auth.users where email in ('studio1@example.invalid','studio2@example.invalid');
insert into public.catalog_admins(email) values ('studio1@example.invalid'),('studio2@example.invalid');
set local role authenticated;
set local request.jwt.claims='{"sub":"41000000-0000-4000-8000-000000000001","app_metadata":{"provider":"google"}}';
do $$ declare
 id uuid:='42000000-0000-4000-8000-000000000001';
 d jsonb:='{"id":"42000000-0000-4000-8000-000000000001","name":"Uji studio privat","description":"","ingredients":"","category":"Modern","photo":null,"kind":"product","variants":[{"id":"43000000-0000-4000-8000-000000000001","size":"15 cm","flavor":"Pandan","unit":"paket","price":0,"box":0,"eligible":true}],"items":[],"split":false,"price":0,"quantity":0}';
begin
 if not public.authorize_catalog_admin() or has_table_privilege('public.catalog','UPDATE') or has_table_privilege('private.menu','SELECT') then raise exception 'izin salah'; end if;
 perform public.catalog_change('save',id,0,d);
 begin
  perform public.catalog_change('save',id,0,d);
  raise exception 'tab lama diterima';
 exception when raise_exception then if sqlerrm not like 'Revisi berubah%' then raise; end if; end;
 perform public.catalog_change('review',id,1);
end $$;
set local role anon;
set local request.jwt.claims='{}';
do $$ begin
 if public.catalog_read()::text like '%Uji studio privat%' then raise exception 'draf terlihat'; end if;
 if has_function_privilege('public.catalog_change(text,uuid,bigint,jsonb)','execute') then raise exception 'anon dapat menulis'; end if;
 begin
  perform public.catalog_read(true);
  raise exception 'anon dapat membuka studio';
 exception when raise_exception then if sqlerrm <> 'Akses ditolak' then raise; end if; end;
end $$;
set local role authenticated;
set local request.jwt.claims='{"sub":"41000000-0000-4000-8000-000000000002","app_metadata":{"provider":"google"}}';
do $$ declare id uuid:='42000000-0000-4000-8000-000000000001';
begin
 if not public.authorize_catalog_admin() then raise exception 'akun kedua'; end if;
 if public.catalog_read(true)::text not like '%Uji studio privat%' then raise exception 'draf tidak dibagi'; end if;
 begin
  perform public.catalog_change('publish',id,1);
  raise exception 'terbit tanpa pratinjau sendiri';
 exception when raise_exception then if sqlerrm not like 'Pratinjau kembali%' then raise; end if; end;
 perform public.catalog_change('review',id,1);
 perform public.catalog_change('publish',id,1);
 if public.catalog_read()::text like '%Uji studio privat%' then raise exception 'komponen mempunyai kartu'; end if;
 begin
  perform public.catalog_change('publish',id,1);
  raise exception 'klik ganda';
 exception when raise_exception then if sqlerrm not like 'Revisi berubah%' then raise; end if; end;
end $$;
reset role;
update public.catalog_admins set active=false where email='studio2@example.invalid';
set local role authenticated;
do $$ begin
 perform public.catalog_change('delete','42000000-0000-4000-8000-000000000001',2);
 raise exception 'akun dinonaktifkan dapat menghapus';
exception when raise_exception then if sqlerrm not like 'Akses telah dicabut%' then raise; end if;
end $$;
select 'lulus' as hasil;
rollback;
