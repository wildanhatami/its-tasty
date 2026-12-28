import { siteImage } from "@catalog/site-server";
import { db } from "@/app/data";
export async function GET(
  _: Request,
  { params }: RouteContext<"/media/[id]/[size]">,
) {
  const { id, size } = await params;
  return siteImage(db(), id, size);
}
