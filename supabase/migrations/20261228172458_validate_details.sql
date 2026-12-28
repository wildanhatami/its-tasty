-- Bentuk objek harus aman untuk dirender sekalipun permintaan tidak melalui formulir.
alter table public.catalog
  add constraint variant_types check (
    not jsonb_path_exists(variants,
      '$[*] ? (@.size.type() != "string" || @.id.type() != "string" || @.price.type() != "number")')
  ),
  add constraint item_types check (
    not jsonb_path_exists(items,
      '$[*] ? (@.count.type() != "number" || @.product.type() != "string" || @.variant.type() != "string")')
    and (kind <> 'choice' or not jsonb_path_exists(items,'$[*] ? (@.count != 1)'))
  );
