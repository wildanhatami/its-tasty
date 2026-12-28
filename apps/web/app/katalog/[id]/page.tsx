import { catalog } from "../../data";
import { Unavailable } from "../../unavailable";
import { Detail } from "@catalog/cards";
import { notFound } from "next/navigation";
import { uuid } from "@catalog/catalog";
export default async function Page({
  params,
  searchParams,
}: PageProps<"/katalog/[id]">) {
  const [{ id }, s, entries] = await Promise.all([
    params,
    searchParams,
    catalog(),
  ]);
  if (!uuid.test(id)) notFound();
  if (!entries) return <Unavailable path={"/katalog/" + id} />;
  const entry = entries.find((e) => e.id === id);
  if (!entry) notFound();
  return (
    <Detail
      entry={entry}
      selection={String(s.v || "")}
      back={String(s.dari || "")}
    />
  );
}
