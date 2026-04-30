import { NextRequest, NextResponse } from 'next/server';
import { workflowEngine } from '@/core/workflow';
import type { WorkflowDefinition } from '@/core/workflow';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 5; // Workflows consomem muitos recursos
const RL_WINDOW = 300; // 5 minutos

/**
 * POST /api/workflows/execute
 * 
 * Executa um workflow personalizado
 * 
 * Body: { workflow: WorkflowDefinition, inputs?: Record<string, any> }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit rigoroso
    const rl = await rateLimit(`workflow:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    const body = await req.json();
    const workflow: WorkflowDefinition = body.workflow;
    const inputs: Record<string, any> = body.inputs || {};

    // Validação
    if (!workflow || !workflow.id || !workflow.steps) {
      return NextResponse.json(
        { error: 'Invalid workflow definition' },
        { status: 400 },
      );
    }

    if (workflow.steps.length === 0) {
      return NextResponse.json(
        { error: 'Workflow must have at least one step' },
        { status: 400 },
      );
    }

    if (workflow.steps.length > 20) {
      return NextResponse.json(
        { error: 'Too many steps (max 20)' },
        { status: 400 },
      );
    }

    // Executa workflow
    const result = await workflowEngine.execute(workflow, inputs);

    trackEvent('workflow_executed', {
      userId: user.id,
      props: {
        workflowId: workflow.id,
        success: result.success,
        duration: result.context.metadata.duration,
        stepsCompleted: result.completedSteps.length,
      },
    });

    return NextResponse.json({
      ok: true,
      result,
    });
  } catch (err: any) {
    console.error('[Workflow Execution Error]', err);
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
