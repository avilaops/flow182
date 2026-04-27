import type { EngineAdapter, EngineGenerateInput, EngineGenerateOutput } from '../types';

/**
 * Unity engine — placeholder (Fase 05 doc: "apenas estrutura base").
 * Pipeline real (Unity Cloud Build / .unitypackage) entra na Fase 4
 * da empresa.
 */
const PLACEHOLDER_SCENE = `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!29 &1
OcclusionCullingSettings:
  m_ObjectHideFlags: 0
  serializedVersion: 2
# placeholder Unity scene — pipeline real ainda não disponível.
`;

export const unityEngineAdapter: EngineAdapter = {
  kind: 'unity',
  async generateProject(_input: EngineGenerateInput): Promise<EngineGenerateOutput> {
    return {
      reply: '[unity engine placeholder]',
      artifact: PLACEHOLDER_SCENE,
      model: 'placeholder',
      tokens: null,
    };
  },
  async build(_projectId: string): Promise<void> {
    console.warn('[engine:unity] build is a no-op placeholder');
  },
  async deploy(_projectId: string): Promise<void> {
    console.warn('[engine:unity] deploy is a no-op placeholder');
  },
};
