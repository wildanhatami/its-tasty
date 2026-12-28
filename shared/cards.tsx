import { type Entry, kinds, contents, rupiah } from "@catalog/catalog";
export default function Cards({
  entries,
  limit,
}: {
  entries: Entry[];
  limit?: number;
}) {
  return (
    <div className="grid">
      {entries.slice(0, limit).map((entry, index) => {
        const path = "/foto/" + entry.photo + "/";
        return (
          <article key={entry.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Dua WebP sudah dibuat pada waktu unggah. */}
            <img
              width="480"
              height="400"
              src={path + "480.webp"}
              srcSet={path + "480.webp 480w, " + path + "960.webp 960w"}
              sizes="(max-width: 650px) 90vw, (max-width: 960px) 44vw, 360px"
              loading={index < 3 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : "auto"}
              alt={entry.name}
            />
            <span className="eyebrow">{kinds[entry.kind]}</span>
            <h2>{entry.name}</h2>
            <p>{entry.description}</p>
            {entry.kind === "product" ? (
              entry.variants.map((v) => (
                <div className="price" key={v.id}>
                  {v.size}
                  <b>{rupiah(v.price)}</b>
                </div>
              ))
            ) : (
              <>
                <strong>
                  {entry.kind === "fixed"
                    ? "Isi paket"
                    : "Pilih " + entry.quantity + " dari pilihan berikut"}
                </strong>
                <ul>
                  {contents(entry, entries).map((name, i) => (
                    <li key={i}>{name}</li>
                  ))}
                </ul>
                <div className="price">
                  Harga paket<b>{rupiah(entry.price)}</b>
                </div>
              </>
            )}
          </article>
        );
      })}
    </div>
  );
}
