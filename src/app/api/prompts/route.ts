import { NextRequest, NextResponse } from 'next/server';
import { promptTemplates } from '@/core/ai/prompt-templates';
import type { PromptRenderOptions } from '@/core/ai/prompt-templates';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/prompts
 * 
 * Lista todos os prompt templates disponíveis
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
    const category = searchParams.get('category') as any;
    const search = searchParams.get('search');

    let templates;

    if (search) {
      templates = promptTemplates.search(search);
    } else {
      templates = promptTemplates.list(category);
    }

    return NextResponse.json({
      ok: true,
      templates,
      count: templates.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}

/**
 * POST /api/prompts/render
 * 
 * Renderiza um template com variáveis
 * 
 * Body: { templateId: string, variables: Record<string, string> }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { templateId, variables, escapeHtml } = body;

    if (!templateId || !variables) {
      return NextResponse.json(
        { error: 'templateId and variables are required' },
        { status: 400 },
      );
    }

    const options: PromptRenderOptions = {
      variables,
      escapeHtml: escapeHtml || false,
    };

    const rendered = promptTemplates.render(templateId, options);

    return NextResponse.json({
      ok: true,
      prompt: rendered,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
