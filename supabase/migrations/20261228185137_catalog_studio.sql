-- Migrasi tambahan. Katalog lama dipertahankan sebagai salinan pemulihan.
lock table public.catalog in share row exclusive mode;
create table private.menu (
 id uuid primary key, rev bigint not null default 1,
 live_rev bigint, live jsonb, draft jsonb, active boolean not null default false,
 editor text, saved timestamptz not null default now(), created timestamptz not null default now(),
 check (live is not null or draft is not null), check (not active or live is not null)
);
create table private.menu_config (singleton boolean primary key default true check(singleton), writable boolean not null);
insert into private.menu_config(writable) values(false);
create table private.menu_reviews(
 editor uuid, item uuid references private.menu on delete cascade, revision bigint not null,
 dependencies jsonb not null, primary key(editor,item)
);
revoke all on private.menu,private.menu_reviews,private.menu_config from public,anon,authenticated;
revoke insert,update,delete on public.catalog from authenticated;

-- Label lama tetap utuh sampai diperiksa pengelola.
with legacy as (
 select c.*, jsonb_build_object('id',id,'name',name,'description',description,'kind',kind,'photo',photo,
 'category','','split',false,'ingredients','','price',price,'quantity',quantity,'legacy',true,
 'variants',coalesce((select jsonb_agg(v||'{"flavor":"","unit":"buah","box":0,"eligible":true}'::jsonb)
   from jsonb_array_elements(variants) v),'[]'),
 'items',coalesce((select jsonb_agg(i||'{"whole":false,"mode":"product","limit":0}'::jsonb)
   from jsonb_array_elements(items) i),'[]')) doc
 from public.catalog c
)
insert into private.menu(id,rev,live_rev,live,draft,active,created)
 select id,revision,case when published then revision end,case when published then doc end,case when not published then doc end,published,created_at from legacy;

-- Satu varian dapat menjadi isi lepas walaupun penawarannya hanya per box.
create function private.menu_public(d jsonb) returns boolean
language sql immutable set search_path='' as $$
 select d->>'kind'<>'product' or exists(select from jsonb_array_elements(d->'variants') v where v->>'unit'<>'paket')
$$;
create function private.menu_photo(folder text,unused boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select case when unused then not exists(select from private.menu m where m.live->>'photo'=folder or m.draft->>'photo'=folder)
 else exists(select from private.menu m where m.active and private.menu_public(m.live) and m.live->>'photo'=folder) end
$$;
revoke all on function private.menu_public(jsonb),private.menu_photo(text,boolean) from public,anon,authenticated;
grant execute on function private.menu_photo(text,boolean) to anon,authenticated;
alter policy read_catalog_images on storage.objects using
 (bucket_id='catalog' and private.menu_photo((storage.foldername(storage.objects.name))[1],false));
alter policy admin_cleanup_images on storage.objects using
 (bucket_id='catalog' and (select private.is_catalog_admin()) and private.menu_photo((storage.foldername(storage.objects.name))[1],true));

create function private.menu_projection(d jsonb) returns jsonb
language sql stable set search_path='' as $$
 select case when d->>'kind'='product' then jsonb_set(d,'{variants}',
 coalesce((select jsonb_agg(v-'eligible') from jsonb_array_elements(d->'variants') v where v->>'unit'<>'paket'),'[]'))
 else jsonb_set(d,'{items}',coalesce((select jsonb_agg(i||jsonb_build_object('label',
 concat_ws(' · ',m.live->>'name',nullif(v->>'size',''),nullif(v->>'flavor',''),
 case when (i->>'whole')::boolean then 'Box isi '||(v->>'box') end),
 'pieces',case when (i->>'whole')::boolean then (v->>'box')::int else 1 end) order by n)
 from jsonb_array_elements(d->'items') with ordinality as t(i,n)
 join private.menu m on m.id::text=i->>'product' and m.active
 cross join lateral jsonb_array_elements(m.live->'variants') v where v->>'id'=i->>'variant'),'[]')) end
$$;
revoke all on function private.menu_projection(jsonb) from public,anon,authenticated;

create function private.menu_read(studio boolean) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if studio then
  if private.is_catalog_admin() is not true then raise exception 'Akses ditolak'; end if;
  return jsonb_build_object('writable',(select writable from private.menu_config),
    'rows',coalesce((select jsonb_agg(to_jsonb(m) order by created desc,id) from private.menu m),'[]'));
 end if;
 return coalesce((select jsonb_agg(private.menu_projection(live) order by created desc,id)
  from private.menu where active and private.menu_public(live)),'[]');
end $$;
create function public.catalog_read(studio boolean default false) returns jsonb language sql stable security invoker set search_path=''
return private.menu_read(studio);
revoke all on function private.menu_read(boolean),public.catalog_read(boolean) from public;
grant execute on function private.menu_read(boolean),public.catalog_read(boolean) to anon,authenticated;

-- Bentuk data draf aman untuk ditampilkan meski belum siap terbit.
create function private.check_menu(d jsonb,ready boolean) returns void
language plpgsql set search_path='' as $$
declare
 v jsonb; i jsonb; p jsonb; k text:=d->>'kind'; cap int; g text; seen text[]:='{}';
 limits jsonb:='{}'; modes jsonb:='{}'; qty int; product text;
begin
 if (jsonb_typeof(d)='object' and k in ('product','fixed','choice') and length(d::text)<150000
  and (d->>'id')::uuid is not null and jsonb_typeof(d->'id')='string'
  and jsonb_typeof(d->'name')='string' and length(trim(d->>'name')) between 1 and 120
  and jsonb_typeof(d->'description')='string' and length(d->>'description')<=1600
  and jsonb_typeof(d->'ingredients')='string' and length(d->>'ingredients')<=500
  and jsonb_typeof(d->'category')='string' and d->>'category' in ('','Tradisional','Modern')
  and jsonb_typeof(d->'split')='boolean' and jsonb_typeof(d->'photo') in ('null','string')
  and jsonb_typeof(d->'variants')='array' and jsonb_array_length(d->'variants')<=100
  and jsonb_typeof(d->'items')='array' and jsonb_array_length(d->'items')<=100
  and jsonb_typeof(d->'price')='number' and (d->>'price')::int>=0
  and jsonb_typeof(d->'quantity')='number' and (d->>'quantity')::int between 0 and 1000
  and (case when k='product' then d->'items'='[]' else d->'variants'='[]' end)
  and (d-array['id','name','kind','description','category','ingredients','split','photo','price','quantity','variants','items'])='{}') is not true
 then raise exception 'Periksa nama dan format isian.'; end if;
 if d->>'photo' is not null and ((d->>'photo')::uuid is null or (select count(*) from storage.objects o
   where o.bucket_id='catalog' and o.name in ((d->>'photo')||'/480.webp',(d->>'photo')||'/960.webp'))<>2)
 then raise exception 'Foto belum lengkap.'; end if;
 for v in select value from jsonb_array_elements(d->'variants') loop
  if (jsonb_typeof(v->'id')='string' and (v->>'id')::uuid is not null
    and jsonb_typeof(v->'size')='string' and length(v->>'size')<=48
    and jsonb_typeof(v->'flavor')='string' and length(v->>'flavor')<=48
    and v->>'unit' in ('buah','loyang','box','paket')
    and jsonb_typeof(v->'eligible')='boolean'
    and jsonb_typeof(v->'box')='number' and (v->>'box')::int between 0 and 1000
    and jsonb_typeof(v->'price')='number' and (v->>'price')::int>=0
    and (v-array['id','size','flavor','unit','eligible','box','price'])='{}') is not true
   then raise exception 'Format varian tidak valid.'; end if;
  if ready and ((v->>'unit'='box')<>((v->>'box')::int>0) or
    case when v->>'unit'='paket' then not (v->>'eligible')::boolean or (v->>'price')::int<>0 else (v->>'price')::int=0 end)
   then raise exception 'Periksa isi box dan harga varian.'; end if;
  g:=jsonb_build_array(v->>'unit',v->>'box',lower(trim(regexp_replace(v->>'size','[[:space:]]+',' ','g'))),lower(trim(regexp_replace(v->>'flavor','[[:space:]]+',' ','g'))))::text;
  if (v->>'id')=any(seen) or (ready and g=any(seen)) then raise exception 'Kombinasi varian harus unik.'; end if;
  seen:=seen||array[v->>'id',g];
 end loop;
 if ready and private.menu_public(d) and (d->>'photo' is null or trim(d->>'description')='') then raise exception 'Lengkapi foto dan deskripsi.'; end if;
 if k='product' then
  if ready and (d->'variants'='[]' or d->>'category'='') then raise exception 'Pilih kategori dan varian.'; end if;
  return;
 end if;
 qty:=(d->>'quantity')::int;
 if ready and (d->'items'='[]' or (d->>'price')::int=0 or (k='choice' and qty=0)) then raise exception 'Lengkapi isi dan harga paket.'; end if;
 for i in select value from jsonb_array_elements(d->'items') loop
  product:=i->>'product';
  if (jsonb_typeof(i->'product')='string' and product::uuid is not null
    and jsonb_typeof(i->'variant')='string' and (i->>'variant')::uuid is not null
    and jsonb_typeof(i->'count')='number' and (i->>'count')::int between 0 and 1000
    and jsonb_typeof(i->'limit')='number' and (i->>'limit')::int between 0 and 1000
    and i->>'mode' in ('product','flavor') and jsonb_typeof(i->'whole')='boolean'
    and (i-array['product','variant','count','limit','mode','whole'])='{}') is not true
   then raise exception 'Periksa jumlah dan batas isi paket.'; end if;
  if not ready then continue; end if;
  select m.live into p from private.menu m where m.id::text=product and m.active;
  select value into v from jsonb_array_elements(p->'variants') where value->>'id'=i->>'variant';
  if (i->>'count')::int=0 then raise exception 'Jumlah minimal 1.'; end if;
  if (v->>'eligible')::boolean is not true or ((i->>'whole')::boolean and (k<>'fixed' or v->>'unit'<>'box'))
   then raise exception 'Pilihan belum terbit atau tidak lagi tersedia untuk paket.'; end if;
  g:=jsonb_build_array(product,lower(trim(regexp_replace(v->>'size','[[:space:]]+',' ','g'))),lower(trim(regexp_replace(v->>'flavor','[[:space:]]+',' ','g'))),case when (i->>'whole')::boolean then v->>'box' end)::text;
  if g=any(seen) then raise exception 'Pilihan paket harus unik.'; end if;
  seen:=array_append(seen,g);
  if k='choice' then
   if modes ? product and modes->>product<>i->>'mode' then raise exception 'Pilih satu cara menghitung batas per produk.'; end if;
   modes:=modes||jsonb_build_object(product,i->>'mode');
   g:=jsonb_build_array(product,case when i->>'mode'='flavor' then lower(trim(regexp_replace(v->>'flavor','[[:space:]]+',' ','g'))) end)::text;
   cap:=coalesce(nullif((i->>'limit')::int,0),qty);
   if cap>qty or (limits ? g and (limits->>g)::int<>cap) then raise exception 'Periksa batas kelompok pilihan.'; end if;
   limits:=limits||jsonb_build_object(g,cap);
  end if;
 end loop;
 if ready and k='choice' and (select coalesce(sum(value::int),0) from jsonb_each_text(limits))<qty then raise exception 'Pilihan tidak cukup untuk memenuhi isi box.'; end if;
end $$;
revoke all on function private.check_menu(jsonb,boolean) from public,anon,authenticated;

create function private.menu_change(action text, item_id uuid, expected bigint, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m private.menu; deps jsonb; by_name text; affected text; old_images text[]; drop_files text[]; result jsonb; found_item boolean;
begin
 perform pg_advisory_xact_lock(829014);
 if private.is_catalog_admin() is not true then raise exception 'Akses telah dicabut. Masuk ulang.'; end if;
 if (select writable from private.menu_config) is not true then raise exception 'Pembaruan katalog sedang berlangsung. Coba lagi.'; end if;
 select * into m from private.menu where id=item_id for update;
 found_item:=found;
 if expected is distinct from coalesce(m.rev,0) or (not found_item and action<>'save') then
  raise exception 'Revisi berubah. Bandingkan dengan versi terbaru sebelum melanjutkan.'; end if;
 select email into by_name from public.catalog_admins where user_id=auth.uid() and active;
 old_images:=array[m.live->>'photo',m.draft->>'photo'];
 if action='save' then
  if payload->>'id' is distinct from item_id::text or (found_item and coalesce(m.live,m.draft)->>'kind' is distinct from payload->>'kind') then raise exception 'Identitas berubah.'; end if;
  perform private.check_menu(payload,false);
  if payload->>'photo' is not null and (payload->>'photo') is distinct from (m.live->>'photo') and (payload->>'photo') is distinct from (m.draft->>'photo') then
   if (select count(*) from storage.objects where bucket_id='catalog' and owner_id=auth.uid()::text
    and name in ((payload->>'photo')||'/480.webp',(payload->>'photo')||'/960.webp'))<>2 or not private.menu_photo(payload->>'photo',true)
   then raise exception 'Unggah foto baru untuk produk ini.'; end if;
  end if;
  insert into private.menu as target(id,draft,editor) values(item_id,payload,by_name)
   on conflict(id) do update set draft=excluded.draft,editor=excluded.editor,rev=target.rev+1,saved=now();
 elsif action in ('review','publish') then
  if m.draft ? 'legacy' then raise exception 'Periksa data lama lalu simpan kembali.'; end if;
  if m.draft is null then raise exception 'Simpan draf terlebih dulu.'; end if;
  perform private.check_menu(m.draft,true);
  select coalesce(jsonb_object_agg(p.id::text,p.rev),'{}') into deps from private.menu p
   where exists(select from jsonb_array_elements(m.draft->'items') i where i->>'product'=p.id::text);
  if action='review' then
   insert into private.menu_reviews values(auth.uid(),item_id,expected,deps)
    on conflict(editor,item) do update set revision=expected,dependencies=deps;
   return jsonb_build_object('preview',private.menu_projection(m.draft));
  end if;
  if not exists(select from private.menu_reviews r where r.editor=auth.uid() and r.item=item_id and r.revision=expected and r.dependencies=deps)
    then raise exception 'Pratinjau kembali. Isi paket atau revisi sudah berubah.'; end if;
 elsif action not in ('delete','hide','discard') or action is null then raise exception 'Tindakan tidak tersedia.';
 end if;

 if action in ('publish','hide','delete') and coalesce(m.live,m.draft)->>'kind'='product' then
  select string_agg(distinct coalesce(ref->>'name','Tanpa nama'),', ') into affected
  from private.menu p cross join lateral (values(p.live),(p.draft)) docs(ref)
  cross join lateral jsonb_array_elements(ref->'items') i
  where i->>'product'=item_id::text and (action<>'publish' or not exists(
    select from jsonb_array_elements(m.draft->'variants') v
    left join lateral (select value as old_v from jsonb_array_elements(m.live->'variants') where value->>'id'=v->>'id') old on true
    where v->>'id'=i->>'variant' and (v->>'eligible')::boolean
    and (old_v is null or (old_v-'price'-'eligible')=(v-'price'-'eligible'))));
  if affected is not null then raise exception 'Periksa paket yang masih memakai pilihan ini: %', affected; end if;
 end if;
 if action='publish' then
  update private.menu set active=true,live_rev=rev+1,live=draft,draft=null,rev=rev+1,saved=now(),editor=by_name where id=item_id;
 elsif action='hide' then
  update private.menu set active=false,rev=rev+1,saved=now(),editor=by_name where id=item_id;
 elsif action='discard' and m.live is not null then
  update private.menu set draft=null,rev=rev+1,saved=now(),editor=by_name where id=item_id;
 elsif action='delete' or (action='discard' and m.live is null) then
  if action='discard' and exists(select from private.menu p, jsonb_array_elements(p.draft->'items') i where i->>'product'=item_id::text) then raise exception 'Draf masih dipakai paket.'; end if;
  delete from private.menu where id=item_id;
 end if;
 delete from private.menu_reviews where item=item_id;
 select array_agg(distinct f) into drop_files from unnest(old_images) f where f is not null and private.menu_photo(f,true);
 select to_jsonb(t) into result from private.menu t where t.id=item_id;
 return jsonb_build_object('record',result,'cleanup',drop_files);
end $$;
create function public.catalog_change(action text,item_id uuid,expected bigint,payload jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
 select private.menu_change(action,item_id,expected,payload)
$$;
revoke all on function private.menu_change(text,uuid,bigint,jsonb),public.catalog_change(text,uuid,bigint,jsonb) from public,anon;
grant execute on function private.menu_change(text,uuid,bigint,jsonb),public.catalog_change(text,uuid,bigint,jsonb) to authenticated;
-- Informasi layanan opsional yang tetap hanya dapat diubah Owner.
alter table public.site_contacts add column service text not null default '' check(length(service)<=500);
grant update(service) on public.site_contacts to authenticated;
