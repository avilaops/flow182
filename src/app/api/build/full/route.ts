import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { runFullProjectBuild } from '@/core/orchestrator';
import type { OnboardingAnswers } from '@/core/builder/questionnaire';
import type { EngineKind } from '@/engines';

export const runtime = 'nodejs';
export const maxDuration = 120;

/**
 * POST /api/build/full
 *
 * Pipeline canônico Fase 04 (modo Next.js+TS modular):
 *   classify → RAG → engine → project.create → buildProjectTree
 *           → file.create por arquivo → persist metadata.
 *
 * Body:
 * {
 *   projectName: string,
 *   description?: string | null,
 *   answers: OnboardingAnswers,
 *   engineKind?: 'web' | '3d' | 'gpu' | 'unity' | 'unreal' | 'simulation'
 * }
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: {
    projectName?: unknown;
    description?: unknown;
    answers?: unknown;
    engineKind?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const projectName = typeof body.projectName === 'string' ? body.projectName.trim() : '';
  if (!projectName) {
    return NextResponse.json({ error: 'projectName is required' }, { status: 400 });
  }
  if (!body.answers || typeof body.answers !== 'object') {
    return NextResponse.json({ error: 'answers is required' }, { status: 400 });
  }

  const description =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim()
      : null;

  const engineKind =
    typeof body.engineKind === 'string'
      ? (body.engineKind as EngineKind)
      : undefined;

  try {
    const result = await runFullProjectBuild({
      userId: user.id,
      projectName,
      description,
      answers: body.answers as OnboardingAnswers,
      engineKind,
    });
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'build failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
