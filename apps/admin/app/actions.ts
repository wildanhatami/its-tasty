"use server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { uuid, type Entry } from "@catalog/catalog";
import { client, authorize } from "./session";

type DB = Awaited<ReturnType<typeof client>>;
const widths = [480, 960];
const fileName = (id: string, width: number) => id + "/" + width + ".webp";
async function cleanup(db: DB, id: string) {
  const { error } = await db.storage
    .from("catalog")
    .remove(widths.map((w) => fileName(id, w)));
  if (error) console.warn("Foto lama belum berhasil dibersihkan");
}
async function upload(db: DB, file: File) {
  if (file.size > 3500000) throw Error();
  const image = sharp(await file.arrayBuffer(), {
    limitInputPixels: 26000000,
    failOn: "error",
  });
  const { format, pages } = await image.metadata();
  if (!format || !["jpeg", "png", "webp"].includes(format) || (pages ?? 1) > 1)
    throw Error();
  const id = crypto.randomUUID();
  const bucket = db.storage.from("catalog");
  try {
    for (const width of widths) {
      const buffer = await image
        .clone()
        .rotate()
        .resize({ width, height: Math.round((width * 5) / 6), fit: "cover" })
        .webp({ quality: 84 })
        .toBuffer();
      const path = fileName(id, width);
      const { error } = await bucket.upload(path, buffer, {
        contentType: "image/webp",
        cacheControl: "60",
      });
      if (error) throw error;
      const { data } = await bucket.download(path);
      if (!data || data.size !== buffer.length) throw Error();
    }
    return id;
  } catch (e) {
    await cleanup(db, id);
    throw e;
  }
}
const conflict =
  "Data berubah atau sudah dihapus oleh admin lain. Muat ulang sebelum menyimpan.";
export async function change(row: Entry, form: FormData, remove = false) {
  const db = await client();
  if (!(await authorize(db)))
    return "Sesi habis atau akses telah dicabut. Silakan masuk ulang.";
  if (!uuid.test(row.id) || !Number.isInteger(row.revision))
    return "Data tidak valid.";
  const table = () => db.from("catalog");
  let previous: string | null = null;
  if (row.revision) {
    const { data } = await table()
      .select("photo")
      .eq("id", row.id)
      .eq("revision", row.revision)
      .maybeSingle();
    if (!data) return conflict;
    previous = data.photo;
  }
  let photo = previous;
  const file = form.get("image");
  if (!remove && file instanceof File && file.size) {
    try {
      photo = await upload(db, file);
    } catch {
      return "Gagal memproses foto. Gunakan JPG, PNG, atau WebP hingga 3,5 MB dan 26 megapiksel.";
    }
  }
  const values = {
    kind: row.kind,
    name: row.name.trim(),
    description: row.description.trim(),
    published: row.published,
    price: row.price,
    quantity: row.quantity,
    variants: row.variants,
    items: row.items,
    photo,
  };
  const query = remove ? table().delete() : table().update(values);
  const { data, error } = await (
    remove || row.revision
      ? query.eq("id", row.id).eq("revision", row.revision)
      : table().insert({ ...values, id: row.id })
  ).select("id");
  if (error || !data?.length) {
    if (photo && photo !== previous) await cleanup(db, photo);
    if (!error) return conflict;
    if (error.code === "P0001") return error.message;
    return "Gagal menyimpan. Periksa foto, deskripsi, ukuran, pilihan, dan harga.";
  }
  if (previous && (previous !== photo || remove)) await cleanup(db, previous);
  revalidatePath("/");
  return null;
}
