import Link from "next/link";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/sacramento/latin-400.css";
import "@fontsource-variable/playfair-display";
import "@catalog/base.css";
import "./style.css";
import { catalog } from "./data";
import { ArrowUpRight, MapPin } from "lucide-react";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "It’s Tasty · Kue rumahan di Sepatan",
  description: "Kenali It’s Tasty, dapur kue rumahan di Sepatan, Tangerang.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const visible = !!(await catalog())?.length;
  return (
    <html lang="id">
      <body>
        <header className="wrap">
          <Link href="/" className="logo">
            It’s Tasty
          </Link>
          <nav>
            {visible && <a href="/katalog">Katalog</a>}
            <a href="/tentang-kami">Tentang kami</a>
            <a href="#kontak">Kontak</a>
          </nav>
        </header>
        <main>{children}</main>
        <footer id="kontak">
          <div className="wrap">
            <section>
              <Link className="logo" href="/">
                It’s Tasty
              </Link>
              <p>Kue rumahan dari Sepatan, Tangerang.</p>
            </section>
            <section>
              <strong>Alamat dapur</strong>
              <a href="https://maps.app.goo.gl/i5syToFi6SGK4HsH9?g_st=aw">
                <MapPin size={16} /> Jl. Ahmad Yani, Kp. Sarakan RT 002/003
                <br />
                Pisangan Jaya, Sepatan, Banten 15520
              </a>
            </section>
            <section>
              <strong>Hubungi kami</strong>
              <a href="https://wa.me/6285718314942">
                WhatsApp <ArrowUpRight size={15} />
              </a>
              <a href="https://www.instagram.com/itstasty.id/">
                Instagram <ArrowUpRight size={15} />
              </a>
              <a href="https://www.tiktok.com/@itstasty.id">
                TikTok <ArrowUpRight size={15} />
              </a>
            </section>
          </div>
        </footer>
      </body>
    </html>
  );
}
