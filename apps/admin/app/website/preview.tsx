"use client";
import { useRef, useState, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Monitor, Smartphone } from "lucide-react";
import { AboutView, HomeView, Footer, SiteHeader } from "@catalog/site-view";
import type { Site, Section } from "@catalog/site";
import type { Entry } from "@catalog/catalog";
export function Frame({ children }: { children: ReactNode }) {
  const [zoom, zoomTo] = useState(false);
  const [width, setWidth] = useState(390);
  const holder = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const ob = new ResizeObserver(([entry]) =>
      setScale(zoom ? 1 : Math.min(1, entry.contentRect.width / width)),
    );
    ob.observe(holder.current!);
    return () => ob.disconnect();
  }, [width, zoom]);
  return (
    <div className="proof">
      <div className="devices">
        {[390, 1440].map((w) => (
          <button
            key={w}
            className={width === w ? "" : "soft"}
            type="button"
            aria-pressed={width === w}
            onClick={() => setWidth(w)}
          >
            {w === 390 ? <Smartphone size={16} /> : <Monitor size={16} />}
            {w === 390 ? "HP" : "Desktop"} · {w}px
          </button>
        ))}
        <button
          type="button"
          className="soft"
          aria-pressed={zoom}
          onClick={() => zoomTo(!zoom)}
        >
          {zoom ? "Sesuaikan" : "Perbesar"}
        </button>
      </div>
      <div
        ref={holder}
        className="viewport"
        style={{
          overflow: "auto",
          height: Math.min(
            width === 390 ? 770 : 990,
            Math.round((width === 390 ? 770 : 990) * scale),
          ),
        }}
      >
        <iframe
          title="Pratinjau website"
          width={width}
          height={width === 390 ? 770 : 990}
          style={{
            transform: "scale(" + scale + ")",
            left: zoom ? "0" : "calc(50% - " + (width * scale) / 2 + "px)",
          }}
          srcDoc={
            '<!doctype html><html lang="id"><head><meta charset="utf-8"></head><body class="site"></body></html>'
          }
          onLoad={(e) => {
            const doc = e.currentTarget.contentDocument!;
            document
              .querySelectorAll('style,link[rel="stylesheet"]')
              .forEach((el) => doc.head.append(el.cloneNode(true)));
            doc.addEventListener("click", (e) => e.preventDefault());
            setTarget(doc.body);
          }}
        />
        {target && createPortal(children, target)}
      </div>
    </div>
  );
}

export default function Preview({
  site,
  section,
  local,
  entries,
}: {
  site: Site;
  section: Section;
  local?: string;
  entries: Entry[];
}) {
  return (
    <Frame>
      {" "}
      <>
        {section !== "contacts" && <SiteHeader visible={entries.length > 0} />}
        <main>
          {section === "home" ? (
            <HomeView page={site.home} entries={entries} local={local} />
          ) : section === "about" ? (
            <AboutView
              page={site.about}
              instagram={site.contacts.instagram}
              local={local}
            />
          ) : (
            <div className="wrap" style={{ padding: "26px 0" }}>
              <p style={{ marginBottom: 12 }}>Tombol di Tentang Kami</p>
              <a
                className="btn"
                href={
                  "https://www.instagram.com/" + site.contacts.instagram + "/"
                }
              >
                @{site.contacts.instagram}
              </a>
            </div>
          )}
        </main>
        <Footer contacts={site.contacts} />
      </>
    </Frame>
  );
}
