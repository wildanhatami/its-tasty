import type { SupabaseClient } from "@supabase/supabase-js";
import { type Site, sizes } from "./site";
import { uuid } from "./catalog";
export async function readSite(db: SupabaseClient): Promise<Site> {
  const { data, error } = await db.rpc("site_snapshot");
  if (error || !data?.home || !data.about || !data.contacts)
    throw Error("Gagal membaca isi website");
  return data;
}
export async function siteImage(db: SupabaseClient, id: string, size: string) {
  if (!uuid.test(id) || !sizes.some((w) => size === w + ".webp"))
    return new Response(null, { status: 404 });
  const { error, data } = await db.storage
    .from("site-images")
    .download(id + "/" + size);
  if (!data || error)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  return new Response(data, {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=60, s-maxage=60",
    },
  });
}
