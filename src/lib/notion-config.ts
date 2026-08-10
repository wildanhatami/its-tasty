import { Client } from "@notionhq/client";

type DbKey = "products" | "users" | "orders" | "testimonials";

const DB_ENV_MAP: Record<DbKey, string> = {
  products: "NOTION_DATABASE_ID",
  users: "NOTION_USERS_DATABASE_ID",
  orders: "NOTION_ORDERS_DATABASE_ID",
  testimonials: "NOTION_TESTIMONIALS_DATABASE_ID",
};

const dbIdCache = new Map<DbKey, string>();

function resolveDbId(key: DbKey): string {
  const cached = dbIdCache.get(key);
  if (cached !== undefined) return cached;

  const envKey = DB_ENV_MAP[key];
  const value = process.env[envKey] ?? "";
  dbIdCache.set(key, value);
  if (!value) {
    console.error(
      `[notion-config] Env var ${envKey} TIDAK ter-set (DB: '${key}'). ` +
        `Pastikan terisi di .env.local (lokal) dan Vercel Project Settings (production), lalu redeploy.`
    );
  }
  return value;
}

/**
 * ID database Notion di-resolve secara LAZY (per akses, bukan saat import)
 * agar tidak ter-inline saat build dan selalu membaca nilai env runtime
 * di Vercel. Kalau ada var env yang hilang, muncul log error yang jelas
 * (bukan gagal diam-diam). Hasil di-cache agar tidak log berulang.
 */
export const DB_IDS: Record<DbKey, string> = new Proxy(
  {} as Record<DbKey, string>,
  {
    get(_target, prop) {
      if (typeof prop !== "string" || !(prop in DB_ENV_MAP)) return undefined;
      return resolveDbId(prop as DbKey);
    },
  }
);

export type DatabaseKey = DbKey;

if (!process.env.NOTION_TOKEN) {
  console.error(
    "[notion-config] NOTION_TOKEN TIDAK ter-set di env vars! " +
      "Semua query Notion akan gagal (401). Cek .env.local (lokal) dan Vercel Project Settings (production)."
  );
}

/**
 * Satu-satunya instance Notion Client yang dipakai seluruh aplikasi.
 */
export const notion = new Client({
  auth: process.env.NOTION_TOKEN,
});