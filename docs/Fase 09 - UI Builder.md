Você está implementando a UI do Builder no dashboard do Flow182.

Objetivo:
Expor visualmente o pipeline modular (Fases 01–04) e o deploy (Fases 06–07)
direto na página do projeto, consumindo APIs já existentes. Sem reescrever
o builder legado (HTML iterativo) — apenas adicionar uma aba para o modo
modular Next.js+TS.

Requisitos:

1. Página /app/[id]/files (server component + client islands):
- Lista todos os arquivos via GET /api/projects/:id/files.
- Sidebar com a árvore (paths agrupados por pasta).
- Pane principal mostra o conteúdo do arquivo selecionado (read-only).
- Botão "Atualizar" recarrega a lista.

2. Painel de deploys (na mesma página, abaixo do header do projeto):
- GET /api/projects/:id/deploy → lista os 5 últimos deploys (com sync inline).
- Botão "Deploy agora" → POST /api/projects/:id/deploy.
- Cada row mostra provider, status (badge), url (link se ok), tempo.

3. Build modular:
- Botão "Build modular" no /onboarding ou na página do projeto que dispara
  POST /api/build/full passando os answers + projectName atuais.
- Após sucesso, redirecionar para /app/{slug}/files.

4. Componentes:
- /src/components/projects/FileTree.tsx (client) — sidebar + seleção.
- /src/components/projects/FileViewer.tsx (client) — mostra conteúdo.
- /src/components/projects/DeploymentsPanel.tsx (client) — lista + ação POST.
- /src/app/app/[id]/files/page.tsx (server) — fetch inicial + layout.

5. Estilo:
- Tailwind apenas (já no projeto).
- Sem libs novas (sem syntax-highlighter; <pre><code>{content}</code></pre>).
- Mensagens em pt-BR, badges coloridos por status.

Regras:
- Nunca expor secrets (tokens vivem no server).
- Toda mutação passa por uma API existente; não criar novos endpoints.
- Componentes client devem usar fetch relativo (`/api/...`).
- Página requer sessão; redirecionar para /signin se não autenticado.

Objetivo final:
Usuário abre /app/{id}/files → vê árvore e conteúdo dos arquivos
gerados pelo builder modular, dispara deploy e acompanha status no
mesmo lugar.
