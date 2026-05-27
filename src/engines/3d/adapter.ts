import type { EngineAdapter, EngineGenerateInput, EngineGenerateOutput } from '../types';

/**
 * 3D engine — placeholder (Fase 05 doc: "apenas estrutura base").
 *
 * Devolve um artefato mínimo A-Frame/Three.js para validar o contrato
 * end-to-end (orchestrator → engine) sem precisar do pipeline real.
 * Substituir por integração WebXR / GLTF quando a Fase 2 da empresa
 * subir.
 */
const PLACEHOLDER_HTML = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>3D scene placeholder</title>
  </head>
  <body style="margin:0">
    <!-- TODO: integrar A-Frame / Three.js (Fase 2). Este é um placeholder. -->
    <div style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif">
      3D engine placeholder — pipeline ainda não disponível.
    </div>
  </body>
</html>`;

export const threeDEngineAdapter: EngineAdapter = {
  kind: '3d',
  async generateProject(_input: EngineGenerateInput): Promise<EngineGenerateOutput> {
    return {
      reply: '[3d engine placeholder]',
      artifact: PLACEHOLDER_HTML,
      model: 'placeholder',
      tokens: null,
    };
  },
  async build(_projectId: string): Promise<void> {
    console.warn('[engine:3d] build is a no-op placeholder');
  },
  async deploy(_projectId: string): Promise<void> {
    console.warn('[engine:3d] deploy is a no-op placeholder');
  },
};
