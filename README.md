# Flow 182

> Construa apps web conversando com IA. Powered by Groq + AvilaOps.

App builder com IA (estilo Lovable.dev) feito sobre a estrutura do Groq Studio.
**Domínio**: https://flow182.avilaops.com

## ⚡ Stack
- Next.js 14 (App Router) + TypeScript + Tailwind
- Groq SDK (Llama 3.3 70B)
- **PostgreSQL 18 nativo** (sem Docker)
- JWT auth (jose + bcrypt)
- Deploy: GitHub Actions → SSH → Hetzner com PM2
- Cloudflare DNS + SSL (proxied)

## 🚀 Local

Postgres 18 já rodando na porta 5433 com user `flow182`, senha `flow182_dev`.

```bash
cp .env.example .env.local
# preencher GROQ_API_KEY (DATABASE_URL já apontando 5433)
npm install
npm run dev
# http://localhost:3182
```

DB já inicializado. Para reaplicar schema:
```bash
$env:PGPASSWORD='flow182_dev'
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U flow182 -h localhost -p 5433 -d flow182 -f src/db/schema.sql
```

## 🎯 Estratégia de Vendas
A landing (`/`) é desenhada para conversão:
1. **Hero** com prompt input — leva direto pro signup com a ideia salva (funil)
2. **Social proof**: contadores (12.4k builders, 47k apps), 5★
3. **Features**: 6 pilares (IA, Preview, Anexos, Temas, Integrações, Deploy)
4. **Showcase**: apps reais
5. **Testimonials**: 3 quotes
6. **Pricing**: 3 planos (Free $0 / Pro $29 destacado / Business $99)
7. **FAQ**: quebra de objeções
8. **CTA final**: trial sem cartão
9. **Funil**: prompt anônimo → signup → builder → upgrade quando esgotam 50 créditos

## 🗂️ Estrutura
```
src/
  app/
    page.tsx              landing
    signup/ signin/        auth
    app/                   builder (chat + preview iframe)
    api/
      auth/{signup,signin,signout}
      build/               Groq → HTML
      waitlist/ health/
  lib/{auth,db,groq,marketing}.ts
  db/schema.sql                    (em src/db/)
deploy/{Caddyfile, README.md}
.github/workflows/deploy.yml      PM2 zero-downtime
ecosystem.config.cjs               config PM2
```

## 📦 Deploy (sem Docker)
Veja [`deploy/README.md`](deploy/README.md). Push em `main` → tarball → SSH → PM2 reload.
