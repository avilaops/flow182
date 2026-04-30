import type { AIProvider, AIMessage, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

/**
 * Exemplo de Custom Provider Plugin
 * 
 * Este arquivo demonstra como criar um provider customizado.
 * Copie e modifique conforme necessário.
 */

export class CustomProvider implements AIProvider {
  readonly name = 'custom';
  readonly prefix = 'custom:';

  private apiKey: string;
  private baseUrl: string;

  constructor(config?: { apiKey?: string; baseUrl?: string }) {
    this.apiKey = config?.apiKey || process.env.CUSTOM_API_KEY || '';
    this.baseUrl = config?.baseUrl || process.env.CUSTOM_BASE_URL || 'https://api.example.com';
  }

  supportsModel(model: string): boolean {
    return model.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    return [
      {
        id: 'custom:model-1',
        name: 'Custom Model 1',
        provider: this.name,
        contextWindow: 8192,
        maxOutputTokens: 4096,
        pricing: { input: 0.001, output: 0.002 },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('CUSTOM_API_KEY not configured');
    }

    const modelName = options.model.replace(this.prefix, '');

    // Adapte esta chamada para sua API específica
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelName,
        messages: options.messages,
        max_tokens: options.maxTokens,
        temperature: options.temperature,
      }),
    });

    if (!response.ok) {
      throw new Error(`Custom API error: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      content: data.choices[0].message.content,
      model: options.model,
      usage: {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      },
      finishReason: data.choices[0].finish_reason,
    };
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<string> {
    if (!this.apiKey) {
      throw new Error('CUSTOM_API_KEY not configured');
    }

    const modelName = options.model.replace(this.prefix, '');

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelName,
        messages: options.messages,
        max_tokens: options.maxTokens,
        temperature: options.temperature,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Custom API error: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ') && line !== 'data: [DONE]') {
          try {
            const data = JSON.parse(line.slice(6));
            const content = data.choices[0]?.delta?.content;
            if (content) {
              yield content;
            }
          } catch (e) {
            // Ignore parse errors
          }
        }
      }
    }
  }

  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) return false;

    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Plugin export (usado pelo plugin-loader)
export default {
  name: 'custom-provider',
  version: '1.0.0',
  provider: CustomProvider,
  metadata: {
    description: 'Custom AI provider example',
    tags: ['custom', 'example'],
    priority: 0,
    configRequired: ['CUSTOM_API_KEY'],
  },
};
