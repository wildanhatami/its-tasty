/**
 * Skrip Setup & Perapian Schema Notion — It's Tasty
 *
 * Cara pakai:
 *   npm run notion:setup              # cek + perbaiki schema secara otomatis
 *   npm run notion:setup -- --check   # hanya cek (tidak menulis apa pun ke Notion)
 */
import "./_load-env";
import {
  getDataSourceSpecs,
  inspectDataSource,
  diffProperties,
  ensureDataSource,
  createDataSourceFromSpec,
} from "../src/lib/notion-schema";

const checkOnly = process.argv.includes("--check");

function line(msg: string) {
  console.log("  " + msg);
}

async function main() {
  if (!process.env.NOTION_TOKEN) {
    console.error("[-] NOTION_TOKEN tidak ditemukan di .env.local.");
    process.exit(1);
  }

  console.log("");
  console.log("=============================================");
  console.log("  PERAPIAN SCHEMA NOTION — IT'S TASTY");
  console.log(checkOnly ? "  Mode: CEK SAJA" : "  Mode: CEK + PERBAIKI");
  console.log("=============================================");

  const specs = getDataSourceSpecs();
  let allOk = true;
  let changedCount = 0;

  for (const spec of specs) {
    console.log("");
    console.log(`[${spec.label}]  (${spec.envVar})`);
    console.log(`  ID: ${spec.id || "(kosong)"}`);

    if (!spec.id) {
      console.log("  [-] ID database belum dikonfigurasi.");
      if (!checkOnly && specs[0]?.id) {
        console.log("  [*] Mencoba membuat database baru di bawah Produk...");
        const created = await createDataSourceFromSpec(spec, specs[0].id);
        if (created.ok && created.id) {
          console.log(`  [+] Database dibuat. ID baru: ${created.id}`);
          console.log(`      Salin ID ini ke .env.local sebagai ${spec.envVar}`);
        } else {
          console.log(`  [-] Gagal membuat database: ${created.error}`);
          allOk = false;
        }
      }
      continue;
    }

    const info = await inspectDataSource(spec.id);
    if (!info.ok) {
      console.log(`  [-] Tidak dapat terhubung: ${info.error}`);
      allOk = false;
      continue;
    }

    console.log(`  [+] Terhubung — "${info.title ?? spec.label}"`);
    const diff = diffProperties(info.properties, spec.expectedProperties);

    const problems =
      diff.missing.length +
      diff.renamed.length +
      diff.mismatched.length +
      diff.legacyToRemove.length +
      diff.missingOptions.length;

    if (problems === 0) {
      console.log(`  [+] Schema lengkap & rapi (${Object.keys(info.properties).length} properti).`);
      continue;
    }

    allOk = false;

    if (diff.missing.length > 0) {
      console.log("  [!] Properti hilang:");
      diff.missing.forEach((m) => line(`- ${m.key} (${m.type})`));
    }
    for (const r of diff.renamed) {
      const target = spec.expectedProperties.find((s) => s.legacyRenameFrom === r);
      console.log(`  [!] Perlu rename: "${r}" -> ${target?.key ?? "?"}`);
    }
    for (const { spec: s, actual } of diff.mismatched) {
      console.log(`  [!] Tipe tidak cocok: ${s.key} seharusnya ${s.type}, sekarang ${actual.type}`);
    }
    if (diff.legacyToRemove.length > 0) {
      console.log(`  [!] Properti legacy (akan dihapus): ${diff.legacyToRemove.join(", ")}`);
    }
    for (const o of diff.missingOptions) {
      console.log(`  [!] Properti select "${o.property}" kurang opsi: ${o.missing.join(", ")}`);
    }

    if (checkOnly) {
      console.log("      Jalankan: npm run notion:setup");
      continue;
    }

    console.log("  [*] Memperbaiki schema...");
    const fix = await ensureDataSource(spec);
    if (fix.ok) {
      const parts: string[] = [];
      if (fix.created?.length) parts.push(`${fix.created.length} properti dibuat`);
      if (fix.renamed?.length) parts.push(`${fix.renamed.length} di-rename`);
      if (fix.removedLegacy?.length) parts.push(`${fix.removedLegacy.length} legacy dihapus`);
      if (fix.optionsFixed?.length) parts.push(`opsi ${fix.optionsFixed.join(", ")} dilengkapi`);
      if (parts.length === 0) parts.push("tidak ada perubahan");
      changedCount++;
      console.log(`  [+] Selesai — ${parts.join(", ")}.`);
    } else {
      console.log(`  [-] Gagal memperbaiki: ${fix.error}`);
    }
  }

  console.log("");
  console.log("=============================================");
  if (checkOnly) {
    console.log(allOk ? "  Semua database sudah rapi." : "  Ada database yang perlu diperbaiki.");
    console.log("  Jalankan: npm run notion:setup");
  } else {
    console.log(allOk ? "  Semua database sudah rapi." : "  Selesai (beberapa perlu penanganan manual).");
    if (changedCount > 0) console.log(`  ${changedCount} database berhasil dirapikan.`);
  }
  console.log("=============================================");
  console.log("");
}

main().catch((error) => {
  console.error("Terjadi kesalahan tak terduga:", error);
  process.exit(1);
});