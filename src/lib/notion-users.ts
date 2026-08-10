import { collectPaginatedAPI } from "@notionhq/client";
import { notion, DB_IDS } from "@/lib/notion-config";

export type UserRole = 'admin' | 'customer';

export interface NotionUser {
  id: string;
  notionPageId: string;
  name: string;
  email: string;
  googleId: string;
  role: UserRole;
  createdAt: string;
}

const MAX_RETRIES = 3;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

interface NotionErrorLike {
  status?: number;
  retryAfter?: number;
  code?: string;
  message?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry dengan exponential backoff untuk error transien Notion (rate-limit
 * 429 & error 5xx). Error non-transien (401 token salah, 400, 404, dsb.)
 * langsung dilempar agar terlihat jelas di log — tidak ada kegagalan diam-diam.
 */
async function withRetry<T>(fn: () => Promise<T>, context: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const err = error as NotionErrorLike;
      const status = err?.status;
      if (status === undefined || !RETRYABLE_STATUS.has(status)) throw error;
      const waitMs = err.retryAfter
        ? err.retryAfter * 1000
        : 350 * Math.pow(2, attempt) + Math.floor(Math.random() * 200);
      console.warn(
        `[notion-users] ${context}: percobaan ke-${attempt + 1} gagal (status ${status}), retry dalam ${waitMs}ms.`
      );
      await sleep(waitMs);
    }
  }
  throw lastError;
}

/**
 * Validasi env Notion — lempar error eksplisit bila token atau database ID
 * hilang. Tidak return null diam-diam.
 */
function requireUsersEnv(): void {
  const token = process.env.NOTION_TOKEN;
  const databaseId = DB_IDS.users;
  if (!token || !databaseId) {
    const err = new Error(
      `[notion-users] Konfigurasi env Notion tidak lengkap: ` +
        `NOTION_TOKEN=${token ? 'SET' : 'MISSING'}, ` +
        `NOTION_USERS_DATABASE_ID=${databaseId ? 'SET' : 'MISSING'}. ` +
        `Pastikan terisi di .env.local (lokal) dan Vercel Project Settings (production), lalu redeploy.`
    );
    console.error(err.message);
    throw err;
  }
}

/**
 * Log detail error Notion API (status, code, message) lalu lempar Error baru
 * dengan pesan Indonesia yang jelas — tidak menelan error.
 */
function throwNotionError(context: string, error: unknown): never {
  const err = error as NotionErrorLike;
  const status = typeof err?.status === 'number' ? err.status : 'N/A';
  const code = err?.code ?? 'N/A';
  const message = err?.message ?? (error instanceof Error ? error.message : String(error));
  console.error(`[notion-users] ${context} gagal di Notion API:`, {
    status,
    code,
    message,
    notionTokenSet: !!process.env.NOTION_TOKEN,
    usersDbIdSet: !!process.env.NOTION_USERS_DATABASE_ID,
    usersDbId: DB_IDS.users,
  });
  throw new Error(
    `[notion-users] ${context}: Notion API error (status=${status}, code=${code}) ${message}`
  );
}

/**
 * Cari user berdasarkan email di Notion Users Database.
 * Bisa return null (user tidak ditemukan) — itu normal, bukan error.
 * Error Notion API (timeout, 429, 401, 5xx) dilempar ke caller.
 */
export async function getUserByEmail(email: string): Promise<NotionUser | null> {
  requireUsersEnv();
  const databaseId = DB_IDS.users;

  try {
    const results = await withRetry(
      () =>
        collectPaginatedAPI(notion.dataSources.query, {
          data_source_id: databaseId,
          filter: {
            property: 'Email',
            email: { equals: email },
          },
        }),
      `getUserByEmail:${email}`
    );

    if (results.length === 0) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const users = results.map((page) => mapNotionPageToUser(page as any));

    // Duplikat halaman untuk satu email bisa terjadi akibat race login lama.
    // Prioritas role 'admin' agar role tidak pernah "turun" ke customer secara acak.
    const admin = users.find((u) => u.role === 'admin');
    if (admin) {
      if (users.length > 1) {
        console.warn(
          `[notion-users] Ditemukan ${users.length} halaman untuk email ${email}; ` +
            `gunakan halaman dengan role 'admin'.`
        );
      }
      return admin;
    }
    return users[0];
  } catch (error) {
    throwNotionError(`getUserByEmail(${email})`, error);
  }
}

/**
 * Buat user baru di Notion Users Database.
 * Payload properties selaras dengan schema di notion-schema.ts:
 * - Name (title)
 * - Email (email)
 * - GoogleId (rich_text)
 * - Role (select: 'customer' | 'admin')
 * - CreatedAt (date)
 * Error Notion API dilempar ke caller.
 */
export async function createUser(data: {
  name: string;
  email: string;
  googleId: string;
  role?: UserRole;
}): Promise<NotionUser> {
  requireUsersEnv();
  const databaseId = DB_IDS.users;

  try {
    const page = await withRetry(
      () =>
        notion.pages.create({
          parent: { type: 'data_source_id', data_source_id: databaseId },
          properties: {
            Name: {
              title: [{ text: { content: data.name } }],
            },
            Email: {
              email: data.email,
            },
            GoogleId: {
              rich_text: [{ text: { content: data.googleId } }],
            },
            Role: {
              select: { name: data.role ?? 'customer' },
            },
            CreatedAt: {
              date: { start: new Date().toISOString() },
            },
          },
        }),
      `createUser:${data.email}`
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return mapNotionPageToUser(page as any);
  } catch (error) {
    throwNotionError(`createUser(${data.email})`, error);
  }
}

/**
 * Ambil atau buat user saat login Google OAuth.
 * Anti-race: setelah create, hasil dikonfirmasi ulang lewat query.
 * Error Notion API dilempar ke caller (auth.ts akan tangkap & log, lalu fallback role customer).
 */
export async function getOrCreateUser(data: {
  name: string;
  email: string;
  googleId: string;
}): Promise<NotionUser> {
  const existing = await getUserByEmail(data.email);
  if (existing) return existing;

  const created = await createUser(data);

  // Konfirmasi ulang setelah create: halaman bisa belum muncul (eventual consistency)
  // atau race login ganda membuat halaman lain. Query ulang memastikan konsistensi.
  const confirmed = await getUserByEmail(data.email);
  return confirmed ?? created;
}

/**
 * Ambil SEMUA user terdaftar di Notion Users Database — untuk dashboard admin.
 * Logging detail error, tapi tetap return [] agar dashboard tidak crash.
 */
export async function getAllUsers(): Promise<NotionUser[]> {
  const databaseId = DB_IDS.users;
  if (!databaseId) {
    console.error('[notion-users] getAllUsers: NOTION_USERS_DATABASE_ID tidak ter-set di env vars!');
    return [];
  }

  try {
    const results = await collectPaginatedAPI(notion.dataSources.query, {
      data_source_id: databaseId,
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return results.map((page) => mapNotionPageToUser(page as any));
  } catch (error) {
    const err = error as NotionErrorLike;
    const status = typeof err?.status === 'number' ? err.status : 'N/A';
    const code = err?.code ?? 'N/A';
    const message = err?.message ?? (error instanceof Error ? error.message : String(error));
    console.error('[notion-users] getAllUsers gagal:', { status, code, message });
    return [];
  }
}

/**
 * Ubah role user (customer/admin) langsung di Notion Users Database.
 * Logging detail error, return { ok: false, error } agar caller bisa handle.
 */
export async function updateUserRole(
  pageId: string,
  role: UserRole
): Promise<{ ok: boolean; error?: string }> {
  try {
    await notion.pages.update({
      page_id: pageId,
      properties: {
        Role: {
          select: { name: role },
        },
      },
    });
    return { ok: true };
  } catch (error) {
    const err = error as NotionErrorLike;
    const status = typeof err?.status === 'number' ? err.status : 'N/A';
    const code = err?.code ?? 'N/A';
    const message = err?.message ?? (error instanceof Error ? error.message : String(error));
    console.error('[notion-users] updateUserRole gagal:', { status, code, message });
    return { ok: false, error: `${status}:${code}:${message}` };
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapNotionPageToUser(page: any): NotionUser {
  const props = page.properties;
  return {
    id: page.id,
    notionPageId: page.id,
    name: props.Name?.title?.[0]?.plain_text ?? '',
    email: props.Email?.email ?? '',
    googleId: props.GoogleId?.rich_text?.[0]?.plain_text ?? '',
    role: (props.Role?.select?.name as UserRole) ?? 'customer',
    createdAt: props.CreatedAt?.date?.start ?? '',
  };
}