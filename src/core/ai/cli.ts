#!/usr/bin/env node
/**
 * Flow182 AI CLI - Ferramenta de linha de comando para gerenciar AI Providers
 * 
 * Uso:
 *   npx flow-ai list                    # Lista todos os providers
 *   npx flow-ai models                  # Lista todos os modelos
 *   npx flow-ai health                  # Verifica saúde dos providers
 *   npx flow-ai test <model>            # Testa um modelo
 *   npx flow-ai enable <provider>       # Habilita provider
 *   npx flow-ai disable <provider>      # Desabilita provider
 *   npx flow-ai priority <provider> <n> # Define prioridade
 *   npx flow-ai stats                   # Estatísticas do registry
 *   npx flow-ai compare <prompt>        # Compara modelos
 *   npx flow-ai cost                    # Mostra custos acumulados
 */

import { aiRouter } from './router';
import { providerRegistry } from './provider-registry';
import { aiCostTracker } from './cost-tracker';
import { modelComparison } from '../model-comparison';

const args = process.argv.slice(2);
const command = args[0];

async function main() {
  switch (command) {
    case 'list':
      await listProviders();
      break;
    case 'models':
      await listModels();
      break;
    case 'health':
      await healthCheck();
      break;
    case 'test':
      await testModel(args[1]);
      break;
    case 'enable':
      await enableProvider(args[1], true);
      break;
    case 'disable':
      await enableProvider(args[1], false);
      break;
    case 'priority':
      await setPriority(args[1], parseInt(args[2], 10));
      break;
    case 'stats':
      await showStats();
      break;
    case 'compare':
      await compareModels(args.slice(1).join(' '));
      break;
    case 'cost':
      await showCosts();
      break;
    default:
      showHelp();
  }
}

function showHelp() {
  console.log(`
🤖 Flow182 AI CLI - Gerenciador de AI Providers

COMANDOS:
  list                     Lista todos os providers disponíveis
  models                   Lista todos os modelos de todos os providers
  health                   Verifica saúde (health check) de todos os providers
  test <model>             Testa um modelo específico com prompt de exemplo
  enable <provider>        Habilita um provider
  disable <provider>       Desabilita um provider
  priority <provider> <n>  Define prioridade (maior = mais prioridade no fallback)
  stats                    Mostra estatísticas do registry de providers
  compare <prompt>         Compara modelos com um prompt
  cost                     Mostra custos acumulados

EXEMPLOS:
  npx flow-ai list
  npx flow-ai test ollama:gemma3:4b
  npx flow-ai enable openai
  npx flow-ai disable anthropic
  npx flow-ai priority groq 10
  npx flow-ai compare "Write a haiku about AI"
  npx flow-ai cost

PROVIDERS DISPONÍVEIS:
  - ollama      (local, gratuito)
  - groq        (cloud, free tier)
  - openai      (GPT-4, GPT-3.5, GPT-4o)
  - anthropic   (Claude 3.5 Sonnet, Opus, Haiku)
  - mistral     (Mistral Large, Medium, Small)
  - cohere      (Command R+, Command R, Command Light)
  `);
}

async function listProviders() {
  console.log('\n📋 PROVIDERS DISPONÍVEIS:\n');

  const providers = aiRouter.getProviders();
  const stats = providerRegistry.getStats();

  console.log(`Total: ${stats.total}`);
  console.log(`Habilitados: ${stats.enabled}`);
  console.log(`Desabilitados: ${stats.disabled}`);
  console.log(`Configurados: ${stats.configured}\n`);

  for (const provider of providers) {
    const metadata = providerRegistry.getMetadata(provider.name);
    const enabled = metadata?.enabled ? '✅' : '❌';
    const priority = metadata?.priority || 0;
    const tags = metadata?.tags?.join(', ') || '';
    const configured = providerRegistry.isConfigured(provider.name) ? '🔑' : '🔒';

    console.log(`${enabled} ${configured} ${provider.name.padEnd(12)} | Priority: ${priority} | Tags: ${tags}`);
  }

  console.log('\nLegenda:');
  console.log('  ✅ Habilitado | ❌ Desabilitado');
  console.log('  🔑 Configurado | 🔒 Sem API key');
}

async function listModels() {
  console.log('\n🤖 MODELOS DISPONÍVEIS:\n');

  const models = await aiRouter.listAllModels();

  const grouped: Record<string, typeof models> = {};
  models.forEach((m) => {
    if (!grouped[m.provider]) {
      grouped[m.provider] = [];
    }
    grouped[m.provider].push(m);
  });

  for (const [provider, providerModels] of Object.entries(grouped)) {
    console.log(`\n${provider.toUpperCase()}:`);
    providerModels.forEach((m) => {
      const cost = m.pricing
        ? `$${m.pricing.inputPerMillion || m.pricing.input}/M in, $${m.pricing.outputPerMillion || m.pricing.output}/M out`
        : 'Gratuito';
      console.log(`  - ${m.id}`);
      console.log(`    ${m.name} | Context: ${m.contextWindow} | ${cost}`);
    });
  }

  console.log(`\nTotal: ${models.length} modelos`);
}

async function healthCheck() {
  console.log('\n🏥 HEALTH CHECK:\n');

  const health = await aiRouter.healthCheckAll();

  for (const [provider, status] of Object.entries(health)) {
    const icon = status ? '✅' : '❌';
    const text = status ? 'OK' : 'FAIL';
    console.log(`${icon} ${provider.padEnd(12)} ${text}`);
  }
}

async function testModel(modelId: string) {
  if (!modelId) {
    console.error('❌ Erro: Especifique um modelo');
    console.log('Exemplo: npx flow-ai test ollama:gemma3:4b');
    return;
  }

  console.log(`\n🧪 TESTANDO: ${modelId}\n`);

  try {
    const start = Date.now();

    const result = await aiRouter.complete({
      model: modelId,
      messages: [
        { role: 'user', content: 'Say "Hello, World!" and nothing else.' },
      ],
    });

    const duration = Date.now() - start;

    console.log('✅ SUCESSO\n');
    console.log('Resposta:', result.content);
    console.log('\nMetadata:');
    console.log('  Provider:', result.provider);
    console.log('  Model:', result.model);
    console.log('  Tokens:', result.totalTokens || 'N/A');
    console.log('  Latency:', duration, 'ms');
    console.log('  Finish reason:', result.finishReason);
  } catch (err: any) {
    console.error('❌ ERRO:', err.message);
  }
}

async function enableProvider(providerName: string, enabled: boolean) {
  if (!providerName) {
    console.error('❌ Erro: Especifique um provider');
    return;
  }

  try {
    aiRouter.setProviderEnabled(providerName, enabled);
    const status = enabled ? 'habilitado' : 'desabilitado';
    console.log(`✅ Provider ${providerName} ${status}`);
  } catch (err: any) {
    console.error('❌ Erro:', err.message);
  }
}

async function setPriority(providerName: string, priority: number) {
  if (!providerName || isNaN(priority)) {
    console.error('❌ Erro: Especifique provider e prioridade');
    console.log('Exemplo: npx flow-ai priority openai 10');
    return;
  }

  try {
    aiRouter.setProviderPriority(providerName, priority);
    console.log(`✅ Priority de ${providerName} definida para ${priority}`);
  } catch (err: any) {
    console.error('❌ Erro:', err.message);
  }
}

async function showStats() {
  console.log('\n📊 ESTATÍSTICAS:\n');

  const stats = aiRouter.getRegistryStats();

  console.log('PROVIDERS:');
  console.log(`  Total: ${stats.total}`);
  console.log(`  Habilitados: ${stats.enabled}`);
  console.log(`  Desabilitados: ${stats.disabled}`);
  console.log(`  Configurados: ${stats.configured}`);

  console.log('\nPOR TAG:');
  for (const [tag, count] of Object.entries(stats.byTag)) {
    console.log(`  ${tag}: ${count}`);
  }

  // Métricas de uso
  console.log('\nUSO (últimas chamadas):');
  const providers = aiRouter.getProviders();
  for (const provider of providers) {
    const metrics = aiRouter.getMetrics(provider.name) as {
      count: number;
      successRate: number;
      avgLatencyMs: number;
      totalTokens: number;
      cacheHitRate: number;
      errors?: string[];
    };
    if (metrics.count > 0) {
      console.log(`  ${provider.name}:`);
      console.log(`    Calls: ${metrics.count}`);
      console.log(`    Errors: ${metrics.errors?.length || 0}`);
      console.log(`    Avg latency: ${metrics.avgLatencyMs.toFixed(0)}ms`);
    }
  }
}

async function compareModels(prompt: string) {
  if (!prompt) {
    console.error('❌ Erro: Especifique um prompt');
    console.log('Exemplo: npx flow-ai compare "Write a haiku"');
    return;
  }

  console.log(`\n🔍 COMPARANDO MODELOS:\n`);
  console.log(`Prompt: "${prompt}"\n`);

  try {
    const report = await modelComparison.compareRecommended(prompt, 3);

    console.log('RESULTADOS:\n');

    report.results.forEach((r, i) => {
      console.log(`${i + 1}. ${r.model}`);
      console.log(`   Latência: ${r.latencyMs}ms`);
      console.log(`   Custo estimado: $${r.estimatedCost || 0}`);
      console.log(`   Resposta (primeiros 100 chars):`);
      console.log(`   ${r.result.content.slice(0, 100)}...`);
      console.log('');
    });

    console.log('VENCEDORES:');
    console.log(`  ⚡ Mais rápido: ${report.winner.fastest}`);
    console.log(`  💰 Mais barato: ${report.winner.cheapest}`);
    console.log(`  📝 Resposta mais longa: ${report.winner.longestResponse}`);
  } catch (err: any) {
    console.error('❌ Erro:', err.message);
  }
}

async function showCosts() {
  console.log('\n💰 CUSTOS ACUMULADOS:\n');

  const stats = aiCostTracker.getStats();

  console.log('TOTAL GASTO:', `$${stats.totalCost.toFixed(4)}`);
  console.log('Total de chamadas:', stats.entries);

  console.log('\nPOR PROVIDER:');
  for (const [provider, cost] of Object.entries(stats.byProvider)) {
    if (cost > 0) {
      console.log(`  ${provider}: $${cost.toFixed(4)}`);
    }
  }

  console.log('\nPOR MODELO:');
  for (const [model, cost] of Object.entries(stats.byModel)) {
    if (cost > 0) {
      console.log(`  ${model}: $${cost.toFixed(4)}`);
    }
  }

  if (stats.totalCost === 0) {
    console.log('\n(Nenhum custo registrado ainda)');
  }
}

// Executa
main().catch((err) => {
  console.error('❌ Erro fatal:', err);
  process.exit(1);
});
