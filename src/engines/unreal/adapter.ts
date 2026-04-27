import type { EngineAdapter, EngineGenerateInput, EngineGenerateOutput } from '../types';

/**
 * Unreal engine — placeholder (Fase 05 doc: "apenas estrutura base").
 * Pipeline real (UE plugins / render farm / packaging) entra na Fase 5
 * da empresa.
 */
const PLACEHOLDER_UPROJECT = `{
  "FileVersion": 3,
  "EngineAssociation": "5.4",
  "Category": "",
  "Description": "placeholder Unreal project — pipeline real ainda não disponível.",
  "Modules": []
}
`;

export const unrealEngineAdapter: EngineAdapter = {
  kind: 'unreal',
  async generateProject(_input: EngineGenerateInput): Promise<EngineGenerateOutput> {
    return {
      reply: '[unreal engine placeholder]',
      artifact: PLACEHOLDER_UPROJECT,
      model: 'placeholder',
      tokens: null,
    };
  },
  async build(_projectId: string): Promise<void> {
    console.warn('[engine:unreal] build is a no-op placeholder');
  },
  async deploy(_projectId: string): Promise<void> {
    console.warn('[engine:unreal] deploy is a no-op placeholder');
  },
};
