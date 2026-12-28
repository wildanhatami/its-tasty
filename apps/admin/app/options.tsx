"use client";
import { useState } from "react";
import {
  type Entry,
  type Variant,
  type Unit,
  type Item,
  units,
  variant,
  parts,
  label,
  component,
  groupKey,
  norm,
  rupiah,
  fixedSize,
} from "@catalog/catalog";
import { Trash2 } from "lucide-react";
type Props = {
  e: Entry;
  patch: (data: Partial<Entry>) => void;
  errors: Record<string, string>;
};
export function Issue({ message }: { message?: string }) {
  return message ? (
    <small className="issue" role="alert">
      {message}
    </small>
  ) : null;
}
type NumProps = {
  value: number;
  onChange: (n: number) => void;
  title: string;
  money?: boolean;
  allowZero?: boolean;
};
export function Num({ value, onChange, title, money, allowZero }: NumProps) {
  return (
    <label>
      {title}
      <input
        type="number"
        inputMode="numeric"
        step={1}
        min={allowZero ? 0 : 1}
        max={money ? 2147483647 : 1000}
        value={value || ""}
        placeholder={allowZero ? "Bebas" : undefined}
        onChange={(ev) => onChange(Number(ev.target.value))}
      />
      {money && value > 0 ? <small>{rupiah(value)}</small> : null}
    </label>
  );
}
function UnitField({
  value,
  change,
}: {
  value: Unit;
  change: (u: Unit) => void;
}) {
  return (
    <label>
      Jenis jual
      <select value={value} onChange={(ev) => change(ev.target.value as Unit)}>
        {Object.entries(units).map(([k, name]) => (
          <option value={k} key={k}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Variants({ e, patch, errors }: Props) {
  const [sizes, S] = useState(""),
    [flavors, F] = useState(""),
    [unit, U] = useState<Unit>("buah"),
    [box, B] = useState(0),
    [msg, M] = useState("");
  const rows = e.variants;
  function generate() {
    const values = (text: string) =>
      text
        .split(",")
        .map((x) => x.trim())
        .filter((x) => x.length <= 48 && (x || !text.trim()));
    const next = rows.filter(
      (v) => v.price || v.flavor || v.size || v.box || v.eligible,
    );
    if (!sizes.trim() && !flavors.trim()) {
      M("Isi setidaknya satu ukuran atau rasa.");
      return;
    }
    if (unit === "box" && !box) {
      M("Masukkan isi box.");
      return;
    }
    if (
      [sizes, flavors].some((t) =>
        t.split(",").some((x) => x.trim().length > 48),
      )
    ) {
      M("Batasi setiap ukuran dan rasa hingga 48 karakter.");
      return;
    }
    if (!values(sizes).length || !values(flavors).length) {
      M("Periksa daftar ukuran dan rasa.");
      return;
    }
    let added = 0;
    for (const size of values(sizes))
      for (const flavor of values(flavors)) {
        if (
          next.some(
            (v) =>
              v.unit === unit &&
              norm(v.size) === norm(size) &&
              norm(v.flavor) === norm(flavor) &&
              v.box === (unit === "box" ? box : 0),
          )
        )
          continue;
        next.push({
          ...variant(),
          unit,
          size,
          flavor,
          box: unit === "box" ? box : 0,
          eligible: unit === "paket",
        });
        added++;
        if (next.length > 100) {
          M("Maksimal 100 kombinasi.");
          return;
        }
      }
    patch({ variants: next });
    M(added + " kombinasi baru ditambahkan.");
    S("");
    F("");
  }
  return (
    <>
      <h2>Varian & harga</h2>
      <p>
        Tulis harga satuan atau per box. Ukuran dan rasa boleh kosong. Pilih
        Khusus isi paket untuk kue tanpa harga sendiri.
      </p>
      <details className="generator">
        <summary>Buat beberapa varian sekaligus</summary>
        <UnitField value={unit} change={U} />
        {unit === "box" && (
          <Num title="Isi tiap box" value={box} onChange={B} />
        )}
        <label>
          Daftar ukuran
          <input
            placeholder="15 cm, 20 cm"
            maxLength={400}
            value={sizes}
            onChange={(ev) => S(ev.target.value)}
          />
        </label>
        <label>
          Daftar rasa
          <input
            placeholder="Original, Cokelat"
            maxLength={400}
            value={flavors}
            onChange={(ev) => F(ev.target.value)}
          />
        </label>
        <small>
          Pisahkan dengan koma. Harga yang sudah ada tetap dipertahankan.
        </small>
        <button type="button" onClick={generate}>
          Buat kombinasi
        </button>
        <p role="status">{msg}</p>
      </details>
      {rows.map((v, n) => {
        function update(d: Partial<Variant>) {
          patch({
            variants: rows.map((x) => (x.id === v.id ? { ...x, ...d } : x)),
          });
        }
        const only = v.unit === "paket";
        return (
          <section
            className="option"
            data-error={errors[v.id] ? "yes" : undefined}
            key={v.id}
            aria-label={"Varian " + (n + 1)}
          >
            <div className="bar">
              <b>Varian {n + 1}</b>
              <button
                type="button"
                className="soft"
                aria-label={"Hapus varian " + (n + 1) + " " + label(v)}
                disabled={rows.length === 1}
                onClick={() =>
                  patch({ variants: rows.filter((x) => x.id !== v.id) })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
            <div className="dual">
              <UnitField
                value={v.unit}
                change={(u) =>
                  update({
                    unit: u,
                    box: u === "box" ? v.box : 0,
                    eligible: u === "paket" || v.eligible,
                    price: u === "paket" ? 0 : v.price,
                  })
                }
              />
              {v.unit === "box" && (
                <Num
                  value={v.box}
                  title="Isi box (buah)"
                  onChange={(box) => update({ box })}
                />
              )}
              <label>
                Ukuran
                <input
                  maxLength={48}
                  placeholder="Contoh 15 cm"
                  value={v.size}
                  onChange={(ev) => update({ size: ev.target.value })}
                />
              </label>
              <label>
                Rasa
                <input
                  maxLength={48}
                  placeholder="Contoh Pandan"
                  value={v.flavor}
                  onChange={(ev) => update({ flavor: ev.target.value })}
                />
              </label>
              {!only && (
                <Num
                  value={v.price}
                  title={"Harga per " + v.unit + " (Rp)"}
                  money
                  onChange={(price) => update({ price })}
                />
              )}
            </div>
            {!only ? (
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={v.eligible}
                  onChange={(ev) => update({ eligible: ev.target.checked })}
                />
                Tersedia untuk isi paket
              </label>
            ) : (
              <small>
                Hanya muncul dalam paket, tanpa kartu atau harga sendiri.
              </small>
            )}
            <Issue message={errors[v.id]} />
          </section>
        );
      })}
      <button
        type="button"
        className="soft"
        disabled={rows.length >= 100}
        onClick={() => patch({ variants: [...rows, variant()] })}
      >
        + Varian
      </button>
      {rows.some((v) => v.unit === "box") &&
        rows.some((v) => v.unit === "buah" || v.unit === "loyang") && (
          <label className="toggle">
            <input
              type="checkbox"
              checked={e.split}
              onChange={(ev) => patch({ split: ev.target.checked })}
            />
            Pisahkan kartu satuan dan box di katalog
          </label>
        )}
      <Issue message={errors.variants} />
    </>
  );
}
export function Package({
  e,
  patch,
  errors,
  products,
}: { products: Entry[] } & Props) {
  const [q, Q] = useState("");
  const fixed = e.kind === "fixed",
    items = e.items;
  const get = (i: Item) => component(i, products);
  const key = (i: Item) => groupKey(i, get(i).v);
  const choices = products
    .flatMap((p) =>
      p.variants
        .filter((v) => v.eligible)
        .flatMap((v) =>
          (fixed && v.unit === "box" ? [false, true] : [false]).map((whole) => {
            const title = [
              p.name,
              parts(v),
              whole ? "Box isi " + v.box : "1 buah",
            ]
              .filter(Boolean)
              .join(" · ");
            const disabled = items.some(
              (i) =>
                i.product === p.id &&
                i.whole === whole &&
                norm(get(i).v?.size || "") === norm(v.size) &&
                norm(get(i).v?.flavor || "") === norm(v.flavor) &&
                (!whole || get(i).v?.box === v.box),
            );
            const current = items.find((i) => i.product === p.id);
            const item: Item = {
              product: p.id,
              variant: v.id,
              count: 1,
              mode: current?.mode || "product",
              whole,
              limit: 0,
            };
            item.limit = items.find((i) => key(i) === key(item))?.limit || 0;
            return {
              item,
              title,
              disabled,
              price:
                v.price && !whole && v.unit === "box"
                  ? ""
                  : v.price
                    ? rupiah(v.price) + " / " + v.unit
                    : "Khusus paket",
            };
          }),
        ),
    )
    .filter((x) => norm(x.title).includes(norm(q)));
  return (
    <>
      <h2>Isi paket</h2>
      <div className="dual">
        <Num
          money
          title="Harga paket (Rp)"
          value={e.price}
          onChange={(price) => patch({ price })}
        />
        {!fixed && (
          <Num
            title="Isi per box (buah)"
            value={e.quantity}
            onChange={(quantity) => patch({ quantity })}
          />
        )}
      </div>
      <label>
        Cari produk atau rasa
        <input type="search" value={q} onChange={(ev) => Q(ev.target.value)} />
      </label>
      <small>
        Hanya varian terbit yang ditandai tersedia untuk paket. Terbitkan varian
        baru sebelum memilihnya.
      </small>
      <div className="pick">
        {choices.map(({ item, title, disabled, price }) => (
          <button
            type="button"
            className="soft"
            key={item.product + item.variant + item.whole}
            disabled={disabled || items.length >= 100}
            onClick={() => patch({ items: [...items, item] })}
          >
            <span>
              {title}
              <small>{price}</small>
            </span>
            {disabled ? "Dipilih" : "＋"}
          </button>
        ))}
      </div>
      {!choices.length && <p>Tidak ada varian yang sesuai.</p>}
      <h2>
        {fixed
          ? fixedSize(items.map((i) => ({ ...i, pieces: get(i).pieces })))
          : "Pilih " + e.quantity + " buah"}
      </h2>
      {!fixed && (
        <p>
          Batas kosong berarti bebas hingga box penuh. Ukuran berbeda dengan
          rasa sama berbagi batas rasa.
        </p>
      )}
      <Issue message={errors.price || errors.quantity || errors.items} />
      {items.map((i, n) => {
        const { p, v, title } = get(i);
        const first = items.findIndex((x) => x.product === i.product) === n;
        const group = items.findIndex((x) => key(x) === key(i)) === n;
        return (
          <section
            className="option"
            key={i.product + i.variant + i.whole}
            data-error={errors["item" + n] ? "yes" : undefined}
          >
            <div className="bar">
              <b>{title || "Pilihan tidak tersedia"}</b>
              <button
                type="button"
                className="soft"
                aria-label={"Hapus " + title + " dari paket"}
                onClick={() =>
                  patch({ items: items.filter((_, j) => j !== n) })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
            {fixed ? (
              <Num
                title={i.whole ? "Jumlah box" : "Jumlah buah"}
                value={i.count}
                onChange={(count) =>
                  patch({
                    items: items.map((x, j) => (n === j ? { ...x, count } : x)),
                  })
                }
              />
            ) : (
              <>
                {first && p?.variants.some((x) => x.flavor) && (
                  <label>
                    Cara menghitung batas {p.name}
                    <select
                      value={i.mode}
                      onChange={(ev) =>
                        patch({
                          items: items.map((x) =>
                            x.product === i.product
                              ? {
                                  ...x,
                                  mode: ev.target.value as Item["mode"],
                                  limit: 0,
                                }
                              : x,
                          ),
                        })
                      }
                    >
                      <option value="product">Per produk</option>
                      <option value="flavor">Per rasa</option>
                    </select>
                    <small>
                      Mengganti cara hitung mengatur ulang batas produk ini.
                    </small>
                  </label>
                )}
                {group ? (
                  <Num
                    title={
                      "Maksimal " +
                      (i.mode === "product"
                        ? "semua rasa"
                        : v?.flavor || "tanpa rasa")
                    }
                    allowZero
                    value={i.limit}
                    onChange={(limit) =>
                      patch({
                        items: items.map((x) =>
                          key(x) === key(i) ? { ...x, limit } : x,
                        ),
                      })
                    }
                  />
                ) : (
                  <small>
                    Berbagi batas {i.limit || "bebas"} dengan pilihan di atas.
                  </small>
                )}
              </>
            )}
            <Issue message={errors["item" + n]} />
          </section>
        );
      })}
    </>
  );
}
