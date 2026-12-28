import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { list } from "@catalog/server";
export const db = () =>
  createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (url, init) =>
          fetch(url, {
            ...init,
            cache: "no-store",
            signal: AbortSignal.timeout(4500),
          }),
      },
    },
  );
export const catalog = cache(async () => {
  try {
    return await list(db(), true);
  } catch {
    console.error("Katalog tidak dapat diambil dari Supabase");
    return null;
  }
});
import { readSite } from "@catalog/site-server";
import { fallback } from "@catalog/site";
export const site = cache(async () => {
  try {
    return await readSite(db());
  } catch {
    console.error("Isi website tidak dapat dimuat");
    return fallback;
  }
});
