/**
 * API: Provider Registry Stats
 * 
 * GET /api/ai/registry - Estatísticas do registry
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth/session';
import { providerRegistry } from '@/core/ai/provider-registry';
import { aiRouter } from '@/core/ai/router';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const stats = providerRegistry.getStats();
    const providers = providerRegistry.list();

    const details = providers.map(({ provider, metadata }) => ({
      name: provider.name,
      prefix: provider.prefix,
      enabled: metadata.enabled,
      priority: metadata.priority,
      tags: metadata.tags,
      configured: providerRegistry.isConfigured(provider.name),
      configRequired: metadata.configRequired,
    }));

    return NextResponse.json({
      stats,
      providers: details,
    });
  } catch (err: any) {
    console.error('[API] /api/ai/registry error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
