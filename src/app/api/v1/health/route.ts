import { NextResponse } from 'next/server';
import { pool } from '@/infra/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/health
 *
 * Healthcheck versionado. Retorna status da API e database.
 * Compatível com monitoramento externo (Uptime Robot, etc.)
 */
export async function GET() {
  try {
    const start = Date.now();
    await pool.query('SELECT 1');
    const dbLatency = Date.now() - start;

    return NextResponse.json({
      status: 'ok',
      service: 'flow182',
      version: 'v1',
      timestamp: new Date().toISOString(),
      database: {
        status: 'ok',
        latencyMs: dbLatency,
      },
    });
  } catch (e: any) {
    console.error('[api/v1/health]', e);
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'flow182',
        version: 'v1',
        timestamp: new Date().toISOString(),
        database: {
          status: 'error',
          error: e.message,
        },
      },
      { status: 503 }
    );
  }
}
