Você está integrando o onboarding atual ao pipeline modular (Fase 04).

Hoje `/api/onboarding` chama o LLM e gera UM HTML monolítico (modo legacy).
Os fases 01–09 já entregaram um pipeline determinístico
(`runFullProjectBuild`) que cria projeto + project_files + metadata
sem depender de LLM. Falta plugar isso no fluxo do usuário.

Objetivo:
Permitir que `/api/onboarding` opere em dois modos:
- `mode: 'legacy'` (default) → comportamento atual (LLM + HTML).
- `mode: 'modular'` → chama `runFullProjectBuild` e devolve
  `{ project_id, slug, files, errors, classifier }`.

Requisitos:

1. Aceitar `mode` no body. Default `'legacy'` (compat).
2. Quando `mode === 'modular'`:
   - Validar `answers.project_type` e `answers.name`.
   - Chamar `runFullProjectBuild({ userId, projectName, answers })`.
   - Decrementar 1 crédito (igual ao legacy).
   - Logar via `logLlmCall` com `model='builder:modular'` e `tokens=null`.
   - Retornar `{ project_id, slug, files, errors, classifier, mode: 'modular' }`.
3. Manter rate-limit `onboarding:user:${id}` 10/60s para os dois modos.
4. Manter validação de créditos (>0).
5. Erros do pipeline modular viram 500 com `{ error: '...' }`,
   sem expor stack.
6. Atualizar `OnboardingClient` (UI) com toggle "Modo modular (beta)" que
   envia `mode: 'modular'`. Quando recebe resposta modular, redireciona
   para `/app/{project_id}/files` (Fase 09) em vez de mostrar HTML.

Regras:
- Não duplicar criação de projeto: o pipeline já cria via `createProjectStep`.
- Não chamar LLM no modo modular.
- Reusar exatamente as mesmas validações e rate-limit do legacy.
- Tipos: `mode: 'legacy' | 'modular'`.

Objetivo final:
Usuário responde o questionário, escolhe modo modular, recebe um projeto
real com árvore de arquivos no banco e é levado direto para a página de
arquivos (Fase 09) — sem LLM, sem HTML monolítico, em <1s.
