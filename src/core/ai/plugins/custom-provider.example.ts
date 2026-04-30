/**
 * EXEMPLO: Custom Provider Plugin
 * 
 * Este é um exemplo de como criar um provider customizado.
 * 
 * Para usar:
 * 1. Copie este arquivo para ./src/core/ai/plugins/
 * 2. Modifique para se conectar à sua API
 * 3. Configure API key em .env (se necessário)
 * 4. O sistema carrega automaticamente
 * 
 * Ou carregue manualmente:
 * ```typescript
 * import { pluginLoader } from '@/core/ai/plugin-loader';
 * await pluginLoader.loadFromFile('./custom-provider.ts');
 * ```
 */

import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

/**
 * Metadata do plugin
 */
export const metadata = {
  name: 'custom',
  version: '1.0.0',
  author: 'Seu Nome',
  description: 'Provider customizado de exemplo',
  tags: ['custom', 'example'],
  priority: 0,
};

/**
 * Provider customizado
 */
export class CustomProvider implements AIProvider {
  readonly name = 'custom';
  readonly prefix = 'custom:';

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor() {
    this.apiKey = process.env.CUSTOM_API_KEY || '';
    this.baseUrl = process.env.CUSTOM_BASE_URL || 'https://api.custom.com';
  }

  supportsModel(modelId: string): boolean {
    return modelId.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    if (!this.apiKey) {
      return [];
    }

    // Retorne seus modelos aqui
    return [
      {
        id: 'custom:my-model',
        name: 'My Custom Model',
        provider: this.name,
        contextWindow: 4096,
        maxOutputTokens: 2048,
        pricing: {
          inputPerMillion: 0.5,
          outputPerMillion: 1.5,
        },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('CUSTOM_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    // Substitua com sua lógica de API
    const response = await fetch(`${this.baseUrl}/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        messages: options.messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(`Custom API error: ${error.message || response.statusText}`);
    }

    const data = await response.json();

    // Adapte baseado no formato da sua API
    return {
      content: data.choices?.[0]?.message?.content || data.text || '',
      model: options.model,
      provider: this.name,
      finishReason: data.choices?.[0]?.finish_reason || 'stop',
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
      },
      totalTokens: data.usage?.total_tokens || null,
    };
  }

  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    if (!this.apiKey) {
      throw new Error('CUSTOM_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    const response = await fetch(`${this.baseUrl}/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        messages: options.messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Custom API error: ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error('No response body');
    }

    return response.body;
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) {
      return false;
    }

    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
        signal: AbortSignal.timeout(5000),
      });

      return response.ok;
    } catch {
      return false;
    }
  }
}

// Export default para plugin loader
export default new CustomProvider();

// Ou exporte a classe
export const provider = new CustomProvider();
