'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowLeft, CreditCard, Zap, Calendar, AlertTriangle, ExternalLink, Loader2, Check,
} from 'lucide-react';
import type { SessionUser } from '@/modules/auth';
import type { UsageSnapshot } from '@/modules/billing/usage';

const PLAN_NAMES: Record<string, string> = {
  free: 'Free',
  pro: 'Pro',
  business: 'Business',
};
const PLAN_PRICES: Record<string, string> = {
  free: 'R$ 0',
  pro: 'R$ 29/mês',
  business: 'R$ 99/mês',
};

function fmtDate(s: string | null): string {
  if (!s) return '—';
  try {
    return new Date(s).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch { return '—'; }
}

export default function BillingClient({
  user, usage,
}: { user: SessionUser; usage: UsageSnapshot }) {
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);

  const openPortal = async () => {
    setLoadingPortal(true);
    try {
      const r = await fetch('/api/billing/portal', { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (j.url) {
        window.location.href = j.url;
      } else {
        alert(j.error === 'no_customer'
          ? 'Você ainda não tem assinatura. Faça upgrade primeiro.'
          : 'Falha ao abrir o portal de cobrança.');
        setLoadingPortal(false);
      }
    } catch {
      alert('Falha de rede.');
      setLoadingPortal(false);
    }
  };

  const upgrade = (plan: 'pro' | 'business') => {
    setLoadingPlan(plan);
    window.location.href = `/api/billing/checkout?plan=${plan}`;
  };

  const onTrial = usage.planStatus === 'trialing' && usage.trialEndsAt;
  const pastDue = usage.planStatus === 'past_due';
  const canceled = usage.planStatus === 'canceled';

  const barColor =
    usage.percentUsed >= 90 ? 'bg-red-500'
    : usage.percentUsed >= 80 ? 'bg-amber-500'
    : 'bg-flow-pink';

  return (
    <div className="min-h-screen bg-flow-bg text-white">
      <div className="aurora pointer-events-none fixed inset-0 -z-10 opacity-50" />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-flow-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/dashboard" className="flex items-center gap-2 text-sm text-white/60 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Voltar ao dashboard
          </Link>
          <span className="text-sm text-white/50">{user.email}</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="mb-2 text-3xl font-bold">Cobrança & uso</h1>
        <p className="mb-8 text-sm text-white/60">
          Gerencie seu plano, créditos e métodos de pagamento.
        </p>

        {pastDue && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
            <AlertTriangle className="h-5 w-5 flex-shrink-0 text-red-400" />
            <div>
              <p className="font-medium text-red-300">Pagamento pendente</p>
              <p className="text-sm text-red-300/80">
                Não conseguimos processar o último pagamento. Atualize seu cartão para manter o acesso.
              </p>
            </div>
          </div>
        )}

        {onTrial && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-flow-pink/30 bg-flow-pink/10 p-4">
            <Calendar className="h-5 w-5 flex-shrink-0 text-flow-pink" />
            <div>
              <p className="font-medium">Período de teste ativo</p>
              <p className="text-sm text-white/70">
                Seu trial termina em <strong>{fmtDate(usage.trialEndsAt)}</strong>. Você não será cobrado antes.
              </p>
            </div>
          </div>
        )}

        {/* Current plan */}
        <section className="card mb-6 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wide text-white/40">Plano atual</p>
              <h2 className="text-2xl font-bold">{PLAN_NAMES[usage.plan] || usage.plan}</h2>
              <p className="text-sm text-white/60">{PLAN_PRICES[usage.plan]}</p>
            </div>
            <CreditCard className="h-8 w-8 text-flow-orange" />
          </div>

          {usage.renewsAt && !canceled && (
            <p className="text-xs text-white/50">
              {usage.plan === 'free'
                ? 'Plano gratuito permanente'
                : `Renova em ${fmtDate(usage.renewsAt)}`}
            </p>
          )}

          {usage.plan !== 'free' && (
            <button
              onClick={openPortal}
              disabled={loadingPortal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50"
            >
              {loadingPortal ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
              Gerenciar pagamento, faturas e cancelamento
            </button>
          )}
        </section>

        {/* Usage */}
        <section className="card mb-6 p-6">
          <div className="mb-3 flex items-center gap-2">
            <Zap className="h-5 w-5 text-flow-orange" />
            <h3 className="font-semibold">Mensagens IA usadas</h3>
          </div>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold">
              {usage.creditsUsed.toLocaleString('pt-BR')}
              <span className="text-lg font-normal text-white/40"> / {usage.creditsTotal.toLocaleString('pt-BR')}</span>
            </span>
            <span className="text-sm text-white/60">{usage.percentUsed}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-all ${barColor}`}
              style={{ width: `${usage.percentUsed}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-white/50">
            {usage.creditsRemaining > 0
              ? `${usage.creditsRemaining} mensagens restantes neste ciclo`
              : 'Créditos esgotados — faça upgrade para continuar'}
            {' · '}
            {usage.buildsLast30d} builds completados nos últimos 30 dias
          </p>

          {(usage.nearLimit || usage.exhausted) && usage.plan !== 'business' && (
            <div className={`mt-4 rounded-lg border p-3 text-sm ${
              usage.exhausted
                ? 'border-red-500/30 bg-red-500/10 text-red-200'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
            }`}>
              {usage.exhausted
                ? 'Você atingiu o limite. Faça upgrade para gerar mais apps este mês.'
                : `Você está usando ${usage.percentUsed}% dos créditos. Considere fazer upgrade.`}
            </div>
          )}
        </section>

        {/* Upgrade options */}
        {usage.plan !== 'business' && (
          <section className="card p-6">
            <h3 className="mb-4 font-semibold">
              {usage.plan === 'free' ? 'Faça upgrade' : 'Mudar de plano'}
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              {usage.plan === 'free' && (
                <PlanCard
                  name="Pro"
                  price="R$ 29"
                  blurb="Para builders sérios"
                  features={['1.000 mensagens IA/mês', 'Projetos ilimitados', 'Domínio próprio', 'Integrações nativas']}
                  cta="Assinar Pro"
                  loading={loadingPlan === 'pro'}
                  onClick={() => upgrade('pro')}
                  featured
                />
              )}
              <PlanCard
                name="Business"
                price="R$ 99"
                blurb="Times que entregam rápido"
                features={['5.000 mensagens IA/mês', 'Tudo do Pro', 'SSO + auditoria', 'SLA 99.9%']}
                cta={usage.plan === 'pro' ? 'Mudar para Business' : 'Assinar Business'}
                loading={loadingPlan === 'business'}
                onClick={() => upgrade('business')}
              />
            </div>
            <p className="mt-4 text-xs text-white/40">
              7 dias grátis · cancele quando quiser · cobrança em BRL via Stripe.
            </p>
          </section>
        )}

        {usage.plan === 'business' && (
          <section className="card p-6 text-center">
            <p className="text-white/70">Você está no plano <strong>Business</strong>. Precisa de algo customizado?</p>
            <Link href="/contact" className="mt-2 inline-block text-flow-pink hover:underline">
              Falar com nosso time →
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}

function PlanCard({
  name, price, blurb, features, cta, loading, onClick, featured,
}: {
  name: string; price: string; blurb: string;
  features: string[]; cta: string; loading: boolean;
  onClick: () => void; featured?: boolean;
}) {
  return (
    <div className={`rounded-xl border p-5 ${
      featured ? 'border-flow-pink/40 bg-flow-pink/5' : 'border-white/10 bg-white/5'
    }`}>
      <div className="mb-1 flex items-baseline justify-between">
        <h4 className="text-lg font-bold">{name}</h4>
        <span className="text-xl font-bold">{price}<span className="text-sm font-normal text-white/40">/mês</span></span>
      </div>
      <p className="mb-3 text-xs text-white/50">{blurb}</p>
      <ul className="mb-4 space-y-1.5 text-sm text-white/80">
        {features.map((f) => (
          <li key={f} className="flex gap-2">
            <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-flow-pink" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <button
        onClick={onClick}
        disabled={loading}
        className={`w-full rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 ${
          featured
            ? 'bg-flow-pink text-white hover:bg-flow-pink/90'
            : 'border border-white/15 bg-white/5 text-white hover:bg-white/10'
        }`}
      >
        {loading ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : cta}
      </button>
    </div>
  );
}
