import type { SupabaseClient } from "@supabase/supabase-js";
import { type Entry, uuid } from "./catalog";

export async function list(db: SupabaseClient, publishedOnly: boolean) {
  const rows: Entry[] = [];
  for (let start = 0; ; start += 500) {
    let query = db
      .from("catalog")
      .select(
        "id,kind,name,description,photo,published,variants,items,price,quantity,revision",
      );
    if (publishedOnly) query = query.eq("published", true);
    const { data, error } = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(start, start + 499);
    if (error) throw new Error("Gagal membaca katalog");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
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
