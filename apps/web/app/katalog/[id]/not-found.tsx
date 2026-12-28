import Link from "next/link";
export default function Missing() {
  return (
    <section className="wrap story">
      <h1>Menu tidak tersedia</h1>
      <Link className="btn" href="/katalog">
        Buka katalog
      </Link>
    </section>
  );
}
