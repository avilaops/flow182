/**
 * Memory Cache - Cache em memória para respostas rápidas
 * 
 * Complementa o cache persistente (src/core/ai/cache.ts) com:
 * - Acesso ultra-rápido (sem DB round-trip)
 * - TTL curto (5-15 minutos)
 * - Ideal para sessões ativas e prompts repetidos
 * - LRU eviction quando atinge limite
 * 
 * Flow:
 * 1. Check memory cache (fast)
 * 2. If miss, check DB cache (cache.ts)
 * 3. If miss, call AI provider
 * 4. Save to both caches
 */

export interface MemoryCacheEntry<T = any> {
  value: T;
  createdAt: number;
  expiresAt: number;
  accessCount: number;
  lastAccessAt: number;
}

export interface MemoryCacheStats {
  size: number;
  hits: number;
  misses: number;
  hitRate: number;
  evictions: number;
}

class MemoryCache {
  private cache = new Map<string, MemoryCacheEntry>();
  private stats = {
    hits: 0,
    misses: 0,
    evictions: 0,
  };

  private readonly DEFAULT_TTL = 300; // 5 minutos em segundos
  private readonly MAX_SIZE = 500; // Máximo de entradas
  private readonly CLEANUP_INTERVAL = 60000; // Limpa a cada 60s
  private cleanupTimer?: NodeJS.Timeout;

  constructor() {
    // Inicia limpeza automática
    this.startCleanup();
  }

  private startCleanup(): void {
    if (this.cleanupTimer) return;

    this.cleanupTimer = setInterval(() => {
      this.evictExpired();
    }, this.CLEANUP_INTERVAL);

    // Não bloqueia o processo Node.js
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  private stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  private evictExpired(): void {
    const now = Date.now();
    let evicted = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt < now) {
        this.cache.delete(key);
        evicted++;
      }
    }

    if (evicted > 0) {
      this.stats.evictions += evicted;
    }
  }

  private evictLRU(): void {
    if (this.cache.size < this.MAX_SIZE) return;

    // Remove o menos recentemente acessado
    let lruKey: string | null = null;
    let lruTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessAt < lruTime) {
        lruTime = entry.lastAccessAt;
        lruKey = key;
      }
    }

    if (lruKey) {
      this.cache.delete(lruKey);
      this.stats.evictions++;
    }
  }

  get<T = any>(key: string): T | null {
    const now = Date.now();
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    if (entry.expiresAt < now) {
      this.cache.delete(key);
      this.stats.misses++;
      return null;
    }

    // Atualiza estatísticas de acesso
    entry.accessCount++;
    entry.lastAccessAt = now;

    this.stats.hits++;
    return entry.value as T;
  }

  set<T = any>(key: string, value: T, ttlSeconds?: number): void {
    this.evictLRU();

    const now = Date.now();
    const ttl = (ttlSeconds ?? this.DEFAULT_TTL) * 1000;

    this.cache.set(key, {
      value,
      createdAt: now,
      expiresAt: now + ttl,
      accessCount: 0,
      lastAccessAt: now,
    });
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    const now = Date.now();
    if (entry.expiresAt < now) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.stats = { hits: 0, misses: 0, evictions: 0 };
  }

  getStats(): MemoryCacheStats {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? this.stats.hits / total : 0;

    return {
      size: this.cache.size,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate,
      evictions: this.stats.evictions,
    };
  }

  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /** Para testes - limpa e para timers */
  destroy(): void {
    this.stopCleanup();
    this.clear();
  }
}

// Singleton global
export const memoryCache = new MemoryCache();

/**
 * Wrapper para usar cache em memória facilmente
 */
export async function withMemoryCache<T>(
  key: string,
  fn: () => Promise<T>,
  ttlSeconds?: number,
): Promise<T> {
  // Tenta pegar do cache
  const cached = memoryCache.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  // Executa função e cacheia
  const result = await fn();
  memoryCache.set(key, result, ttlSeconds);

  return result;
}
