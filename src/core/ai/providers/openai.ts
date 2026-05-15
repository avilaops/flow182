/**
 * OpenAI Provider - Integração com OpenAI API
 * 
 * Suporta: GPT-4, GPT-4 Turbo, GPT-3.5 Turbo
 * Pricing: https://openai.com/pricing
 */

import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class OpenAIProvider implements AIProvider {
  readonly name = 'openai';
  readonly prefix = 'openai:';

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY || '';
    this.baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  }

  supportsModel(modelId: string): boolean {
    return modelId.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    if (!this.apiKey) {
      return [];
    }

    // Modelos populares OpenAI
    return [
      {
        id: 'openai:gpt-4-turbo',
        name: 'GPT-4 Turbo',
        provider: this.name,
        contextWindow: 128000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 10.0,
          outputPerMillion: 30.0,
        },
      },
      {
        id: 'openai:gpt-4',
        name: 'GPT-4',
        provider: this.name,
        contextWindow: 8192,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 30.0,
          outputPerMillion: 60.0,
        },
      },
      {
        id: 'openai:gpt-3.5-turbo',
        name: 'GPT-3.5 Turbo',
        provider: this.name,
        contextWindow: 16385,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 0.5,
          outputPerMillion: 1.5,
        },
      },
      {
        id: 'openai:gpt-4o',
        name: 'GPT-4o',
        provider: this.name,
        contextWindow: 128000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 5.0,
          outputPerMillion: 15.0,
        },
      },
      {
        id: 'openai:gpt-4o-mini',
        name: 'GPT-4o Mini',
        provider: this.name,
        contextWindow: 128000,
        maxOutputTokens: 16384,
        pricing: {
          inputPerMillion: 0.15,
          outputPerMillion: 0.6,
        },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY not configured');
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
      const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(`OpenAI API error: ${error.error?.message || response.statusText}`);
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
      throw new Error('OPENAI_API_KEY not configured');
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
      const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
      throw new Error(`OpenAI API error: ${error.error?.message || response.statusText}`);
    }

    if (!response.body) {
      throw new Error('No response body from OpenAI');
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
