import { notFound } from 'next/navigation';
import { getPublicProjectBySlug, getProjectAuthor } from '@/modules/projects';
import { getSessionUser } from '@/modules/auth';
import { trackEvent } from '@/modules/analytics';
import ShareActions from './ShareActions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function SharePage({ params }: { params: { slug: string } }) {
  const data = await getPublicProjectBySlug(params.slug);
  if (!data || !data.html) notFound();
  const [author, viewer] = await Promise.all([
    getProjectAuthor(data.project.id),
    getSessionUser(),
  ]);

  // Telemetry: count public views, but ignore self-views from the owner
  // to keep the dashboard signal honest.
  if (!viewer || viewer.id !== data.project.user_id) {
    trackEvent('share_view', {
      userId: viewer?.id ?? null,
      props: { projectId: data.project.id, slug: data.project.slug },
    });
  }

  return (
    <div className="flex h-screen flex-col bg-flow-bg">
      <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-flow-bg/80 px-4 py-2.5 text-xs text-white/70 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <Logo size={20} />
          <div className="min-w-0">
            <div className="truncate font-semibold text-white">{data.project.name}</div>
            <div className="truncate text-[10px] text-white/40">
              por {author?.name || 'anônimo'} ·
              criado em {new Date(data.project.created_at).toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>
        <ShareActions slug={data.project.slug} signedIn={!!viewer} />
      </header>

      <iframe
        title={data.project.name}
        srcDoc={data.html}
        className="flex-1 w-full bg-white"
        sandbox="allow-scripts allow-forms"
      />

      <a
        href="/"
        className="block border-t border-white/10 bg-flow-bg px-4 py-2 text-center text-xs text-white/60 hover:text-white"
      >
        ✨ Feito com <span className="font-bold text-white">Flow 182</span>
      </a>
    </div>
  );
}

function Logo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="lgs" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0%" stopColor="#FF3D7F" />
          <stop offset="50%" stopColor="#FF7847" />
          <stop offset="100%" stopColor="#7B5CFF" />
        </linearGradient>
      </defs>
      <path d="M16 2c2 6 6 10 12 12-6 2-10 6-12 12-2-6-6-10-12-12 6-2 10-6 12-12z" fill="url(#lgs)" />
    </svg>
  );
}

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const data = await getPublicProjectBySlug(params.slug);
  if (!data) return { title: 'Flow 182' };
  return {
    title: `${data.project.name} · Flow 182`,
    description: data.project.description || 'App criado com Flow 182',
  };
}
