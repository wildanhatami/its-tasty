import { redirect } from "next/navigation";
import { client, authorize } from "../session";
import { readSite } from "@catalog/site-server";
import { list } from "@catalog/server";
import Website from "./website";
export const metadata = { title: "Kelola Website · It’s Tasty" };
export default async function WebsitePage() {
  const db = await client(true);
  const user = await authorize(db);
  if (!user) redirect("/");
  const [site, role, entries] = await Promise.all([
    readSite(db).catch(() => null),
    db.rpc("site_owner"),
    list(db, true).catch(() => null),
  ]);
  if (!site || role.error || !entries)
    return (
      <main className="wrap">
        <p role="alert">
          Isi website gagal dimuat. <a href="/website">Coba lagi</a>
        </p>
      </main>
    );
  return (
    <Website
      initial={site}
      owner={role.data === true}
      entries={entries}
      email={user.email ?? ""}
    />
  );
}
