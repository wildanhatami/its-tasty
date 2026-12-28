alter table public.catalog_admins add column is_owner boolean not null default false;
create unique index catalog_single_owner on public.catalog_admins (is_owner) where is_owner;

create function private.is_site_owner() returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_catalog_admin() and exists (
  select from public.catalog_admins where user_id=auth.uid() and active and is_owner);
$$;
revoke all on function private.is_site_owner() from public,anon;
grant execute on function private.is_site_owner() to authenticated;

create table public.site_pages (
 section text primary key check(section in ('home','about')),
 title text not null check(length(trim(title)) between 1 and 72),
 accent text not null check(length(accent)<=48),
 body text not null check(length(trim(body)) between 1 and 3200),
 location text not null default '',
 gallery text not null default '',
 photo uuid unique,
 alt text not null default '' check(length(alt)<=160),
 revision integer not null default 1,
 check ((section='home' and length(trim(location)) between 1 and 60
   and length(trim(gallery)) between 1 and 80 and length(body)<=360)
   or (section='about' and location='' and gallery='')),
 check ((section='about' and photo is null and alt='') or length(trim(alt))>0)
);
create table public.site_contacts (
 id integer primary key default 1 check(id=1),
 slogan text not null check(length(trim(slogan)) between 1 and 120),
 address text not null check(length(trim(address)) between 1 and 300),
 maps text not null check(length(maps)<=1024 and maps ~ '^https://(maps[.]app[.]goo[.]gl/[-_a-zA-Z0-9]+([?][^[:space:]]*)?|(www[.])?google[.]com/maps/[^[:space:]]+)$'),
 whatsapp text not null check(whatsapp ~ '^[1-9][0-9]{7,14}$'),
 instagram text not null check(instagram ~ '^[a-zA-Z0-9_][a-zA-Z0-9_.]{0,29}$' and instagram !~ '[.]$|[.][.]'),
 tiktok text not null check(tiktok ~ '^[a-zA-Z0-9_][a-zA-Z0-9_.]{0,23}$' and tiktok !~ '[.]$|[.][.]'),
 revision integer not null default 1
);

-- Gambar bawaan Beranda tetap tersedia secara lokal sampai diganti.
insert into public.site_pages(section,title,accent,body,location,gallery,alt) values
 ('home','Kue pilihan untuk','hari terbaikmu.','Dari bento cake hingga burnt cheesecake, kami membuat kue untuk merayakan hari istimewa dan menemani sore biasa.','Sepatan, Tangerang','Terbaru dari dapur kami','Kue cokelat dengan hiasan krim dan cokelat leleh'),
 ('about','Dari dapur kecil di','Sepatan.',E'It’s Tasty adalah dapur kue rumahan di Pisangan Jaya, Tangerang. Kami suka bagaimana satu kotak kecil bisa membuat orang berkumpul, memotong kue, lalu berbagi cerita.\n\nKami membuat bento cake untuk perayaan kecil dan burnt cheesecake dengan permukaan karamel serta bagian tengah yang lembut. Untuk mengenal dapur kami lebih dekat, sapa kami di Instagram.','','','')
on conflict do nothing;
insert into public.site_contacts(slogan,address,maps,whatsapp,instagram,tiktok) values
 ('Kue rumahan dari Sepatan, Tangerang.',E'Jl. Ahmad Yani, Kp. Sarakan RT 002/003\nPisangan Jaya, Sepatan, Banten 15520','https://maps.app.goo.gl/i5syToFi6SGK4HsH9?g_st=aw','6285718314942','itstasty.id','itstasty.id')
on conflict do nothing;

alter table public.site_pages enable row level security;
alter table public.site_contacts enable row level security;
revoke all on public.site_pages,public.site_contacts from public,anon,authenticated;
grant select on public.site_pages,public.site_contacts to anon,authenticated;
grant update(title,accent,body,location,gallery,photo,alt) on public.site_pages to authenticated;
grant update(slogan,address,maps,whatsapp,instagram,tiktok) on public.site_contacts to authenticated;
create policy published_pages on public.site_pages for select to anon,authenticated using(true);
create policy published_contacts on public.site_contacts for select to anon,authenticated using(true);
create policy edit_pages on public.site_pages for update to authenticated
 using((select private.is_catalog_admin())) with check((select private.is_catalog_admin()));
create policy edit_contacts on public.site_contacts for update to authenticated
 using((select private.is_site_owner())) with check((select private.is_site_owner()));

create function public.site_owner() returns boolean language sql stable security invoker set search_path='' as $$
 select private.is_site_owner();
$$;
revoke all on function public.site_owner() from public,anon;
grant execute on function public.site_owner() to authenticated;
create function public.site_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('home',(select to_jsonb(p) from public.site_pages p where section='home'),
  'about',(select to_jsonb(p) from public.site_pages p where section='about'),
  'contacts',(select to_jsonb(c) from public.site_contacts c where id=1));
$$;
revoke all on function public.site_snapshot() from public;
grant execute on function public.site_snapshot() to anon,authenticated;

create table private.site_backup (
 section text primary key, previous jsonb not null, saved_at timestamptz not null default now()
);
revoke all on private.site_backup from public,anon,authenticated;
create function private.site_version() returns trigger language plpgsql security definer set search_path='' as $$
declare section_key text := 'contacts';
begin
 if tg_table_name='site_pages' then
  section_key:=old.section;
  if new.photo is not null and new.photo is distinct from old.photo then
   if (select count(*) from storage.objects o where o.bucket_id='site-images'
     and o.owner_id=auth.uid()::text
     and o.name in (new.photo::text||'/480.webp',new.photo::text||'/960.webp',new.photo::text||'/1440.webp'))<>3
     then raise exception 'Foto belum lengkap'; end if;
  end if;
 end if;
 insert into private.site_backup(section,previous) values(section_key,to_jsonb(old))
 on conflict(section) do update set previous=excluded.previous,saved_at=now();
 new.revision:=old.revision+1;
 return new;
end $$;
revoke all on function private.site_version() from public,anon,authenticated;
create trigger page_version before update on public.site_pages for each row execute function private.site_version();
create trigger contacts_version before update on public.site_contacts for each row execute function private.site_version();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('site-images','site-images',false,2097152,array['image/webp']);
create function private.site_image_unused(folder text) returns boolean
 language sql stable security definer set search_path='' as $$
 select not exists(select from public.site_pages where photo::text=folder)
 and not exists(select from private.site_backup where previous->>'photo'=folder);
$$;
revoke all on function private.site_image_unused(text) from public,anon;
grant execute on function private.site_image_unused(text) to authenticated;
create policy site_photos_read on storage.objects for select to anon,authenticated using (
 bucket_id='site-images' and exists(select from public.site_pages p
 where p.photo::text=(storage.foldername(storage.objects.name))[1]));
create policy site_admin_photos on storage.objects for select to authenticated using (
 bucket_id='site-images' and (select private.is_catalog_admin()));
create policy site_upload on storage.objects for insert to authenticated with check (
 bucket_id='site-images' and (select private.is_catalog_admin()) and owner_id=(select auth.uid())::text
 and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(480|960|1440)[.]webp$');
create policy site_cleanup on storage.objects for delete to authenticated using (
 bucket_id='site-images' and (select private.is_catalog_admin())
 and private.site_image_unused((storage.foldername(storage.objects.name))[1]));
