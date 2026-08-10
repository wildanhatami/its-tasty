import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-guard';
import { updateUserRole } from '@/lib/notion-users';
import type { UserRole } from '@/lib/notion-users';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = (await request.json()) as { role?: string };
    const role = body.role as UserRole;

    if (role !== 'admin' && role !== 'customer') {
      return NextResponse.json({ error: 'Role tidak valid' }, { status: 400 });
    }

    // Admin tidak boleh menurunkan dirinya sendiri (mencegah terkunci dari panel)
    if (id === admin.user?.notionUserId && role !== 'admin') {
      return NextResponse.json(
        { error: 'Tidak bisa menurunkan role akun Anda sendiri' },
        { status: 400 }
      );
    }

    const result = await updateUserRole(id, role);
    if (!result.ok) {
      return NextResponse.json({ error: result.error ?? 'Gagal mengubah role' }, { status: 400 });
    }

    return NextResponse.json({ ok: true, id, role });
  } catch (error) {
    console.error('[api] PATCH /admin/users/[id] error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal mengubah role user' },
      { status: 500 }
    );
  }
}