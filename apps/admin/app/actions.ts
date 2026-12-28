"use server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { uuid, clean, type Entry, type RecordRow } from "@catalog/catalog";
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
export type Op = "save" | "review" | "publish" | "hide" | "delete" | "discard";
type Result = {
  latest?: RecordRow;
  record?: RecordRow | null;
  preview?: Entry;
  error?: string;
};
export async function change(
  action: Op,
  id: string,
  rev: number,
  row?: Entry,
  form?: FormData,
): Promise<Result> {
  const db = await client();
  if (!(await authorize(db)))
    return { error: "Akses dicabut atau sesi berakhir. Masuk kembali." };
  if (
    !uuid.test(id) ||
    !Number.isSafeInteger(rev) ||
    !["save", "review", "publish", "hide", "discard", "delete"].includes(action)
  )
    return { error: "Tindakan tidak valid." };
  const payload = action === "save" && row ? clean(row) : null;
  let fresh: string | undefined;
  const file = form?.get("image");
  if (payload && file instanceof File && file.size) {
    try {
      fresh = await upload(db, file);
      payload.photo = fresh;
    } catch {
      return {
        error:
          "Gagal memproses foto. Gunakan JPG, PNG atau WebP sampai 3,5 MB dan 26 megapiksel.",
      };
    }
  }
  const { data, error } = await db.rpc("catalog_change", {
    action,
    item_id: id,
    expected: rev,
    payload,
  });
  if (error || !data) {
    if (fresh && error?.code === "P0001") await cleanup(db, fresh);
    let latest: RecordRow | undefined;
    if (error?.message?.includes("Revisi berubah")) {
      const res = await db.rpc("catalog_read", { studio: true });
      latest = res.data?.rows?.find((x: RecordRow) => x.id === id);
    }
    return {
      latest,
      error:
        error?.code === "P0001"
          ? error.message
          : "Penyimpanan belum terkonfirmasi. Periksa koneksi dan versi terbaru sebelum mencoba lagi.",
    };
  }
  for (const old of data.cleanup || []) await cleanup(db, old);
  if (action !== "review") revalidatePath("/");
  return { record: data.record, preview: data.preview };
}
