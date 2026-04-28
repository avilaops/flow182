# Fase 06 — IA (parsing, fallback, qualidade)

> Modelo observado em runtime: **Gemma 4 · 31b-cloud** (header builder).
> Default code: `gemma3:4b`. Layer secundária `core/ai/layer/*` aceita providers
> com fallback chain (`AI_FALLBACK_PROVIDERS` env). Provider primário: Ollama.

## Pontos frágeis de parsing

### `extractHtml` — único parser do builder

```ts
function extractHtml(text: string): string {
  const m = text.match(/```html\n([\s\S]*?)```/);
  return m?.[1]?.trim() || '';
}
```

Falhas observáveis:

| Cenário | Resultado | Frequência observada |
|---|---|---|
| LLM trunca antes do ` ``` ` final (maxTokens=4000 com template SaaS) | `''` → preview vazio, código vazio | **Alta** (reproduzido 1ª tentativa nesta sessão) |
| LLM omite a fence ` ```html ` (escreve "Aqui está: <!DOCTYPE…") | `''` | Média |
| LLM responde `pt-BR` extra antes do bloco | OK (regex tolera) | OK |
| Múltiplos blocos html (LLM gera 2 versões) | Pega só o primeiro, descarta o segundo | Baixa, mas perde valor |
| LLM gera JSX/TS ao invés de HTML | `''` | Vista nesta sessão (reply tem `function App() {…}` em babel) |

### Sem schema validation no orchestrator

`engine.generateProject` retorna `{reply, artifact, tokens}`. Não há checagem se `artifact` parseia, valida HTML, contém `<html>`, etc. Apenas `guardOutput` (que é content moderation, não estrutural).

### `safe.flags` não inclui `truncated`

`guardOutput` em `core/ai/llm-guard.ts` (não inspecionado completo, mas usado em `api/onboarding:165`) emite flags como `pii`, `injection`, etc. **Não detecta truncamento**, que é a falha mais comum.

### Cache pode entregar conteúdo truncado

`setCachedReply` é chamado **antes** de validar `html`. Reply truncado entra no cache e contamina próximos usuários com mesma chave.

### LLM não recebe schema do output esperado

System prompt diz "gere UM ÚNICO arquivo HTML self-contained" mas não passa JSON schema, não usa `response_format`, não usa structured output. Modelo decide formato livre.

## Dependência excessiva da IA

| Caminho | Quanto depende | Fallback |
|---|---|---|
| Onboarding LEGACY | 100% LLM (1 chamada por geração) | Nenhum |
| Onboarding MODULAR | 0% LLM (só classifier+templates+files) ✓ | — |
| Builder iterar | 100% LLM | Nenhum |
| Rebuild | 100% LLM | Nenhum |
| `/chat` | 100% LLM | Provider chain (`AI_FALLBACK_PROVIDERS`) ✓ |
| Classifier | 0% LLM (heurístico) ✓ | — |
| Schema generator | 0% LLM (heurístico) ✓ | — |
| RAG retrieve | depende do embedder; best-effort | Skip silencioso ✓ |

**Conclusão**: o fluxo principal (legacy builder + onboarding) é monolítico-LLM sem rede de proteção. O modo modular já existe e é mais robusto, mas está escondido como "(beta)".

## Onde falta fallback

- LLM 503 / timeout no `engine.generateProject` — devolve erro 503 ao usuário, **sem cair pra modular automático**.
- `extractHtml` vazio — sem retry, sem "continuar geração", sem auto-classify-modular.
- Provider Ollama down — `core/ai/layer/*` tem fallback chain mas `engine.generateProject` (caminho principal) não usa essa layer (usa `getEngine('web')`).
- Truncamento — sem detecção, sem retry com tokens maiores.
- Quando reply contém `<script type="text/babel">` (LLM escolheu React UMD) — preview iframe não executa babel? (Não testei o iframe, mas vi código gerado nesse formato).

## Plano de hardening

### Curto prazo (1-2 sprints)

1. **Detectar truncamento**: se `reply.endsWith('```')===false` e contém ` ```html ` → flag `truncated=true`. Não debitar crédito; oferecer "continuar".
2. **Aumentar maxTokens**: de 4000 para 8000 no template SaaS; ou tornar adaptativo por template (`templates.ts` declara `expectedMaxTokens`).
3. **Estornar crédito** quando html=='' independente de truncamento (`UPDATE users SET credits = credits + 1 WHERE id=$1`).
4. **Validar HTML mínimo**: presença de `<html`, `<body>`, fechamento. Se falhar → 1 retry automático com prompt corretivo "sua última resposta truncou, complete em UM bloco ```html…``` final".
5. **Cache não-truncado**: só `setCachedReply` se `html.length>0` e `validateHtml` passa.

### Médio prazo

6. **Structured output**: usar `response_format: {type:'json_schema', schema: {html:'string', preview:'string', meta:{…}}}` quando o provider suportar. Ollama 0.3+ suporta.
7. **Auto-fallback modular**: se LLM falha 2× consecutivas → mostrar "Não conseguimos gerar via IA — quer usar o modo determinístico (modular)?".
8. **Provider chain unificado**: `engine.generateProject` deve passar pelo `core/ai/layer/*` (fallback automático ollama→groq).
9. **Continuação automática**: se `truncated` → enviar `messages.push(reply)` + `messages.push({role:'user', content:'continue de onde parou, mesmo bloco html'})` + reaproveitar.
10. **Detectar drift de formato**: heurística "se reply contém `function App` ou `useState` mas não contém `<!DOCTYPE`" → corrigir prompt + retry.

### Longo prazo

11. **Eval suite contínua**: dataset de prompts, modelo gera, validador roda (HTML válido + preview screenshot vs baseline). CI bloqueia se taxa de sucesso < 90%.
12. **Multi-LLM router** (já planejado em docs/Fase 15) com cost+latency optimization.
13. **Validação semântica via LLM-as-judge**: depois de gerar, segundo LLM checa "isso atende ao prompt?".
14. **Streaming SSE** com cancel — usuário vê tokens chegando, cancela se ver erro.

## Schema validation proposto

```ts
// core/ai/output-schemas.ts
export const builderOutputSchema = z.object({
  html: z.string().regex(/<html[\s\S]*<\/html>/i),
  warnings: z.array(z.string()).default([]),
  estimatedTokens: z.number().optional(),
});
```

Aplicar em todo handler que consome LLM: `safeParse` → flag `schema_violation` → não debitar crédito + retry.
