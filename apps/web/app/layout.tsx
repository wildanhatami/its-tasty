import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/sacramento/latin-400.css";
import "@fontsource-variable/playfair-display";
import "@catalog/base.css";
import "@catalog/site.css";
import { SiteHeader, Footer } from "@catalog/site-view";
import { catalog, site } from "./data";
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
  const [entries, data] = await Promise.all([catalog(), site()]);
  return (
    <html lang="id">
      <body className="site">
        <SiteHeader visible={!!entries?.length} />
        <main>{children}</main>
        <Footer contacts={data.contacts} />
      </body>
    </html>
  );
}
