/**
 * AI Metrics - Observabilidade para AI calls
 * 
 * Tracked metrics:
 * - Latency por provider
 * - Token usage
 * - Error rates
 * - Cache hit rates
 */

export interface AIMetrics {
  provider: string;
  model: string;
  latencyMs: number;
  tokens: number | null;
  cacheHit: boolean;
  success: boolean;
  error?: string;
  timestamp: number;
}

class MetricsCollector {
  private metrics: AIMetrics[] = [];
  private readonly maxMetrics = 1000;

  record(metric: AIMetrics) {
    this.metrics.push(metric);

    // Keep only last N metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }
  }

  getStats(provider?: string) {
    const filtered = provider
      ? this.metrics.filter((m) => m.provider === provider)
      : this.metrics;

    if (filtered.length === 0) {
      return {
        count: 0,
        successRate: 0,
        avgLatencyMs: 0,
        totalTokens: 0,
        cacheHitRate: 0,
      };
    }

    const successful = filtered.filter((m) => m.success);
    const withTokens = filtered.filter((m) => m.tokens !== null);
    const cacheHits = filtered.filter((m) => m.cacheHit);

    return {
      count: filtered.length,
      successRate: successful.length / filtered.length,
      avgLatencyMs: filtered.reduce((sum, m) => sum + m.latencyMs, 0) / filtered.length,
      totalTokens: withTokens.reduce((sum, m) => sum + (m.tokens || 0), 0),
      cacheHitRate: cacheHits.length / filtered.length,
      errors: filtered
        .filter((m) => !m.success && m.error)
        .map((m) => m.error!)
        .slice(0, 10),
    };
  }

  getProviders() {
    const providers = new Set(this.metrics.map((m) => m.provider));
    return Array.from(providers).map((provider) => ({
      provider,
      ...this.getStats(provider),
    }));
  }

  clear() {
    this.metrics = [];
  }
}

export const aiMetrics = new MetricsCollector();
