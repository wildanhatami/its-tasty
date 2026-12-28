import { photo } from "@catalog/server";
import { client, authorize } from "../../session";
export async function GET(_: Request, { params }: RouteContext<"/foto/[id]">) {
  const db = await client();
  if (!(await authorize(db))) return new Response(null, { status: 403 });
  return photo(db, (await params).id, "480.webp", true);
}
