import { getDataSourceSpecs, inspectDataSource, diffProperties } from "@/lib/notion-schema";

export interface DatabaseHealthStatus {
  key: string;
  label: string;
  envVar: string;
  id: string;
  ok: boolean;
  configured: boolean;
  error?: string;
  title?: string;
  propertyCount?: number;
  issues: string[];
}

/**
 * Bangun status kesehatan ke-4 database Notion (dipakai halaman admin
 * sekaligus API /api/admin/database).
 */
export async function getDatabaseHealth(): Promise<{
  allReady: boolean;
  databases: DatabaseHealthStatus[];
}> {
  const specs = getDataSourceSpecs();

  const databases: DatabaseHealthStatus[] = await Promise.all(
    specs.map(async (spec) => {
      const base = {
        key: spec.key,
        label: spec.label,
        envVar: spec.envVar,
        id: spec.id,
      };

      if (!spec.id) {
        return {
          ...base,
          ok: false,
          configured: false,
          error: "ID belum dikonfigurasi di .env.local",
          issues: [],
        };
      }

      const info = await inspectDataSource(spec.id);

      if (!info.ok) {
        return {
          ...base,
          ok: false,
          configured: true,
          error: info.error,
          issues: [],
        };
      }

      const diff = diffProperties(info.properties, spec.expectedProperties);
      const issues = [
        ...diff.missing.map((m) => `Properti "${m.key}" (${m.type}) belum ada`),
        ...diff.renamed.map((r) => {
          const target = spec.expectedProperties.find((s) => s.legacyRenameFrom === r);
          return `Properti "${r}" perlu di-rename menjadi "${target?.key}"`;
        }),
        ...diff.mismatched.map(
          ({ spec: s, actual }) =>
            `Properti "${s.key}" seharusnya ${s.type}, sekarang ${actual.type}`
        ),
        ...diff.missingOptions.map(
          (o) => `Properti select "${o.property}" kurang opsi: ${o.missing.join(", ")}`
        ),
        ...diff.legacyToRemove.map((l) => `Properti legacy "${l}" sudah ada versi kanoniknya`),
      ];

      return {
        ...base,
        ok: issues.length === 0,
        configured: true,
        title: info.title,
        propertyCount: Object.keys(info.properties).length,
        issues,
      };
    })
  );

  return { allReady: databases.every((db) => db.ok), databases };
}