# Infraestrutura & Estado do Registry

> Estado **operacional** da camada de IA. Este doc responde "o que está rodando hoje?" e "como verifico?".
> Arquitetura conceitual: [ARQUITETURA.md](ARQUITETURA.md). Regras invioláveis: [REGRAS.md](REGRAS.md).
> Atualizar este doc sempre que: trocar provider primário, adicionar modelo, mudar host/porta, ou validar via probe.

## 1. Estado atual (27/abr/2026)

### Registry — providers registrados

| Provider | Status | Papel | Backend | Endpoint |
|---|---|---|---|---|
| `ollama` | ✅ ativo (primário) | Provider padrão do Router | Ollama Desktop (proxy p/ Ollama Cloud) | `http://localhost:11434` |
| `groq` | ✅ ativo (fallback) | Fallback rápido / baixo custo | Groq Cloud API | SDK oficial |
| `openai` | — não registrado | Reservado p/ futuro | — | — |

`.env` controla quem o Router escolhe como primário: **`AI_PROVIDER=ollama`**.

### Modelos disponíveis por provider

| Provider | Modelo | Modo de uso |
|---|---|---|
| `ollama` | `gemma4:31b-cloud` | primário em todos os modos (ask/edit/agent) |
| `groq` | `llama-3.1-8b-instant` | fallback rápido |

> O **Router** ([CAMADAS.md §2](CAMADAS.md)) é quem decide qual provider/modelo por `{app, mode}`. Apps **nunca** referenciam modelo direto.

## 2. Ollama Desktop é obrigatório

**Sim — o Ollama Desktop precisa estar rodando** para o stack funcionar com provider primário `ollama`.

- `gemma4:31b-cloud` é um modelo **cloud-hosted**: o Ollama Desktop atua como **proxy autenticado** entre o sistema e os servidores do Ollama Cloud.
- Sem o app aberto, `http://localhost:11434` não responde e qualquer request para o `OllamaProvider` retorna **`Failed to fetch`**.
- O modelo não roda local — só o **proxy** roda local. GPU local não é exigida para `*-cloud`.

**Mitigação quando Ollama está fora:**

- Router deve cair em **fallback** para `groq` (Fase 15 vai automatizar; hoje é manual via `AI_PROVIDER=groq`).
- Em produção, adicionar healthcheck no Gateway que dispara fallback quando o probe primário falha por N vezes consecutivas.

## 3. Probe — como verificar saúde

Comando único:

```bash
npm run probe:llm
```

Cobre: `chat()`, `chatStream()`, e os 3 modos (ask / edit / agent) por provider registrado.

### Resultado de referência (27/abr/2026)

**Ollama — 5/5 ✅** (primário)

| Teste | Latência |
|---|---|
| `chat()` | 985 ms |
| `chatStream()` | 790 ms (13 chunks) |
| `mode:ask` | 709 ms |
| `mode:edit` | 1884 ms |
| `mode:agent` | 4279 ms |

**Groq — 5/5 ✅** (fallback)

| Teste | Latência |
|---|---|
| `chat()` | 443 ms |
| `chatStream()` | 264 ms |
| `mode:ask` | 268 ms |
| `mode:edit` | 813 ms |
| `mode:agent` | 1000 ms |

> Groq é ~3x mais rápido em todos os modos — candidato natural a primário em rotas latency-sensitive (chat público, autocomplete) quando Fase 15 (Router de IA) entrar.

## 4. Checklist de boot local

1. Abrir **Ollama Desktop** (icon na tray).
2. Confirmar `curl http://localhost:11434/api/tags` retorna 200.
3. Conferir `.env`: `AI_PROVIDER=ollama` (ou `groq` p/ fallback manual).
4. Rodar `npm run probe:llm` — deve dar 5/5 no provider ativo.
5. Subir o app (`npm run dev`).

Se passo 2 falha → reabrir Ollama Desktop ou seguir [§2](#2-ollama-desktop-é-obrigatório).

## 5. Onde isso encaixa nas camadas

```text
                  ┌────────────┐
   AI Registry ──▶│  ollama    │── OllamaProvider ──▶ http://localhost:11434
                  ├────────────┤                       (Ollama Desktop = proxy)
                  │  groq      │── GroqProvider   ──▶ Groq Cloud API
                  └────────────┘
```

- **Registry**: catálogo. Adicionar OpenAIProvider = só registrar aqui.
- **Provider**: driver burro ([CAMADAS.md §5](CAMADAS.md)) — não decide nada, só executa.
- **Infra**: Ollama Desktop + Ollama Cloud + Groq Cloud. Trocar/escalar **não toca apps nem Router**.

## 6. Roadmap operacional

| Item | Fase |
|---|---|
| Fallback automático provider primário → secundário | [Fase 15](../Fase%2015%20-%20Router%20de%20IA.md) |
| Healthcheck contínuo + circuit breaker | [Fase 17](../Fase%2017%20-%20Observability.md) |
| Métricas latência/tokens/erro por provider | [Fase 12](../Fase%2012%20-%20AI%20usage%20real%20%28tokens%20e%20custo%29.md) + [Fase 17](../Fase%2017%20-%20Observability.md) |
| Multi-provider scoring (custo × latência × capacidade) | [Fase 15](../Fase%2015%20-%20Router%20de%20IA.md) |
| Cache com scope-aware key | [Fase 16](../Fase%2016%20-%20Cache%20inteligente%20de%20IA.md) |
