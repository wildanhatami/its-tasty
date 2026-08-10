import { notion, DB_IDS } from "./notion-config";

/**
 * Definisi schema yang diharapkan untuk setiap database Notion.
 * Ini adalah single source of truth — dipakai oleh:
 *  - skrip setup CLI (scripts/setup-notion.ts)
 *  - health-check dashboard admin (/api/admin/database/health & /api/admin/database/fix)
 */

export type PropertyType =
  | "title"
  | "rich_text"
  | "number"
  | "checkbox"
  | "email"
  | "date"
  | "files"
  | "select"
  | "url";

export interface PropertySpec {
  key: string;
  type: PropertyType;
  /** Opsi yang diharapkan untuk properti tipe select. */
  options?: string[];
  /**
   * Jika properti `key` belum ada tapi ada properti dengan nama legacy ini,
   * maka properti legacy akan di-rename menjadi `key`.
   * Contoh: `deskripsi` → `Description`.
   */
  legacyRenameFrom?: string;
}

export interface DataSourceSpec {
  key: keyof typeof DB_IDS;
  label: string;
  envVar: string;
  id: string;
  expectedProperties: PropertySpec[];
}

export const ORDER_STATUS_OPTIONS = ["Pending", "Verified", "Completed", "Cancelled"];
export const USER_ROLE_OPTIONS = ["customer", "admin"];

export function getDataSourceSpecs(): DataSourceSpec[] {
  return [
    {
      key: "products",
      label: "Produk",
      envVar: "NOTION_DATABASE_ID",
      id: DB_IDS.products,
      expectedProperties: [
        { key: "Name", type: "title" },
        { key: "Description", type: "rich_text", legacyRenameFrom: "deskripsi" },
        { key: "Image", type: "files" },
        { key: "IsActive", type: "checkbox" },
        { key: "IsBestseller", type: "checkbox" },
        { key: "Sizes", type: "rich_text" },
        { key: "Price_10cm", type: "number" },
        { key: "Price_14cm", type: "number" },
      ],
    },
    {
      key: "users",
      label: "Users",
      envVar: "NOTION_USERS_DATABASE_ID",
      id: DB_IDS.users,
      expectedProperties: [
        { key: "Name", type: "title" },
        { key: "Email", type: "email" },
        { key: "GoogleId", type: "rich_text" },
        { key: "Role", type: "select", options: USER_ROLE_OPTIONS },
        { key: "CreatedAt", type: "date" },
      ],
    },
    {
      key: "orders",
      label: "Orders",
      envVar: "NOTION_ORDERS_DATABASE_ID",
      id: DB_IDS.orders,
      expectedProperties: [
        { key: "CustomerName", type: "title" },
        { key: "CustomerEmail", type: "email" },
        { key: "Items", type: "rich_text" },
        { key: "TotalAmount", type: "number" },
        { key: "Status", type: "select", options: ORDER_STATUS_OPTIONS },
        { key: "OrderMethod", type: "rich_text" },
        { key: "PaymentMethod", type: "rich_text" },
        { key: "PaymentProof", type: "files" },
        { key: "CreatedAt", type: "date" },
      ],
    },
    {
      key: "testimonials",
      label: "Testimonials",
      envVar: "NOTION_TESTIMONIALS_DATABASE_ID",
      id: DB_IDS.testimonials,
      expectedProperties: [
        { key: "Name", type: "title" },
        { key: "Review", type: "rich_text" },
        { key: "Rating", type: "number" },
        { key: "Avatar", type: "files" },
        { key: "Product", type: "rich_text" },
        { key: "IsActive", type: "checkbox" },
      ],
    },
  ];
}

export interface SelectOptionInfo {
  id?: string;
  name: string;
}

export interface PropertyInfo {
  name: string;
  type: string;
  selectOptions?: SelectOptionInfo[];
}

export interface InspectResult {
  ok: boolean;
  found: boolean;
  error?: string;
  title?: string;
  properties: Record<string, PropertyInfo>;
}

const emptyInspect: InspectResult = { ok: false, found: false, properties: {} };

/**
 * Ambil informasi schema asli sebuah data source (database) dari Notion.
 */
export async function inspectDataSource(id: string): Promise<InspectResult> {
  if (!id) {
    return { ...emptyInspect, error: "ID database belum dikonfigurasi di .env.local" };
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res: any = await notion.dataSources.retrieve({ data_source_id: id });

    const properties: Record<string, PropertyInfo> = {};
    for (const [name, raw] of Object.entries(res.properties ?? {})) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const prop: any = raw;
      const info: PropertyInfo = { name, type: prop.type ?? "unknown" };
      if (prop.type === "select" && Array.isArray(prop.select?.options)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        info.selectOptions = prop.select.options.map((o: any) => ({
          id: o.id,
          name: o.name,
        }));
      }
      properties[name] = info;
    }

    return {
      ok: true,
      found: true,
      title: res.title?.[0]?.plain_text,
      properties,
    };
  } catch (error) {
    return {
      ...emptyInspect,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export interface DiffResult {
  /** Properti yang belum ada sama sekali. */
  missing: PropertySpec[];
  /** Nama properti legacy yang akan direname (mis. `deskripsi` → Description). */
  renamed: string[];
  /** Properti dengan nama yang sama tapi tipe berbeda pada schema Notion. */
  mismatched: { spec: PropertySpec; actual: PropertyInfo }[];
  /** Properti select yang kurang opsi tertentu. */
  missingOptions: { property: string; missing: string[] }[];
  /** Properti legacy yang harus dihapus karena sudah ada versi kanoniknya. */
  legacyToRemove: string[];
}

/**
 * Bandingkan properti aktual vs properti yang diharapkan.
 */
export function diffProperties(
  actual: Record<string, PropertyInfo>,
  expected: PropertySpec[]
): DiffResult {
  const result: DiffResult = {
    missing: [],
    renamed: [],
    mismatched: [],
    missingOptions: [],
    legacyToRemove: [],
  };

  for (const spec of expected) {
    const info = actual[spec.key];

    if (!info) {
      if (spec.legacyRenameFrom && actual[spec.legacyRenameFrom]) {
        result.renamed.push(spec.legacyRenameFrom);
      } else {
        result.missing.push(spec);
      }
      continue;
    }

    if (info.type !== spec.type) {
      result.mismatched.push({ spec, actual: info });
    }

    if (spec.type === "select" && spec.options && Array.isArray(info.selectOptions)) {
      const existing = new Set(info.selectOptions.map((o) => o.name));
      const missing = spec.options.filter((o) => !existing.has(o));
      if (missing.length > 0) {
        result.missingOptions.push({ property: spec.key, missing });
      }
    }

    if (spec.legacyRenameFrom && actual[spec.legacyRenameFrom]) {
      result.legacyToRemove.push(spec.legacyRenameFrom);
    }
  }

  return result;
}

/** Konfigurasi create/update sebuah properti berbasis PropertySpec. */
function propertyConfig(spec: PropertySpec): Record<string, unknown> {
  const base = { name: spec.key };

  switch (spec.type) {
    case "title":
      return { [spec.key]: { ...base, title: {} } };
    case "number":
      return { [spec.key]: { ...base, number: { format: "number" } } };
    case "checkbox":
      return { [spec.key]: { ...base, checkbox: {} } };
    case "email":
      return { [spec.key]: { ...base, email: {} } };
    case "date":
      return { [spec.key]: { ...base, date: {} } };
    case "files":
      return { [spec.key]: { ...base, files: {} } };
    case "url":
      return { [spec.key]: { ...base, url: {} } };
    case "select":
      return {
        [spec.key]: {
          ...base,
          select: { options: (spec.options ?? []).map((name) => ({ name, color: "brown" })) },
        },
      };
    default:
      return { [spec.key]: { ...base, rich_text: {} } };
  }
}

/** Buat konten agar suatu properti dapat di-rename (ubah nama, pertahankan tipe). */
function renameConfig(spec: PropertySpec): Record<string, unknown> {
  const legacy = spec.legacyRenameFrom ?? spec.key;
  const config = propertyConfig({ ...spec, key: legacy });
  return { [legacy]: { ...(config[legacy] as Record<string, unknown>), name: spec.key } };
}

/** Gabungkan opsi select existing (dengan id) + opsi baru yang belum ada. */
function mergeSelectOptions(
  info: PropertyInfo | undefined,
  missingNames: string[]
): Array<{ id?: string; name: string }> {
  const existing = (info?.selectOptions ?? [])
    .filter((o) => o.id)
    .map((o) => ({ id: o.id, name: o.name }));
  const additions = missingNames.map((name) => ({ name, color: "brown" as const }));
  return [...existing, ...additions];
}

export interface FixResult {
  ok: boolean;
  changed: boolean;
  error?: string;
  created: string[];
  renamed: string[];
  removedLegacy: string[];
  optionsFixed: string[];
}

/**
 * Perbaiki schema data source agar cocok dengan yang diharapkan:
 *  - tambahkan properti yang hilang
 *  - rename properti legacy (mis. `deskripsi` → Description)
 *  - hapus properti legacy yang sudah ada versi kanoniknya
 *  - lengkapi opsi select (Role, Status, dst.)
 */
export async function ensureDataSource(spec: DataSourceSpec): Promise<FixResult> {
  const base: FixResult = {
    ok: true,
    changed: false,
    created: [],
    renamed: [],
    removedLegacy: [],
    optionsFixed: [],
  };

  if (!spec.id) {
    return { ...base, ok: false, error: `${spec.envVar} belum dikonfigurasi` };
  }

  const existing = await inspectDataSource(spec.id);
  if (!existing.ok) {
    return { ...base, ok: false, error: existing.error ?? "Gagal membaca data source" };
  }

  const diff = diffProperties(existing.properties, spec.expectedProperties);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {};

  for (const legacy of diff.renamed) {
    const specForLegacy = spec.expectedProperties.find(
      (s) => s.legacyRenameFrom === legacy
    );
    if (!specForLegacy) continue;
    Object.assign(updates, renameConfig(specForLegacy));
  }

  for (const missing of diff.missing) {
    Object.assign(updates, propertyConfig(missing));
  }

  for (const legacy of diff.legacyToRemove) {
    updates[legacy] = null;
  }

  for (const missOpt of diff.missingOptions) {
    updates[missOpt.property] = {
      name: missOpt.property,
      select: { options: mergeSelectOptions(existing.properties[missOpt.property], missOpt.missing) },
    };
  }

  if (Object.keys(updates).length === 0) {
    return base; // sudah rapi
  }

  try {
    await notion.dataSources.update({
      data_source_id: spec.id,
      properties: updates,
    });

    return {
      ok: true,
      changed: true,
      created: diff.missing.map((m) => m.key),
      renamed: diff.renamed,
      removedLegacy: diff.legacyToRemove,
      optionsFixed: diff.missingOptions.map((m) => m.property),
    };
  } catch (error) {
    return {
      ...base,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Buat data source baru di bawah data source parent (mis. database Produk).
 * Dipakai saat sebuah ID database belum dikonfigurasi/dibuat.
 */
export async function createDataSourceFromSpec(
  spec: DataSourceSpec,
  parentId: string
): Promise<{ ok: boolean; id?: string; error?: string }> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const properties: Record<string, any> = {};
    for (const propSpec of spec.expectedProperties) {
      Object.assign(properties, propertyConfig(propSpec));
    }

    const title = (spec.label || spec.key) + " - It's Tasty";

    const res = await notion.dataSources.create({
      parent: { type: "database_id", database_id: parentId },
      title: [{ text: { content: title } }],
      properties,
    });

    return { ok: true, id: res.id };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}