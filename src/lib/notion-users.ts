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
    const results = await collectPaginatedAPI(notion.dataSources.query, {
      data_source_id: databaseId,
      filter: {
        property: 'Email',
        email: { equals: email },
      },
    });

    if (results.length === 0) return null;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return mapNotionPageToUser(results[0] as any);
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
    const page = await notion.pages.create({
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
    });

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
 */
export async function getOrCreateUser(data: {
  name: string;
  email: string;
  googleId: string;
}): Promise<NotionUser | null> {
  const existing = await getUserByEmail(data.email);
  if (existing) return existing;
  return createUser(data);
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