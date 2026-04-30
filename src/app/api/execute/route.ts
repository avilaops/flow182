import { NextRequest, NextResponse } from 'next/server';
import { codeExecutor } from '@/core/executor';
import type { CodeExecutionOptions } from '@/core/executor';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 30; // 30 execuções
const RL_WINDOW = 60; // por minuto

/**
 * POST /api/execute
 * 
 * Executa código de forma segura (sandboxed)
 * 
 * Body: CodeExecutionOptions
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit agressivo (código pode ser malicioso)
    const rl = await rateLimit(`code-exec:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    const options: CodeExecutionOptions = await req.json();

    // Validação
    if (!options.code || !options.language) {
      return NextResponse.json(
        { error: 'code and language are required' },
        { status: 400 },
      );
    }

    if (!['javascript', 'typescript', 'html', 'css'].includes(options.language)) {
      return NextResponse.json(
        { error: 'Invalid language. Supported: javascript, typescript, html, css' },
        { status: 400 },
      );
    }

    // Limites de segurança
    if (options.code.length > 100000) {
      // 100KB max
      return NextResponse.json(
        { error: 'Code too large (max 100KB)' },
        { status: 400 },
      );
    }

    // Executa
    const result = await codeExecutor.execute(options);

    trackEvent('code_executed', {
      userId: user.id,
      props: {
        language: options.language,
        success: result.success,
        executionTime: result.executionTime,
      },
    });

    return NextResponse.json({
      ok: true,
      result,
    });
  } catch (err: any) {
    console.error('[Code Execution Error]', err);
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
