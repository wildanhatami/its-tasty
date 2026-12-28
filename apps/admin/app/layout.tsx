import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/sacramento/latin-400.css";
import "@fontsource-variable/playfair-display";
import "@catalog/base.css";
import "@catalog/site.css";
import "./style.css";
export const metadata = {
  title: "Studio katalog · It’s Tasty",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="studio">{children}</body>
    </html>
  );
}
