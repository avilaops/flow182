# Regras de Ouro — AI Operating Layer

> Resumo executável de [ARQUITETURA.md](ARQUITETURA.md), [CAMADAS.md](CAMADAS.md) e [CONTEXT_BUILDER.md](CONTEXT_BUILDER.md). Use como checklist em PR review.

## 1. As três regras fundamentais

> **IA decide "como pensar".**
> **Context decide "o que ela vê".**
> **Security decide "o que ela pode".**

Qualquer linha de código que viole essa separação é dívida arquitetural.

## 2. Apps

- ✅ App só importa **AI Gateway**.
- ❌ App **nunca** importa Router, Provider, Ollama SDK, RAG, MCP direto.
- ❌ App **nunca** passa modelo, prompt system, ou tool list — só `{query, mode, identity}`.

## 3. Gateway

- ✅ Recebe request, chama Security, chama Router, devolve resposta.
- ❌ Não escolhe modelo, não monta prompt, não busca RAG.

## 4. Router

- ✅ Decide provider, modelo, modo, política por app.
- ❌ Não conhece dados do usuário além de `{app, userId, mode}`.
- ❌ Não busca RAG, não chama tool, não filtra por permissão.

## 5. Context Builder

- ✅ RAG **sempre** com `allowedScopes` explícito.
- ✅ MCP tools **sempre** filtradas por `allowedTools`.
- ❌ Nunca decide modelo. Nunca autoriza. Nunca executa tool.

## 6. Registry / Provider

- ✅ Registry: catálogo plugável. Adicionar provider = registrar aqui.
- ✅ Provider: adapter burro de propósito. Traduz chamada normalizada → SDK nativo.
- ❌ Provider não lê `req.user`, não escolhe modelo, não busca RAG.

## 7. Security

- ✅ Calcula `allowedScopes` + `allowedTools` antes de qualquer Context Builder rodar.
- ✅ Re-valida permissão na **execução** de cada tool (defesa em profundidade).
- ✅ Audit log de todo `BuiltContext` (sem PII bruto).
- ❌ Nunca decide modelo. Nunca monta prompt.

## 8. O que o modelo NUNCA deveria saber

- Se o usuário é admin
- Se tem acesso total ou parcial
- Se pode acessar banco / email / calendar
- Se está em sandbox ou produção
- Que existe um "modo admin" no sistema

Se está nas tools, está autorizado. Se não está, **nem aparece**.

## 9. Antipadrões catalogados

| # | Antipadrão | Por que é ruim | Correção |
|---|---|---|---|
| A1 | App importa `OllamaProvider` direto | Quebra Gateway, fixa provider | Importar só `aiGateway.send()` |
| A2 | Router busca RAG | Mistura "como pensar" com "o que vê" | Mover para Context Builder |
| A3 | Context Builder chama Ollama HTTP | Pula Registry/Provider | Retornar `BuiltContext` e deixar Registry resolver |
| A4 | Provider lê `req.user.role` | Provider deveria ser burro | Filtragem em Security antes |
| A5 | "Modo admin" no system prompt | Modelo decide autorização → vazamento | Não passar tools/RAG admin se não autorizado |
| A6 | RAG sem `allowedScopes` | Default permissivo vaza dados | Default = `['public']`, sempre explícito |
| A7 | Tool listada mas não executável | Modelo tenta, falha runtime, alucina recuperação | Não listar = não existe |
| A8 | Modelo diferente para "admin" | Mistura inteligência com permissão | Mesmo modelo, **contexto** diferente |
| A9 | Hard-code de modelo no app | Burla Router, impede multi-LLM ([Fase 14](../Fase%2014%20-%20Multi-LLM.md)) | App pede `mode`, Router escolhe modelo |
| A10 | Cache de resposta sem incluir scope no key | Vaza dados de outro escopo | Cache key inclui `{userId, scopes, query}` |

## 10. Checklist de PR

Antes de aprovar PR que toque IA:

- [ ] App só fala com Gateway?
- [ ] Modelo é decidido em Router (não no app, não no Provider)?
- [ ] RAG carrega `allowedScopes`?
- [ ] MCP tools passam por `allowedTools`?
- [ ] Provider é burro (não lê user/role/scope)?
- [ ] Tool execution re-valida permissão?
- [ ] Audit log captura `{userId, app, mode, scopes, tools, ragHits}`?
- [ ] Cache key (se houver) inclui scope?
- [ ] Adicionar novo provider exige só registrar no Registry (zero alteração em apps)?

Se qualquer item falha, é refator antes de merge.

## 11. Roadmap mapping

| Regra | Fase que materializa |
|---|---|
| Router real | [Fase 15](../Fase%2015%20-%20Router%20de%20IA.md) |
| Multi-provider Registry | [Fase 14](../Fase%2014%20-%20Multi-LLM.md) |
| Context Builder + RAG | [Fase 02](../Fase%2002%20-%20RAG%20%28mem%C3%B3ria%20inteligente%29.md) + [Fase 11](../Fase%2011%20-%20Embeddings%20reais.md) |
| MCP filtrado | [Fase 03](../Fase%2003%20-%20MCP%20%28Execu%C3%A7%C3%A3o%20das%20a%C3%A7%C3%B5es%29.md) |
| Security + scopes | [Fase 29](../Fase%2029%20-%20Seguranca.md) + [Fase 30](../Fase%2030%20-%20Multi-tenant.md) |
| Cache com scope | [Fase 16](../Fase%2016%20-%20Cache%20inteligente%20de%20IA.md) |
| Audit / observability | [Fase 17](../Fase%2017%20-%20Observability.md) |
| Custo/tokens | [Fase 12](../Fase%2012%20-%20AI%20usage%20real%20%28tokens%20e%20custo%29.md) |
