import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  variant,
  clean,
  validateEntry,
  groupKey,
  fixedSize,
  summary,
  component,
  offers,
} from "../shared/catalog.ts";
const product = (vars) => ({
  ...blank("product"),
  name: "Kue",
  description: "Kue uji",
  category: "Modern",
  photo: crypto.randomUUID(),
  variants: vars.map((v) => ({
    ...variant(),
    price: 3500,
    eligible: true,
    ...v,
  })),
});
const issues = (p, ps = []) => validateEntry(p, ps, true);
const item = (p, i = 0, extra = {}) => ({
  product: p.id,
  variant: p.variants[i].id,
  mode: "product",
  count: 1,
  limit: 0,
  whole: false,
  ...extra,
});
const pack = (items) => ({
  ...blank("choice"),
  name: "Campur",
  quantity: 6,
  items,
  description: "Isi",
  price: 51000,
  photo: crypto.randomUUID(),
});
test("Draf belum lengkap dan harga per buah tanpa ukuran", () => {
  const p = product([{}]);
  assert.deepEqual(summary(p), ["Rp3.500 / buah"]);
  assert.deepEqual(issues(p), {});
  p.photo = null;
  assert.deepEqual(validateEntry(p, [], false), {});
  assert.ok(issues(p).photo);
});
test("Rasa berbeda pada 15 cm dan kombinasi ganda", () => {
  const p = product(
    ["Original", "Cokelat"].map((flavor, i) => ({
      flavor,
      size: "15 cm",
      unit: "loyang",
      price: i ? 155000 : 125000,
    })),
  );
  assert.deepEqual(issues(p), {});
  assert.deepEqual(summary(p), ["Mulai Rp125.000 / loyang"]);
  Object.assign(p.variants[1], { size: "15   CM ", flavor: " original " });
  assert.ok(issues(p)[p.variants[1].id]);
});
test("Harga tiap kemasan dan ID stabil saat kartu dipisah", () => {
  const p = product([
    {},
    { box: 6, price: 24000, unit: "box" },
    { box: 12, price: 45000, unit: "box" },
  ]);
  assert.deepEqual(issues(p), {});
  assert.deepEqual(summary(p), [
    "Rp3.500 / buah",
    "Mulai Rp24.000 / box isi 6",
  ]);
  assert.deepEqual(clean({ ...p, split: true }).variants, p.variants);
  p.variants[1].box = 0;
  assert.ok(issues(p)[p.variants[1].id]);
});
test("Buah lepas, box utuh dan komponen khusus paket", () => {
  const p = product([{}]),
    q = product([{ box: 6, unit: "box" }]),
    r = product([{ unit: "paket", price: 0 }]);
  assert.equal(offers(r).length, 0);
  assert.deepEqual(issues({ ...r, photo: null, description: "" }), {});
  const size = (items) =>
    fixedSize(
      items.map((i) => ({ ...i, pieces: component(i, [p, q]).pieces })),
    );
  assert.equal(
    size([item(p, 0, { count: 3 }), item(q, 0, { count: 3 })]),
    "6 buah",
  );
  assert.equal(
    size([item(p, 0, { count: 3 }), item(q, 0, { whole: true })]),
    "9 buah termasuk 1 box utuh",
  );
});
test("Kuota per rasa mencakup semua ukuran dan terpisah per produk", () => {
  const p = product([
      { flavor: "Pandan", size: "S" },
      { flavor: "PANDAN", size: "L" },
      { flavor: "Ubi" },
    ]),
    q = product([{ flavor: "Pandan" }]);
  const a = item(p, 0, { mode: "flavor", limit: 2 }),
    b = { ...a, variant: p.variants[1].id },
    c = { ...a, variant: p.variants[2].id },
    d = { ...a, product: q.id, variant: q.variants[0].id };
  assert.equal(groupKey(a, p.variants[0]), groupKey(b, p.variants[1]));
  const e = pack([a, b, c]);
  assert.ok(issues(e, [p]).items);
  e.items.push(d);
  assert.deepEqual(issues(e, [p, q]), {});
  e.items.forEach((i) => (i.mode = "product"));
  assert.ok(issues(e, [p, q]).items);
  d.limit = 0;
  assert.deepEqual(issues(e, [p, q]), {});
  q.variants[0].eligible = false;
  assert.ok(issues(e, [p, q]).item3);
});
test("Tolak isi ganda meski kemasan berbeda serta batas tidak konsisten", () => {
  const p = product([{}, { unit: "box", box: 6 }, { size: "S" }]);
  assert.ok(issues(pack([item(p), item(p, 1)]), [p]).item1);
  assert.ok(issues(pack([item(p), item(p, 2, { limit: 2 })]), [p]).item1);
  assert.ok(issues(pack([item(p, 0, { limit: 7 })]), [p]).item0);
});
