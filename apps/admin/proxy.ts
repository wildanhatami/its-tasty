import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { options } from "./app/session";

// Segarkan sesi sebelum komponen server membaca cookie. Otorisasi tetap dilakukan di setiap operasi.
export async function proxy(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const db = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: options,
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(items, headers) {
          items.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          items.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v));
        },
      },
    },
  );
  await db.auth.getClaims();
  return res;
}
export const config = { matcher: ["/", "/website"] };
