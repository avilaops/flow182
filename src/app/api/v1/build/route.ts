import { NextRequest, NextResponse } from 'next/server';
import { buildApp } from '@/core/orchestrator';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /api/v1/build
 *
 * Constrói um app do zero usando o orchestrator.
 * Pipeline completo: context → RAG → LLM → guard → persist.
 *
 * Body:
 *  - query: string (descrição do app)
 *  - template?: string
 *  - userId?: number
 *  - projectId?: number
 *
 * Retorna:
 *  - success: boolean
 *  - data: { html, project, tokens, latencyMs }
 *  - meta: { version, timestamp }
 *
 * Rate limit: 10/hora por usuário
 */
export async function POST(req: NextRequest) {
  try {
    // Delega para o orchestrator que já tem toda a lógica
    const response = await buildApp(req);

    // Se o orchestrator retornou erro, passa adiante
    if (!response.ok) {
      const errorData = await response.json();
      return NextResponse.json(
        {
          success: false,
          error: errorData.error || 'build_failed',
          message: errorData.message || 'Failed to build app',
        },
        { status: response.status }
      );
    }

    // Sucesso - envelopa com formato v1
    const data = await response.json();
    return NextResponse.json(
      {
        success: true,
        data,
        meta: {
          version: 'v1',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 200 }
    );
  } catch (e: any) {
    console.error('[api/v1/build POST]', e);
    return NextResponse.json(
      {
        success: false,
        error: 'internal_error',
        message: e.message,
      },
      { status: 500 }
    );
  }
}
