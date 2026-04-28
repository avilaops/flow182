# QA Flow182 — Sessão de Testes 2026-04-28

Bateria de 8 fases de teste executadas pelo agente Copilot sobre `localhost:3183`.

## Mapa funcional avaliado

**Rotas UI:** `/`, `/signin`, `/signup`, `/forgot-password`, `/reset-password`,
`/onboarding` (modo `legacy` ou `modular`), `/templates`, `/dashboard`,
`/dashboard/billing`, `/app` (Builder), `/app/[id]/files` (modular),
`/chat`, `/settings`, `/settings/integrations`, `/pricing`.

**APIs:** `/api/{onboarding,build,projects,auth,billing,integrations/github,ai,me,health,account,models}`.

**Stack lockada:** Next.js 14 (App Router) · Postgres · Stripe · GitHub OAuth ·
Ollama (modelo único `gemma3:4b` ou `*-cloud`).

## Relatórios

- [Fase 01 — Exploração usuário real](fase-01-exploracao-usuario-real.md)
- [Fase 02 — Lógica e consistência](fase-02-logica-consistencia.md)
- [Fase 03 — Stress / quebra](fase-03-stress.md)
- [Fase 04 — Revisão arquitetural](fase-04-arquitetura.md)
- [Fase 05 — Cross-projetos](fase-05-cross-projetos.md)
- [Fase 06 — IA (parsing/fallback)](fase-06-ia.md)
- [Fase 07 — Visão V2](fase-07-v2.md)
- [Fase 08 — Backlog priorizado](fase-08-backlog.md)
- [Auditoria 2026-04-28 — verificação item-a-item](AUDITORIA.md)
- [Auditoria — 2ª rodada (verificação dos 🟡 inferidos)](AUDITORIA-R2.md)
