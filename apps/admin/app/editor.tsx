"use client";
import { useEffect, useRef, useState } from "react";
import {
  type Entry,
  type Studio,
  type RecordRow,
  blank,
  kinds,
  type Kind,
  summary,
  offers,
  label,
  rupiah,
  validateEntry,
  norm,
  clean,
} from "@catalog/catalog";
import { change, type Op } from "./actions";
import { Frame } from "./website/preview";
import { Detail, CardsGrid } from "@catalog/cards";
import { Issue, Variants, Package } from "./options";
import { ArrowLeft, ImageIcon, Plus, Search, PenLine } from "lucide-react";
import Image from "next/image";
const source = (id: string) => "/foto/" + id;
const current = (r: RecordRow) => r.draft || r.live!;
function status(r: RecordRow) {
  return r.active
    ? r.draft
      ? "Terbit · Ada draf"
      : "Terbit"
    : r.live
      ? r.draft
        ? "Tersembunyi · Ada draf"
        : "Tersembunyi"
      : "Draf";
}
function info(r: RecordRow) {
  return (
    (r.editor || "Data lama") +
    " · " +
    new Date(r.saved).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta",
      dateStyle: "medium",
      timeStyle: "short",
    }) +
    " WIB"
  );
}
function PriceList({ entry }: { entry: Entry }) {
  return (
    <div>
      <b>{entry.name}</b>
      {entry.kind === "product" ? (
        entry.variants.map((v) => (
          <div className="price-row" key={v.id}>
            <span>{label(v)}</span>
            <strong>{v.price ? rupiah(v.price) : "—"}</strong>
          </div>
        ))
      ) : (
        <p>{rupiah(entry.price)} / paket</p>
      )}
    </div>
  );
}
export default function Editor({
  initial,
  publicOrigin,
}: {
  initial: Studio;
  publicOrigin: string | null;
}) {
  const rows = initial.rows;
  const [row, set] = useState<Entry | null>(null),
    [review, see] = useState<Entry | null>(null);
  const [query, search] = useState(""),
    [kind, filter] = useState(""),
    [state, show] = useState("");
  const [message, notify] = useState(""),
    [error, fail] = useState(""),
    [errors, invalid] = useState<Record<string, string>>({});
  const [pending, busy] = useState(false),
    [file, select] = useState<File>(),
    [url, image] = useState("");
  const [different, compare] = useState<RecordRow | null>(null);
  const [dirty, mark] = useState(false),
    locked = useRef(false),
    back = useRef(""),
    heading = useRef<HTMLHeadingElement>(null);
  const saved = rows.find((r) => r.id === row?.id);
  const products = rows.flatMap((r) =>
    r.active && r.live?.kind === "product" ? [r.live] : [],
  );
  const eligible = products.some((p) => p.variants.some((v) => v.eligible));
  const related = rows.filter((r) =>
    [r.live, r.draft].some((x) => x?.items.some((i) => i.product === row?.id)),
  );
  const editingId = row?.id;
  useEffect(() => {
    if (editingId) {
      heading.current?.focus();
      window.scrollTo(0, 0);
    } else if (back.current) {
      (document.getElementById(back.current) || heading.current)?.focus();
      back.current = "";
    }
  }, [editingId, review]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => {
    if (!dirty && !pending) return;
    const leave = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const intercept = (e: Event) => {
      const el = e.target as HTMLElement;
      if (
        el.closest("a[href='/website'],header form") &&
        (pending || !confirm("Tinggalkan perubahan yang belum disimpan?"))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", intercept, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", intercept, true);
    };
  }, [dirty, pending]);
  function open(entry: Entry | null) {
    if (dirty && !confirm("Perubahan belum disimpan. Tinggalkan formulir?"))
      return;
    if (entry && !row)
      back.current = (document.activeElement as HTMLElement)?.id || "";
    set(entry);
    select(undefined);
    image("");
    invalid({});
    fail("");
    notify("");
    mark(false);
    see(null);
    compare(null);
  }
  function update(delta: Partial<Entry>) {
    if (row) {
      set({ ...row, ...delta });
      mark(true);
      invalid({});
      fail("");
      notify("");
    }
  }
  function report(issues: Record<string, string>) {
    invalid(issues);
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(
        '.edit [aria-invalid="true"],.option[data-error="yes"] input,.edit .issue',
      );
      if (target) {
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
      }
    });
  }
  async function act(action: Op) {
    if (!row || locked.current) return;
    const entry = clean(row);
    if (action === "save" || action === "review") {
      const issues = validateEntry(entry, products, action === "review");
      if (Object.keys(issues).length) {
        report(issues);
        return;
      }
    }
    if (
      action === "delete" &&
      !confirm(
        "Hapus " +
          entry.name +
          " beserta draf dan fotonya? Tindakan ini tidak dapat dibatalkan.",
      )
    )
      return;
    if (
      action === "discard" &&
      !confirm(
        "Buang draf bersama " +
          entry.name +
          "? Perubahan yang belum terbit akan hilang.",
      )
    )
      return;
    if (
      action === "hide" &&
      !confirm("Sembunyikan " + entry.name + " dari katalog?")
    )
      return;
    locked.current = true;
    busy(true);
    fail("");
    notify("");
    invalid({});
    try {
      const body = new FormData();
      if (file) body.set("image", file);
      const result = await change(
        action,
        entry.id,
        saved?.rev || 0,
        action === "save" ? entry : undefined,
        body,
      );
      if (result.error) {
        if (result.error.includes("foto") && action === "save")
          report({ photo: result.error });
        else {
          fail(result.error);
          window.scrollTo(0, 0);
        }
        if (result.latest) compare(result.latest);
        if (action === "publish") see(null);
        return;
      }
      if (result.preview) {
        see(result.preview);
        return;
      }
      mark(false);
      select(undefined);
      image("");
      compare(null);
      if (action === "save" && result.record?.draft) {
        set(result.record.draft);
        notify("Draf bersama tersimpan. Periksa pratinjau sebelum terbit.");
        window.scrollTo(0, 0);
      } else {
        set(null);
        see(null);
        notify(
          action === "publish"
            ? "Perubahan sudah terbit."
            : action === "hide"
              ? "Produk atau paket telah disembunyikan."
              : action === "discard"
                ? "Draf dibuang."
                : "Berhasil dihapus.",
        );
      }
    } catch {
      fail("Koneksi terputus. Periksa versi terbaru sebelum mencoba lagi.");
    } finally {
      locked.current = false;
      busy(false);
    }
  }
  const visible = rows.filter((r) => {
    const x = current(r);
    return (
      (!kind || x.kind === kind) &&
      (!state ||
        (state === "draft"
          ? r.draft
          : state === "live"
            ? r.active
            : r.live && !r.active)) &&
      norm([x.name, x.category, ...x.variants.map(label)].join(" ")).includes(
        norm(query),
      )
    );
  });
  if (!row)
    return (
      <section className="inventory">
        <div className="heading">
          <div>
            <span className="eyebrow">Studio katalog</span>
            <h1 tabIndex={-1} ref={heading}>
              Produk &amp; paket
            </h1>
          </div>
          <div className="tools">
            {(Object.keys(kinds) as Kind[]).map((k) => (
              <button
                key={k}
                id={"new-" + k}
                type="button"
                className={k === "product" ? "" : "soft"}
                disabled={!initial.writable || (k !== "product" && !eligible)}
                onClick={() => open(blank(k))}
              >
                <Plus size={17} />
                {kinds[k]}
              </button>
            ))}
          </div>
        </div>
        {!initial.writable && (
          <p role="alert">
            Katalog sedang diperbarui. Penyimpanan belum dibuka.
          </p>
        )}
        {!eligible && (
          <p>
            Untuk membuat paket, terbitkan produk dengan pilihan Tersedia untuk
            isi paket.
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {rows.length > 0 ? (
          <>
            <div className="filters">
              <label>
                <Search size={16} /> Cari produk atau rasa
                <input
                  type="search"
                  placeholder="Nama kue atau rasa"
                  value={query}
                  onChange={(ev) => search(ev.target.value)}
                />
              </label>
              <label>
                Jenis
                <select value={kind} onChange={(ev) => filter(ev.target.value)}>
                  <option value="">Semua jenis</option>
                  {Object.entries(kinds).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select value={state} onChange={(ev) => show(ev.target.value)}>
                  <option value="">Semua status</option>
                  <option value="draft">Ada draf</option>
                  <option value="live">Terbit</option>
                  <option value="hidden">Tersembunyi</option>
                </select>
              </label>
            </div>
            {!visible.length && (
              <button
                type="button"
                className="soft"
                onClick={() => {
                  search("");
                  filter("");
                  show("");
                }}
              >
                Tidak ada hasil · Hapus filter
              </button>
            )}
            {visible.map((r) => {
              const x = current(r),
                pub = r.active ? r.live : null;
              return (
                <button
                  type="button"
                  key={r.id}
                  id={"edit-" + r.id}
                  className="inventory-row"
                  onClick={() => open(x)}
                >
                  {x.photo ? (
                    <Image
                      src={source(x.photo)}
                      width={76}
                      height={65}
                      alt=""
                      unoptimized
                    />
                  ) : (
                    <ImageIcon />
                  )}
                  <span>
                    <small>
                      {kinds[x.kind]} {x.category}
                    </small>
                    {x.name}
                    <small>
                      {x.kind === "product"
                        ? x.variants.length + " varian · "
                        : ""}
                      {r.draft ? "Draf · " : ""}
                      {summary(x).join(" · ") || "Khusus paket"}
                    </small>
                    {pub && r.draft && (
                      <small>
                        Terbit · {summary(pub).join(" · ") || "Khusus paket"}
                      </small>
                    )}
                  </span>
                  <span className={r.active ? "published" : ""}>
                    {status(r)}
                  </span>
                  <PenLine size={16} />
                </button>
              );
            })}
          </>
        ) : (
          <div className="empty">
            <ImageIcon />
            <h2>Tambah produk pertama</h2>
            <p>Simpan draf, periksa pratinjau dan terbitkan saat sudah siap.</p>
          </div>
        )}
      </section>
    );
  const picture = url || (row.photo ? source(row.photo) : "");
  const props = { e: row, patch: update, errors };
  const forPack = row.kind === "product" && !offers(row).length;
  const conflict = (
    <>
      {error && (
        <div role="alert">
          <p>{error}</p>
          {different && (
            <div className="dual">
              <div>
                Isian Anda
                <PriceList entry={row} />
              </div>
              <div>
                Terbaru · {info(different)}
                <PriceList entry={current(different)} />
              </div>
            </div>
          )}
          <button
            className="soft"
            type="button"
            onClick={() => {
              if (
                !dirty ||
                confirm("Muat ulang dan tinggalkan isian yang belum tersimpan?")
              ) {
                mark(false);
                setTimeout(() => location.reload(), 100);
              }
            }}
          >
            Muat versi terbaru
          </button>
        </div>
      )}
    </>
  );
  if (review)
    return (
      <section className="preview-site">
        <button
          className="soft"
          type="button"
          disabled={pending}
          onClick={() => see(null)}
        >
          Edit lagi
        </button>
        <h1 ref={heading} tabIndex={-1}>
          Pratinjau {review.name}
        </h1>
        <div className="dual compare">
          {saved?.live && (
            <div>
              {saved.active ? "Sedang tayang" : "Versi tersembunyi"}
              <PriceList entry={saved.live} />
            </div>
          )}
          <div>
            Draf bersama
            <PriceList entry={row} />
          </div>
        </div>
        {forPack ? (
          <p>
            Hanya tersedia sebagai isi paket. Produk ini tidak memiliki kartu
            sendiri.
          </p>
        ) : (
          <Frame>
            <section className="wrap collection">
              <h2>Kartu katalog</h2>
              <CardsGrid entries={[review]} preview />
            </section>
            <Detail entry={review} preview />
          </Frame>
        )}
        {conflict}
        <div className="tools publish">
          <button
            type="button"
            disabled={pending}
            onClick={() => act("publish")}
          >
            {pending ? "Menerbitkan…" : "Terbitkan"}
          </button>
        </div>
      </section>
    );
  return (
    <form
      className="edit"
      onSubmit={(ev) => {
        ev.preventDefault();
        act("save");
      }}
    >
      <fieldset disabled={pending}>
        <button className="soft" type="button" onClick={() => open(null)}>
          <ArrowLeft size={16} />
          Kembali
        </button>
        <h1 tabIndex={-1} ref={heading}>
          {saved ? "Edit" : "Tambah"} {kinds[row.kind].toLowerCase()}
        </h1>
        {saved && (
          <p>
            {status(saved)} · {info(saved)}
          </p>
        )}
        {row.legacy && (
          <p role="alert">
            Periksa kembali ukuran, rasa, kategori dan kemasan dari data lama
            sebelum menyimpan.
          </p>
        )}
        {publicOrigin &&
          saved?.active &&
          saved.live &&
          (saved.live.kind !== "product" || offers(saved.live).length > 0) && (
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="live-link"
              href={publicOrigin + "/katalog/" + row.id}
            >
              Lihat versi terbit ↗
            </a>
          )}
        {message && <p role="status">{message}</p>}
        <label>
          Nama
          <input
            maxLength={120}
            value={row.name}
            aria-invalid={!!errors.name}
            onChange={(ev) => update({ name: ev.target.value })}
          />
          <Issue message={errors.name} />
        </label>
        {row.kind === "product" && (
          <label>
            Kategori
            <select
              value={row.category}
              aria-invalid={!!errors.category}
              onChange={(ev) => update({ category: ev.target.value })}
            >
              <option value="">Pilih kategori</option>
              <option>Tradisional</option>
              <option>Modern</option>
            </select>
            <Issue message={errors.category} />
          </label>
        )}
        <label>
          Deskripsi
          <textarea
            maxLength={1600}
            rows={3}
            value={row.description}
            aria-invalid={!!errors.description}
            onChange={(ev) => update({ description: ev.target.value })}
          />
          <Issue message={errors.description} />
        </label>
        <label>
          Bahan dan alergen (opsional)
          <textarea
            rows={2}
            maxLength={500}
            placeholder="Cantumkan informasi yang sudah dipastikan"
            value={row.ingredients}
            onChange={(ev) => update({ ingredients: ev.target.value })}
          />
        </label>
        <label>
          {picture ? "Ganti foto" : "Foto"} · JPG, PNG atau WebP
          <small>Maksimal 3,5 MB dan 26 megapiksel. Potongan tengah 6:5.</small>
          <input
            type="file"
            aria-invalid={!!errors.photo}
            accept="image/jpeg,image/png,image/webp"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (!f) return;
              if (
                f.size > 3500000 ||
                !["image/jpeg", "image/png", "image/webp"].includes(f.type)
              ) {
                report({
                  photo: "Gunakan JPG, PNG atau WebP maksimal 3,5 MB.",
                });
                return;
              }
              const next = URL.createObjectURL(f);
              const img = document.createElement("img");
              img.src = next;
              busy(true);
              img
                .decode()
                .then(() => {
                  if (img.naturalWidth * img.naturalHeight > 26000000)
                    throw Error();
                  select(f);
                  image(next);
                  update({});
                })
                .catch(() => {
                  URL.revokeObjectURL(next);
                  report({ photo: "Foto rusak atau melebihi 26 megapiksel." });
                })
                .finally(() => busy(false));
            }}
          />
          <Issue message={errors.photo} />
        </label>
        {picture && (
          <Image
            src={picture}
            alt="Potongan foto kartu"
            unoptimized
            width={264}
            height={220}
          />
        )}
        {file && (
          <button
            type="button"
            className="soft"
            onClick={() => {
              select(undefined);
              image("");
            }}
          >
            Batalkan foto
          </button>
        )}
        {row.kind === "product" ? (
          <Variants {...props} />
        ) : (
          <Package {...props} products={products} />
        )}
        {related.length > 0 && (
          <div className="depend">
            <b>Dipakai di paket</b>
            {related.map((r) => (
              <button
                className="soft"
                type="button"
                key={r.id}
                onClick={() => open(current(r))}
              >
                {current(r).name}
              </button>
            ))}
          </div>
        )}
        {conflict}
        <div className="tools savebar">
          <button
            type="submit"
            disabled={!initial.writable || (!dirty && !!saved?.draft)}
          >
            {pending ? "Memproses…" : "Simpan draf"}
          </button>
          <button
            type="button"
            className="soft"
            disabled={!initial.writable || dirty || !saved?.draft}
            onClick={() => act("review")}
          >
            Pratinjau
          </button>
        </div>
        <small>
          {dirty || !saved?.draft
            ? "Simpan draf sebelum pratinjau."
            : "Periksa kartu dan detail sebelum menerbitkan."}
        </small>
        {saved && initial.writable && (
          <div className="tools danger">
            {saved.draft && (
              <button
                type="button"
                className="soft"
                disabled={dirty}
                onClick={() => act("discard")}
              >
                Buang draf
              </button>
            )}
            {saved.active && (
              <button
                type="button"
                className="soft"
                disabled={dirty || related.length > 0}
                onClick={() => act("hide")}
              >
                Sembunyikan
              </button>
            )}
            <button
              type="button"
              className="soft"
              disabled={dirty || related.length > 0}
              onClick={() => act("delete")}
            >
              Hapus
            </button>
          </div>
        )}
      </fieldset>
    </form>
  );
}
