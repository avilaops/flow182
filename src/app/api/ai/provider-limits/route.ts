import { NextRequest, NextResponse } from 'next/server';
import { providerRateLimiter } from '@/core/ai/provider-rate-limit';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/provider-limits
 * 
 * Retorna uso atual de rate limits dos providers
 * 
 * Query params:
 * - provider?: string - Filtrar por provider específico
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    
    // Apenas admins podem ver limites
    if (!user || user.plan !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const provider = searchParams.get('provider');

    if (provider) {
      const usage = providerRateLimiter.getUsage(provider);
      return NextResponse.json({
        ok: true,
        provider,
        usage,
      });
    }

    // Retorna uso de todos os providers
    const providers = ['ollama', 'groq', 'openai', 'anthropic'];
    const usage: Record<string, any> = {};

    providers.forEach((p) => {
      usage[p] = providerRateLimiter.getUsage(p);
    });

    return NextResponse.json({
      ok: true,
      usage,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
