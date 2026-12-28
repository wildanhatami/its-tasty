"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  House,
  BookOpen,
  MapPin,
  Eye,
  Check,
  Upload,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import type { Entry } from "@catalog/catalog";
import {
  type Section,
  type Field,
  type Site,
  type Values,
  forms,
  fields,
  sectionNames,
  sitePath,
  limit,
  validate,
  valuesFor,
} from "@catalog/site";
import cake from "@catalog/bakery.webp";
import Preview from "./preview";
import { publish } from "./actions";

const sections = [
  {
    key: "home",
    icon: House,
    details: "Foto utama, judul, pengantar dan galeri",
  },
  {
    key: "about",
    icon: BookOpen,
    details: "Cerita It’s Tasty dan foto opsional",
  },
  {
    key: "contacts",
    icon: MapPin,
    details: "Slogan, alamat, WhatsApp dan media sosial",
  },
] as const;
export default function Website({
  initial,
  entries,
  email,
}: {
  initial: Site;
  entries: Entry[];
  email: string;
}) {
  const [site, setSite] = useState(initial);
  const [section, choose] = useState<Section | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);
  function confirmLeave() {
    return (
      !busy &&
      (!dirty.current ||
        confirm("Perubahan belum terbit. Tinggalkan tanpa menyimpan?"))
    );
  }
  function close() {
    if (confirmLeave()) {
      dirty.current = false;
      choose(null);
      window.scrollTo(0, 0);
    }
  }
  return (
    <main className="wrap">
      <header>
        <span className="logo">It’s Tasty</span>
        <div className="identity">
          <ShieldCheck size={16} />
          Owner · {email}
        </div>
      </header>
      <nav className="studio-nav">
        <Link
          href="/"
          prefetch={false}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            if (!confirmLeave()) e.preventDefault();
            else dirty.current = false;
          }}
        >
          Produk &amp; Paket
        </Link>
        <button type="button" aria-current="page" onClick={close}>
          Kelola Website
        </button>
      </nav>
      {!section ? (
        <section className="website-index">
          <div className="heading">
            <div>
              <div className="eyebrow">Studio It’s Tasty</div>
              <h1>Kelola Website</h1>
            </div>
          </div>
          {notice && <p role="status">{notice}</p>}
          {sections.map(({ key, icon: Icon, details }) => (
            <button
              key={key}
              className="part"
              onClick={() => {
                choose(key);
                setNotice("");
              }}
            >
              <span>
                <Icon size={24} />
              </span>
              <span>
                {sectionNames[key]}
                <small>{details}</small>
              </span>
              <ChevronRight size={20} />
            </button>
          ))}
          <p>
            Periksa tampilan HP dan desktop sebelum menerbitkan setiap bagian.
          </p>
        </section>
      ) : (
        <Form
          section={section}
          site={site}
          entries={entries}
          busy={busy}
          setBusy={setBusy}
          mark={(v) => {
            dirty.current = v;
          }}
          close={close}
          saved={(newSite) => {
            setSite(newSite);
            dirty.current = false;
            setNotice(sectionNames[section] + " sudah terbit.");
            choose(null);
            window.scrollTo(0, 0);
          }}
        />
      )}
    </main>
  );
}

function Form({
  section,
  site,
  entries,
  mark,
  close,
  busy,
  setBusy,
  saved,
}: {
  section: Section;
  site: Site;
  entries: Entry[];
  mark: (v: boolean) => void;
  close: () => void;
  busy: boolean;
  setBusy: (v: boolean) => void;
  saved: (s: Site) => void;
}) {
  const [values, set] = useState(() => valuesFor(site, section));
  const [errors, invalid] = useState<Values>({});
  const [imageError, badImage] = useState("");
  const [file, select] = useState<File>();
  const [url, show] = useState("");
  const [remove, erase] = useState(false);
  const [checking, preview] = useState(false);
  const [error, fail] = useState("");
  const [stale, conflict] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const locked = useRef(false);
  const contact = section === "contacts";
  const page = contact ? null : site[section];
  const image = remove
    ? ""
    : url ||
      (page?.photo
        ? sitePath(page.photo, 960)
        : section === "home"
          ? cake.src
          : "");
  const { clean } = validate(section, values, !!image);
  const view = {
    ...site,
    [section]: {
      ...site[section],
      ...clean,
      ...(remove ? { photo: null } : {}),
    },
  };
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [checking]);
  function update(k: Field, s: string) {
    mark(true);
    set({ ...values, [k]: s });
    invalid({ ...errors, [k]: undefined });
    fail("");
  }
  function review() {
    if (imageError) return;
    const { errors } = validate(section, values, !!image);
    invalid(errors);
    const first = Object.keys(errors)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    fail("");
    preview(true);
  }
  async function submit() {
    if (locked.current || !checking || stale) return;
    locked.current = true;
    setBusy(true);
    fail("");
    try {
      const data = new FormData();
      if (file) data.set("image", file);
      if (remove) data.set("remove", "1");
      const result = await publish(
        section,
        site[section].revision,
        values,
        data,
      );
      if (result.site) saved(result.site);
      else {
        fail(result.error);
        conflict(!!result.stale);
      }
    } catch {
      fail(
        "Hasil penerbitan belum diketahui. Periksa versi terbit sebelum mencoba lagi.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function field(k: Field) {
    const label =
      section === "home" && k === "body" ? "Pengantar" : fields[k][0];
    const props = {
      id: k,
      value: values[k] ?? "",
      maxLength: limit(section, k),
      "aria-invalid": !!errors[k],
      "aria-describedby": errors[k] ? k + "-error" : undefined,
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => update(k, e.target.value),
    };
    return (
      <label key={k} htmlFor={k}>
        {label}
        {k === "body" || k === "address" || k === "service" ? (
          <textarea rows={section === "about" ? 9 : 3} {...props} />
        ) : (
          <input {...props} />
        )}
        {errors[k] ? (
          <small id={k + "-error"} className="issue">
            {errors[k]}
          </small>
        ) : k === "service" ? (
          <small>
            Waktu persiapan, jumlah minimum dan jangkauan pengantaran yang sudah
            dipastikan.
          </small>
        ) : k === "accent" ? (
          <small>Opsional. Tampil setelah judul utama.</small>
        ) : k === "body" ? (
          <small>
            {props.value.length} / {props.maxLength} karakter
          </small>
        ) : null}
      </label>
    );
  }
  return (
    <section className={checking ? "preview-site" : "edit site-edit"}>
      <button
        className="soft"
        type="button"
        disabled={busy}
        onClick={() => (checking ? preview(false) : close())}
      >
        <ArrowLeft size={16} />
        {checking ? "Edit lagi" : "Kembali"}
      </button>
      <h1 tabIndex={-1} ref={title}>
        {checking ? "Pratinjau " : ""}
        {sectionNames[section]}
      </h1>
      {checking ? (
        <>
          <p>
            Tautan di pratinjau tidak aktif. Perubahan hanya tayang setelah
            diterbitkan.
          </p>
          {contact && (
            <div className="destinations">
              <strong>Periksa tujuan tautan</strong>
              {Object.entries({
                "Google Maps": view.contacts.maps,
                WhatsApp: "https://wa.me/" + view.contacts.whatsapp,
                Instagram:
                  "https://www.instagram.com/" + view.contacts.instagram + "/",
                TikTok: "https://www.tiktok.com/@" + view.contacts.tiktok,
              }).map(([name, link]) => (
                <a
                  key={name}
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {name} <ArrowUpRight size={14} />
                  <small>{link}</small>
                </a>
              ))}
            </div>
          )}
          <Preview
            site={view}
            section={section}
            local={url}
            entries={entries}
          />
        </>
      ) : (
        <form
          id="site-fields"
          onSubmit={(e) => {
            e.preventDefault();
            review();
          }}
        >
          <fieldset disabled={busy}>
            <p>
              {contact
                ? "Hanya pemilik dapat mengedit kontak. Instagram juga digunakan pada tombol Tentang Kami."
                : "Desain dan susunan halaman tetap. Perubahan belum tersimpan sampai diterbitkan."}
            </p>
            {forms[section].filter((k) => k !== "alt").map(field)}
            {!contact && (
              <div className="site-image">
                <strong>
                  {section === "home" ? "Foto utama" : "Foto cerita (opsional)"}
                </strong>
                {image && (
                  <Image
                    unoptimized
                    src={image}
                    width={340}
                    height={205}
                    alt="Foto yang dipilih"
                  />
                )}
                <label>
                  <Upload size={16} /> {image ? "Ganti foto" : "Tambah foto"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={async (e) => {
                      const input = e.currentTarget,
                        selected = input.files?.[0];
                      if (!selected) return;
                      input.value = "";
                      if (
                        selected.size > 3500000 ||
                        !["image/jpeg", "image/png", "image/webp"].includes(
                          selected.type,
                        )
                      ) {
                        badImage("Gunakan JPG, PNG atau WebP hingga 3,5 MB.");
                        return;
                      }
                      badImage("");
                      const next = URL.createObjectURL(selected);
                      const img = new window.Image();
                      img.src = next;
                      setBusy(true);
                      try {
                        await img.decode();
                        if (img.naturalWidth * img.naturalHeight > 26000000)
                          throw Error();
                        erase(false);
                        select(selected);
                        show(next);
                        mark(true);
                        fail("");
                      } catch {
                        URL.revokeObjectURL(next);
                        badImage(
                          "Foto tidak dapat dibaca atau melebihi 26 megapiksel.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </label>
                <small>
                  JPG, PNG atau WebP · Maksimal 3,5 MB dan 26 megapiksel
                </small>
                {imageError && (
                  <p role="alert">
                    {imageError}{" "}
                    <button
                      type="button"
                      className="soft"
                      onClick={() => badImage("")}
                    >
                      Abaikan berkas
                    </button>
                  </p>
                )}
                {file && (
                  <button
                    type="button"
                    className="soft"
                    onClick={() => {
                      show("");
                      select(undefined);
                      fail("");
                    }}
                  >
                    Batalkan pilihan foto
                  </button>
                )}
                {section === "about" && (image || remove) && (
                  <button
                    type="button"
                    className="soft"
                    onClick={() => {
                      show("");
                      select(undefined);
                      erase(!remove);
                      mark(true);
                      fail("");
                    }}
                  >
                    {remove ? "Urungkan penghapusan" : "Hapus foto"}
                  </button>
                )}
                {image && field("alt")}
              </div>
            )}
          </fieldset>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {stale && (
        <button
          type="button"
          className="soft"
          onClick={() => window.location.reload()}
        >
          Muat versi terbaru
        </button>
      )}
      <div className="publish">
        {checking ? (
          <>
            <button
              type="button"
              className="soft"
              disabled={busy}
              onClick={() => preview(false)}
            >
              Edit lagi
            </button>
            <button type="button" disabled={busy || stale} onClick={submit}>
              <Check size={16} />
              {busy ? "Menerbitkan…" : "Terbitkan"}
            </button>
          </>
        ) : (
          <button
            type="submit"
            form="site-fields"
            disabled={busy || !!imageError}
          >
            <Eye size={17} />
            Pratinjau
          </button>
        )}
      </div>
    </section>
  );
}
