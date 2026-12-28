"use client";
import { useState, useEffect } from "react";
import {
  type Entry,
  type Kind,
  type Variant,
  kinds,
  rupiah,
} from "@catalog/catalog";
import { change } from "./actions";
import { Plus, Trash2, ArrowLeft, PenLine, ImageIcon } from "lucide-react";
import Image from "next/image";

function blankVariant(): Variant {
  return { id: crypto.randomUUID(), size: "", price: 0 };
}
function blank(kind: Kind): Entry {
  return {
    id: crypto.randomUUID(),
    kind,
    name: "",
    description: "",
    photo: null,
    published: false,
    variants: kind === "product" ? [blankVariant()] : [],
    items: [],
    quantity: kind === "choice" ? 1 : 0,
    price: 0,
    revision: 0,
  };
}
const source = (id: string) => "/foto/" + id;
export default function Editor({ entries }: { entries: Entry[] }) {
  const [row, set] = useState<Entry | null>(null);
  const [message, notify] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [preview, show] = useState("");
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function edit(value: Entry | null) {
    set(value);
    show("");
    fail("");
    notify("");
    window.scrollTo(0, 0);
  }
  if (!row)
    return (
      <section>
        <div className="heading">
          <div>
            <span className="eyebrow">Studio katalog</span>
            <h1>Produk & paket</h1>
          </div>
          <div className="tools">
            {(Object.keys(kinds) as Kind[]).map((kind) => (
              <button
                key={kind}
                disabled={
                  kind !== "product" &&
                  !entries.some((p) => p.kind === "product")
                }
                className={kind === "product" ? "" : "soft"}
                onClick={() => edit(blank(kind))}
              >
                <Plus size={16} />
                {kinds[kind]}
              </button>
            ))}
          </div>
        </div>
        {message && <p role="status">{message}</p>}
        {!entries.length ? (
          <div className="empty">
            <ImageIcon size={36} />
            <h2>Tambah produk pertama</h2>
            <p>
              Simpan draf atau langsung terbitkan. Setelah ada produk, Anda bisa
              menyusun paket.
            </p>
          </div>
        ) : (
          entries.map((p) => (
            <button className="row" key={p.id} onClick={() => edit(p)}>
              {p.photo ? (
                <Image
                  unoptimized
                  src={source(p.photo)}
                  width={76}
                  height={70}
                  alt=""
                />
              ) : (
                <ImageIcon />
              )}
              <span>
                <small>{kinds[p.kind]}</small>
                {p.name}
              </span>
              <span>
                {p.kind === "product"
                  ? p.variants.length + " ukuran"
                  : rupiah(p.price)}
              </span>
              <span className={p.published ? "published" : ""}>
                {p.published ? "Terbit" : "Draf"}
              </span>
              <PenLine size={17} />
            </button>
          ))
        )}
      </section>
    );
  const entry = row;
  const patch = (part: Partial<Entry>) => set({ ...entry, ...part });
  const isProduct = row.kind === "product";
  const options = entries
    .filter((p) => p.kind === "product")
    .flatMap((p) =>
      p.variants.map((v) => ({
        product: p.id,
        variant: v.id,
        label: p.name + " · " + v.size + (p.published ? "" : " (draf)"),
      })),
    );
  async function save(data: FormData, remove = false) {
    wait(true);
    fail("");
    try {
      const result = await change(entry, data, remove);
      if (result) fail(result);
      else {
        edit(null);
        notify(
          remove
            ? "Berhasil dihapus."
            : entry.published
              ? "Perubahan sudah terbit."
              : "Draf tersimpan.",
        );
      }
    } catch {
      fail("Koneksi terputus. Muat ulang untuk memeriksa hasil penyimpanan.");
    } finally {
      wait(false);
    }
  }
  const picture = preview || (row.photo ? source(row.photo) : "");
  return (
    <form
      className="edit"
      onSubmit={(event) => {
        event.preventDefault();
        save(new FormData(event.currentTarget));
      }}
    >
      <fieldset disabled={busy}>
        <button className="soft" type="button" onClick={() => edit(null)}>
          <ArrowLeft size={16} />
          Kembali
        </button>
        <h1>
          {row.revision ? "Edit" : "Tambah"} {kinds[row.kind].toLowerCase()}
        </h1>
        <label>
          Nama
          <input
            required
            maxLength={120}
            value={row.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          {row.kind === "choice"
            ? "Deskripsi dan ketentuan pilihan"
            : "Deskripsi"}
          <textarea
            required={row.published}
            maxLength={1600}
            rows={4}
            value={row.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        <label>
          Foto · JPG, PNG atau WebP hingga 3,5 MB
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            name="image"
            required={row.published && !row.photo}
            onChange={(e) => {
              const file = e.target.files?.[0];
              fail("");
              if (file && file.size > 3500000) {
                e.target.value = "";
                show("");
                fail("Foto melebihi 3,5 MB.");
                return;
              }
              show(file ? URL.createObjectURL(file) : "");
            }}
          />
        </label>
        {process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" && <button type="button" onClick={async()=>{
          const input=document.querySelector<HTMLInputElement>('input[name="image"]')!
          const file=await (await fetch('/fixture.webp')).blob()
          const dt=new DataTransfer()
          dt.items.add(new File([file],'fixture.webp',{type:'image/webp'}))
          input.files=dt.files
          input.dispatchEvent(new Event('change',{bubbles:true}))
        }}>Pakai foto uji Preview</button>}
        {picture && (
          <Image
            src={picture}
            width={216}
            height={180}
            alt="Pratinjau foto"
            unoptimized
          />
        )}
        {isProduct ? (
          <>
            <h2>Ukuran & harga</h2>
            {row.variants.map((v, i) => {
              const update = (part: Partial<Variant>) =>
                patch({
                  variants: entry.variants.map((x) =>
                    x.id === v.id ? { ...x, ...part } : x,
                  ),
                });
              return (
                <div className="line" key={v.id}>
                  <label>
                    Ukuran
                    <input
                      required
                      maxLength={48}
                      placeholder="Contoh: 15 cm"
                      value={v.size}
                      onChange={(e) => update({ size: e.target.value })}
                    />
                  </label>
                  <label>
                    Harga (Rp)
                    <input
                      required
                      type="number"
                      min={1}
                      max={2147483647}
                      value={v.price || ""}
                      onChange={(e) =>
                        update({ price: Number(e.target.value) })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    disabled={row.variants.length === 1}
                    className="soft"
                    aria-label={"Hapus ukuran " + (i + 1)}
                    onClick={() =>
                      patch({
                        variants: row.variants.filter((x) => x.id !== v.id),
                      })
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="soft"
              onClick={() =>
                patch({ variants: [...row.variants, blankVariant()] })
              }
            >
              + Ukuran
            </button>
          </>
        ) : (
          <>
            <h2>Isi paket</h2>
            <label>
              Harga paket (Rp)
              <input
                type="number"
                required
                min={1}
                max={2147483647}
                value={row.price || ""}
                onChange={(e) => patch({ price: Number(e.target.value) })}
              />
            </label>
            {row.kind === "choice" && (
              <label>
                Jumlah yang bebas dipilih
                <input
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={row.quantity || ""}
                  onChange={(e) => patch({ quantity: Number(e.target.value) })}
                />
              </label>
            )}
            {row.items.map((item, i) => (
              <div className="line" key={i}>
                <label>
                  Produk dan ukuran
                  <select
                    required
                    value={item.product + "/" + item.variant}
                    onChange={(e) => {
                      const [product, variant] = e.target.value.split("/");
                      patch({
                        items: row.items.map((x, j) =>
                          i === j ? { ...x, product, variant } : x,
                        ),
                      });
                    }}
                  >
                    <option value="">Pilih varian</option>
                    {options.map((o) => (
                      <option
                        key={o.product + "/" + o.variant}
                        value={o.product + "/" + o.variant}
                      >
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                {row.kind === "fixed" && (
                  <label>
                    Jumlah
                    <input
                      required
                      min={1}
                      max={1000}
                      type="number"
                      value={item.count || ""}
                      onChange={(e) =>
                        patch({
                          items: row.items.map((x, j) =>
                            i === j
                              ? { ...x, count: Number(e.target.value) }
                              : x,
                          ),
                        })
                      }
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="soft"
                  aria-label="Hapus pilihan"
                  onClick={() =>
                    patch({ items: row.items.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="soft"
              onClick={() =>
                patch({
                  items: [...row.items, { product: "", variant: "", count: 1 }],
                })
              }
            >
              + Pilihan produk
            </button>
          </>
        )}
        <label className="toggle">
          <input
            type="checkbox"
            checked={row.published}
            onChange={(e) => patch({ published: e.target.checked })}
          />
          Tampilkan di situs publik
        </label>
        {error && (
          <p role="alert">
            {error} <button type="button" className="soft" onClick={()=>window.location.reload()}>Muat ulang</button>
          </p>
        )}
        <div className="tools">
          <button disabled={!isProduct && !row.items.length}>
            {busy
              ? "Memproses…"
              : row.published
                ? "Simpan & terbitkan"
                : "Simpan sebagai draf"}
          </button>
          {!!row.revision && (
            <button
              type="button"
              className="soft"
              onClick={() => {
                if (confirm("Hapus " + row.name + " beserta fotonya?"))
                  save(new FormData(), true);
              }}
            >
              Hapus
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
