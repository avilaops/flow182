Você está implementando a suíte de testes do Flow182.

Objetivo:
Cobrir os caminhos críticos das Fases 01–07 com testes determinísticos
que rodem sem rede e sem banco real. Foco em proteger contratos
do core (validators, executor mockado, builder, rag lexical) — não
em testar o HTTP do Next.js.

Requisitos:

1. Stack:
- Vitest com config padrão TS + path alias `@/*` → `src/*`.
- Sem fetch real, sem Postgres real. Todo IO mockado via vi.mock.
- Script `npm test` → `vitest run`.

2. Cobertura mínima:
- /src/core/mcp/validators.test.ts:
  - cada ActionType: caminhos válido e inválido (campo faltando).
- /src/core/builder/pipeline.test.ts:
  - classify() reage a answers diferentes (saas vs landing).
  - buildProjectTree() devolve >=1 arquivo e respeita templateId.
- /src/core/builder/blocks.test.ts:
  - listBlocks/getBlock cobrem ids conhecidos.
- /src/core/rag/search.test.ts:
  - searchLexical com sources=['template','block'] retorna hits;
  - tabela ausente em rag_documents não quebra (try/catch).

3. Convenções:
- Arquivos `*.test.ts` ao lado do código.
- Sem snapshot tests; só assertivas explícitas.
- Mocks em `vi.mock('@/infra/db', ...)` retornando arrays controlados.

Regras:
- Nunca dependa de variáveis de ambiente reais.
- Nunca abra socket/pool real (db, ollama, vercel, github).
- Testes devem rodar em < 5 s no total.

Objetivo final:
`npm test` passa em verde sem internet e sem Postgres rodando.
