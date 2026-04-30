import type { AIProvider, AIMessage, AICompletionOptions, AICompletionResult, AIModelInfo } from '../provider';

export class ReplicateProvider implements AIProvider {
  readonly name = 'replicate';
  readonly prefix = 'replicate:';

  private apiKey: string;
  private baseUrl = 'https://api.replicate.com/v1';

  constructor() {
    this.apiKey = process.env.REPLICATE_API_TOKEN || '';
  }

  supportsModel(model: string): boolean {
    return model.startsWith(this.prefix);
  }

  async listModels(): Promise<AIModelInfo[]> {
    return [
      {
        id: 'replicate:meta/llama-2-70b-chat',
        name: 'Llama 2 70B Chat',
        provider: this.name,
        contextWindow: 4096,
        maxOutputTokens: 4096,
        pricing: { input: 0.00065, output: 0.00275 },
      },
      {
        id: 'replicate:meta/llama-2-13b-chat',
        name: 'Llama 2 13B Chat',
        provider: this.name,
        contextWindow: 4096,
        maxOutputTokens: 4096,
        pricing: { input: 0.0001, output: 0.0005 },
      },
      {
        id: 'replicate:mistralai/mistral-7b-instruct-v0.2',
        name: 'Mistral 7B Instruct',
        provider: this.name,
        contextWindow: 8192,
        maxOutputTokens: 4096,
        pricing: { input: 0.00005, output: 0.00025 },
      },
      {
        id: 'replicate:meta/codellama-70b-instruct',
        name: 'CodeLlama 70B Instruct',
        provider: this.name,
        contextWindow: 4096,
        maxOutputTokens: 4096,
        pricing: { input: 0.00065, output: 0.00275 },
        features: ['code'],
      },
    ];
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    if (!this.apiKey) {
      throw new Error('REPLICATE_API_TOKEN not configured');
    }

    const modelPath = options.model.replace(this.prefix, '');
    const prompt = this.messagesToPrompt(options.messages);

    // Create prediction
    const createResponse = await fetch(`${this.baseUrl}/predictions`, {
      method: 'POST',
      headers: {
        'Authorization': `Token ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: await this.getModelVersion(modelPath),
        input: {
          prompt,
          max_new_tokens: options.maxTokens || 4096,
          temperature: options.temperature || 0.7,
          top_p: options.topP || 0.9,
        },
      }),
    });

    if (!createResponse.ok) {
      const error = await createResponse.json();
      throw new Error(`Replicate API error: ${error.detail || createResponse.statusText}`);
    }

    const prediction = await createResponse.json();

    // Poll for completion
    let result = prediction;
    while (result.status === 'starting' || result.status === 'processing') {
      await new Promise((resolve) => setTimeout(resolve, 500));
      
      const pollResponse = await fetch(`${this.baseUrl}/predictions/${result.id}`, {
        headers: {
          'Authorization': `Token ${this.apiKey}`,
        },
      });

      if (!pollResponse.ok) {
        throw new Error('Failed to poll prediction');
      }

      result = await pollResponse.json();
    }

    if (result.status === 'failed') {
      throw new Error(`Prediction failed: ${result.error}`);
    }

    const content = Array.isArray(result.output) ? result.output.join('') : result.output;

    return {
      content,
      model: options.model,
      usage: {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
      },
      finishReason: 'stop',
      metadata: {
        predictionId: result.id,
        metrics: result.metrics,
      },
    };
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<string> {
    if (!this.apiKey) {
      throw new Error('REPLICATE_API_TOKEN not configured');
    }

    const modelPath = options.model.replace(this.prefix, '');
    const prompt = this.messagesToPrompt(options.messages);

    const createResponse = await fetch(`${this.baseUrl}/predictions`, {
      method: 'POST',
      headers: {
        'Authorization': `Token ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'wait',
      },
      body: JSON.stringify({
        version: await this.getModelVersion(modelPath),
        input: {
          prompt,
          max_new_tokens: options.maxTokens || 4096,
          temperature: options.temperature || 0.7,
        },
        stream: true,
      }),
    });

    if (!createResponse.ok) {
      throw new Error(`Replicate API error: ${createResponse.statusText}`);
    }

    const reader = createResponse.body?.getReader();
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
        if (line.startsWith('event: output')) {
          const nextLine = lines[lines.indexOf(line) + 1];
          if (nextLine?.startsWith('data: ')) {
            try {
              const data = JSON.parse(nextLine.slice(6));
              yield data;
            } catch (e) {
              // Ignore parse errors
            }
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
          'Authorization': `Token ${this.apiKey}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  private async getModelVersion(modelPath: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/models/${modelPath}`, {
      headers: {
        'Authorization': `Token ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get model version for ${modelPath}`);
    }

    const data = await response.json();
    return data.latest_version.id;
  }

  private messagesToPrompt(messages: AIMessage[]): string {
    return messages
      .map((msg) => {
        if (msg.role === 'system') return msg.content;
        if (msg.role === 'user') return `User: ${msg.content}`;
        if (msg.role === 'assistant') return `Assistant: ${msg.content}`;
        return msg.content;
      })
      .join('\n\n');
  }
}
