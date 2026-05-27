import Link from 'next/link';
import { ArrowLeft, Check, Sparkles } from 'lucide-react';
import { PLANS } from '@/modules/marketing';
import { getSessionUser } from '@/modules/auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const metadata = {
  title: 'Planos · Flow 182',
  description: 'Escolha o plano ideal para criar apps com IA.',
};

export default async function PricingPage() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen bg-flow-bg text-white">
      <div className="aurora pointer-events-none fixed inset-0 -z-10 opacity-50" />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-flow-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href={user ? '/dashboard' : '/'} className="flex items-center gap-2 text-sm text-white/70 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Link>
          {user ? (
            <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs">
              Plano atual: <strong className="text-white">{user.plan?.toUpperCase() || 'FREE'}</strong> · {user.credits} cr.
            </span>
          ) : (
            <Link href="/signin" className="text-sm text-white/70 hover:text-white">Entrar</Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="mb-4 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
            <Sparkles className="h-3 w-3" /> Planos simples
          </span>
          <h1 className="text-4xl font-bold sm:text-5xl">
            Construa <span className="gradient-text">sem limites</span>
          </h1>
          <p className="mt-4 text-base text-white/60">
            Comece grátis, faça upgrade quando precisar. Cancele quando quiser.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = user?.plan === plan.id;
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-3xl border p-7 ${
                  plan.popular
                    ? 'border-flow-pink/50 bg-gradient-to-b from-flow-pink/10 to-transparent shadow-[0_0_60px_-15px_rgba(255,61,127,0.5)]'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-flow-pink to-flow-orange px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
                    Mais popular
                  </span>
                )}
                <div className="mb-1 text-sm text-white/60">{plan.tagline}</div>
                <h2 className="mb-2 text-2xl font-bold">{plan.name}</h2>
                <div className="mb-1 flex items-baseline gap-1">
                  <span className="text-4xl font-bold">
                    {plan.price === 0 ? 'R$ 0' : `R$ ${plan.price}`}
                  </span>
                  <span className="text-xs text-white/50">/mês</span>
                </div>
                <div className="mb-5 text-xs text-white/40">{plan.credits} créditos / mês</div>
                <ul className="mb-7 space-y-2 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-flow-pink" />
                      <span className="text-white/80">{f}</span>
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <button
                    disabled
                    className="w-full rounded-full border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white/60"
                  >
                    Plano atual
                  </button>
                ) : (
                  <Link
                    href={
                      plan.id === 'free'
                        ? user
                          ? '/dashboard'
                          : '/signup'
                        : user
                          ? `/api/billing/checkout?plan=${plan.id}`
                          : `/signup?plan=${plan.id}&checkout=1`
                    }
                    className={`w-full rounded-full py-2.5 text-center text-sm font-semibold transition ${
                      plan.popular
                        ? 'bg-gradient-to-r from-flow-pink to-flow-orange hover:opacity-90'
                        : 'border border-white/15 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    {plan.cta}
                  </Link>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-14 text-center text-xs text-white/40">
          Pagamentos via Stripe · Cancele a qualquer momento · Suporte em português
        </p>
      </main>
    </div>
  );
}
