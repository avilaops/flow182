'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, TrendingUp, Users, Zap, AlertCircle, DollarSign, Activity } from 'lucide-react';
import type { FunnelMetrics } from '@/modules/analytics/funnel';

const RANGES = [7, 30, 90];

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export default function FunnelClient({
  metrics, userEmail,
}: { metrics: FunnelMetrics; userEmail: string }) {
  const [activeTab, setActiveTab] = useState<'funnel' | 'events' | 'daily'>('funnel');

  const conversionToActivation = metrics.signups > 0
    ? metrics.activatedUsers / metrics.signups : 0;
  const conversionToPaid = metrics.signups > 0
    ? metrics.plansUpgraded / metrics.signups : 0;

  const maxDaily = Math.max(1, ...metrics.daily.map((d) => Math.max(d.signups, d.builds)));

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
            <span className="text-sm text-white">Funil</span>
            <Link href="/dashboard/admin/users" className="text-sm text-white/60 hover:text-white">
              Usuários
            </Link>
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
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Funil & métricas</h1>
            <p className="text-sm text-white/60">Últimos {metrics.rangeDays} dias</p>
          </div>
          <div className="flex gap-2">
            {RANGES.map((d) => (
              <Link
                key={d}
                href={`/dashboard/admin/funnel?range=${d}`}
                className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                  d === metrics.rangeDays
                    ? 'border-flow-pink bg-flow-pink/10 text-flow-pink'
                    : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                }`}
              >
                {d}d
              </Link>
            ))}
          </div>
        </div>

        {/* North-star + funnel */}
        <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KPI icon={<Users className="h-5 w-5" />} label="Signups" value={metrics.signups} />
          <KPI
            icon={<Activity className="h-5 w-5" />}
            label="Ativados (1+ build)"
            value={metrics.activatedUsers}
            sub={`${pct(conversionToActivation)} dos signups`}
          />
          <KPI
            icon={<Zap className="h-5 w-5" />}
            label="Builds OK"
            value={metrics.buildsCompleted}
            sub={`${pct(metrics.buildSuccessRate)} sucesso`}
          />
          <KPI
            icon={<DollarSign className="h-5 w-5" />}
            label="Upgrades pagos"
            value={metrics.plansUpgraded}
            sub={`${pct(conversionToPaid)} dos signups`}
          />
        </section>

        {/* Funnel bars */}
        <section className="card mb-8 p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold">
            <TrendingUp className="h-4 w-4" /> Funil de conversão
          </h2>
          <FunnelBar label="Signups" value={metrics.signups} max={metrics.signups} color="bg-flow-pink" />
          <FunnelBar label="Builds iniciados" value={metrics.buildsStarted} max={metrics.signups} color="bg-flow-orange" />
          <FunnelBar label="Builds concluídos" value={metrics.buildsCompleted} max={metrics.signups} color="bg-flow-purple" />
          <FunnelBar label="Checkouts iniciados" value={metrics.checkoutsStarted} max={metrics.signups} color="bg-cyan-500" />
          <FunnelBar label="Planos pagos" value={metrics.plansUpgraded} max={metrics.signups} color="bg-emerald-500" />
        </section>

        {/* Health / risk */}
        <section className="mb-8 grid gap-4 md:grid-cols-3">
          <RiskCard
            label="Builds falhos"
            value={metrics.buildsFailed}
            ok={metrics.buildSuccessRate >= 0.9}
          />
          <RiskCard
            label="Rate-limited"
            value={metrics.buildsRateLimited}
            ok={metrics.buildsRateLimited < metrics.buildsStarted * 0.05}
          />
          <RiskCard
            label="Pagamentos falhos"
            value={metrics.paymentsFailed}
            ok={metrics.paymentsFailed === 0}
          />
        </section>

        {/* Tabs */}
        <section>
          <div className="mb-4 flex gap-2 border-b border-white/10">
            {(['funnel', 'events', 'daily'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`px-4 py-2 text-sm capitalize transition ${
                  activeTab === t
                    ? 'border-b-2 border-flow-pink text-white'
                    : 'text-white/50 hover:text-white'
                }`}
              >
                {t === 'funnel' ? 'Cohorts' : t === 'events' ? 'Todos eventos' : 'Por dia'}
              </button>
            ))}
          </div>

          {activeTab === 'funnel' && (
            <div className="card p-6">
              <h3 className="mb-3 text-sm font-semibold">Usuários por plano (total)</h3>
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-white/40">
                  <tr><th className="pb-2">Plano</th><th className="pb-2 text-right">Usuários</th></tr>
                </thead>
                <tbody>
                  {metrics.cohortsByPlan.map((c) => (
                    <tr key={c.plan} className="border-t border-white/5">
                      <td className="py-2 capitalize">{c.plan}</td>
                      <td className="py-2 text-right font-mono">{c.users}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="card p-6">
              <h3 className="mb-3 text-sm font-semibold">Contagem por evento ({metrics.rangeDays}d)</h3>
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-white/40">
                  <tr><th className="pb-2">Evento</th><th className="pb-2 text-right">Contagem</th></tr>
                </thead>
                <tbody>
                  {metrics.byEvent.length === 0 && (
                    <tr><td colSpan={2} className="py-4 text-center text-white/40">
                      Nenhum evento ainda. Comece a usar o app.
                    </td></tr>
                  )}
                  {metrics.byEvent.map((e) => (
                    <tr key={e.name} className="border-t border-white/5">
                      <td className="py-2 font-mono text-xs">{e.name}</td>
                      <td className="py-2 text-right font-mono">{e.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'daily' && (
            <div className="card p-6">
              <h3 className="mb-3 text-sm font-semibold">Atividade diária</h3>
              {metrics.daily.length === 0 ? (
                <p className="py-4 text-center text-sm text-white/40">Sem dados ainda.</p>
              ) : (
                <div className="space-y-2">
                  {metrics.daily.map((d) => (
                    <div key={d.day} className="flex items-center gap-3 text-xs">
                      <span className="w-24 font-mono text-white/50">{d.day}</span>
                      <div className="flex flex-1 gap-1">
                        <div
                          className="h-5 rounded bg-flow-pink/60"
                          style={{ width: `${(d.signups / maxDaily) * 100}%` }}
                          title={`${d.signups} signups`}
                        />
                        <div
                          className="h-5 rounded bg-flow-orange/60"
                          style={{ width: `${(d.builds / maxDaily) * 100}%` }}
                          title={`${d.builds} builds`}
                        />
                      </div>
                      <span className="w-20 text-right font-mono">
                        {d.signups}s · {d.builds}b
                      </span>
                    </div>
                  ))}
                  <p className="mt-3 text-xs text-white/40">
                    <span className="inline-block h-2 w-2 rounded bg-flow-pink/60" /> signups ·{' '}
                    <span className="inline-block h-2 w-2 rounded bg-flow-orange/60" /> builds
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Slow builds */}
        {metrics.topSlowBuilds.length > 0 && (
          <section className="card mt-6 p-6">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <AlertCircle className="h-4 w-4 text-amber-400" /> Builds mais lentos (top 10)
            </h3>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-white/40">
                <tr>
                  <th className="pb-2">User</th>
                  <th className="pb-2 text-right">Latência</th>
                  <th className="pb-2 text-right">Quando</th>
                </tr>
              </thead>
              <tbody>
                {metrics.topSlowBuilds.map((b, i) => (
                  <tr key={i} className="border-t border-white/5">
                    <td className="py-2 font-mono text-xs">#{b.user_id}</td>
                    <td className="py-2 text-right font-mono">{(b.latency_ms / 1000).toFixed(1)}s</td>
                    <td className="py-2 text-right text-xs text-white/50">
                      {new Date(b.occurred_at).toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}

function KPI({
  icon, label, value, sub,
}: { icon: React.ReactNode; label: string; value: number; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center gap-2 text-white/50">
        {icon}
        <span className="text-xs uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value.toLocaleString('pt-BR')}</p>
      {sub && <p className="mt-1 text-xs text-white/40">{sub}</p>}
    </div>
  );
}

function FunnelBar({
  label, value, max, color,
}: { label: string; value: number; max: number; color: string }) {
  const pctW = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="text-white/80">{label}</span>
        <span className="font-mono text-white/60">
          {value.toLocaleString('pt-BR')}
          {max > 0 && value !== max && <span className="ml-2 text-xs text-white/40">{Math.round(pctW)}%</span>}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/5">
        <div className={`h-full ${color}`} style={{ width: `${pctW}%` }} />
      </div>
    </div>
  );
}

function RiskCard({ label, value, ok }: { label: string; value: number; ok: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${
      ok ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-amber-500/30 bg-amber-500/10'
    }`}>
      <p className="text-xs uppercase tracking-wide text-white/50">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>
        {value.toLocaleString('pt-BR')}
      </p>
      <p className="text-xs text-white/40">{ok ? 'Saudável' : 'Atenção'}</p>
    </div>
  );
}
