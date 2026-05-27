import { NextRequest, NextResponse } from 'next/server';
import { componentLibrary } from '@/core/builder/component-library';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/components/[id]
 * 
 * Retorna um componente específico da biblioteca
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const component = componentLibrary.get(params.id);

    if (!component) {
      return NextResponse.json(
        { error: 'Component not found' },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      component,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
