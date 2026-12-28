import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export const origin = () =>
  process.env.ADMIN_URL ||
  (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL
    ? "https://" + process.env.VERCEL_BRANCH_URL
    : "http://localhost:3001");
export const options = {
  httpOnly: true,
  secure: process.env.VERCEL === "1",
  sameSite: "lax" as const,
  path: "/",
};
export async function client(readonly = false) {
  const jar = await cookies();
  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: options,
      cookies: {
        getAll: () => jar.getAll(),
        setAll(items) {
          if (!readonly)
            items.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
        },
      },
    },
  );
}
export async function authorize(db: Awaited<ReturnType<typeof client>>) {
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data, error } = await db.rpc("authorize_catalog_admin");
  return !error && data === true ? user : null;
}

export async function isOwner(db: Awaited<ReturnType<typeof client>>) {
  const { data, error } = await db.rpc("site_owner");
  return !error && data === true;
}
