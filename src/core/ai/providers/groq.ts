import Groq from 'groq-sdk';
import type {
  AIProvider,
  AICompletionOptions,
  AICompletionResult,
  AIModelInfo,
} from '../provider';

const groqClient = new Groq({
  apiKey: process.env.GROQ_API_KEY || 'placeholder',
});

export class GroqProvider implements AIProvider {
  readonly name = 'groq';
  readonly prefix = 'groq:';

  supportsModel(modelId: string): boolean {
    return modelId.startsWith(this.prefix);
  }

  private stripPrefix(modelId: string): string {
    return modelId.startsWith(this.prefix) ? modelId.slice(this.prefix.length) : modelId;
  }

  async listModels(): Promise<AIModelInfo[]> {
    try {
      const models = await groqClient.models.list();
      
      return models.data.map((m) => ({
        id: `${this.prefix}${m.id}`,
        name: m.id,
        provider: this.name,
        contextWindow: (m as any).context_window || 32768,
        maxTokens: 8000,
        pricing: {
          input: 0.05,  // $0.05 por 1M tokens (exemplo)
          output: 0.10, // $0.10 por 1M tokens
        },
      }));
    } catch {
      // Fallback para modelos conhecidos se API falhar
      return [
        {
          id: `${this.prefix}llama-3.3-70b-versatile`,
          name: 'llama-3.3-70b-versatile',
          provider: this.name,
          contextWindow: 32768,
          maxTokens: 8000,
        },
        {
          id: `${this.prefix}llama-3.1-8b-instant`,
          name: 'llama-3.1-8b-instant',
          provider: this.name,
          contextWindow: 8192,
          maxTokens: 4096,
        },
      ];
    }
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const realModel = this.stripPrefix(options.model);

    try {
      const completion = await groqClient.chat.completions.create({
        model: realModel,
        messages: options.messages as any,
        temperature: options.temperature ?? 0.6,
        max_tokens: options.maxTokens ?? 8000,
        stream: false,
      });

      const content = completion.choices[0]?.message?.content || '';
      const totalTokens = completion.usage?.total_tokens || null;

      return {
        content,
        totalTokens,
        model: options.model,
        provider: this.name,
        finishReason: (completion.choices[0]?.finish_reason as any) || 'stop',
      };
    } catch (err: any) {
      throw new Error(`Groq error: ${err.message}`);
    }
  }

  async stream(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>> {
    const realModel = this.stripPrefix(options.model);

    const stream = await groqClient.chat.completions.create({
      model: realModel,
      messages: options.messages as any,
      temperature: options.temperature ?? 0.6,
      max_tokens: options.maxTokens ?? 8000,
      stream: true,
    });

    return new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta?.content;
            if (delta) {
              const encoder = new TextEncoder();
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
            }
          }
          controller.close();
        } catch (err: any) {
          controller.error(err);
        }
      },
    });
  }

  async healthCheck(): Promise<boolean> {
    try {
      await groqClient.models.list();
      return true;
    } catch {
      return false;
    }
  }
}
