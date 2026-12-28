import type { SupabaseClient } from "@supabase/supabase-js";
import { type Entry, uuid } from "./catalog";

import type { Studio } from "./catalog";
export async function studio(db: SupabaseClient): Promise<Studio> {
  const { data, error } = await db.rpc("catalog_read", { studio: true });
  if (error || !Array.isArray(data?.rows))
    throw Error("Dashboard tidak dapat dimuat.");
  return data;
}
export async function list(
  db: SupabaseClient,
  publishedOnly: true,
): Promise<Entry[]> {
  const { data, error } = await db.rpc("catalog_read", {
    studio: !publishedOnly,
  });
  if (!error && Array.isArray(data)) return data;
  if (error?.code !== "PGRST202") throw Error("Katalog tidak dapat dimuat.");
  // Kompatibilitas sebelum migrasi tersedia.
  const { data: old, error: failure } = await db
    .from("catalog")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false });
  if (failure) throw Error("Katalog tidak dapat dimuat.");
  return old.map((e) => ({
    ...e,
    category: "",
    ingredients: "",
    legacy: true,
    variants: e.variants.map((v: object) => ({
      ...v,
      unit: "buah",
      box: 0,
      flavor: "",
    })),
    items: e.items.map((i: { product: string; variant: string }) => {
      const p = old.find((x) => x.id === i.product);
      return {
        ...i,
        label: [
          p?.name,
          p?.variants.find((v: { id: string }) => v.id === i.variant)?.size,
        ]
          .filter(Boolean)
          .join(" · "),
        pieces: 1,
      };
    }),
  }));
}
export async function photo(
  db: SupabaseClient,
  id: string,
  size: string,
  admin = false,
) {
  if (!uuid.test(id) || !["480.webp", "960.webp"].includes(size))
    return new Response(null, { status: 404 });
  const { data, error } = await db.storage
    .from("catalog")
    .download(id + "/" + size);
  if (error || !data)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  return new Response(data, {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": admin
        ? "private, no-store"
        : "public, max-age=60, s-maxage=60",
    },
  });
}
