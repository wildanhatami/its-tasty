export function Unavailable({ path }: { path: string }) {
  return (
    <div className="wrap load-failure" role="alert">
      Katalog belum bisa dimuat. <a href={path}>Coba lagi</a> ·{" "}
      <a href="#kontak">Kontak</a>
    </div>
  );
}
