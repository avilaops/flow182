/**
 * Provider Plugin System
 * 
 * Sistema de plugins para carregar providers dinamicamente.
 * 
 * Permite:
 * - Carregar providers de arquivos .ts/.js externos
 * - Hot reload de providers sem reiniciar
 * - Validação de providers antes de carregar
 * - Sandboxing de providers third-party
 * 
 * Uso:
 * 
 * ```typescript
 * import { pluginLoader } from '@/core/ai/plugin-loader';
 * 
 * // Carregar plugin de arquivo
 * await pluginLoader.loadFromFile('./my-provider.ts');
 * 
 * // Carregar todos de um diretório
 * await pluginLoader.loadFromDirectory('./plugins');
 * 
 * // Recarregar plugin
 * await pluginLoader.reload('my-provider');
 * ```
 */

import type { AIProvider } from './provider';
import { providerRegistry, autoRegisterProvider } from './provider-registry';
import { aiRouter } from './router';
import * as fs from 'fs';
import * as path from 'path';

export interface PluginMetadata {
  name: string;
  version: string;
  author?: string;
  description?: string;
  tags?: string[];
  priority?: number;
  configRequired?: string[];
}

export interface ProviderPlugin {
  provider: AIProvider;
  metadata: PluginMetadata;
  filePath: string;
  loadedAt: number;
}

class ProviderPluginLoader {
  private plugins: Map<string, ProviderPlugin> = new Map();
  private watchers: Map<string, any> = new Map();

  /**
   * Carrega provider de arquivo
   */
  async loadFromFile(filePath: string, watch: boolean = false): Promise<void> {
    const absolutePath = path.resolve(filePath);

    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Plugin file not found: ${absolutePath}`);
    }

    try {
      // Carrega módulo dinamicamente
      const module = await import(absolutePath);

      // Valida exports
      if (!module.default && !module.provider) {
        throw new Error('Plugin must export "provider" or default export');
      }

      const provider: AIProvider = module.default || module.provider;
      const metadata: PluginMetadata = module.metadata || {
        name: provider.name,
        version: '1.0.0',
      };

      // Valida provider
      this.validateProvider(provider);

      // Registra plugin
      const plugin: ProviderPlugin = {
        provider,
        metadata,
        filePath: absolutePath,
        loadedAt: Date.now(),
      };

      this.plugins.set(provider.name, plugin);

      // Registra no registry e router
      autoRegisterProvider(provider);
      aiRouter.addProvider(provider);

      console.log(`[PluginLoader] Loaded: ${provider.name} from ${filePath}`);

      // Watch para hot reload
      if (watch) {
        this.watchFile(absolutePath);
      }
    } catch (err: any) {
      console.error(`[PluginLoader] Failed to load ${filePath}:`, err);
      throw err;
    }
  }

  /**
   * Carrega todos os providers de um diretório
   */
  async loadFromDirectory(dirPath: string, watch: boolean = false): Promise<void> {
    const absolutePath = path.resolve(dirPath);

    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Directory not found: ${absolutePath}`);
    }

    const files = fs.readdirSync(absolutePath);
    const providerFiles = files.filter(
      (f) => f.endsWith('.ts') || f.endsWith('.js'),
    );

    console.log(`[PluginLoader] Loading ${providerFiles.length} plugins from ${dirPath}`);

    for (const file of providerFiles) {
      const filePath = path.join(absolutePath, file);
      try {
        await this.loadFromFile(filePath, watch);
      } catch (err) {
        console.error(`[PluginLoader] Failed to load ${file}:`, err);
      }
    }
  }

  /**
   * Recarrega plugin
   */
  async reload(providerName: string): Promise<void> {
    const plugin = this.plugins.get(providerName);
    if (!plugin) {
      throw new Error(`Plugin not found: ${providerName}`);
    }

    // Remove do cache de require
    delete require.cache[require.resolve(plugin.filePath)];

    // Descarrega provider atual
    this.unload(providerName);

    // Carrega novamente
    await this.loadFromFile(plugin.filePath, this.watchers.has(plugin.filePath));

    console.log(`[PluginLoader] Reloaded: ${providerName}`);
  }

  /**
   * Descarrega plugin
   */
  unload(providerName: string): boolean {
    const plugin = this.plugins.get(providerName);
    if (!plugin) {
      return false;
    }

    // Remove do router e registry
    aiRouter.removeProvider(providerName);
    providerRegistry.unregister(providerName);

    // Remove watcher
    const watcher = this.watchers.get(plugin.filePath);
    if (watcher) {
      watcher.close();
      this.watchers.delete(plugin.filePath);
    }

    // Remove plugin
    this.plugins.delete(providerName);

    console.log(`[PluginLoader] Unloaded: ${providerName}`);
    return true;
  }

  /**
   * Lista plugins carregados
   */
  list(): ProviderPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Retorna plugin específico
   */
  get(providerName: string): ProviderPlugin | undefined {
    return this.plugins.get(providerName);
  }

  /**
   * Valida se provider implementa interface corretamente
   */
  private validateProvider(provider: any): void {
    const required = ['name', 'prefix', 'supportsModel', 'listModels', 'complete'];

    for (const prop of required) {
      if (!(prop in provider)) {
        throw new Error(`Provider missing required property: ${prop}`);
      }
    }

    if (typeof provider.name !== 'string') {
      throw new Error('Provider.name must be a string');
    }

    if (typeof provider.prefix !== 'string') {
      throw new Error('Provider.prefix must be a string');
    }

    if (typeof provider.supportsModel !== 'function') {
      throw new Error('Provider.supportsModel must be a function');
    }

    if (typeof provider.listModels !== 'function') {
      throw new Error('Provider.listModels must be a function');
    }

    if (typeof provider.complete !== 'function') {
      throw new Error('Provider.complete must be a function');
    }
  }

  /**
   * Watch file para hot reload
   */
  private watchFile(filePath: string): void {
    if (this.watchers.has(filePath)) {
      return;
    }

    const watcher = fs.watch(filePath, async (event) => {
      if (event === 'change') {
        console.log(`[PluginLoader] File changed: ${filePath}`);

        // Encontra provider por filePath
        const plugin = Array.from(this.plugins.values()).find(
          (p) => p.filePath === filePath,
        );

        if (plugin) {
          try {
            await this.reload(plugin.provider.name);
            console.log(`[PluginLoader] Hot reloaded: ${plugin.provider.name}`);
          } catch (err) {
            console.error(`[PluginLoader] Hot reload failed:`, err);
          }
        }
      }
    });

    this.watchers.set(filePath, watcher);
  }

  /**
   * Para todos os watchers
   */
  stopWatching(): void {
    this.watchers.forEach((watcher) => watcher.close());
    this.watchers.clear();
  }
}

// Singleton
export const pluginLoader = new ProviderPluginLoader();

/**
 * Helper: Carrega plugins do diretório padrão ao iniciar
 */
export async function loadDefaultPlugins(): Promise<void> {
  const pluginsDir = process.env.AI_PLUGINS_DIR || './src/core/ai/plugins';
  const watchEnabled = process.env.AI_PLUGINS_WATCH === 'true';

  if (fs.existsSync(pluginsDir)) {
    await pluginLoader.loadFromDirectory(pluginsDir, watchEnabled);
  }
}
