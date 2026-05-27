import { NextRequest, NextResponse } from 'next/server';
import { componentLibrary } from '@/core/builder/component-library';
import type { ComponentSpec } from '@/core/builder/component-library';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 20;
const RL_WINDOW = 300; // 5 minutos

/**
 * GET /api/components
 * 
 * Lista componentes da biblioteca
 * 
 * Query params:
 * - category?: string
 * - search?: string
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') as ComponentSpec['category'] | null;
    const search = searchParams.get('search');

    let components;

    if (search) {
      components = componentLibrary.search(search);
    } else {
      components = componentLibrary.list(category || undefined);
    }

    return NextResponse.json({
      ok: true,
      components,
      count: components.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}

/**
 * POST /api/components
 * 
 * Gera um novo componente usando AI
 * 
 * Body: ComponentSpec
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit
    const rl = await rateLimit(`component-gen:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    const spec: ComponentSpec = await req.json();

    // Validação
    if (!spec.name || !spec.description || !spec.category) {
      return NextResponse.json(
        { error: 'name, description, and category are required' },
        { status: 400 },
      );
    }

    // Gera componente
    const component = await componentLibrary.generate(spec);

    trackEvent('component_generated', {
      userId: user.id,
      props: {
        category: spec.category,
        model: component.metadata.model,
        tokens: component.metadata.tokens,
      },
    });

    return NextResponse.json({
      ok: true,
      component,
    });
  } catch (err: any) {
    console.error('[Component Generation Error]', err);
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
