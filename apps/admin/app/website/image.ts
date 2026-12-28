import sharp from "sharp";
export async function prepareImage(file: File) {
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
  return async (width: number) => {
    const buffer = await input
      .clone()
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
    if (buffer.length > 2097152) throw Error();
    return buffer;
  };
}
