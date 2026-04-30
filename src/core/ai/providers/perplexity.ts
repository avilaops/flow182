import type { AIProvider, AIMessage, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class PerplexityProvider implements AIProvider {
  readonly name = 'perplexity';
  readonly prefix = 'perplexity:';

  private apiKey: string;
  private baseUrl = 'https://api.perplexity.ai';

  constructor() {
    this.apiKey = process.env.PERPLEXITY_API_KEY || '';
  }

  supportsModel(model: string): boolean {
    return model.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    return [
      {
        id: 'perplexity:sonar-pro',
        name: 'Sonar Pro',
        provider: this.name,
        contextWindow: 127072,
        maxOutputTokens: 4096,
        pricing: { input: 0.001, output: 0.001 },
        features: ['web-search', 'citations'],
      },
      {
        id: 'perplexity:sonar',
        name: 'Sonar',
        provider: this.name,
        contextWindow: 127072,
        maxOutputTokens: 4096,
        pricing: { input: 0.0002, output: 0.0002 },
        features: ['web-search', 'citations'],
      },
      {
        id: 'perplexity:sonar-reasoning',
        name: 'Sonar Reasoning',
        provider: this.name,
        contextWindow: 127072,
        maxOutputTokens: 4096,
        pricing: { input: 0.001, output: 0.005 },
        features: ['reasoning', 'web-search'],
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('PERPLEXITY_API_KEY not configured');
    }

    const modelName = options.model.replace(this.prefix, '');

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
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
        top_p: options.topP,
        stream: false,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Perplexity API error: ${error.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const choice = data.choices[0];

    return {
      content: choice.message.content,
      model: options.model,
      usage: {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      },
      finishReason: choice.finish_reason,
      metadata: {
        citations: data.citations,
      },
    };
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<string> {
    if (!this.apiKey) {
      throw new Error('PERPLEXITY_API_KEY not configured');
    }

    const modelName = options.model.replace(this.prefix, '');

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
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
      throw new Error(`Perplexity API error: ${response.statusText}`);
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
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'sonar',
          messages: [{ role: 'user', content: 'test' }],
          max_tokens: 1,
        }),
      });
      return response.ok || response.status === 400;
    } catch {
      return false;
    }
  }
}
