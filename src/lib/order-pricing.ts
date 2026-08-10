/**
 * Aturan penjualan "per kartu".
 *
 * 1 kartu = 2 produk, dan harga bersifat tetap per kartu
 * (berapapun pilihan produknya).
 */

/** Jumlah produk dalam satu kartu */
export const PRODUCTS_PER_KARTU = 2;

/**
 * Harga tetap per kartu (dalam Rupiah).
 * UBAH nilai ini sesuai harga toko Anda.
 */
export const PRICE_PER_KARTU = 50000;

/** Ubah jumlah pcs menjadi jumlah kartu (dibulatkan ke atas, minimal 1 kartu). */
export function kartuFromPcs(pcs: number): number {
  if (pcs <= 0) return 0;
  return Math.max(1, Math.ceil(pcs / PRODUCTS_PER_KARTU));
}

/** Total harga berdasarkan jumlah pcs. */
export function totalPriceForPcs(pcs: number): number {
  return kartuFromPcs(pcs) * PRICE_PER_KARTU;
}

/** Total harga berdasarkan jumlah kartu. */
export function totalPriceForKartu(kartu: number): number {
  return Math.max(0, kartu) * PRICE_PER_KARTU;
}