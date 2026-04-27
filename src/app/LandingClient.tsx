'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  Sparkles, Eye, Paperclip, Palette, Plug, Rocket, ArrowRight,
  Check, Zap, Menu, X, Github, Twitter,
} from 'lucide-react';
import { PLANS, FEATURES } from '@/modules/marketing';
import type { PublicStats } from '@/modules/marketing/stats';

const ICONS: Record<string, any> = { Sparkles, Eye, Paperclip, Palette, Plug, Rocket };
const nf = new Intl.NumberFormat('pt-BR');

export default function LandingClient({ stats }: { stats: PublicStats }) {
  const [prompt, setPrompt] = useState('');
  const [open, setOpen] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = prompt.trim();
    window.location.href = p
      ? `/signup?prompt=${encodeURIComponent(p)}`
      : '/signup';
  };

  // Honest social-proof: show real counts only if there's meaningful traction.
  // Below threshold, show a "beta" badge instead of fake-looking zeros.
  const hasTraction = stats.builders >= 25;

  return (
    <main className="relative min-h-screen overflow-hidden bg-flow-bg text-white">
      {/* aurora bg */}
      <div className="aurora" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[600px] w-[1200px] -translate-x-1/2 rounded-full bg-flow-aura blur-3xl" />

      {/* NAV */}
      <nav className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-2">
          <Logo />
          <span className="text-lg font-bold tracking-tight">Flow 182</span>
        </Link>
        <div className="hidden items-center gap-8 text-sm text-white/70 md:flex">
          <a href="#features" className="hover:text-white">Recursos</a>
          <a href="#showcase" className="hover:text-white">Showcase</a>
          <Link href="/explore" className="hover:text-white">Explorar</Link>
          <Link href="/templates" className="hover:text-white">Templates</Link>
          <a href="#pricing" className="hover:text-white">Planos</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
        </div>
        <div className="hidden items-center gap-3 md:flex">
          <Link href="/signin" className="text-sm text-white/70 hover:text-white">Entrar</Link>
          <Link href="/signup" className="btn-primary !px-5 !py-2 text-sm">
            Começar grátis <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <button onClick={() => setOpen(!open)} className="md:hidden">
          {open ? <X /> : <Menu />}
        </button>
      </nav>
      {open && (
        <div className="relative z-20 mx-6 mb-4 rounded-2xl border border-white/10 bg-flow-panel p-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            <a href="#features">Recursos</a>
            <a href="#pricing">Planos</a>
            <Link href="/signin">Entrar</Link>
            <Link href="/signup" className="btn-primary !py-2">Começar grátis</Link>
          </div>
        </div>
      )}

      {/* HERO */}
      <section className="relative z-10 mx-auto max-w-5xl px-6 pt-16 pb-24 text-center md:pt-24">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs">
          <span className="rounded-full bg-flow-pink px-2 py-0.5 font-bold">NEW</span>
          <span className="text-white/80">Modelos Llama 3.3 70B agora em early access</span>
          <ArrowRight className="h-3 w-3" />
        </div>
        <h1 className="mb-6 text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
          Construa algo <span className="gradient-text">incrível</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-lg text-white/70 md:text-xl">
          Crie apps e websites conversando com IA. Descreva sua ideia,
          veja o preview ao vivo, publique em segundos.
        </p>

        {/* Prompt input */}
        <form onSubmit={submit} className="mx-auto max-w-2xl">
          <div className="card glow-pink rounded-3xl p-2">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Peça ao Flow para criar um app web..."
              rows={3}
              className="w-full resize-none bg-transparent px-4 py-3 text-base outline-none placeholder:text-white/40"
            />
            <div className="flex items-center justify-between px-2 pb-1 pt-2">
              <div className="flex items-center gap-2 text-xs text-white/50">
                <Paperclip className="h-4 w-4" />
                <span>Anexar (Pro)</span>
              </div>
              <button type="submit" className="btn-primary !px-5 !py-2.5 text-sm">
                Build <Zap className="h-4 w-4" />
              </button>
            </div>
          </div>
        </form>

        {/* Sample prompts */}
        <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs">
          {[
            'Landing page SaaS com pricing',
            'Dashboard de vendas com gráficos',
            'Blog estilo Medium',
            'Calculadora de hipoteca',
            'Portfolio fotógrafo',
          ].map((p) => (
            <button
              key={p}
              onClick={() => setPrompt(p)}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-white/70 hover:bg-white/10"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Social proof — números reais do banco */}
        {hasTraction ? (
          <div className="mt-16 flex flex-wrap items-center justify-center gap-x-12 gap-y-4 text-sm text-white/60">
            <div><span className="font-bold text-white">{nf.format(stats.builders)}</span> builders</div>
            <div><span className="font-bold text-white">{nf.format(stats.apps)}</span> apps criados</div>
            {stats.publicApps > 0 && (
              <div><span className="font-bold text-white">{nf.format(stats.publicApps)}</span> apps públicos</div>
            )}
          </div>
        ) : (
          <div className="mt-16 flex flex-wrap items-center justify-center gap-3 text-sm text-white/60">
            <span className="rounded-full border border-flow-pink/30 bg-flow-pink/10 px-3 py-1 text-flow-pink">
              Beta aberta
            </span>
            <span>Builder de aplicações com IA — código aberto, deploy em 1 clique</span>
          </div>
        )}
      </section>

      {/* FEATURES */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl px-6 py-24">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-4xl font-bold md:text-5xl">
            Tudo que você precisa para <span className="gradient-text">enviar mais rápido</span>
          </h2>
          <p className="mx-auto max-w-2xl text-white/60">
            Da ideia ao deploy em minutos. Flow 182 é o único builder que conversa, constrói e publica.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = ICONS[f.icon];
            return (
              <div key={f.title} className="card group p-6 transition hover:border-flow-pink/40 hover:bg-white/[0.04]">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-flow-pink/20 to-flow-purple/20">
                  <Icon className="h-5 w-5 text-flow-pink" />
                </div>
                <h3 className="mb-2 text-lg font-semibold">{f.title}</h3>
                <p className="text-sm text-white/60">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* SHOWCASE */}
      <section id="showcase" className="relative z-10 mx-auto max-w-7xl px-6 py-24">
        <div className="mb-12 text-center">
          <h2 className="mb-4 text-4xl font-bold md:text-5xl">
            Construído ao vivo com Flow 182
          </h2>
          <p className="text-white/60">Apps reais criados por nossa comunidade em uma única conversa.</p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            { title: 'CRM Imobiliária', tag: 'B2B SaaS', color: 'from-flow-pink to-flow-orange' },
            { title: 'Marketplace de Cursos', tag: 'EdTech', color: 'from-flow-purple to-flow-blue' },
            { title: 'App de Delivery Pet', tag: 'Marketplace', color: 'from-flow-orange to-flow-pink' },
          ].map((s) => (
            <div key={s.title} className="card overflow-hidden">
              <div className={`h-48 bg-gradient-to-br ${s.color}`} />
              <div className="p-5">
                <span className="text-xs text-white/50">{s.tag}</span>
                <h3 className="mt-1 font-semibold">{s.title}</h3>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link href="/explore" className="btn-ghost text-sm">
            Ver showcase completo <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="relative z-10 mx-auto max-w-7xl px-6 py-24">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-4xl font-bold md:text-5xl">
            Preço simples. <span className="gradient-text">Resultado absurdo.</span>
          </h2>
          <p className="text-white/60">Comece grátis. Atualize quando precisar de mais poder.</p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`card relative p-8 ${plan.popular ? 'border-flow-pink/50 glow-pink' : ''}`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-flow-pink to-flow-orange px-3 py-1 text-xs font-bold">
                  MAIS POPULAR
                </div>
              )}
              <h3 className="mb-1 text-2xl font-bold">{plan.name}</h3>
              <p className="mb-6 text-sm text-white/60">{plan.tagline}</p>
              <div className="mb-6 flex items-end gap-1">
                <span className="text-5xl font-bold">${plan.price}</span>
                <span className="mb-1 text-white/50">/mês</span>
              </div>
              <Link
                href={plan.id === 'business' ? '/contact' : '/signup'}
                className={plan.popular ? 'btn-primary w-full' : 'btn-ghost w-full'}
              >
                {plan.cta}
              </Link>
              <ul className="mt-6 space-y-3 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-flow-pink" />
                    <span className="text-white/80">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative z-10 mx-auto max-w-3xl px-6 py-24">
        <h2 className="mb-12 text-center text-4xl font-bold md:text-5xl">Perguntas frequentes</h2>
        <div className="space-y-3">
          {[
            ['O Flow 182 escreve código que eu posso exportar?', 'Sim. Todo projeto pode ser exportado como repositório GitHub ou ZIP, com código limpo Next.js + Tailwind.'],
            ['Preciso saber programar?', 'Não. Descreva sua ideia em português. Para usuários técnicos, há editor avançado.'],
            ['Posso usar domínio próprio?', 'Sim, no plano Pro. Configuramos SSL e CDN automaticamente via Cloudflare.'],
            ['Qual modelo de IA é usado?', 'Llama 3.3 70B via Groq, latência <500ms. O mais rápido do mercado.'],
            ['Posso cancelar quando quiser?', 'Sim, sem fidelidade. Cancele em 1 clique.'],
          ].map(([q, a]) => (
            <details key={q} className="card group p-5">
              <summary className="cursor-pointer list-none font-semibold">
                <div className="flex items-center justify-between">
                  <span>{q}</span>
                  <span className="text-flow-pink group-open:rotate-45 transition">+</span>
                </div>
              </summary>
              <p className="mt-3 text-sm text-white/60">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="relative z-10 mx-auto max-w-4xl px-6 py-24 text-center">
        <div className="card relative overflow-hidden p-12">
          <div className="aurora opacity-60" />
          <div className="relative">
            <h2 className="mb-4 text-4xl font-bold md:text-5xl">
              Sua próxima ideia merece <span className="gradient-text">existir hoje</span>
            </h2>
            <p className="mx-auto mb-8 max-w-xl text-white/70">
              {hasTraction
                ? <>Junte-se a {nf.format(stats.builders)} builders construindo o futuro.</>
                : <>Faça parte da comunidade que está construindo o futuro com IA.</>}
            </p>
            <Link href="/signup" className="btn-primary !px-8 !py-4 text-base">
              Começar grátis agora <ArrowRight className="h-5 w-5" />
            </Link>
            <p className="mt-4 text-xs text-white/40">Sem cartão de crédito. 50 mensagens grátis.</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-white/5 py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 md:flex-row">
          <div className="flex items-center gap-2 text-sm text-white/50">
            <Logo size={20} /> <span>Flow 182 © 2026 — by AvilaOps</span>
          </div>
          <div className="flex items-center gap-4 text-white/50">
            <a href="#" className="hover:text-white"><Twitter className="h-4 w-4" /></a>
            <a href="#" className="hover:text-white"><Github className="h-4 w-4" /></a>
            <Link href="/privacy" className="text-xs hover:text-white">Privacidade</Link>
            <Link href="/terms" className="text-xs hover:text-white">Termos</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0%" stopColor="#FF3D7F" />
          <stop offset="50%" stopColor="#FF7847" />
          <stop offset="100%" stopColor="#7B5CFF" />
        </linearGradient>
      </defs>
      <path
        d="M16 2c2 6 6 10 12 12-6 2-10 6-12 12-2-6-6-10-12-12 6-2 10-6 12-12z"
        fill="url(#g1)"
      />
    </svg>
  );
}
