/**
 * Mistral AI Provider
 * 
 * Modelos: Mistral Large, Mistral Medium, Mistral Small
 * API: https://docs.mistral.ai/api/
 */

import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class MistralProvider implements AIProvider {
  readonly name = 'mistral';
  readonly prefix = 'mistral:';

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor() {
    this.apiKey = process.env.MISTRAL_API_KEY || '';
    this.baseUrl = process.env.MISTRAL_BASE_URL || 'https://api.mistral.ai/v1';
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
        id: 'mistral:mistral-large-latest',
        name: 'Mistral Large',
        provider: this.name,
        contextWindow: 32000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 4.0,
          outputPerMillion: 12.0,
        },
      },
      {
        id: 'mistral:mistral-medium-latest',
        name: 'Mistral Medium',
        provider: this.name,
        contextWindow: 32000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 2.7,
          outputPerMillion: 8.1,
        },
      },
      {
        id: 'mistral:mistral-small-latest',
        name: 'Mistral Small',
        provider: this.name,
        contextWindow: 32000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 1.0,
          outputPerMillion: 3.0,
        },
      },
      {
        id: 'mistral:codestral-latest',
        name: 'Codestral',
        provider: this.name,
        contextWindow: 32000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 1.0,
          outputPerMillion: 3.0,
        },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('MISTRAL_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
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
        stream: false,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(`Mistral API error: ${error.message || response.statusText}`);
    }

    const data = await response.json();
    const choice = data.choices[0];

    return {
      content: choice.message.content,
      model: options.model,
      provider: this.name,
      finishReason: choice.finish_reason,
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0,
      },
      totalTokens: data.usage?.total_tokens || null,
    };
  }

  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    if (!this.apiKey) {
      throw new Error('MISTRAL_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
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
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(`Mistral API error: ${error.message || response.statusText}`);
    }

    if (!response.body) {
      throw new Error('No response body from Mistral');
    }

    return response.body;
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) {
      return false;
    }

    try {
      const response = await fetch(`${this.baseUrl}/models`, {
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
