Você está implementando a camada de RAG (Retrieval-Augmented Generation) do Flow182.

Objetivo:
Criar /src/core/rag para fornecer contexto estruturado para a IA.

Requisitos:

1. Criar:
- /src/core/rag/index.ts
- /src/core/rag/search.ts
- /src/core/rag/embeddings.ts

2. Funções principais:
- indexar templates, blocos e regras
- buscar contexto relevante baseado no input do usuário

3. Integração:
- usar PostgreSQL
- preparar suporte para pgvector (embeddings)

4. Tipos de dados:
- templates
- blocks
- regras de arquitetura

5. search.ts:
- deve retornar os blocos/templates mais relevantes

6. embeddings.ts:
- função para gerar embeddings de texto

Regras:
- não inventar conteúdo
- sempre priorizar dados existentes
- garantir consistência da arquitetura

Objetivo final:
A IA deve responder baseada em dados reais do sistema, não gerar código do zero.