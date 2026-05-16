# AvilaOps house rules (Copilot fallback)

This repository operates under the **AvilaOps Copilot plugin** — canonical source:
[`avilainc/copilot-plugin-avilaops`](https://github.com/avilainc/copilot-plugin-avilaops).

The pinned plugin version for this repo lives in [`marketplace.json`](../marketplace.json) at the repo root.

To materialise the plugin on this machine, run from the repo root:

```powershell
D:\AvilaOps\opt\ops\scripts\copilot-plugin-install\install.ps1
```

Or, on Linux/macOS:

```bash
bash /path/to/AvilaOps/opt/ops/scripts/copilot-plugin-install/install.sh
```

After install, the full instructions are available at
`~/.vscode/agent-plugins/github.com/avilainc/copilot-plugin-avilaops/instructions/`.

---

The two rules below are **embedded here as a fallback** so they apply even when the plugin is not materialised. They are mirrored verbatim from `copilot-plugin-avilaops@v0.1.0`. Other plugin instructions (backend-scoped Drizzle/Zod and `/api/v1/*` guardrails introduced in v0.2.0) require the install script.

## Rule 1 — Deploy/Dev boundary

Agentes Copilot focam **SOMENTE em dev + QA**. Deploy é responsabilidade do usuário.

- **PODEM:** clonar repos, editar código backend/frontend, escrever testes (Vitest/Playwright/Harness), rodar testes/lint/build localmente, triagear falhas com curl contra URLs que o usuário fornecer, atualizar `.ROADMAP.md`.
- **NÃO PODEM (sem pedir):** `docker compose up/down` em produção, editar/recarregar nginx vhosts ativos, criar/rotacionar GitHub Secrets, editar `D:\AvilaOps\etc\<app>\env` em uso, `ssh root@167.235.237.87` para mutações, aplicar migrações em DB de produção, mexer em `infra/nginx/`, `ops/deployment/`, `ops/services/` para alterar runtime ativo.
- **Quando uma tarefa precisaria de deploy:** parar na fronteira e entregar (1) resumo do que está pronto, (2) lista exata dos comandos/arquivos para o usuário rodar, (3) **não executar** nenhum deles.

## Rule 2 — Canonical domains map

| Domínio | Função |
| --- | --- |
| `admin.avilaops.com` | painel de projetos |
| `painel.avilaops.com` | painel de deploy |
| `grafana.avilaops.com` | dashboard central; acesso via `auth.avilaops.com` |
| `avilaops.com/portainer` | painel Docker/Portainer |
| `mail.avilaops.com` | servidor de email independente |
| `n8n.avilaops.com` | automação |
| `harness.avilaops.com` | testes de softwares |
| `auth.avilaops.com` | SSO da AvilaOps |

**Não assumir** mais `avilaops.com/admin` como Admin canônico, nem `/admin/n8n` como n8n canônico. Cada domínio tem vhost Nginx próprio.

---

When updating these rules, edit the plugin (`avilainc/copilot-plugin-avilaops`) and bump the `ref` in this repo's `marketplace.json`. Then re-run `install.ps1`. Do **not** edit this file directly to add new rules — that defeats the plugin's purpose.
