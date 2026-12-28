"use client";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  Search,
  Share2,
  ImageOff,
} from "lucide-react";
import {
  type Entry,
  type Variant,
  kinds,
  offers,
  summary,
  label,
  rupiah,
  fixedSize,
  norm,
} from "./catalog";
function Photo({
  entry: e,
  priority,
  preview = false,
}: {
  entry: Entry;
  priority: boolean;
  preview?: boolean;
}) {
  const [failed, set] = useState(false);
  if (!e.photo || failed)
    return (
      <div className="cake-placeholder">
        <ImageOff size={26} />
        Foto belum tersedia
      </div>
    );
  const base = "/foto/" + e.photo;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Gambar WebP responsif tersedia di Storage.
    <img
      width="480"
      height="400"
      src={preview ? base : base + "/480.webp"}
      srcSet={
        preview
          ? undefined
          : base + "/480.webp 480w, " + base + "/960.webp 960w"
      }
      sizes="(max-width:650px) 90vw, (max-width:960px) 44vw, 480px"
      alt={e.name}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      ref={(img) => {
        if (img?.complete && !img.naturalWidth) set(true);
      }}
      onError={() => set(true)}
    />
  );
}
function boxes(e: Entry) {
  const all = offers(e);
  if (
    e.split &&
    all.some((v) => v.unit === "box") &&
    all.some((v) => v.unit !== "box")
  )
    return [
      all.filter((v) => v.unit !== "box"),
      all.filter((v) => v.unit === "box"),
    ];
  return [all];
}
function pack(e: Entry) {
  return e.kind === "fixed"
    ? fixedSize(e.items)
    : "Pilih " + e.quantity + " buah";
}
function flavorList(rows: Variant[]) {
  return [...new Set(rows.map((v) => v.flavor).filter(Boolean))].join(", ");
}
export function CardsGrid({
  entries,
  limit,
  preview = false,
  query = "",
  back = "",
}: {
  entries: Entry[];
  limit?: number;
  preview?: boolean;
  query?: string;
  back?: string;
}) {
  const cards = entries
    .flatMap((entry) => boxes(entry).map((rows) => ({ entry, rows })))
    .slice(0, limit);
  return (
    <div className="grid">
      {cards.map(({ entry: e, rows }, idx) => {
        const split = e.split && rows.length !== offers(e).length;
        const chosen =
          rows.find(
            (v) =>
              query &&
              v.flavor &&
              norm(query)
                .split(/\s+/)
                .some((word) => norm(v.flavor).includes(word)),
          ) ||
          rows.reduce<Variant | undefined>(
            (a, b) => (!a || a.price > b.price ? b : a),
            undefined,
          );
        const title =
          e.name +
          (split ? (rows[0]?.unit === "box" ? " · Box" : " · Satuan") : "");
        const url = new URLSearchParams();
        if (chosen) url.set("v", chosen.id);
        if (back) url.set("dari", back);
        return (
          <article key={e.id + ":" + rows[0]?.id}>
            <a
              className="cake-link"
              href={"/katalog/" + e.id + (url.size ? "?" + url : "")}
            >
              <Photo entry={e} priority={idx < 3} preview={preview} />
              <span className="eyebrow">{e.category || kinds[e.kind]}</span>
              <h2>{title}</h2>
              <p>
                {e.kind === "product"
                  ? flavorList(rows) || e.description
                  : pack(e)}
              </p>
              <div className="cake-cost">
                {summary(e, rows).map((s) => (
                  <b key={s}>{s}</b>
                ))}
                <ArrowUpRight size={19} />
              </div>
            </a>
          </article>
        );
      })}
    </div>
  );
}
export default function Cards({
  entries,
  limit,
}: {
  entries: Entry[];
  limit?: number;
}) {
  return <CardsGrid entries={entries} limit={limit} />;
}
export function Catalog({
  entries,
  search,
  category,
}: {
  entries: Entry[];
  search: string;
  category: string;
}) {
  const categories = ["Semua", "Tradisional", "Modern", "Paket"];
  const [filter, choose] = useState(
      categories.includes(category) ? category : "Semua",
    ),
    [q, set] = useState(search);
  const params = new URLSearchParams();
  if (filter !== "Semua") params.set("kategori", filter);
  if (q) params.set("q", q);
  function change(value: string, tab: string) {
    set(value);
    choose(tab);
    const url = new URL(location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    if (tab !== "Semua") url.searchParams.set("kategori", tab);
    else url.searchParams.delete("kategori");
    history.replaceState(history.state, "", url);
  }
  const results = entries.filter(
    (e) =>
      (filter === "Semua" ||
        (filter === "Paket" ? e.kind !== "product" : e.category === filter)) &&
      norm(q)
        .split(/\s+/)
        .every((word) =>
          norm(
            [
              e.name,
              ...e.variants.map(label),
              ...e.items.map((i) => i.label),
            ].join(" "),
          ).includes(word),
        ),
  );
  return (
    <>
      <div className="find">
        <label>
          <Search size={19} />
          <input
            aria-label="Cari nama kue atau rasa"
            maxLength={80}
            type="search"
            placeholder="Cari nama kue atau rasa…"
            value={q}
            onChange={(ev) => change(ev.target.value, filter)}
          />
        </label>
        <div className="pills">
          {categories.map((t) => (
            <button
              type="button"
              key={t}
              aria-pressed={filter === t}
              onClick={() => change(q, t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="result" role="status">
        {results.length ? results.length + " menu" : "Menu tidak ditemukan"}
        {(q || filter !== "Semua") && (
          <button type="button" onClick={() => change("", "Semua")}>
            Hapus filter
          </button>
        )}
      </div>
      <CardsGrid entries={results} query={q.trim()} back={params.toString()} />
    </>
  );
}
export function Detail({
  entry: e,
  selection = "",
  back = "",
  preview = false,
}: {
  entry: Entry;
  selection?: string;
  back?: string;
  preview?: boolean;
}) {
  const rows = offers(e);
  const [id, set] = useState(selection || rows[0]?.id),
    [message, notify] = useState("");
  const chosen = rows.find((v) => v.id === id);
  useEffect(() => {
    if (!preview && chosen && !selection) {
      const url = new URL(location.href);
      url.searchParams.set("v", chosen.id);
      history.replaceState(history.state, "", url);
    }
  }, [preview, chosen, selection]);
  async function share() {
    const url = new URL(location.href);
    url.searchParams.delete("dari");
    try {
      await navigator.clipboard.writeText(url.href);
      notify("Tautan disalin.");
    } catch {
      notify(url.href);
    }
  }
  const from = new URLSearchParams(back);
  const safe = new URLSearchParams();
  for (const k of ["q", "kategori"])
    if (from.get(k)) safe.set(k, from.get(k)!.slice(0, 80));
  return (
    <div className="wrap detail">
      <a
        className="back"
        href={"/katalog" + (safe.size ? "?" + safe : "")}
        onClick={(ev) => {
          if (
            !preview &&
            !ev.ctrlKey &&
            !ev.metaKey &&
            document.referrer.startsWith(location.origin + "/katalog") &&
            history.length > 1
          ) {
            ev.preventDefault();
            history.back();
          }
        }}
      >
        <ArrowLeft size={17} />
        Kembali ke katalog
      </a>
      <article>
        <Photo entry={e} priority preview={preview} />
        <section>
          <div className="eyebrow">{e.category || kinds[e.kind]}</div>
          <h1>{e.name}</h1>
          {e.kind === "product" ? (
            <>
              <div aria-live="polite" className="amount">
                {chosen
                  ? rupiah(chosen.price) +
                    " / " +
                    chosen.unit +
                    (chosen.unit === "box" ? " isi " + chosen.box : "")
                  : "Pilihan lama tidak tersedia. Pilih varian lain."}
              </div>
              <h2>Pilihan & harga</h2>
              <div className="choices">
                {rows.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-pressed={v.id === id}
                    onClick={() => {
                      set(v.id);
                      notify("");
                      if (!preview) {
                        const url = new URL(location.href);
                        url.searchParams.set("v", v.id);
                        history.replaceState(history.state, "", url);
                      }
                    }}
                  >
                    <span>{label(v)}</span>
                    <b>{rupiah(v.price)}</b>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="amount">{rupiah(e.price)} / paket</div>
              <h2>{pack(e)}</h2>
              {e.kind === "choice" && (
                <p>Pilihan boleh berulang sesuai batas berikut.</p>
              )}
              <ul>
                {e.items.map((i, index) => (
                  <li key={index}>
                    {e.kind === "fixed" ? i.count + " × " : ""}
                    {i.label}
                    {e.kind === "choice" && (
                      <small>
                        {i.limit
                          ? "Maksimal " +
                            i.limit +
                            " buah " +
                            (i.mode === "product"
                              ? "untuk produk ini, semua rasa digabung"
                              : "untuk rasa ini, semua ukuran digabung")
                          : "Bebas hingga box penuh"}
                      </small>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p>{e.description}</p>
          {e.ingredients && (
            <>
              <h2>Bahan & alergen</h2>
              <p>{e.ingredients}</p>
            </>
          )}
          {!preview && (
            <>
              <button className="copy" onClick={share}>
                <Share2 size={17} />
                Salin tautan pilihan
              </button>
              <p role="status">{message}</p>
            </>
          )}
        </section>
      </article>
    </div>
  );
}
