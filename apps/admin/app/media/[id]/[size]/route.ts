import { siteImage } from "@catalog/site-server";
import { createClient } from "@supabase/supabase-js";
// Gambar yang dirujuk halaman terbit selalu dibaca dengan izin publik.
export async function GET(
  _: Request,
  { params }: RouteContext<"/media/[id]/[size]">,
) {
  const { id, size } = await params;
  return siteImage(
    createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
    ),
    id,
    size,
  );
}
