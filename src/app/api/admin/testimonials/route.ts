import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-guard';
import { getAllTestimonials, createTestimonial } from '@/lib/notion';
import { errorMessage } from '@/lib/error';

export async function GET() {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const testimonials = await getAllTestimonials();
    return NextResponse.json({ testimonials });
  } catch (error) {
    console.error('[api] GET /admin/testimonials error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Gagal mengambil data testimoni') },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const name = formData.get('name') as string;
    const review = formData.get('review') as string | null;
    const product = formData.get('product') as string | null;
    const rating = Number(formData.get('rating') ?? 5);
    const isActive = formData.get('isActive') === 'true';
    const avatar = formData.get('avatar') as File | null;

    if (!name?.trim()) {
      return NextResponse.json({ error: 'Nama wajib diisi' }, { status: 400 });
    }

    const result = await createTestimonial({
      name: name.trim(),
      review: review?.trim() || undefined,
      product: product?.trim() || undefined,
      rating: Number.isFinite(rating) ? rating : 5,
      isActive,
      avatar: avatar && avatar.size > 0 ? avatar : undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Revalidate halaman publik
    const { revalidatePath } = await import('next/cache');
    revalidatePath('/testimoni');

    return NextResponse.json({ ok: true, id: result.id });
  } catch (error) {
    console.error('[api] POST /admin/testimonials error:', error);
    return NextResponse.json(
      { error: errorMessage(error, 'Gagal membuat testimoni') },
      { status: 500 }
    );
  }
}