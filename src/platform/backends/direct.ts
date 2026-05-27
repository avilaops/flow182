import 'server-only';
import { aiGateway } from '@/core/ai/layer';
import type { AIMode } from '@/core/ai/layer';
import type {
  PlatformClient,
  CompleteOptions,
  CompleteResult,
  EmbedOptions,
  EmbedResult,
  ToolCallOptions,
  ToolCallResult,
} from '../types';
import { PlatformNotImplementedError } from '../types';

/**
 * Mapeia o hint de capability da Platform → modo do AI Router.
 *
 * Conforme `docs/AI/CAMADAS.md §2`: quem escolhe modelo é o Router. Aqui
 * só traduzimos a *intenção* (capability) para o vocabulário do Router (mode).
 */
function capabilityToMode(c: CompleteOptions['capability']): AIMode {
  switch (c) {
    case 'quality':
      return 'agent';
    case 'cheap':
    case 'fast':
    default:
      return 'ask';
  }
}

/**
 * Direct backend — chama o AI Operating Layer (Gateway) diretamente do
 * processo do Flow 182.
 *
 * Migrado em Fase B1: antes chamava `ollamaChatCompletion` direto. Agora
 * delega para `aiGateway.send()`, ganhando automaticamente:
 *   - Roteamento por modo (ask/edit/agent) via Router
 *   - Fallback automático (Fase B5) via `AI_FALLBACK_PROVIDERS`
 *   - Observabilidade de tentativas (`attempts[]`)
 *   - Trocar provider primário por env (`AI_PROVIDER`) sem editar código
 *
 * `embed()` e `runTool()` continuam stubs até a Platform real existir.
 */
export class DirectBackend implements PlatformClient {
  async complete(opts: CompleteOptions): Promise<CompleteResult> {
    const r = await aiGateway.send({
      app: 'flow182',
      mode: capabilityToMode(opts.capability),
      messages: opts.messages,
      params: {
        temperature: opts.temperature,
        maxTokens: opts.maxTokens,
      },
    });
    return {
      content: r.content,
      totalTokens: r.tokens,
      // Reflete o modelo que efetivamente respondeu (importante quando há
      // fallback: pode não ser o primário). Antes era hardcode DEFAULT_MODEL_ID.
      modelUsed: r.model,
    };
  }

  async embed(_opts: EmbedOptions): Promise<EmbedResult> {
    throw new PlatformNotImplementedError('embed');
  }

  async runTool(_opts: ToolCallOptions): Promise<ToolCallResult> {
    throw new PlatformNotImplementedError('runTool');
  }
}
