import { providerRegistry } from './provider-registry';
import * as fs from 'fs';
import * as path from 'path';

export interface ProviderConfig {
  enabled: boolean;
  priority: number;
  tags?: string[];
  rateLimit?: {
    requestsPerMinute?: number;
    tokensPerMinute?: number;
    tokensPerDay?: number;
  };
  fallback?: string[];
  metadata?: Record<string, any>;
}

export interface ProvidersConfig {
  [providerName: string]: ProviderConfig;
}

export class ProviderConfigManager {
  private configPath: string;
  private config: ProvidersConfig = {};
  private watchers: Map<string, fs.FSWatcher> = new Map();

  constructor(configPath?: string) {
    this.configPath = configPath || path.join(process.cwd(), 'ai-providers.json');
  }

  load(): ProvidersConfig {
    if (!fs.existsSync(this.configPath)) {
      console.log('[ProviderConfig] Config file not found, using defaults');
      return {};
    }

    try {
      const content = fs.readFileSync(this.configPath, 'utf-8');
      this.config = JSON.parse(content);
      this.applyConfig();
      console.log('[ProviderConfig] Loaded configuration from', this.configPath);
      return this.config;
    } catch (error) {
      console.error('[ProviderConfig] Failed to load config:', error);
      return {};
    }
  }

  save(config?: ProvidersConfig): void {
    const toSave = config || this.config;

    try {
      fs.writeFileSync(this.configPath, JSON.stringify(toSave, null, 2));
      console.log('[ProviderConfig] Saved configuration to', this.configPath);
    } catch (error) {
      console.error('[ProviderConfig] Failed to save config:', error);
    }
  }

  applyConfig(): void {
    for (const [providerName, config] of Object.entries(this.config)) {
      try {
        providerRegistry.register(
          providerRegistry.get(providerName)!,
          {
            enabled: config.enabled,
            priority: config.priority,
            tags: config.tags || [],
          },
        );

        if (config.tags) {
          providerRegistry.addTags(providerName, config.tags);
        }

        console.log(`[ProviderConfig] Applied config for ${providerName}`);
      } catch (error) {
        console.error(`[ProviderConfig] Failed to apply config for ${providerName}:`, error);
      }
    }
  }

  watch(callback?: () => void): void {
    if (this.watchers.has(this.configPath)) {
      console.log('[ProviderConfig] Already watching', this.configPath);
      return;
    }

    const watcher = fs.watch(this.configPath, (eventType) => {
      if (eventType === 'change') {
        console.log('[ProviderConfig] Config file changed, reloading...');
        this.load();
        callback?.();
      }
    });

    this.watchers.set(this.configPath, watcher);
    console.log('[ProviderConfig] Watching', this.configPath);
  }

  unwatch(): void {
    const watcher = this.watchers.get(this.configPath);
    if (watcher) {
      watcher.close();
      this.watchers.delete(this.configPath);
      console.log('[ProviderConfig] Stopped watching', this.configPath);
    }
  }

  get(providerName: string): ProviderConfig | undefined {
    return this.config[providerName];
  }

  set(providerName: string, config: Partial<ProviderConfig>): void {
    this.config[providerName] = {
      ...this.config[providerName],
      ...config,
    } as ProviderConfig;
  }

  delete(providerName: string): boolean {
    if (this.config[providerName]) {
      delete this.config[providerName];
      return true;
    }
    return false;
  }

  getAll(): ProvidersConfig {
    return { ...this.config };
  }

  generateDefault(): ProvidersConfig {
    const providers = providerRegistry.list();
    const defaultConfig: ProvidersConfig = {};

    for (const { provider, metadata } of providers) {
      defaultConfig[provider.name] = {
        enabled: metadata.enabled,
        priority: metadata.priority,
        tags: metadata.tags,
        rateLimit: {
          requestsPerMinute: 60,
          tokensPerMinute: 100000,
        },
        fallback: [],
      };
    }

    return defaultConfig;
  }

  createDefaultFile(): void {
    const defaultConfig = this.generateDefault();
    this.save(defaultConfig);
    console.log('[ProviderConfig] Created default config file');
  }
}

export const providerConfigManager = new ProviderConfigManager();

export function loadProviderConfig(): ProvidersConfig {
  return providerConfigManager.load();
}

export function watchProviderConfig(callback?: () => void): void {
  providerConfigManager.watch(callback);
}
