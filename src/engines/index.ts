/**
 * Engine registry — único ponto de resolução de capability layer.
 *
 * O orchestrator (src/core/orchestrator) chama `getEngine(kind)` e recebe
 * o adapter correto. Adicionar uma nova engine = registrar aqui, sem tocar
 * em nenhum endpoint nem no core de IA.
 */
import type { EngineAdapter, EngineKind } from './types';
import { webEngineAdapter } from './web/adapter';
import { threeDEngineAdapter } from './3d/adapter';
import { gpuEngineAdapter } from './gpu/adapter';
import { unityEngineAdapter } from './unity/adapter';
import { unrealEngineAdapter } from './unreal/adapter';

const REGISTRY: Record<EngineKind, EngineAdapter> = {
  web: webEngineAdapter,
  '3d': threeDEngineAdapter,
  gpu: gpuEngineAdapter,
  unity: unityEngineAdapter,
  unreal: unrealEngineAdapter,
  // 'simulation' é alias semântico — o orchestrator pode trocar por unity/unreal
  // via hint no futuro. Por hoje resolve para unity (mais leve a integrar).
  simulation: unityEngineAdapter,
};

export function getEngine(kind: EngineKind = 'web'): EngineAdapter {
  return REGISTRY[kind] ?? webEngineAdapter;
}

export function listEngines(): EngineKind[] {
  return Object.keys(REGISTRY) as EngineKind[];
}

export type {
  EngineAdapter,
  EngineKind,
  EngineGenerateInput,
  EngineGenerateOutput,
  EngineCreateProjectInput,
  EngineCreateProjectOutput,
  EngineGenerateComponentInput,
  EngineGenerateComponentOutput,
} from './types';
