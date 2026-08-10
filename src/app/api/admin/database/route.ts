import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-guard';
import { getDatabaseHealth } from '@/lib/database-health';
import { getDataSourceSpecs, ensureDataSource } from '@/lib/notion-schema';

export async function GET() {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json(await getDatabaseHealth());
}

export async function POST() {
  const admin = await requireAdminApi();
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const specs = getDataSourceSpecs();

  const results = await Promise.all(
    specs.map(async (spec) => ({
      key: spec.key,
      label: spec.label,
      envVar: spec.envVar,
      result: await ensureDataSource(spec),
    }))
  );

  return NextResponse.json({ results });
}