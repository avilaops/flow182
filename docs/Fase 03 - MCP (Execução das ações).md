Você está implementando o MCP (Model Context Protocol) do Flow182.

Objetivo:
Permitir que a IA execute ações reais no sistema (criar arquivos, editar projetos, etc).

Requisitos:

1. Criar:
- /src/core/mcp/actions.ts
- /src/core/mcp/executor.ts

2. actions.ts:
Definir ações disponíveis:
- create_file
- update_file
- delete_file
- read_project

3. executor.ts:
- recebe ação + payload
- executa no banco (project_files)
- retorna resultado estruturado

4. Integração:
- usar tabela project_files
- manter estrutura hierárquica

5. Cada ação deve:
- validar input
- registrar log
- retornar sucesso/erro

Regras:
- não executar código arbitrário
- apenas ações controladas
- sempre validar permissões

Objetivo final:
Transformar IA em agente que manipula projetos reais.