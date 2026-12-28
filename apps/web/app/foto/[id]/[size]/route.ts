import { photo } from "@catalog/server";
import { db } from "@/app/data";
export async function GET(
  _: Request,
  { params }: RouteContext<"/foto/[id]/[size]">,
) {
  const { id, size } = await params;
  return photo(db(), id, size);
}
