import 'server-only';
import { ollamaChatCompletion, DEFAULT_MODEL_ID } from '@/core/ai/ollama';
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
 * Direct backend — chama os providers de IA diretamente do processo do Flow 182.
 *
 * É o backend "default" enquanto a Platform real (serviço HTTP) não existe.
 * Implementa apenas `complete()` — `embed()` e `runTool()` lançam erro explícito.
 */
export class DirectBackend implements PlatformClient {
  async complete(opts: CompleteOptions): Promise<CompleteResult> {
    const r = await ollamaChatCompletion({
      model: DEFAULT_MODEL_ID,
      messages: opts.messages,
      temperature: opts.temperature,
      max_tokens: opts.maxTokens,
    });
    return {
      content: r.content,
      totalTokens: r.total_tokens,
      modelUsed: DEFAULT_MODEL_ID,
    };
  }

  async embed(_opts: EmbedOptions): Promise<EmbedResult> {
    throw new PlatformNotImplementedError('embed');
  }

  async runTool(_opts: ToolCallOptions): Promise<ToolCallResult> {
    throw new PlatformNotImplementedError('runTool');
  }
}
