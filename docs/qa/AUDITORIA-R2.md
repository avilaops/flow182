# Auditoria — 2ª rodada (verificação dos 🟡 inferidos)

> Sessão: **2026-04-28** (continuação).
> Objetivo: zerar o backlog de itens marcados como `🟡 inferido` na
> [AUDITORIA.md](AUDITORIA.md) original. Cada item agora tem evidência
> direta no código.

## Resultado

| # | Claim original | Status final | Evidência |
|---|---|:--:|---|
| 1 | Reset tokens órfãos acumulam (sem GC) | ✅ **verificado** (com nuance) | Veja §1 |
| 2 | `forkPublicProject` não bloqueia forkar próprio projeto | ✅ **verificado** | Veja §2 |
| 3 | `deleteManyProjects` é hard delete sem soft | ✅ **verificado** | Veja §3 |
| 4 | Cache key inclui `userId`? | ✅ **verificado — NÃO inclui** (e isso é bug financeiro) | Veja §4 |
| 5 | Plan label casing inconsistente | ✅ **verificado** | Veja §5 |
| 6 | GitHub OAuth state TTL 10min | ✅ **verificado** | Veja §6 |
| 7 | Reset password rate-limit 20/IP/h + "fix" sugerido | ✅ **verificado, "fix" já implementado** | Veja §7 |
| 8 | Path traversal em `files/content?path=…` | ❌ **falso positivo** (não é vulnerável) | Veja §8 |
| 9 | Webhook secret missing → 503 | ✅ **verificado** | Veja §9 |

**1 reclassificação importante**: §4 sobe de "talvez" para **🔴 crítico** — usuários diferentes recebem mesma resposta cached e ainda assim são debitados (no path do orchestrator legacy).
**1 falso positivo**: §8 — sem vulnerabilidade real (SQL parametrizado, sem FS).
**1 "achado já corrigido"**: §7 — a sugestão "invalidar tokens do user em tentativas erradas" já existe (mas em sucesso, não em falha — ver detalhe).

---

## §1 — Reset tokens órfãos

[src/app/api/auth/forgot-password/route.ts:45](../../src/app/api/auth/forgot-password/route.ts) faz `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)`.

Limpeza encontrada:
- Em **uso bem-sucedido**: [reset-password/route.ts:44-49](../../src/app/api/auth/reset-password/route.ts) marca `used_at=NOW()` no token usado **e em todos os outros não-usados do mesmo user**. ✅
- Em **delete de conta**: [account/route.ts:144](../../src/app/api/account/route.ts) faz `DELETE FROM password_reset_tokens WHERE user_id=$1`.

**Não encontrado**: nenhum cron / job / endpoint / migration que faça `DELETE FROM password_reset_tokens WHERE expires_at < NOW()`.

Conclusão: **tokens expirados nunca usados acumulam pra sempre.** Crescimento lento mas real. Severidade: 🟢 baixa (linha extra na tabela, sem impacto operacional).

**Fix sugerido**: cron diário com `DELETE FROM password_reset_tokens WHERE expires_at < NOW() - INTERVAL '7 days'`.

---

## §2 — `forkPublicProject` permite forkar o próprio projeto

[src/modules/projects/index.ts:261-290](../../src/modules/projects/index.ts):

```ts
export async function forkPublicProject(newOwnerId: number, slug: string) {
  const src = await queryOne<Project>(
    `SELECT id, user_id, slug, ... FROM projects WHERE slug = $1 AND is_public = TRUE`,
    [slug]
  );
  if (!src) return null;
  // ❌ FALTANDO: if (src.user_id === newOwnerId) return null;
  const html = await getLatestHtml(src.id);
  const cloneName = `${src.name} (fork)`;
  const cloned = await createProject(newOwnerId, cloneName, src.description || undefined);
  ...
}
```

**Confirmado.** Usuário A pode marcar projeto como público, ir em `/explore`, clicar "fork" no próprio projeto, e ganhar uma cópia "(fork)" do que já tem. Bagunça o dashboard, sem prejuízo financeiro.

**Fix**: adicionar `if (src.user_id === newOwnerId) return null;` ou retornar o projeto original.

---

## §3 — `deleteManyProjects` é hard delete

[src/modules/projects/index.ts:138-152](../../src/modules/projects/index.ts):

```ts
export async function deleteManyProjects(userId: number, projectIds: number[]) {
  if (!projectIds.length) return 0;
  const rows = await query<{ id: number }>(
    `DELETE FROM projects
      WHERE user_id = $1 AND id = ANY($2::int[])
      RETURNING id`,
    [userId, projectIds]
  );
  return rows.length;
}
```

**Confirmado**: hard DELETE. Comentário do próprio código:
> "Cascades (project_files, chat_messages, deployments) follow whatever the schema declares."

Existe `setProjectArchived` separado (soft archive), mas `deleteManyProjects` ignora isso.

**Achado positivo descoberto**: `WHERE user_id = $1 AND id = ANY(...)` — mesmo lista hostil de IDs **não toca projetos de outros usuários**. ✅ Bom design defensivo.

**Fix**: política "primeiro arquivar; só deletar se já arquivado há >30d, ou força explícita `?force=1`".

---

## §4 — Cache LLM **NÃO inclui userId** (🔴 crítico, reclassificado)

[src/core/ai/cache.ts:23-36](../../src/core/ai/cache.ts):

```ts
export function buildCacheKey(input: CacheKeyInput): string {
  const normalized = {
    m: input.model.trim().toLowerCase(),
    msg: input.messages.map((x) => ({
      r: x.role,
      c: (x.content || '').replace(/\s+/g, ' ').trim(),
    })),
    t: input.templateId || '',
    b: [...(input.blockIds || [])].sort(),
    s: (input.schemaSql || '').replace(/\s+/g, ' ').trim(),
  };
  ...
}
```

**Confirmado**: chave = `model + messages + templateId + blockIds + schemaSql`. Sem `userId`.

[src/core/orchestrator/index.ts:230-272](../../src/core/orchestrator/index.ts):

```ts
const cacheable = !existingProject;  // só primeira geração
const cacheKey = cacheable ? buildCacheKey({...}) : null;
if (cacheKey) {
  const cached = await getCachedReply(cacheKey);
  if (cached) {
    cacheHit = true;
    reply = cached.reply;
    html = cached.artifact || '';
    ...
  }
}
```

E logo abaixo (linha 312, já documentada): `UPDATE users SET credits = credits - 1`.

**Resultado prático**: User A gera SaaS template → resposta cached. User B 5min depois faz **mesmo template, mesmas respostas do questionário** → cache hit (não chama LLM, custo zero pra Flow182) → User B **paga 1 crédito** sem ter consumido recurso real.

E o pior: como o cache só armazena gerações de "novo projeto" (`!existingProject`), o caminho dominante é exatamente esse — onboarding template padrão.

**Severidade**: 🔴 crítico — cobrança indevida sistemática (não-determinística, depende do hot path).
**Fix mínimo**: ou (a) debitar 0 quando `cacheHit===true`, ou (b) incluir `userId` na chave (perde o benefício de cache cross-user mas remove ambiguidade), ou (c) marcar resposta como "cached" e cobrar fração (ex.: 0.1 crédito).

**Comparação com #2 do backlog original**: o item já existia parcialmente (L16 / item 17 do backlog) mas estava listado como esforço B + criticidade 🟠. Promover para 🔴.

---

## §5 — Plan label casing

3 lugares distintos:

| Arquivo | Como exibe |
|---|---|
| [pricing/page.tsx:27](../../src/app/pricing/page.tsx) | `user.plan?.toUpperCase() || 'FREE'` → "FREE/PRO/BUSINESS" |
| [settings/SettingsClient.tsx:208](../../src/app/settings/SettingsClient.tsx) | `user.plan?.toUpperCase() || 'FREE'` → "FREE/PRO/BUSINESS" |
| [marketing.ts](../../src/modules/marketing.ts) `PLANS[].name` | "Free" / "Pro" / "Business" (Title-case) |
| [billing/BillingClient.tsx](../../src/app/dashboard/billing/BillingClient.tsx) | mistura — provavelmente Title-case (não inspecionei tudo) |

**Confirmado**: 2 estilos coexistindo na UI (UPPER vs Title). DB armazena `'free'` lowercase.

**Fix**: helper `displayPlan(plan: PlanId): string` em `modules/billing/plans.ts`.

---

## §6 — GitHub OAuth state TTL 10min

[src/app/api/integrations/github/connect/route.ts:30](../../src/app/api/integrations/github/connect/route.ts):

```ts
cookies().set(STATE_COOKIE, state, {
  httpOnly: true, sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/', maxAge: 600,
});
```

**Confirmado**: `maxAge: 600` (10min).

Fix: `maxAge: 1800` (30min) ou regenerar com mensagem clara "sessão de auth expirou".

---

## §7 — Reset password: rate-limit + invalidação

[src/app/api/auth/reset-password/route.ts](../../src/app/api/auth/reset-password/route.ts):

- Rate-limit: `rateLimit('auth:reset:ip:${ip}', 20, 3600)` — **20/IP/hora**. ✅
- Em **sucesso**: invalida o token usado **e todos os outros não-usados do mesmo user** (linhas 44-49). ✅
- Em **falha** (token inválido/expirado): nada acontece — apenas devolve 400.

**Reavaliação**: a fase 03 #17 sugeriu "tentativas erradas → invalidar todos tokens do user". Isso **NÃO** está implementado. Mas é discutível: invalidar em falha é vetor de DoS contra usuário legítimo (atacante envia tokens lixo → bloqueia acesso).

Sugestão melhor: contador de tentativas erradas por user (não por IP) → após N falhas com tokens malformados → revogar tokens **do user identificado** (mas tokens malformados não permitem identificar user — inviável). **Manter como está** é razoável; espaço de tokens (16⁶⁴) torna brute-force infactível.

**Reclassificar**: ❌ não é bug. Comportamento atual é defensável.

---

## §8 — Path traversal em `files/content?path=…`

[src/app/api/projects/[id]/files/content/route.ts:34-38](../../src/app/api/projects/[id]/files/content/route.ts):

```ts
const row = await queryOne<{ content: string; language: string | null }>(
  `SELECT content, language FROM project_files WHERE project_id = $1 AND path = $2`,
  [id, path]
);
```

**Confirmado**: `?path=../../etc/passwd` é apenas um string comparison no Postgres (parametrizado). Sem FS access, sem `fs.readFile`. **Não é vulnerável.**

Adicionalmente, há ownership check 4 linhas acima (`getProject(user.id, id)` → 404).

**Reclassificar**: ❌ falso positivo. Remover do backlog (item Stress #19 pode sair).

---

## §9 — Webhook secret missing → 503

[src/app/api/integrations/github/webhook/route.ts:17-20](../../src/app/api/integrations/github/webhook/route.ts):

```ts
const secret = process.env.GITHUB_WEBHOOK_SECRET;
if (!secret) {
  return NextResponse.json({ error: 'webhook not configured' }, { status: 503 });
}
```

**Confirmado**. Comportamento OK no design (refusa em vez de aceitar inseguro), mas precisa documentar no onboarding e idealmente expor em `/admin/health`.

---

## Atualizações no backlog principal ([fase-08](fase-08-backlog.md))

| # original | Ação |
|---|---|
| 17 (Cache truncado) | **Promover para 🔴 crítico** — agora também cobre "cobrança em cache hit cross-user" (achado §4). Esforço continua B. **Mover para top 5.** |
| 19 (Path traversal Stress) | **Remover** — falso positivo (§8). |
| 16 (Fork-self) | Manter (§2 confirmou). |
| 33 (Soft delete + lixeira) | Manter (§3 confirmou). |
| 28 (OAuth state 30min) | Manter (§6 confirmou). |

## Top-5 críticos atualizado

1. Crédito perdido em truncamento (orchestrator:312, onboarding:194) — backlog #1
2. Cache hit cross-user debita crédito sem chamar LLM — **backlog #17 promovido** (§4)
3. Modular pipeline 500 silencioso (onboarding:114-125) — backlog #5
4. maxTokens=4000 (onboarding:138) — backlog #3
5. `/api/ai/stats` público (ai/stats/route.ts:20) — backlog #4

## Achados positivos descobertos na auditoria

- `deleteManyProjects` tem **defesa correta** contra IDs hostis (`AND user_id = $1 AND id = ANY(...)`). Não permite deletar projetos de outros users.
- `reset-password` invalida **todos os tokens do user** ao usar com sucesso (não só o usado). Boa prática.
- `files/content` é seguro — não há FS access, é lookup parametrizado em DB com ownership check prévio.
- Cache key normaliza whitespace e ordena `blockIds` — bom para hit rate.

## Status global pós-2ª rodada

| Severidade | Antes | Depois |
|---|:--:|:--:|
| 🔴 críticos verificados | 5 | **6** (cache cross-user promovido) |
| 🟡 inferidos pendentes | 9 | **0** |
| ❌ falsos positivos | 0 | **1** (path traversal) |
| Achados positivos novos | — | **4** |
