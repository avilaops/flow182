/**
 * API: Gerenciamento de Providers
 * 
 * Permite adicionar, remover, habilitar/desabilitar providers em runtime
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';
import { aiRouter } from '@/core/ai/router';
import { providerRegistry } from '@/core/ai/provider-registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/providers - Lista providers
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const providers = aiRouter.getProviders();
    const stats = providerRegistry.getStats();

    const providersData = providers.map((p) => {
      const metadata = providerRegistry.getMetadata(p.name);
      const configured = providerRegistry.isConfigured(p.name);

      return {
        name: p.name,
        prefix: p.prefix,
        enabled: metadata?.enabled || false,
        priority: metadata?.priority || 0,
        tags: metadata?.tags || [],
        configured,
        configRequired: metadata?.configRequired || [],
      };
    });

    return NextResponse.json({
      providers: providersData,
      stats,
    });
  } catch (err: any) {
    console.error('[API] /api/ai/providers error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * PATCH /api/ai/providers/:name - Atualiza provider
 * 
 * Body:
 * {
 *   "enabled": true,
 *   "priority": 10
 * }
 */
export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!isAdmin(user)) {
      return NextResponse.json({ error: 'Admin required' }, { status: 403 });
    }

    const url = new URL(req.url);
    const providerName = url.pathname.split('/').pop();

    if (!providerName) {
      return NextResponse.json({ error: 'Provider name required' }, { status: 400 });
    }

    const body = await req.json();

    // Atualizar enabled
    if (typeof body.enabled === 'boolean') {
      aiRouter.setProviderEnabled(providerName, body.enabled);
    }

    // Atualizar priority
    if (typeof body.priority === 'number') {
      aiRouter.setProviderPriority(providerName, body.priority);
    }

    // Atualizar tags
    if (Array.isArray(body.tags)) {
      providerRegistry.addTags(providerName, body.tags);
    }

    const metadata = providerRegistry.getMetadata(providerName);

    return NextResponse.json({
      success: true,
      provider: providerName,
      metadata,
    });
  } catch (err: any) {
    console.error('[API] /api/ai/providers PATCH error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
