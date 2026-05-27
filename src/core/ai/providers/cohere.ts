/**
 * Cohere Provider
 * 
 * Modelos: Command R+, Command R, Command Light
 * API: https://docs.cohere.com/reference/chat
 */

import type { AIProvider, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class CohereProvider implements AIProvider {
  readonly name = 'cohere';
  readonly prefix = 'cohere:';

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor() {
    this.apiKey = process.env.COHERE_API_KEY || '';
    this.baseUrl = process.env.COHERE_BASE_URL || 'https://api.cohere.ai/v1';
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
        id: 'cohere:command-r-plus',
        name: 'Command R+',
        provider: this.name,
        contextWindow: 128000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 3.0,
          outputPerMillion: 15.0,
        },
      },
      {
        id: 'cohere:command-r',
        name: 'Command R',
        provider: this.name,
        contextWindow: 128000,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 0.5,
          outputPerMillion: 1.5,
        },
      },
      {
        id: 'cohere:command-light',
        name: 'Command Light',
        provider: this.name,
        contextWindow: 4096,
        maxOutputTokens: 4096,
        pricing: {
          inputPerMillion: 0.3,
          outputPerMillion: 0.6,
        },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('COHERE_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    // Cohere usa formato diferente
    const lastMessage = options.messages[options.messages.length - 1];
    const chatHistory = options.messages.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? 'CHATBOT' : 'USER',
      message: m.content,
    }));

    const response = await fetch(`${this.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        message: lastMessage.content,
        chat_history: chatHistory,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens,
        stream: false,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Unknown error' }));
      throw new Error(`Cohere API error: ${error.message || response.statusText}`);
    }

    const data = await response.json();

    return {
      content: data.text,
      model: options.model,
      provider: this.name,
      finishReason: data.finish_reason,
      usage: {
        promptTokens: data.meta?.tokens?.input_tokens || 0,
        completionTokens: data.meta?.tokens?.output_tokens || 0,
        totalTokens:
          (data.meta?.tokens?.input_tokens || 0) +
          (data.meta?.tokens?.output_tokens || 0),
      },
      totalTokens:
        (data.meta?.tokens?.input_tokens || 0) +
        (data.meta?.tokens?.output_tokens || 0),
    };
  }

  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    if (!this.apiKey) {
      throw new Error('COHERE_API_KEY not configured');
    }

    const modelId = options.model.replace(this.prefix, '');

    const lastMessage = options.messages[options.messages.length - 1];
    const chatHistory = options.messages.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? 'CHATBOT' : 'USER',
      message: m.content,
    }));

    const response = await fetch(`${this.baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: modelId,
        message: lastMessage.content,
        chat_history: chatHistory,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens,
        stream: true,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Unknown error' }));
      throw new Error(`Cohere API error: ${error.message || response.statusText}`);
    }

    if (!response.body) {
      throw new Error('No response body from Cohere');
    }

    return response.body;
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) {
      return false;
    }

    try {
      // Cohere não tem endpoint de modelos público, usa check-api-key
      const response = await fetch(`${this.baseUrl}/check-api-key`, {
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
