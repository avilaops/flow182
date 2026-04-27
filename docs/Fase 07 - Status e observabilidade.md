Você está implementando o módulo de Status e Observabilidade do Flow182.

Objetivo:
Tornar visível o estado real de cada deploy disparado pela Fase 06.
Hoje a row em `deployments` é gravada com `status='ok'` ou `'pending'`
no momento da criação, mas Vercel demora segundos a minutos para terminar
o build. Falta um mecanismo para reconciliar esse estado.

Requisitos:

1. Helper de polling em /src/modules/integrations/vercel/index.ts:
- getDeploymentStatus(userId, deploymentId) → { state, url }
- usar GET https://api.vercel.com/v13/deployments/{id}
- mapear `state` (BUILDING|QUEUED|INITIALIZING → 'pending';
                READY → 'ok';
                ERROR|CANCELED → 'error')

2. Reconciliador em /src/modules/projects/deployments.ts:
- syncDeploymentStatus(deploymentId) → DeploymentRow
- lê row, se provider='vercel' e status='pending' chama getDeploymentStatus,
  faz UPDATE com novo status/url/error
- sem-op para provider='github' (status já é definitivo após push).

3. Endpoint GET /api/projects/[id]/deploy/route.ts:
- autenticado + ownership
- chama listDeployments(id, 5)
- para rows pending de Vercel: tenta sync inline (best-effort, timeout curto)
- retorna { deployments } com estados atualizados.

4. Coluna metadata.vercelId já existe; usá-la para localizar o deployment
   no provider. Se ausente, manter como pending sem erro.

5. Logs: cada sync deve logar `[deployments:sync]` com id+status.

Regras:
- nunca expor tokens; usar token do user via integrations table.
- não fazer polling em loop — só sob demanda (request do user).
- se token ausente, manter row inalterada (não marcar como erro).

Objetivo final:
Ao abrir a UI do projeto, GET /deploy retorna status atual reconciliado
com o provider, sem precisar de webhook server-side.
