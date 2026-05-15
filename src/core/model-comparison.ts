/**
 * Model Comparison Tool - Compara modelos side-by-side
 * 
 * Útil para:
 * - Comparar qualidade de respostas
 * - Benchmark de velocidade
 * - Análise de custos
 * - Escolher melhor modelo para produção
 */

import { ai } from './ai';
import type { AIMessage, AICompletionResult } from './ai/provider';

export interface ComparisonResult {
  model: string;
  provider: string;
  result: AICompletionResult;
  latencyMs: number;
  estimatedCost: number;
  error?: string;
}

export interface ComparisonReport {
  prompt: string;
  models: string[];
  results: ComparisonResult[];
  winner: {
    fastest: string;
    cheapest: string;
    longestResponse: string;
  };
  totalTime: number;
}

class ModelComparison {
  /**
   * Compara múltiplos modelos com o mesmo prompt
   */
  async compare(
    models: string[],
    messages: AIMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      parallel?: boolean;
    },
  ): Promise<ComparisonReport> {
    const startTime = Date.now();
    const results: ComparisonResult[] = [];

    const executeModel = async (model: string): Promise<ComparisonResult> => {
      const modelStartTime = Date.now();

      try {
        const result = await ai.complete({
          model,
          messages,
          temperature: options?.temperature ?? 0.7,
          maxTokens: options?.maxTokens ?? 2000,
        });

        const latencyMs = Date.now() - modelStartTime;

        // Estima custo (aproximado: 4 chars = 1 token)
        const promptTokens = Math.ceil(
          messages.map((m) => m.content).join('').length / 4,
        );
        const completionTokens = Math.ceil(result.content.length / 4);

        // Busca pricing do modelo
        const allModels = await ai.listModels();
        const modelInfo = allModels.find((m) => m.id === model);
        const pricing = modelInfo?.pricing;

        let estimatedCost = 0;
        if (pricing) {
          const inputPerMillion = pricing.inputPerMillion ?? pricing.input ?? 0;
          const outputPerMillion = pricing.outputPerMillion ?? pricing.output ?? 0;
          estimatedCost =
            (promptTokens / 1_000_000) * inputPerMillion +
            (completionTokens / 1_000_000) * outputPerMillion;
        }

        return {
          model,
          provider: result.provider,
          result,
          latencyMs,
          estimatedCost,
        };
      } catch (err: any) {
        return {
          model,
          provider: 'unknown',
          result: {
            content: '',
            model,
            provider: 'unknown',
            finishReason: 'error',
            totalTokens: 0,
          },
          latencyMs: Date.now() - modelStartTime,
          estimatedCost: 0,
          error: err.message,
        };
      }
    };

    // Executa em paralelo ou sequencial
    if (options?.parallel) {
      const promises = models.map((model) => executeModel(model));
      results.push(...(await Promise.all(promises)));
    } else {
      for (const model of models) {
        results.push(await executeModel(model));
      }
    }

    // Determina winners
    const successfulResults = results.filter((r) => !r.error);

    const fastest =
      successfulResults.length > 0
        ? successfulResults.reduce((a, b) => (a.latencyMs < b.latencyMs ? a : b))
        : null;

    const cheapest =
      successfulResults.length > 0
        ? successfulResults.reduce((a, b) =>
            a.estimatedCost < b.estimatedCost ? a : b,
          )
        : null;

    const longestResponse =
      successfulResults.length > 0
        ? successfulResults.reduce((a, b) =>
            a.result.content.length > b.result.content.length ? a : b,
          )
        : null;

    return {
      prompt: messages[messages.length - 1].content,
      models,
      results,
      winner: {
        fastest: fastest?.model || 'none',
        cheapest: cheapest?.model || 'none',
        longestResponse: longestResponse?.model || 'none',
      },
      totalTime: Date.now() - startTime,
    };
  }

  /**
   * Compara modelos recomendados para uma tarefa
   */
  async compareRecommended(
    prompt: string,
    count: number = 3,
  ): Promise<ComparisonReport> {
    const { smartModelRouter } = await import('./ai/smart-router');

    const task = smartModelRouter.analyzeTask(prompt);
    const recommendations = smartModelRouter.compareModels(task);

    // Pega os N primeiros modelos únicos
    const models = recommendations
      .map((r) => r.model)
      .filter((m, i, arr) => arr.indexOf(m) === i)
      .slice(0, count);

    return this.compare(models, [{ role: 'user', content: prompt }]);
  }

  /**
   * Formata relatório para exibição
   */
  formatReport(report: ComparisonReport): string {
    const lines: string[] = [];

    lines.push('# Model Comparison Report');
    lines.push('');
    lines.push(`**Prompt:** ${report.prompt.slice(0, 100)}${report.prompt.length > 100 ? '...' : ''}`);
    lines.push(`**Models Tested:** ${report.models.length}`);
    lines.push(`**Total Time:** ${report.totalTime}ms`);
    lines.push('');

    lines.push('## Results');
    lines.push('');
    lines.push(
      '| Model | Provider | Latency | Cost | Response Length | Status |',
    );
    lines.push('|-------|----------|---------|------|----------------|--------|');

    report.results.forEach((r) => {
      const cost = r.estimatedCost > 0 ? `$${r.estimatedCost.toFixed(6)}` : 'Free';
      const status = r.error ? '❌ Error' : '✅ OK';
      const length = r.result.content.length;

      lines.push(
        `| ${r.model} | ${r.provider} | ${r.latencyMs}ms | ${cost} | ${length} chars | ${status} |`,
      );
    });

    lines.push('');
    lines.push('## Winners');
    lines.push('');
    lines.push(`- 🏃 **Fastest:** ${report.winner.fastest}`);
    lines.push(`- 💰 **Cheapest:** ${report.winner.cheapest}`);
    lines.push(`- 📝 **Longest Response:** ${report.winner.longestResponse}`);

    return lines.join('\n');
  }
}

// Singleton
export const modelComparison = new ModelComparison();
