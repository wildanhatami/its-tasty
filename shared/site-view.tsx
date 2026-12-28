import { ArrowRight, Flower2, ArrowUpRight, MapPin } from "lucide-react";
import {
  type Contacts,
  type PageData,
  validMaps,
  sizes,
  sitePath,
} from "./site";
import type { Entry } from "./catalog";
import Cards from "./cards";
import defaultCake from "./bakery.webp";

function Photo({ page, local }: { page: PageData; local?: string }) {
  const home = page.section === "home";
  if (!local && !page.photo && !home) return null;
  const responsive =
    !local && page.photo
      ? sizes.map((w) => sitePath(page.photo!, w) + " " + w + "w").join(", ")
      : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- WebP responsif dibuat saat terbit.
    <img
      alt={page.alt}
      width={home ? 920 : 960}
      height={home ? 1000 : 600}
      loading="eager"
      fetchPriority="high"
      src={local || (page.photo ? sitePath(page.photo, 960) : defaultCake.src)}
      srcSet={responsive}
      sizes={
        responsive
          ? home
            ? "(max-width:650px) 90vw, (max-width:1244px) 42vw, 515px"
            : "(max-width:800px) 90vw, 720px"
          : undefined
      }
    />
  );
}
function Title({ page }: { page: PageData }) {
  return (
    <h1>
      {page.title}
      {page.accent && (
        <>
          {" "}
          <em>{page.accent}</em>
        </>
      )}
    </h1>
  );
}
export function HomeView({
  page,
  entries,
  local,
}: {
  page: PageData;
  entries: Entry[];
  local?: string;
}) {
  const visible = entries.length > 0;
  return (
    <div className="wrap">
      <section className="hero">
        <div>
          <div className="eyebrow">
            <Flower2 size={18} />
            {page.location}
          </div>
          <Title page={page} />
          <p>{page.body}</p>
          <a className="btn" href={visible ? "/katalog" : "/tentang-kami"}>
            {visible ? "Lihat katalog" : "Tentang kami"}{" "}
            <ArrowRight size={18} />
          </a>
        </div>
        <Photo page={page} local={local} />
      </section>
      {visible && (
        <section className="latest">
          <h2>{page.gallery}</h2>
          <Cards entries={entries} limit={3} />
        </section>
      )}
    </div>
  );
}
export function AboutView({
  page,
  instagram,
  local,
}: {
  page: PageData;
  instagram: string;
  local?: string;
}) {
  return (
    <article className="story wrap">
      <div className="eyebrow">
        <Flower2 size={18} /> Tentang kami
      </div>
      <Title page={page} />
      <Photo page={page} local={local} />
      {page.body.split(/\n\s*\n/).map((part, i) => (
        <p key={i}>{part}</p>
      ))}
      {instagram && (
        <a
          className="btn"
          href={"https://www.instagram.com/" + instagram + "/"}
        >
          @{instagram}
        </a>
      )}
    </article>
  );
}
export function SiteHeader({ visible }: { visible: boolean }) {
  return (
    <header className="wrap">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Navigasi penuh menggunakan konten terbit terbaru. */}
      <a href="/" className="logo">
        It’s Tasty
      </a>
      <nav>
        {visible && (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- Baca ulang katalog yang baru diterbitkan.
          <a href="/katalog">Katalog</a>
        )}
        <a href="/tentang-kami">Tentang kami</a>
        <a href="#kontak">Kontak</a>
      </nav>
    </header>
  );
}
export function Footer({ contacts: c }: { contacts: Contacts }) {
  return (
    <footer id="kontak">
      <div className="wrap">
        <section>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Navigasi penuh agar konten tetap segar. */}
          <a className="logo" href="/">
            It’s Tasty
          </a>
          <p>{c.slogan}</p>
          {c.service && <p className="service">{c.service}</p>}
        </section>
        {c.address && (
          <section>
            <strong>Alamat dapur</strong>
            {validMaps(c.maps) ? (
              <a className="address" href={c.maps}>
                <MapPin size={16} />
                {c.address}
              </a>
            ) : (
              <p>{c.address}</p>
            )}
          </section>
        )}
        {c.whatsapp && (
          <section>
            <strong>Hubungi kami</strong>
            <a href={"https://wa.me/" + c.whatsapp}>
              WhatsApp <ArrowUpRight size={15} />
            </a>
            <a href={"https://www.instagram.com/" + c.instagram + "/"}>
              Instagram <ArrowUpRight size={15} />
            </a>
            <a href={"https://www.tiktok.com/@" + c.tiktok}>
              TikTok <ArrowUpRight size={15} />
            </a>
          </section>
        )}
      </div>
    </footer>
  );
}
