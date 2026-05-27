import { NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getGitHubIntegration, deleteGitHubIntegration } from '@/modules/integrations/github';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const row = await getGitHubIntegration(user.id);
  if (!row) return NextResponse.json({ connected: false });
  return NextResponse.json({
    connected: true,
    login: row.external_login,
    scopes: row.scopes,
    connected_at: row.created_at,
    metadata: row.metadata,
  });
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  await deleteGitHubIntegration(user.id);
  return NextResponse.json({ ok: true });
}
