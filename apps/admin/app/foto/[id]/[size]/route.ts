import { photo } from "@catalog/server";
import { createClient } from "@supabase/supabase-js";
// Gambar yang dirujuk halaman terbit selalu dibaca dengan izin publik.
export async function GET(
  _: Request,
  { params }: RouteContext<"/foto/[id]/[size]">,
) {
  const { id, size } = await params;
  return photo(
    createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
    ),
    id,
    size,
  );
}
