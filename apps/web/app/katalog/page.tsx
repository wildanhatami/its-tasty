import { redirect } from "next/navigation";
import { catalog } from "../data";
import { Catalog } from "@catalog/cards";
import { Unavailable } from "../unavailable";
export const metadata = { title: "Katalog · It’s Tasty" };
export default async function Page({ searchParams }: PageProps<"/katalog">) {
  const [entries, s] = await Promise.all([catalog(), searchParams]);
  if (!entries) return <Unavailable path="/katalog" />;
  if (!entries.length) redirect("/");
  return (
    <section className="wrap collection">
      <h1>
        Katalog <em>It’s Tasty</em>
      </h1>
      <Catalog
        entries={entries}
        search={String(s.q || "").slice(0, 80)}
        category={String(s.kategori || "")}
      />
    </section>
  );
}
