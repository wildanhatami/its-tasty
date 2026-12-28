export const kinds = {
  product: "Produk",
  fixed: "Paket tetap",
  choice: "Paket bebas pilih",
};
export type Kind = keyof typeof kinds;
export const units = {
  buah: "Per buah",
  loyang: "Per loyang",
  box: "Per box",
  paket: "Khusus isi paket",
};
export type Unit = keyof typeof units;
export type Variant = {
  id: string;
  size: string;
  flavor: string;
  unit: Unit;
  box: number;
  price: number;
  eligible: boolean;
};
export type Item = {
  product: string;
  variant: string;
  count: number;
  whole: boolean;
  mode: "product" | "flavor";
  limit: number;
  label?: string;
  pieces?: number;
};
export type Entry = {
  id: string;
  kind: Kind;
  name: string;
  description: string;
  ingredients: string;
  category: string;
  photo: string | null;
  split: boolean;
  variants: Variant[];
  items: Item[];
  price: number;
  quantity: number;
  legacy?: boolean;
};
export type RecordRow = {
  id: string;
  rev: number;
  active: boolean;
  editor: string | null;
  saved: string;
  live: Entry | null;
  draft: Entry | null;
};
export type Studio = { rows: RecordRow[]; writable: boolean };
export const rupiah = (value: number) => "Rp" + value.toLocaleString("id-ID");
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export function variant(): Variant {
  return {
    id: crypto.randomUUID(),
    size: "",
    flavor: "",
    unit: "buah",
    box: 0,
    price: 0,
    eligible: false,
  };
}
export function blank(kind: Kind): Entry {
  return {
    id: crypto.randomUUID(),
    kind,
    name: "",
    description: "",
    ingredients: "",
    category: "",
    photo: null,
    split: false,
    variants: kind === "product" ? [variant()] : [],
    items: [],
    price: 0,
    quantity: kind === "choice" ? 1 : 0,
  };
}
export function parts(v: Variant) {
  return [v.size, v.flavor].filter(Boolean).join(" · ");
}
export function label(v: Variant) {
  return [parts(v), v.unit === "box" ? "Box isi " + v.box : units[v.unit]]
    .filter(Boolean)
    .join(" · ");
}
export function offers(e: Entry) {
  return e.variants.filter((v) => v.unit !== "paket");
}
export function summary(e: Entry, rows = offers(e)) {
  if (e.kind !== "product") return [rupiah(e.price) + " / paket"];
  return [...new Set(rows.map((v) => v.unit))].map((u) => {
    const group = rows.filter((v) => v.unit === u),
      min = group.reduce((a, b) => (a.price <= b.price ? a : b));
    return (
      (group.length > 1 ? "Mulai " : "") +
      rupiah(min.price) +
      " / " +
      u +
      (u === "box" ? " isi " + min.box : "")
    );
  });
}
export const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
export function clean(e: Entry): Entry {
  const { legacy, ...entry } = e;
  void legacy;
  return {
    ...entry,
    name: e.name.trim(),
    description: e.description.trim(),
    ingredients: e.ingredients.trim(),
    variants: e.variants.map((v) => ({
      ...v,
      size: v.size.trim().replace(/\s+/g, " "),
      flavor: v.flavor.trim().replace(/\s+/g, " "),
      box: v.unit === "box" ? v.box : 0,
      price: v.unit === "paket" ? 0 : v.price,
    })),
    items: e.items.map(({ product, variant, count, limit, mode, whole }) => ({
      product,
      variant,
      count,
      limit,
      mode,
      whole,
    })),
  };
}
export function component(i: Item, products: Entry[]) {
  const p = products.find((x) => x.id === i.product),
    v = p?.variants.find((x) => x.id === i.variant);
  return {
    p,
    v,
    title: [p?.name, v && parts(v), i.whole && v ? "Box isi " + v.box : ""]
      .filter(Boolean)
      .join(" · "),
    pieces: i.whole ? v?.box || 0 : 1,
  };
}
export const groupKey = (i: Item, v?: Variant) =>
  JSON.stringify([i.product, i.mode === "flavor" ? norm(v?.flavor || "") : ""]);
export function fixedSize(items: Item[]) {
  const boxes = items.reduce((n, x) => n + (x.whole ? x.count : 0), 0),
    pieces = items.reduce((n, x) => n + x.count * (x.pieces || 1), 0);
  return pieces + " buah" + (boxes ? " termasuk " + boxes + " box utuh" : "");
}
export function validateEntry(e: Entry, products: Entry[], ready: boolean) {
  const errors: Record<string, string> = {};
  if (!e.name.trim()) errors.name = "Masukkan nama untuk menyimpan draf.";
  if (!ready) return errors;
  const visible = e.kind !== "product" || offers(e).length > 0;
  if (visible && !e.description.trim())
    errors.description = "Tambahkan deskripsi sebelum pratinjau.";
  if (visible && !e.photo) errors.photo = "Pilih foto dan simpan draf.";
  const seen = new Set<string>(),
    caps = new Map<string, number>();
  if (e.kind === "product") {
    if (!e.category) errors.category = "Pilih kategori kue.";
    if (!e.variants.length)
      errors.variants = "Tambahkan setidaknya satu varian.";
    for (const v of e.variants) {
      const key = JSON.stringify([norm(v.size), norm(v.flavor), v.unit, v.box]);
      if (seen.has(key))
        errors[v.id] =
          "Pilihan sama sudah ada. Ubah ukuran, rasa atau kemasan.";
      else if (v.unit === "box" && v.box < 1)
        errors[v.id] = "Isi box minimal 1 buah.";
      else if (v.unit !== "paket" && v.price < 1)
        errors[v.id] = "Masukkan harga jual.";
      seen.add(key);
    }
  } else {
    if (!e.price) errors.price = "Masukkan harga paket.";
    if (!e.items.length) errors.items = "Tambahkan pilihan produk.";
    if (e.kind === "choice" && !e.quantity)
      errors.quantity = "Masukkan jumlah isi box.";
    e.items.forEach((i, index) => {
      const { v } = component(i, products);
      const key = JSON.stringify([
        i.product,
        norm(v?.size || ""),
        norm(v?.flavor || ""),
        i.whole ? v?.box : 0,
      ]);
      if (!v?.eligible || (i.whole && (e.kind !== "fixed" || v.unit !== "box")))
        errors["item" + index] =
          "Pilihan belum tersedia. Terbitkan produk terlebih dahulu.";
      else if (!Number.isInteger(i.count) || i.count < 1)
        errors["item" + index] = "Isi jumlah minimal 1.";
      else if (seen.has(key))
        errors["item" + index] =
          "Pilihan sama sudah ada. Ubah jumlah di baris sebelumnya.";
      else if (e.kind === "choice" && i.limit > e.quantity)
        errors["item" + index] = "Batas melebihi isi box.";
      seen.add(key);
      const group = groupKey(i, v);
      if (
        e.kind === "choice" &&
        caps.has(group) &&
        caps.get(group) !== (i.limit || e.quantity)
      )
        errors["item" + index] = "Samakan batas untuk kelompok ini.";
      caps.set(group, i.limit || e.quantity);
    });
    const total = [...caps.values()].reduce((a, b) => a + b, 0);
    if (e.kind === "choice" && total < e.quantity)
      errors.items =
        "Box perlu " +
        e.quantity +
        " buah. Pilihan hanya cukup untuk " +
        total +
        ". Tambah pilihan atau naikkan batas.";
  }
  return errors;
}
