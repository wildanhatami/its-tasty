import { redirect } from "next/navigation";
import { catalog } from "../data";
import Cards from "@catalog/cards";
export const metadata = { title: "Katalog · It’s Tasty" };
export default async function Catalog() {
  const entries = await catalog();
  if (!entries?.length) redirect("/");
  return (
    <section className="wrap collection">
      <h1>
        Katalog <em>It’s Tasty</em>
      </h1>
      <Cards entries={entries} />
    </section>
  );
}
