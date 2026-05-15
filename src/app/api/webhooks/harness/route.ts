import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { HarnessClient } from '@/infra/harness';
import { query } from '@/infra/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function verifyHarnessSignature(raw: string, signature: string | null): boolean {
  const secret = process.env.HARNESS_WEBHOOK_SECRET;
  if (!secret) return false;
  if (!signature || !signature.startsWith('sha256=')) return false;

  const expected = signature.slice('sha256='.length);
  const computed = createHmac('sha256', secret).update(raw).digest('hex');
  if (computed.length !== expected.length) return false;

  try {
    return timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

/**
 * POST /api/webhooks/harness
 * 
 * Recebe webhooks do Harness (push, PR, pipeline, etc.)
 */
export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    const signature = req.headers.get('x-harness-signature-256') || req.headers.get('x-gitness-signature-256');
    if (!verifyHarnessSignature(raw, signature)) {
      return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(raw);

    console.log('[webhook/harness] Event received:', event.trigger || event.type);

    // Processar evento
    await HarnessClient.handleWebhook(event);

    // Atualizar status do deployment se for evento de pipeline
    if (event.trigger === 'execution_completed' || event.type === 'pipeline_completed') {
      const executionNumber = event.execution_number || event.number;
      const status = event.status;
      const repoPath = event.repository?.path || event.repo?.path;

      if (repoPath && executionNumber) {
        // Extrair projectSlug do repoPath (formato: flow182-user-123/project-slug)
        const projectSlug = repoPath.split('/').pop();

        // Buscar projeto pelo slug
        const [project] = await query<{ id: number }>(
          'SELECT id FROM projects WHERE slug = $1',
          [projectSlug]
        );

        if (project) {
          // Atualizar status do último deployment
          await query(
            `UPDATE deployments 
             SET status = $1, 
                 error_message = $2,
                 updated_at = NOW()
             WHERE project_id = $3 
               AND id = (SELECT id FROM deployments WHERE project_id = $3 ORDER BY deployed_at DESC LIMIT 1)`,
            [
              status === 'success' ? 'success' : 'failed',
              status !== 'success' ? event.message || 'Pipeline failed' : null,
              project.id,
            ]
          );

          console.log(`[webhook/harness] Updated deployment status for project ${project.id}: ${status}`);
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[webhook/harness] Error processing webhook:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/webhooks/harness
 * 
 * Endpoint de healthcheck para validar webhook do Harness
 */
export async function GET() {
  return NextResponse.json({
    service: 'Flow182 Harness Webhook Handler',
    status: 'active',
    timestamp: new Date().toISOString(),
  });
}
