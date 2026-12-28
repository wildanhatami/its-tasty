create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Daftar ini hanya dikelola pemilik lewat Supabase.
create table public.catalog_admins (
  email text primary key check (email = lower(trim(email)) and email like '%@%'),
  user_id uuid unique references auth.users(id) on delete cascade,
  active boolean not null default true
);
alter table public.catalog_admins enable row level security;
revoke all on public.catalog_admins from anon, authenticated, public;

-- Ikat alamat yang telah diverifikasi Google pada kunjungan pertama.
create function private.authorize_catalog_admin() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  account_id uuid := auth.uid();
  address text;
begin
  if account_id is null or (auth.jwt()->'app_metadata'->>'provider') is distinct from 'google' then
    return false;
  end if;
  select lower(identity_data->>'email') into address from auth.identities
    where user_id = account_id and provider = 'google'
    and identity_data->>'email_verified' = 'true';
  if address is null then return false; end if;
  update public.catalog_admins set user_id = account_id
    where email = address and active and user_id is null;
  return exists(select 1 from public.catalog_admins where user_id = account_id and active and email = address);
end $$;

create function private.is_catalog_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and auth.jwt()->'app_metadata'->>'provider' = 'google'
    and exists (select 1 from public.catalog_admins a join auth.identities i on a.user_id = i.user_id
      where a.user_id = auth.uid() and a.active and i.provider = 'google'
      and lower(i.identity_data->>'email') = a.email and i.identity_data->>'email_verified' = 'true');
$$;
revoke all on function private.authorize_catalog_admin(), private.is_catalog_admin() from public, anon;
grant execute on function private.authorize_catalog_admin(), private.is_catalog_admin() to authenticated;
create function public.authorize_catalog_admin() returns boolean
language sql security invoker set search_path = '' as $$
  select private.authorize_catalog_admin();
$$;
revoke all on function public.authorize_catalog_admin() from public, anon;
grant execute on function public.authorize_catalog_admin() to authenticated;

-- Satu baris memuat seluruh varian atau isi satu paket agar perubahannya atomik.
create table public.catalog (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('product','fixed','choice')),
  name text not null check (length(trim(name)) between 1 and 120),
  description text not null check (length(description) <= 1600),
  photo uuid unique,
  published boolean not null default false,
  variants jsonb not null default '[]',
  items jsonb not null default '[]',
  price integer not null default 0 check (price >= 0),
  quantity integer not null default 0 check (quantity between 0 and 1000),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  check (not published or (photo is not null and length(trim(description)) > 0)),
  check (jsonb_typeof(variants) = 'array' and jsonb_typeof(items) = 'array'),
  check (case when kind = 'product' then jsonb_array_length(variants) between 1 and 100 and items = '[]' and price = 0 and quantity = 0
    else variants = '[]' and jsonb_array_length(items) between 1 and 100 and price > 0
    and ((kind='choice' and quantity>0) or (kind='fixed' and quantity=0)) end)
);
alter table public.catalog enable row level security;
revoke all on public.catalog from public, anon, authenticated;
grant select on public.catalog to anon, authenticated;
grant insert,update,delete on public.catalog to authenticated;
create policy published_catalog on public.catalog for select to anon,authenticated using (published);
create policy manage_catalog on public.catalog for all to authenticated
using ((select private.is_catalog_admin())) with check ((select private.is_catalog_admin()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('catalog','catalog',false,2097152,array['image/webp']);

create policy read_catalog_images on storage.objects for select to anon,authenticated
using (bucket_id='catalog' and exists (select 1 from public.catalog c
  where c.published and c.photo::text = (storage.foldername(name))[1]));
create policy admin_view_images on storage.objects for select to authenticated
using (bucket_id='catalog' and (select private.is_catalog_admin()));
create policy admin_upload_images on storage.objects for insert to authenticated
with check (bucket_id='catalog' and name ~ '^[0-9a-f-]{36}/(480|960)\.webp$' and (select private.is_catalog_admin()));
create policy admin_cleanup_images on storage.objects for delete to authenticated
using (bucket_id='catalog' and (select private.is_catalog_admin()) and
  not exists (select 1 from public.catalog c where c.photo::text = (storage.foldername(name))[1]));

create function private.validate_catalog() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  dependent_name text;
  variant jsonb;
  item jsonb;
begin
  -- Periksa ketergantungan paket secara berurutan, termasuk saat dua admin menyimpan.
  perform pg_advisory_xact_lock(829014);
  if tg_op <> 'INSERT' and old.kind='product' then
    select p.name into dependent_name from public.catalog p, jsonb_array_elements(p.items) ref
      where ref->>'product' = old.id::text and (tg_op = 'DELETE'
        or (p.published and not new.published)
        or not exists (select 1 from jsonb_array_elements(new.variants) v where v->>'id'=ref->>'variant'))
      limit 1;
    if found then raise exception 'Varian masih digunakan dalam paket %', dependent_name; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op='UPDATE' then
    if old.id <> new.id or old.kind <> new.kind then raise exception 'Identitas produk tidak dapat diubah'; end if;
    new.revision := old.revision+1;
    new.created_at := old.created_at;
  else new.revision := 1;
  end if;
  if new.photo is not null and (select count(*) from storage.objects
    where bucket_id='catalog' and name in (new.photo::text || '/480.webp',new.photo::text || '/960.webp')) <> 2
    then raise exception 'Foto belum lengkap'; end if;
  for variant in select * from jsonb_array_elements(new.variants) loop
    if (length(trim(variant->>'size')) between 1 and 48 and (variant->>'price')::int > 0
      and jsonb_typeof(variant->'price')='number' and (variant->>'id')::uuid is not null) is not true
      then raise exception 'Ukuran atau harga tidak valid'; end if;
  end loop;
  if (select count(distinct lower(trim(v->>'size'))) from jsonb_array_elements(new.variants) v) <> jsonb_array_length(new.variants)
     or (select count(distinct v->>'id') from jsonb_array_elements(new.variants) v) <> jsonb_array_length(new.variants)
    then raise exception 'Ukuran harus unik'; end if;
  for item in select * from jsonb_array_elements(new.items) loop
    if ((item->>'count')::integer between 1 and 1000) is not true or not exists(
      select 1 from public.catalog p, jsonb_array_elements(p.variants) v
      where p.id::text=item->>'product' and p.kind='product' and v->>'id'=item->>'variant'
      and (not new.published or p.published)) then raise exception 'Periksa isi dan status produk dalam paket'; end if;
  end loop;
  if (select count(distinct (v->>'product', v->>'variant')) from jsonb_array_elements(new.items) v) <> jsonb_array_length(new.items)
    then raise exception 'Pilihan paket harus unik'; end if;
  return new;
end $$;
revoke all on function private.validate_catalog() from public, anon, authenticated;
create trigger validate_catalog before insert or update or delete on public.catalog
  for each row execute function private.validate_catalog();
