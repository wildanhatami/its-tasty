import Link from "next/link";
import { studio } from "@catalog/server";
import { client, authorize, isOwner, origin } from "./session";
import { redirect } from "next/navigation";
import { LogOut, LockKeyhole } from "lucide-react";
import Editor from "./editor";

async function login() {
  "use server";
  const db = await client();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: origin() + "/auth/callback",
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect("/?akses=ditolak");
  redirect(data.url);
}
async function logout() {
  "use server";
  const db = await client();
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const db = await client(true);
  const user = await authorize(db);
  if (!user)
    return (
      <main className="login">
        <section>
          <span className="logo">It’s Tasty</span>
          <h1>Studio katalog</h1>
          <p>Masuk dengan akun Google yang sudah didaftarkan oleh pemilik.</p>
          {(await searchParams).akses && (
            <p role="alert">
              Akses ditolak. Periksa akun yang digunakan atau coba masuk
              kembali.
            </p>
          )}
          <form action={login}>
            <button>
              <LockKeyhole size={17} />
              Masuk dengan Google
            </button>
          </form>
        </section>
      </main>
    );
  const [entries, owner] = await Promise.all([
    studio(db).catch(() => null),
    isOwner(db),
  ]);
  return (
    <main className="wrap">
      <header>
        <span className="logo">It’s Tasty</span>
        <form action={logout}>
          {user.email}
          <button className="soft">
            <LogOut size={16} /> Keluar
          </button>
        </form>
      </header>
      <nav className="studio-nav">
        <span aria-current="page">Produk &amp; Paket</span>
        {owner && (
          <Link href="/website" prefetch={false}>
            Kelola Website
          </Link>
        )}
      </nav>
      {entries ? (
        <Editor
          initial={entries}
          publicOrigin={
            process.env.NEXT_PUBLIC_SITE_URL ||
            (process.env.VERCEL_ENV === "production"
              ? "https://its-tasty.vercel.app"
              : process.env.VERCEL_ENV === "preview"
                ? null
                : "http://localhost:3000")
          }
        />
      ) : (
        <p role="alert">
          Katalog gagal dimuat.{" "}
          <Link href="/" prefetch={false}>
            Coba lagi
          </Link>
        </p>
      )}
    </main>
  );
}
