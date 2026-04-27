import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { getGitHubIntegration } from '@/modules/integrations/github';
import IntegrationsClient from './IntegrationsClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function IntegrationsPage({
  searchParams,
}: {
  searchParams: { connected?: string; error?: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect('/signin');

  const github = await getGitHubIntegration(user.id);

  return (
    <IntegrationsClient
      github={
        github
          ? {
              login: github.external_login,
              scopes: github.scopes,
              connected_at: String(github.created_at),
              avatar_url:
                (github.metadata as any)?.avatar_url || null,
            }
          : null
      }
      flash={{
        connected: searchParams.connected || null,
        error: searchParams.error || null,
      }}
    />
  );
}
