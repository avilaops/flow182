Você está melhorando o orchestrator do Flow182.

Arquivo:
- /src/core/orchestrator/index.ts

Objetivo:
Centralizar todo o fluxo de geração de aplicações.

Pipeline obrigatório:

1. Receber input do usuário
2. Classificar tipo de projeto
3. Buscar contexto via RAG
4. Selecionar template
5. Combinar blocos
6. Gerar schema (se necessário)
7. Escolher engine (web, 3d, etc)
8. Gerar estrutura de arquivos
9. Executar ações via MCP
10. Persistir projeto

Requisitos:

- código deve ser limpo e previsível
- cada etapa deve ser função separada
- logs obrigatórios

Integrações:
- core/builder
- core/rag
- core/mcp
- engines/*

Regras:
- NÃO gerar código diretamente aqui
- apenas orquestrar

Objetivo final:
Ter um fluxo determinístico e escalável de geração de software.