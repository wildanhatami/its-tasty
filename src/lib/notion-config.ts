import { Client } from "@notionhq/client";

/**
 * Satu-satunya instance Notion Client yang dipakai seluruh aplikasi.
 */
export const notion = new Client({
  auth: process.env.NOTION_TOKEN,
});

/**
 * ID database Notion, dibaca terpusat dari env.
 * Semua kode admin & publik memakai konstanta ini, bukan process.env langsung.
 */
export const DB_IDS = {
  products: process.env.NOTION_DATABASE_ID ?? "",
  users: process.env.NOTION_USERS_DATABASE_ID ?? "",
  orders: process.env.NOTION_ORDERS_DATABASE_ID ?? "",
  testimonials: process.env.NOTION_TESTIMONIALS_DATABASE_ID ?? "",
} as const;

export type DatabaseKey = keyof typeof DB_IDS;