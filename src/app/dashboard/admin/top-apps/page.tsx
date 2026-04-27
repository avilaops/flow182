import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';
import { getTopAppsByViews } from '@/modules/analytics';
import { ArrowLeft, Eye, Globe, Lock, Archive, ExternalLink } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const RANGES = [7, 30, 90] as const;
type Range = (typeof RANGES)[number];

function parseRange(raw: string | undefined): Range {
  const n = Number(raw);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 30;
}

export default async function TopAppsPage({
  searchParams,
}: {
  searchParams?: { range?: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect('/signin?next=/dashboard/admin/top-apps');
  if (!isAdmin(user)) notFound();

  const range = parseRange(searchParams?.range);
  const apps = await getTopAppsByViews(range, 50);
  const totalViews = apps.reduce((s, a) => s + a.views, 0);

  return (
    <div className="min-h-screen bg-flow-dark text-white">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Link
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm text-white/50 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao dashboard
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Top apps</h1>
            <p className="mt-1 text-sm text-white/60">
              {apps.length} app{apps.length === 1 ? '' : 's'} com views nos últimos {range} dias.
              {' '}Total: <span className="text-white">{totalViews}</span> views.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-white/10 bg-white/5 p-1 text-xs">
            {RANGES.map((r) => (
              <Link
                key={r}
                href={`/dashboard/admin/top-apps?range=${r}`}
                className={`rounded-full px-3 py-1 transition ${
                  r === range ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white'
                }`}
              >
                {r}d
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
          {apps.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-white/40">
              Nenhum app com views nos últimos {range} dias.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wide text-white/40">
                <tr>
                  <th className="px-4 py-3 text-left">#</th>
                  <th className="px-4 py-3 text-left">App</th>
                  <th className="px-4 py-3 text-left">Owner</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Views</th>
                  <th className="px-4 py-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {apps.map((a, i) => (
                  <tr key={a.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-white/40">{i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">{a.name}</div>
                      <div className="text-xs text-white/40">/{a.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-white/70">
                      {a.owner_name || a.owner_email}
                      <div className="text-xs text-white/40">{a.owner_email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        {a.is_public ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                            <Globe className="h-3 w-3" /> Público
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-white/60">
                            <Lock className="h-3 w-3" /> Privado
                          </span>
                        )}
                        {a.archived_at && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-300">
                            <Archive className="h-3 w-3" /> Arquivado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 font-mono text-white">
                        <Eye className="h-3.5 w-3.5 text-white/40" />
                        {a.views}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {a.is_public ? (
                        <Link
                          href={`/share/${a.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-cf-orange hover:underline"
                        >
                          abrir <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-white/30">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className="mt-4 text-xs text-white/30">
          Self-views do dono não são contabilizadas. Fonte: analytics_events.share_view.
        </p>
      </div>
    </div>
  );
}
