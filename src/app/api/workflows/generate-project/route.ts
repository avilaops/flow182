import { NextRequest, NextResponse } from 'next/server';
import { workflowEngine } from '@/core/workflow';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 3;
const RL_WINDOW = 300; // 5 minutos

/**
 * POST /api/workflows/generate-project
 * 
 * Workflow predefinido: Gera projeto completo (template + componentes)
 * 
 * Body: { name, description, features, componentCount? }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await rateLimit(`workflow-project:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    const spec = await req.json();

    // Validação
    if (!spec.name || !spec.description) {
      return NextResponse.json(
        { error: 'name and description are required' },
        { status: 400 },
      );
    }

    // Executa workflow predefinido
    const result = await workflowEngine.generateFullProject(spec);

    return NextResponse.json({
      ok: true,
      result,
    });
  } catch (err: any) {
    console.error('[Generate Project Workflow Error]', err);
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
