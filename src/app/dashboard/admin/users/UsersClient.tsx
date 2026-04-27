'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ArrowLeft, Search, Users, CreditCard, TrendingUp, Crown } from 'lucide-react';
import type { AdminUsersResult } from '@/modules/admin/users';

const PLANS = ['all', 'free', 'pro', 'business'] as const;

function planBadge(plan: string, status: string | null): string {
  if (plan === 'business') return 'border-amber-400/30 bg-amber-400/10 text-amber-300';
  if (plan === 'pro') return 'border-flow-pink/30 bg-flow-pink/10 text-flow-pink';
  if (status === 'past_due') return 'border-red-400/30 bg-red-400/10 text-red-300';
  return 'border-white/10 bg-white/5 text-white/70';
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: '2-digit',
    });
  } catch {
    return '—';
  }
}

export default function UsersClient({
  data, userEmail, initialSearch, initialPlan,
}: {
  data: AdminUsersResult;
  userEmail: string;
  initialSearch: string;
  initialPlan: string;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [search, setSearch] = useState(initialSearch);
  const [isPending, startTransition] = useTransition();

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  function pushParams(next: Record<string, string | undefined>) {
    const params = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === undefined || v === '') params.delete(k);
      else params.set(k, v);
    }
    startTransition(() => router.push(`/dashboard/admin/users?${params.toString()}`));
  }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    pushParams({ q: search.trim() || undefined, page: undefined });
  }

  return (
    <div className="min-h-screen bg-flow-bg text-white">
      <div className="aurora pointer-events-none fixed inset-0 -z-10 opacity-50" />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-flow-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="flex items-center gap-2 text-sm text-white/60 hover:text-white">
              <ArrowLeft className="h-4 w-4" /> Dashboard
            </Link>
            <span className="text-white/20">·</span>
            <Link href="/dashboard/admin/funnel" className="text-sm text-white/60 hover:text-white">
              Funil
            </Link>
            <span className="text-white">Usuários</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-flow-pink/20 px-2 py-0.5 text-xs font-medium text-flow-pink">
              Admin
            </span>
            <span className="text-sm text-white/50">{userEmail}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Usuários</h1>
          <p className="text-sm text-white/60">{data.totals.users} contas no total</p>
        </div>

        {/* KPIs */}
        <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KPI icon={<Users className="h-5 w-5" />} label="Total" value={data.totals.users} />
          <KPI icon={<CreditCard className="h-5 w-5" />} label="Pagantes ativos" value={data.totals.paying} accent="text-emerald-300" />
          <KPI icon={<TrendingUp className="h-5 w-5" />} label="Pro" value={data.totals.pro} accent="text-flow-pink" />
          <KPI icon={<Crown className="h-5 w-5" />} label="Business" value={data.totals.business} accent="text-amber-300" />
        </section>

        {/* Filters */}
        <section className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <form onSubmit={onSearchSubmit} className="flex flex-1 items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por email ou nome…"
                className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm placeholder:text-white/40 focus:border-flow-pink focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm hover:bg-white/10"
              disabled={isPending}
            >
              Buscar
            </button>
          </form>
          <div className="flex gap-1">
            {PLANS.map((p) => (
              <button
                key={p}
                onClick={() => pushParams({ plan: p === 'all' ? undefined : p, page: undefined })}
                className={`rounded-md border px-2.5 py-1 text-xs capitalize transition ${
                  (initialPlan || 'all') === p
                    ? 'border-flow-pink bg-flow-pink/10 text-flow-pink'
                    : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </section>

        {/* Table */}
        <section className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-left text-xs uppercase text-white/40">
                <tr>
                  <th className="px-4 py-3">Usuário</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3 text-right">Créditos</th>
                  <th className="px-4 py-3 text-right">Apps</th>
                  <th className="px-4 py-3">Stripe</th>
                  <th className="px-4 py-3 text-right">Cadastro</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm text-white/40">
                      Nenhum usuário encontrado.
                    </td>
                  </tr>
                )}
                {data.rows.map((u) => (
                  <tr key={u.id} className="border-t border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3">
                      <div className="font-medium">{u.name || u.email.split('@')[0]}</div>
                      <div className="text-xs text-white/50">{u.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs capitalize ${planBadge(u.plan, u.plan_status)}`}>
                        {u.plan}{u.plan_status && u.plan_status !== 'active' ? ` · ${u.plan_status}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{u.credits}</td>
                    <td className="px-4 py-3 text-right font-mono">{u.project_count}</td>
                    <td className="px-4 py-3">
                      {u.stripe_customer_id ? (
                        <span className="font-mono text-xs text-white/50">
                          {u.stripe_customer_id.slice(0, 14)}…
                        </span>
                      ) : (
                        <span className="text-xs text-white/30">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-white/50">
                      {formatDate(u.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-xs text-white/50">
            <span>
              Mostrando {data.rows.length === 0 ? 0 : (data.page - 1) * data.pageSize + 1}
              –{(data.page - 1) * data.pageSize + data.rows.length} de {data.total}
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => pushParams({ page: String(data.page - 1) })}
                disabled={data.page <= 1 || isPending}
                className="rounded border border-white/10 bg-white/5 px-2 py-1 disabled:opacity-30 hover:bg-white/10"
              >
                ← Anterior
              </button>
              <span className="rounded border border-white/10 bg-white/5 px-2 py-1 font-mono">
                {data.page} / {totalPages}
              </span>
              <button
                onClick={() => pushParams({ page: String(data.page + 1) })}
                disabled={data.page >= totalPages || isPending}
                className="rounded border border-white/10 bg-white/5 px-2 py-1 disabled:opacity-30 hover:bg-white/10"
              >
                Próxima →
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function KPI({
  icon, label, value, accent,
}: { icon: React.ReactNode; label: string; value: number; accent?: string }) {
  return (
    <div className="card flex items-center gap-3 p-4">
      <div className={`flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 ${accent ?? 'text-white/70'}`}>
        {icon}
      </div>
      <div>
        <div className="text-xs uppercase text-white/40">{label}</div>
        <div className="font-mono text-xl">{value}</div>
      </div>
    </div>
  );
}
