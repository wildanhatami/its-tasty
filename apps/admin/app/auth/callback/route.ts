import { NextResponse } from "next/server";
import { client, authorize, origin } from "../../session";
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  const db = await client();
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error && (await authorize(db))) return NextResponse.redirect(origin());
    if (!error) await db.auth.signOut({ scope: "local" });
  }
  return NextResponse.redirect(origin() + "/?akses=ditolak");
}
