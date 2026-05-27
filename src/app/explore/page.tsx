import Link from 'next/link';
import { listPublicProjects } from '@/modules/projects';
import { getSessionUser } from '@/modules/auth';
import { ArrowRight, Globe, Sparkles, Search } from 'lucide-react';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function ExplorePage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  const q = (searchParams?.q || '').trim();
  const [projects, user] = await Promise.all([
    listPublicProjects(60, q),
    getSessionUser(),
  ]);

  return (
    <main className="relative min-h-screen bg-flow-bg px-6 py-14 text-white">
      <div className="aurora" />
      <div className="relative z-10 mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <Link href="/" className="text-xs text-white/50 hover:text-white">← Início</Link>
            <h1 className="mt-2 flex items-center gap-3 text-4xl font-bold">
              <Globe className="h-8 w-8 text-flow-pink" />
              <span>Explorar <span className="gradient-text">comunidade</span></span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/60">
              Descubra apps publicados pela comunidade. Forke qualquer um e personalize.
            </p>
          </div>
          <form action="/explore" className="flex shrink-0 items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Buscar apps..."
                className="w-64 rounded-full border border-white/10 bg-white/5 py-2 pl-9 pr-4 text-sm outline-none placeholder:text-white/40 focus:border-flow-pink"
              />
            </div>
            {user ? (
              <Link href="/dashboard" className="text-xs text-white/60 hover:text-white">Meus projetos →</Link>
            ) : (
              <Link href="/signup" className="btn-primary !px-4 !py-2 text-xs">Criar grátis <ArrowRight className="h-3 w-3" /></Link>
            )}
          </form>
        </header>

        {projects.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 px-8 py-16 text-center text-white/60">
            <Sparkles className="h-8 w-8 text-flow-pink" />
            {q ? (
              <>
                <p className="text-base">Nada encontrado para “{q}”.</p>
                <Link href="/explore" className="text-sm text-flow-pink hover:underline">Limpar busca</Link>
              </>
            ) : (
              <>
                <p className="text-base">Ainda não há apps públicos.</p>
                <Link href={user ? '/app' : '/signup'} className="text-sm text-flow-pink hover:underline">
                  Seja o primeiro a publicar →
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/share/${p.slug}`}
                className="card group flex flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-white/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-flow-pink to-flow-purple">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-white/40">
                    {new Date(p.updated_at).toLocaleDateString('pt-BR')}
                  </span>
                </div>
                <h3 className="line-clamp-1 text-lg font-semibold">{p.name}</h3>
                <p className="line-clamp-2 min-h-[2.5rem] text-sm text-white/60">
                  {p.description || 'App criado com Flow 182'}
                </p>
                <div className="mt-auto flex items-center justify-between text-xs text-white/50">
                  <span>por {p.author || 'anônimo'}</span>
                  <span className="flex items-center gap-1 text-flow-pink opacity-0 transition group-hover:opacity-100">
                    Ver app <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-12 text-center text-xs text-white/40">
          {projects.length > 0 && <>Mostrando {projects.length} apps · </>}
          <Link href="/templates" className="text-flow-pink hover:underline">Ver templates →</Link>
        </div>
      </div>
    </main>
  );
}
