import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getProjectExport } from '@/modules/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function safeFilename(slug: string): string {
  // Slugs come from makeSlug() (a-z0-9-) but defend in depth anyway.
  const clean = slug.replace(/[^a-z0-9-]/gi, '').slice(0, 64) || 'project';
  return `${clean}.flow182.json`;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const data = await getProjectExport(user.id, id);
  if (!data) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const body = JSON.stringify(data, null, 2);
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeFilename(data.project.slug)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
