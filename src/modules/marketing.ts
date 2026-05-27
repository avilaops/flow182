export const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    credits: 50,
    tagline: 'Explore tudo, sem cartão',
    cta: 'Começar grátis',
    popular: false,
    features: [
      '50 mensagens IA / mês',
      '3 projetos',
      'Preview ao vivo',
      'Templates da comunidade',
      'Deploy em flow182.dev',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 29,
    credits: 1000,
    tagline: 'Para builders sérios',
    cta: 'Assinar Pro',
    popular: true,
    features: [
      '1000 mensagens IA / mês',
      'Projetos ilimitados',
      'Anexar arquivos & imagens',
      'Temas personalizados',
      'Integrações (Stripe, Supabase, GitHub)',
      'Domínio próprio',
      'Suporte prioritário',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    price: 99,
    credits: 5000,
    tagline: 'Times que entregam rápido',
    cta: 'Falar com vendas',
    popular: false,
    features: [
      '5000 mensagens IA / mês',
      'Tudo do Pro',
      'Workspaces de equipe',
      'SSO + auditoria',
      'SLA 99.9%',
      'Onboarding dedicado',
    ],
  },
];

export const TESTIMONIALS = [
  {
    quote:
      'Construí o MVP da minha startup em 2 horas. O que levaria 2 semanas.',
    name: 'Marina Lopes',
    role: 'Founder, Plantt',
  },
  {
    quote: 'Flow 182 substituiu 3 ferramentas no meu stack. Game changer.',
    name: 'Rafael Cruz',
    role: 'Indie Hacker',
  },
  {
    quote: 'Time inteiro adotou. Velocidade 10x sem perder qualidade.',
    name: 'Juliana Reis',
    role: 'CTO, FinanceUp',
  },
];

export const FEATURES = [
  {
    icon: 'Sparkles',
    title: 'IA que entende você',
    desc: 'Descreva em português. Receba app pronto. Iterar é só conversar.',
  },
  {
    icon: 'Eye',
    title: 'Preview instantâneo',
    desc: 'Veja seu app vivo enquanto a IA escreve. Sem build, sem espera.',
  },
  {
    icon: 'Paperclip',
    title: 'Anexe qualquer coisa',
    desc: 'Imagens, PDFs, designs do Figma. A IA usa tudo como contexto.',
  },
  {
    icon: 'Palette',
    title: 'Temas premium',
    desc: 'Dezenas de temas curados ou crie o seu. Identidade em um clique.',
  },
  {
    icon: 'Plug',
    title: 'Integrações nativas',
    desc: 'Stripe, Supabase, GitHub, Resend. Conecte e a IA escreve o código.',
  },
  {
    icon: 'Rocket',
    title: 'Deploy 1-clique',
    desc: 'Publique em segundos com domínio próprio, SSL e CDN global.',
  },
];

export const SOCIAL_PROOF = {
  builders: '12.400+',
  apps: '47.000+',
  uptime: '99.97%',
};
