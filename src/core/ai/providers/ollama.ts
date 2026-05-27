import type {
  AIProvider,
  AICompletionOptions,
  AICompletionResult,
  AIModelInfo,
  AIMessage,
  AIProviderError,
} from '../provider';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_API_KEY = process.env.OLLAMA_API_KEY || '';

export class OllamaProvider implements AIProvider {
  readonly name = 'ollama';
  readonly prefix = 'ollama:';

  private getAuthHeaders(): Record<string, string> {
    return OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {};
  }

  supportsModel(modelId: string): boolean {
    return modelId.startsWith(this.prefix);
  }

  private stripPrefix(modelId: string): string {
    return modelId.startsWith(this.prefix) ? modelId.slice(this.prefix.length) : modelId;
  }

  async listModels(): Promise<AIModelInfo[]> {
    try {
      const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
        cache: 'no-store',
        headers: this.getAuthHeaders(),
      });

      if (!res.ok) return [];

      const data: any = await res.json();
      if (!Array.isArray(data?.models)) return [];

      return data.models.map((m: any) => ({
        id: `${this.prefix}${m.name}`,
        name: m.name,
        provider: this.name,
        contextWindow: m.context_window || 8192,
        maxTokens: m.max_tokens || 4096,
      }));
    } catch {
      return [];
    }
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const realModel = this.stripPrefix(options.model);

    try {
      const res = await fetch(`${OLLAMA_BASE_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders(),
        },
        body: JSON.stringify({
          model: realModel,
          messages: options.messages,
          temperature: options.temperature ?? 0.6,
          max_tokens: options.maxTokens ?? 8000,
          stream: false,
        }),
        signal: AbortSignal.timeout(120_000),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Ollama HTTP ${res.status}: ${text.slice(0, 200)}`);
      }

      const data: any = await res.json();
      const content = data?.choices?.[0]?.message?.content || '';
      const usage = data?.usage || {};
      const totalTokens =
        usage.total_tokens ?? ((usage.prompt_tokens + usage.completion_tokens) || null);

      return {
        content,
        totalTokens,
        model: options.model,
        provider: this.name,
        finishReason: data?.choices?.[0]?.finish_reason || 'stop',
      };
    } catch (err: any) {
      throw new Error(`Ollama error: ${err.message}`);
    }
  }

  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    const realModel = this.stripPrefix(options.model);

    const res = await fetch(`${OLLAMA_BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(),
      },
      body: JSON.stringify({
        model: realModel,
        messages: options.messages,
        temperature: options.temperature ?? 0.6,
        max_tokens: options.maxTokens ?? 8000,
        stream: true,
      }),
      signal: AbortSignal.timeout(120_000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Ollama stream failed: ${res.status} ${text.slice(0, 200)}`);
    }

    return res.body!;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const res = await fetch(`${OLLAMA_BASE_URL}/api/version`, {
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
