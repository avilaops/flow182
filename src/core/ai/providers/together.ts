import type { AIProvider, AIMessage, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class TogetherProvider implements AIProvider {
  readonly name = 'together';
  readonly prefix = 'together:';

  private apiKey: string;
  private baseUrl = 'https://api.together.xyz/v1';

  constructor() {
    this.apiKey = process.env.TOGETHER_API_KEY || '';
  }

  supportsModel(model: string): boolean {
    return model.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    return [
      {
        id: 'together:meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo',
        name: 'Llama 3.1 405B Instruct Turbo',
        provider: this.name,
        contextWindow: 130000,
        maxOutputTokens: 4096,
        pricing: { input: 0.0035, output: 0.0035 },
      },
      {
        id: 'together:meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo',
        name: 'Llama 3.1 70B Instruct Turbo',
        provider: this.name,
        contextWindow: 130000,
        maxOutputTokens: 4096,
        pricing: { input: 0.00088, output: 0.00088 },
      },
      {
        id: 'together:meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo',
        name: 'Llama 3.1 8B Instruct Turbo',
        provider: this.name,
        contextWindow: 130000,
        maxOutputTokens: 4096,
        pricing: { input: 0.0002, output: 0.0002 },
      },
      {
        id: 'together:mistralai/Mixtral-8x22B-Instruct-v0.1',
        name: 'Mixtral 8x22B Instruct',
        provider: this.name,
        contextWindow: 65536,
        maxOutputTokens: 4096,
        pricing: { input: 0.0012, output: 0.0012 },
      },
      {
        id: 'together:Qwen/Qwen2.5-72B-Instruct-Turbo',
        name: 'Qwen 2.5 72B Instruct Turbo',
        provider: this.name,
        contextWindow: 32768,
        maxOutputTokens: 4096,
        pricing: { input: 0.0006, output: 0.0006 },
      },
      {
        id: 'together:deepseek-ai/deepseek-llm-67b-chat',
        name: 'DeepSeek LLM 67B Chat',
        provider: this.name,
        contextWindow: 4096,
        maxOutputTokens: 4096,
        pricing: { input: 0.0009, output: 0.0009 },
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('TOGETHER_API_KEY not configured');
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
        stop: options.stop,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Together API error: ${error.error?.message || response.statusText}`);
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
    };
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<string> {
    if (!this.apiKey) {
      throw new Error('TOGETHER_API_KEY not configured');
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
      throw new Error(`Together API error: ${response.statusText}`);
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
      const response = await fetch(`${this.baseUrl}/models`, {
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
