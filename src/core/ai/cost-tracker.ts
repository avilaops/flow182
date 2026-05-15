/**
 * AI Cost Tracker - Rastreamento de custos por provider
 * 
 * Calcula custos baseado em:
 * - Input tokens
 * - Output tokens
 * - Pricing de cada provider/modelo
 * 
 * Permite:
 * - Rastrear custos por usuário
 * - Rastrear custos por projeto
 * - Definir budgets
 * - Alertas de budget
 */

import type { AIModelInfo } from './provider';

type PricingInfo = NonNullable<AIModelInfo['pricing']>;

export interface CostEntry {
  userId: number;
  projectId?: number | null;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  inputCost: number;
  outputCost: number;
  totalCost: number;
  timestamp: number;
}

export interface CostStats {
  totalCost: number;
  byProvider: Record<string, number>;
  byModel: Record<string, number>;
  byUser: Record<number, number>;
  entries: number;
}

class AICostTracker {
  private costs: CostEntry[] = [];
  private readonly MAX_ENTRIES = 10000; // Mantém últimas 10k entradas

  /**
   * Calcula custo baseado em tokens e pricing
   */
  calculateCost(
    inputTokens: number,
    outputTokens: number,
    pricing?: PricingInfo,
  ): { inputCost: number; outputCost: number; totalCost: number } {
    if (!pricing) {
      return { inputCost: 0, outputCost: 0, totalCost: 0 };
    }

    const inputPerMillion = pricing.inputPerMillion ?? pricing.input ?? 0;
    const outputPerMillion = pricing.outputPerMillion ?? pricing.output ?? 0;
    const inputCost = (inputTokens / 1_000_000) * inputPerMillion;
    const outputCost = (outputTokens / 1_000_000) * outputPerMillion;
    const totalCost = inputCost + outputCost;

    return { inputCost, outputCost, totalCost };
  }

  /**
   * Registra custo de uma chamada
   */
  record(entry: Omit<CostEntry, 'timestamp'>): void {
    this.costs.push({
      ...entry,
      timestamp: Date.now(),
    });

    // Limpa entradas antigas se exceder limite
    if (this.costs.length > this.MAX_ENTRIES) {
      this.costs = this.costs.slice(-this.MAX_ENTRIES);
    }
  }

  /**
   * Retorna custos de um usuário
   */
  getUserCosts(userId: number, since?: number): CostEntry[] {
    return this.costs.filter(
      (c) => c.userId === userId && (!since || c.timestamp >= since),
    );
  }

  /**
   * Retorna custo total de um usuário
   */
  getUserTotalCost(userId: number, since?: number): number {
    return this.getUserCosts(userId, since).reduce((sum, c) => sum + c.totalCost, 0);
  }

  /**
   * Retorna custos de um projeto
   */
  getProjectCosts(projectId: number, since?: number): CostEntry[] {
    return this.costs.filter(
      (c) => c.projectId === projectId && (!since || c.timestamp >= since),
    );
  }

  /**
   * Retorna estatísticas gerais
   */
  getStats(since?: number): CostStats {
    const entries = since ? this.costs.filter((c) => c.timestamp >= since) : this.costs;

    const totalCost = entries.reduce((sum, c) => sum + c.totalCost, 0);

    const byProvider: Record<string, number> = {};
    const byModel: Record<string, number> = {};
    const byUser: Record<number, number> = {};

    entries.forEach((entry) => {
      byProvider[entry.provider] = (byProvider[entry.provider] || 0) + entry.totalCost;
      byModel[entry.model] = (byModel[entry.model] || 0) + entry.totalCost;
      byUser[entry.userId] = (byUser[entry.userId] || 0) + entry.totalCost;
    });

    return {
      totalCost,
      byProvider,
      byModel,
      byUser,
      entries: entries.length,
    };
  }

  /**
   * Limpa histórico
   */
  clear(): void {
    this.costs = [];
  }

  /**
   * Exporta dados para análise
   */
  export(since?: number): CostEntry[] {
    return since ? this.costs.filter((c) => c.timestamp >= since) : [...this.costs];
  }

  /**
   * Calcula custo estimado para uma request
   */
  estimateCost(
    prompt: string,
    maxOutputTokens: number,
    modelInfo?: AIModelInfo,
  ): { estimatedCost: number; breakdown: string } {
    if (!modelInfo?.pricing) {
      return { estimatedCost: 0, breakdown: 'No pricing info available' };
    }

    // Estima tokens de input (aproximação: 4 chars = 1 token)
    const estimatedInputTokens = Math.ceil(prompt.length / 4);

    const inputPerMillion = modelInfo.pricing.inputPerMillion ?? modelInfo.pricing.input ?? 0;
    const outputPerMillion = modelInfo.pricing.outputPerMillion ?? modelInfo.pricing.output ?? 0;
    const inputCost = (estimatedInputTokens / 1_000_000) * inputPerMillion;
    const maxOutputCost = (maxOutputTokens / 1_000_000) * outputPerMillion;
    const estimatedCost = inputCost + maxOutputCost;

    const breakdown = [
      `Input: ~${estimatedInputTokens} tokens ($${inputCost.toFixed(6)})`,
      `Output: up to ${maxOutputTokens} tokens ($${maxOutputCost.toFixed(6)})`,
      `Total: $${estimatedCost.toFixed(6)}`,
    ].join('\n');

    return { estimatedCost, breakdown };
  }
}

// Singleton
export const aiCostTracker = new AICostTracker();

/**
 * Helper: Registra custo automaticamente após completion
 */
export function recordAICost(
  userId: number,
  provider: string,
  model: string,
  inputTokens: number,
  outputTokens: number,
  pricing?: PricingInfo,
  projectId?: number,
): void {
  const costs = aiCostTracker.calculateCost(inputTokens, outputTokens, pricing);

  aiCostTracker.record({
    userId,
    projectId: projectId || null,
    provider,
    model,
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    ...costs,
  });
}
