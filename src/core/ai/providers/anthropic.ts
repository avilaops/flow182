/**
 * Anthropic Provider - Integração com Claude API
 * 
 * Suporta: Claude 3.5 Sonnet, Claude 3 Opus, Claude 3 Haiku
 * Pricing: https://www.anthropic.com/pricing
 */

import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';
  readonly prefix = 'anthropic:';

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor() {
    this.apiKey = process.env.ANTHROPIC_API_KEY || '';
    this.baseUrl = process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com/v1';
  }

  supportsModel(modelId: string): boolean {
    return modelId.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    if (!this.apiKey) {
      return [];
    }

    return [
      {
        id: 'anthropic:claude-3-5-sonnet-20241022',
        name: 'Claude 3.5 Sonnet',
        provider: this.name,
        contextWindow: 200000,
        maxOutputTokens: 8192,
        pricing: {
          inputPerMillion: 3.0,
          outputPerMillion: 15.0,
        },
      },
      {
        id: 'anthropic:claude-3-opus-20240229',
        name: 'Claude 3 Opus',
        provider: this.name,
        contextWindow: 200000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 15.0,
          outputPerMillion: 75.0,
        },
      },
      {
        id: 'anthropic:claude-3-haiku-20240307',
        name: 'Claude 3 Haiku',
        provider: this.name,
        contextWindow: 200000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 0.25,
          outputPerMillion: 1.25,
        },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('ANTHROPIC_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    // Anthropic usa formato diferente: system message separado
    const systemMessage = options.messages.find((m) => m.role === 'system');
    const messages = options.messages.filter((m) => m.role !== 'system');

    const response = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: modelId,
        messages,
        system: systemMessage?.content,
        max_tokens: options.maxTokens || 4096,
        temperature: options.temperature ?? 0.7,
        stream: false,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(`Anthropic API error: ${error.error?.message || response.statusText}`);
    }

    const data = await response.json();

    return {
      content: data.content[0].text,
      model: options.model,
      provider: this.name,
      finishReason: data.stop_reason,
      usage: {
        promptTokens: data.usage?.input_tokens || 0,
        completionTokens: data.usage?.output_tokens || 0,
        totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
      totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
    };
  }

  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    if (!this.apiKey) {
      throw new Error('ANTHROPIC_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    const systemMessage = options.messages.find((m) => m.role === 'system');
    const messages = options.messages.filter((m) => m.role !== 'system');

    const response = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: modelId,
        messages,
        system: systemMessage?.content,
        max_tokens: options.maxTokens || 4096,
        temperature: options.temperature ?? 0.7,
        stream: true,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(`Anthropic API error: ${error.error?.message || response.statusText}`);
    }

    if (!response.body) {
      throw new Error('No response body from Anthropic');
    }

    return response.body;
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) {
      return false;
    }

    try {
      // Anthropic não tem endpoint de health, fazemos uma request mínima
      const response = await fetch(`${this.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
        }),
        signal: AbortSignal.timeout(5000),
      });

      return response.ok;
    } catch {
      return false;
    }
  }
}
