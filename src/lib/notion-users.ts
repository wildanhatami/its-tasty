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
 * Cari user berdasarkan email di Notion Users Database.
 */
export async function getUserByEmail(email: string): Promise<NotionUser | null> {
  const databaseId = DB_IDS.users;
  if (!databaseId) {
    console.error('[notion-users] getUserByEmail: NOTION_USERS_DATABASE_ID tidak ter-set di env vars!');
    return null;
  }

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

    // Duplikat halaman untuk satu email bisa terjadi akibat race login lama
    // (mis. halaman 'customer' terbuat dari createUser yang salah sasaran).
    // Agar role tidak pernah "turun" ke customer secara acak, selalu pilih
    // halaman dengan role 'admin' bila ada.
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
    console.error('[notion-users] getUserByEmail error:', {
      email,
      databaseId,
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Buat user baru di Notion Users Database.
 */
export async function createUser(data: {
  name: string;
  email: string;
  googleId: string;
  role?: UserRole;
}): Promise<NotionUser | null> {
  const databaseId = DB_IDS.users;
  if (!databaseId) {
    console.error('[notion-users] createUser: NOTION_USERS_DATABASE_ID tidak ter-set di env vars!');
    return null;
  }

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
    console.error('[notion-users] createUser error:', {
      email: data.email,
      databaseId,
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Ambil atau buat user saat login Google OAuth.
 *
 * Anti-race: setelah create, hasil dikonfirmasi ulang lewat query. Query Notion
 * tidak eventually-consistent — halaman yang baru dibuat bisa saja belum muncul
 * pada request berikutnya, dan dua request login bersamaan bisa saling menimpa.
 * Konfirmasi ulang memastikan hasil akhir selalu halaman yang benar-benar ada.
 */
export async function getOrCreateUser(data: {
  name: string;
  email: string;
  googleId: string;
}): Promise<NotionUser | null> {
  const existing = await getUserByEmail(data.email);
  if (existing) return existing;

  const created = await createUser(data);
  if (!created) return null;

  const confirmed = await getUserByEmail(data.email);
  return confirmed ?? created;
}

/**
 * Ambil SEMUA user terdaftar di Notion Users Database — untuk dashboard admin.
 */
export async function getAllUsers(): Promise<NotionUser[]> {
  const databaseId = DB_IDS.users;
  if (!databaseId) return [];

  try {
    const results = await collectPaginatedAPI(notion.dataSources.query, {
      data_source_id: databaseId,
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return results.map((page) => mapNotionPageToUser(page as any));
  } catch (error) {
    console.error('[notion-users] getAllUsers error:', error);
    return [];
  }
}

/**
 * Ubah role user (customer/admin) langsung di Notion Users Database.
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
    console.error('[notion-users] updateUserRole error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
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