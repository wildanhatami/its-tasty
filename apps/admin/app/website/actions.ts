"use server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { client, authorize } from "../session";
import { readSite } from "@catalog/site-server";
import {
  type Values,
  type Section,
  type Site,
  sizes,
  validate,
} from "@catalog/site";
type Db = Awaited<ReturnType<typeof client>>;
const filePath = (id: string, w: number) => id + "/" + w + ".webp";
async function cleanup(db: Db, id: string) {
  const { error } = await db.storage
    .from("site-images")
    .remove(sizes.map((w) => filePath(id, w)));
  if (error) console.warn("Berkas sementara belum dapat dihapus");
}
async function upload(db: Db, id: string, file: File) {
  if (!file.size || file.size > 3500000) throw Error();
  const input = sharp(await file.arrayBuffer(), {
    failOn: "error",
    limitInputPixels: 26000000,
  });
  const meta = await input.metadata();
  if (
    !["jpeg", "png", "webp"].includes(meta.format ?? "") ||
    (meta.pages ?? 1) > 1
  )
    throw Error();
  const bucket = db.storage.from("site-images");
  const results = await Promise.allSettled(
    sizes.map(async (width) => {
      const buffer = await input
        .clone()
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
      const path = filePath(id, width);
      const { error } = await bucket.upload(path, buffer, {
        contentType: "image/webp",
        cacheControl: "60",
      });
      if (error) throw error;
      const check = await bucket.download(path);
      if (!check.data || check.data.size !== buffer.length) throw Error();
    }),
  );
  if (results.some((r) => r.status === "rejected")) throw Error();
}
type Result = { error: string; site?: Site; stale?: boolean };
const conflict = {
  error:
    "Bagian ini sudah diperbarui oleh admin lain. Salin suntingan Anda sebelum memuat versi terbaru.",
  stale: true,
};
export async function publish(
  section: Section,
  revision: number,
  values: Values,
  form: FormData,
): Promise<Result> {
  const db = await client();
  if (!(await authorize(db)))
    return { error: "Sesi habis atau akses dicabut. Masuk kembali." };
  if (
    !["home", "about", "contacts"].includes(section) ||
    !Number.isInteger(revision) ||
    !values ||
    typeof values !== "object"
  )
    return { error: "Data tidak valid." };
  const contacts = section === "contacts";
  if (contacts && (await db.rpc("site_owner")).data !== true)
    return { error: "Kontak hanya dapat diubah oleh pemilik." };
  const snapshot = await readSite(db);
  if (snapshot[section].revision !== revision) return conflict;
  const file = form.get("image");
  const remove = section === "about" && form.get("remove") === "1";
  const imageId =
    !contacts && !remove && file instanceof File ? crypto.randomUUID() : null;
  const photo =
    contacts || remove ? null : (imageId ?? snapshot[section].photo);
  const { errors, clean } = validate(
    section,
    values,
    section === "home" || !!photo,
  );
  if (Object.keys(errors).length)
    return { error: "Periksa kembali isian halaman." };
  if (imageId && file instanceof File) {
    try {
      await upload(db, imageId, file);
    } catch {
      await cleanup(db, imageId);
      return {
        error:
          "Foto belum dapat disimpan. Periksa format, ukuran dan koneksi lalu coba lagi.",
      };
    }
  }
  const result = await (
    contacts
      ? db.from("site_contacts").update(clean).eq("id", 1)
      : db
          .from("site_pages")
          .update({ ...clean, photo })
          .eq("section", section)
  )
    .eq("revision", revision)
    .select("revision");
  if (result.error || !result.data?.length) {
    // RLS juga melindungi foto terbit jika jawaban server terputus setelah simpan.
    if (imageId) await cleanup(db, imageId);
    if (!result.error) return conflict;
    return {
      error:
        "Penerbitan belum terkonfirmasi. Periksa koneksi dan versi terbaru sebelum mencoba lagi.",
    };
  }
  revalidatePath("/website");
  return { site: await readSite(db), error: "" };
}
