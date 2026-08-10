import DatabaseHealth from "@/components/admin/DatabaseHealth";
import { getDatabaseHealth } from "@/lib/database-health";

export const dynamic = "force-dynamic";

export default async function AdminDatabasePage() {
  const health = await getDatabaseHealth();

  return (
    <div>
      <div className="mb-6">
        <h2 className="font-serif text-2xl font-bold text-brand-brown">
          Kesehatan Database Notion
        </h2>
        <p className="text-sm text-brand-gray mt-1">
          Pantau integrasi backend Notion. Tombol &ldquo;Perbaiki Schema&rdquo;
          otomatis menambahkan properti yang hilang, me-rename kolom lama, dan
          melengkapi opsi select agar cocok dengan aplikasi.
        </p>
      </div>
      <DatabaseHealth
        initialDatabases={health.databases}
        initialAllReady={health.allReady}
      />
    </div>
  );
}