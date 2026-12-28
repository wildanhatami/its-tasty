-- Jalankan hanya di lingkungan uji kosong. Semua perubahan dibatalkan.
begin;
insert into auth.users(id,email) select ('10000000-0000-4000-8000-00000000000'||n)::uuid,'test'||n||'@example.invalid' from generate_series(1,3) n;
insert into auth.identities(provider_id,user_id,identity_data,provider)
select id::text,id,jsonb_build_object('sub',id::text,'email',email,'email_verified',true),'google' from auth.users where email in ('test1@example.invalid','test2@example.invalid','test3@example.invalid');
insert into public.catalog_admins(email) values('test1@example.invalid'),('test2@example.invalid');
set local role authenticated;
do $$
declare n int;
begin
 for n in 1..3 loop
 perform set_config('request.jwt.claims',jsonb_build_object('sub','10000000-0000-4000-8000-00000000000'||n,'app_metadata',jsonb_build_object('provider','google'))::text,true);
 if public.authorize_catalog_admin() is distinct from (n<3) then raise exception 'otorisasi %',n; end if;
 if n=1 then
 insert into public.catalog(id,kind,name,description,variants) values ('20000000-0000-4000-8000-000000000001','product','test','','[{"id":"30000000-0000-4000-8000-000000000001","size":"Mini","price":25000}]');
 elsif n=2 then
 update public.catalog set description='diubah' where name='test' and revision=1;
 if not found then raise exception 'admin kedua'; end if;
 update public.catalog set description='konflik' where name='test' and revision=1;
 if found then raise exception 'konflik'; end if;
 insert into public.catalog(kind,name,description,price,items) values('fixed','paket','',35000,'[{"product":"20000000-0000-4000-8000-000000000001","variant":"30000000-0000-4000-8000-000000000001","count":2}]');
 begin
 delete from public.catalog where name='test';
 raise exception 'hapus tidak ditolak';
 exception when raise_exception then if sqlerrm not like 'Varian masih digunakan%' then raise; end if; end;
 else
 if exists(select 1 from public.catalog where name='test') then raise exception 'draf terbaca'; end if;
 update public.catalog set name='tidak sah' where name='test';
 if found then raise exception 'nonadmin bisa tulis'; end if;
 end if;
 if has_table_privilege('public.catalog_admins','INSERT') then raise exception 'izin admin bocor'; end if;
 end loop;
end $$;
reset role;
update public.catalog_admins set active=false where email='test1@example.invalid';
set local role authenticated;
set local request.jwt.claims='{"sub":"10000000-0000-4000-8000-000000000001","app_metadata":{"provider":"google"}}';
do $$ begin if public.authorize_catalog_admin() or exists(select from public.catalog where name='test') then raise exception 'akses belum dicabut'; end if; end $$;
set local role anon;
do $$ begin if exists(select from public.catalog where name='test') or has_table_privilege('public.catalog','INSERT') then raise exception 'anon'; end if; end $$;
select 'lulus' as hasil;
rollback;
