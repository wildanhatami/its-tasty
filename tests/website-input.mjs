import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validate, valuesFor, fallback } from "../shared/site.ts";
import { prepareImage } from "../apps/admin/app/website/image.ts";
import sharp from "sharp";
test("Kolom halaman tidak menerima kontak atau hak pemilik", () => {
  const { clean, errors } = validate(
    "home",
    { ...valuesFor(fallback, "home"), instagram: "lain", is_owner: true },
    true,
  );
  assert.deepEqual(errors, {});
  assert.equal(clean.instagram, undefined);
  assert.equal(clean.is_owner, undefined);
  assert(validate("about", valuesFor(fallback, "about"), true).errors.alt);
  assert.deepEqual(
    validate("about", valuesFor(fallback, "about"), false).errors,
    {},
  );
});
test("Nomor dan akun dinormalisasi serta tautan di luar Maps ditolak", () => {
  const sample = {
    address: "Sepatan",
    slogan: "Kue rumahan",
    whatsapp: "+62 812-3456-7890",
    instagram: "@itstasty.id",
    tiktok: "itstasty.id",
    maps: "https://maps.app.goo.gl/i5syToFi6SGK4HsH9?g_st=aw",
  };
  const result = validate("contacts", sample, false);
  assert.deepEqual(result.errors, {});
  assert.equal(result.clean.whatsapp, "6281234567890");
  assert.equal(result.clean.instagram, "itstasty.id");
  for (const maps of [
    "https://example.org",
    "https://google.com.example.org/maps/a",
    "https://maps.app.goo.gl@other.example/foo",
    "javascript:void(0)",
  ])
    assert(validate("contacts", { ...sample, maps }, false).errors.maps);
});
test("Berkas rusak, jenis lain dan ukuran berlebih ditolak", async () => {
  for (const payload of [
    "rusak",
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"></svg>',
    new Uint8Array(3500001),
  ]) {
    await assert.rejects(
      prepareImage(new File([payload], "uji.jpg", { type: "image/jpeg" })),
    );
  }
});
test("WebP mempertahankan proporsi dan tidak memperbesar sumber kecil", async () => {
  const raw = await readFile(new URL("../shared/bakery.webp", import.meta.url));
  const encode = await prepareImage(new File([raw], "foto.webp"));
  for (const size of [480, 960, 1440]) {
    const meta = await sharp(await encode(size)).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, Math.min(920, size));
    assert(Math.abs(meta.width / meta.height - 0.92) < 0.01);
  }
});
