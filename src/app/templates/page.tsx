import Link from 'next/link';
import { ArrowRight, Sparkles, ShoppingCart, BarChart3, Calendar, Calculator, Mail, Music, Image as ImageIcon, FileText, Globe } from 'lucide-react';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TEMPLATES = [
  {
    icon: 'Sparkles',
    title: 'Landing page SaaS',
    desc: 'Hero gradiente, features, pricing e CTA — pronta para converter.',
    prompt: 'Crie uma landing page moderna para um SaaS de produtividade chamado FlowDesk, com hero gradiente, 6 features, 3 planos de pricing, depoimentos e CTA.',
    tag: 'Marketing',
  },
  {
    icon: 'BarChart3',
    title: 'Dashboard de vendas',
    desc: 'KPIs, gráfico de receita, tabela de pedidos e ranking de produtos.',
    prompt: 'Crie um dashboard escuro de vendas com 4 KPIs no topo, um gráfico de linhas mostrando receita dos últimos 12 meses, uma tabela de últimos 10 pedidos e ranking dos 5 produtos mais vendidos.',
    tag: 'Business',
  },
  {
    icon: 'ShoppingCart',
    title: 'Loja online (catálogo)',
    desc: 'Grade de produtos com filtros, busca e carrinho lateral.',
    prompt: 'Crie uma loja de tênis com grade de 12 produtos, filtros por marca/preço/tamanho na lateral, busca no topo e drawer de carrinho. Use imagens placeholder.',
    tag: 'E-commerce',
  },
  {
    icon: 'Calendar',
    title: 'Agenda / Calendário',
    desc: 'Visualização mensal com eventos coloridos por categoria.',
    prompt: 'Crie um calendário mensal interativo com botões de navegação, eventos coloridos por categoria (trabalho, pessoal, saúde) e modal para criar evento.',
    tag: 'Produtividade',
  },
  {
    icon: 'Calculator',
    title: 'Calculadora de hipoteca',
    desc: 'Inputs de valor, taxa, prazo + gráfico de amortização.',
    prompt: 'Crie uma calculadora de financiamento imobiliário com campos para valor do imóvel, entrada, taxa anual e prazo. Mostre parcela mensal, total pago e gráfico de amortização.',
    tag: 'Finanças',
  },
  {
    icon: 'Mail',
    title: 'Cliente de email',
    desc: 'Layout de 3 colunas: pastas, lista e leitor de email.',
    prompt: 'Crie um cliente de email estilo Gmail com sidebar de pastas (Caixa, Enviados, Spam), lista de 10 emails fictícios e área de leitura à direita.',
    tag: 'Produtividade',
  },
  {
    icon: 'Music',
    title: 'Player de música',
    desc: 'Layout estilo Spotify com playlist e player fixo.',
    prompt: 'Crie um player de música escuro com sidebar de playlists, grade de álbuns em destaque e player fixo no rodapé com controles e barra de progresso.',
    tag: 'Mídia',
  },
  {
    icon: 'ImageIcon',
    title: 'Galeria de imagens',
    desc: 'Masonry grid com lightbox ao clicar.',
    prompt: 'Crie uma galeria masonry com 18 imagens placeholder, filtros por categoria (natureza, urbano, retrato) e lightbox ao clicar.',
    tag: 'Mídia',
  },
  {
    icon: 'FileText',
    title: 'Editor de notas',
    desc: 'Lista lateral + editor markdown com preview.',
    prompt: 'Crie um app de notas com sidebar de notas (5 exemplos), editor central com suporte a markdown e preview lado-a-lado. Tema claro elegante.',
    tag: 'Produtividade',
  },
];

const ICONS: Record<string, React.ComponentType<any>> = {
  Sparkles, ShoppingCart, BarChart3, Calendar, Calculator, Mail, Music, ImageIcon, FileText, Globe,
};

export default async function TemplatesPage() {
  const user = await getSessionUser();
  return (
    <main className="relative min-h-screen bg-flow-bg px-6 py-16 text-white">
      <div className="aurora" />
      <div className="relative z-10 mx-auto max-w-6xl">
        <header className="mb-10 flex items-end justify-between gap-4">
          <div>
            <Link href="/" className="text-xs text-white/50 hover:text-white">← Início</Link>
            <h1 className="mt-2 text-4xl font-bold">
              Templates <span className="gradient-text">prontos</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-white/60">
              Comece em 1 clique. Cada template é um prompt curado — a IA gera tudo do zero, do seu jeito.
            </p>
          </div>
          {user ? (
            <Link href="/dashboard" className="text-xs text-white/60 hover:text-white">Meus projetos →</Link>
          ) : (
            <Link href="/signin" className="text-xs text-white/60 hover:text-white">Entrar →</Link>
          )}
        </header>

        {/* CTA destacado: caminho guiado (questionário + classificador + template) */}
        <Link
          href={user ? '/onboarding' : '/signup?next=/onboarding'}
          className="card relative mb-8 flex items-center justify-between gap-4 overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-white/20"
        >
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-flow-pink/20 via-flow-purple/20 to-flow-orange/20" />
          <div className="flex items-center gap-3">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-flow-pink via-flow-purple to-flow-orange">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">Não sabe por onde começar? Use o assistente guiado</div>
              <div className="text-xs text-white/60">6 perguntas rápidas → IA escolhe template, blocos e gera seu app</div>
            </div>
          </div>
          <span className="text-xs text-white/70 group-hover:text-white">Começar →</span>
        </Link>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((t) => {
            const Icon = ICONS[t.icon] || Sparkles;
            const href = user
              ? `/app?prompt=${encodeURIComponent(t.prompt)}`
              : `/signup?prompt=${encodeURIComponent(t.prompt)}`;
            return (
              <Link
                key={t.title}
                href={href}
                className="card group flex flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-white/20"
              >
                <div className="flex items-start justify-between">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-flow-pink to-flow-purple">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-wider text-white/60">
                    {t.tag}
                  </span>
                </div>
                <h3 className="text-lg font-semibold">{t.title}</h3>
                <p className="flex-1 text-sm text-white/60">{t.desc}</p>
                <div className="flex items-center gap-1 text-xs font-semibold text-flow-pink opacity-0 transition group-hover:opacity-100">
                  Usar template <ArrowRight className="h-3 w-3" />
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-12 text-center text-xs text-white/40">
          Não achou o que queria? <Link href={user ? '/app' : '/signup'} className="text-flow-pink hover:underline">Comece em branco →</Link>
        </div>
      </div>
    </main>
  );
}
