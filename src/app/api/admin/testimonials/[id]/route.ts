import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-guard';
import { updateTestimonial, deleteTestimonial } from '@/lib/notion';
import { errorMessage } from '@/lib/error';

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
    const body = (await request.json()) as {
      isActive?: boolean;
      review?: string;
      product?: string;
      rating?: number;
    };

    const result = await updateTestimonial(id, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const { revalidatePath } = await import('next/cache');
    revalidatePath('/testimoni');

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[api] PATCH /admin/testimonials/[id] error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Gagal memperbarui testimoni') },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const result = await deleteTestimonial(id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const { revalidatePath } = await import('next/cache');
    revalidatePath('/testimoni');

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[api] DELETE /admin/testimonials/[id] error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Gagal menghapus testimoni') },
      { status: 500 }
    );
  }
}