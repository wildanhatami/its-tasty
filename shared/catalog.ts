export const kinds = {
  product: "Produk",
  fixed: "Paket tetap",
  choice: "Paket bebas pilih",
};
export type Kind = keyof typeof kinds;
export type Variant = { id: string; size: string; price: number };
export type Item = { product: string; variant: string; count: number };
export type Entry = {
  id: string;
  kind: Kind;
  name: string;
  description: string;
  photo: string | null;
  published: boolean;
  variants: Variant[];
  items: Item[];
  price: number;
  quantity: number;
  revision: number;
};
export const rupiah = (value: number) => "Rp" + value.toLocaleString("id-ID");
export const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export function contents(entry: Entry, entries: Entry[]) {
  return entry.items.map((item) => {
    const product = entries.find((p) => p.id === item.product);
    const variant = product?.variants.find((v) => v.id === item.variant);
    if (!product || !variant) return null;
    return (
      (entry.kind === "fixed" ? item.count + " × " : "") +
      product.name +
      " · " +
      variant.size
    );
  });
}
