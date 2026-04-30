/**
 * AI System - Exemplos Práticos de Uso
 * 
 * Este arquivo demonstra todos os recursos do sistema AI.
 */

import { ai } from '@/core/ai';
import { smartModelRouter } from '@/core/ai/smart-router';
import { aiCostTracker } from '@/core/ai/cost-tracker';
import { modelComparison } from '@/core/model-comparison';
import { templateGenerator } from '@/core/builder/template-generator';
import { componentLibrary } from '@/core/builder/component-library';
import { workflowEngine } from '@/core/workflow';
import { codeExecutor } from '@/core/executor';

// ============================================================================
// 1. CHAT BÁSICO
// ============================================================================

async function exemploChat() {
  console.log('=== EXEMPLO 1: Chat Básico ===\n');

  const result = await ai.complete({
    model: 'ollama:gemma3:4b',
    messages: [
      { role: 'system', content: 'You are a helpful coding assistant.' },
      { role: 'user', content: 'How do I use async/await in JavaScript?' },
    ],
  });

  console.log('Resposta:', result.content);
  console.log('Modelo:', result.model);
  console.log('Tokens:', result.totalTokens);
}

// ============================================================================
// 2. RECOMENDAÇÃO AUTOMÁTICA
// ============================================================================

async function exemploRecomendacao() {
  console.log('\n=== EXEMPLO 2: Recomendação Automática ===\n');

  // Sistema analisa o prompt e recomenda o melhor modelo
  const rec = smartModelRouter.autoSelect(
    'Generate a complex TypeScript interface for a REST API with authentication',
  );

  console.log('Modelo recomendado:', rec.model);
  console.log('Razão:', rec.reason);
  console.log('Custo estimado:', rec.estimatedCost);

  // Usa o modelo recomendado
  const result = await ai.complete({
    model: rec.model,
    messages: [
      {
        role: 'user',
        content: 'Create a TypeScript interface for a User API with CRUD operations',
      },
    ],
  });

  console.log('\nCódigo gerado:', result.content.slice(0, 200), '...');
}

// ============================================================================
// 3. COMPARAÇÃO DE MODELOS
// ============================================================================

async function exemploComparacao() {
  console.log('\n=== EXEMPLO 3: Comparação de Modelos ===\n');

  // Compara 3 modelos automaticamente
  const report = await modelComparison.compareRecommended(
    'Write a creative short story about AI',
    3,
  );

  console.log('Winner (Fastest):', report.winner.fastest);
  console.log('Winner (Cheapest):', report.winner.cheapest);
  console.log('Total Time:', report.totalTime, 'ms');

  // Exibe resultados
  report.results.forEach((r) => {
    console.log(`\n${r.model}:`);
    console.log('  Latency:', r.latencyMs, 'ms');
    console.log('  Cost:', r.estimatedCost);
    console.log('  Response length:', r.result.content.length, 'chars');
  });
}

// ============================================================================
// 4. COST TRACKING
// ============================================================================

async function exemploCustos() {
  console.log('\n=== EXEMPLO 4: Cost Tracking ===\n');

  const userId = 1;

  // Faz algumas chamadas
  await ai.complete({
    model: 'openai:gpt-3.5-turbo',
    messages: [{ role: 'user', content: 'Hello' }],
  });

  await ai.complete({
    model: 'groq:llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: 'Hi' }],
  });

  // Custos registrados automaticamente
  const totalCost = aiCostTracker.getUserTotalCost(userId);
  const stats = aiCostTracker.getStats();

  console.log('Total gasto:', `$${totalCost.toFixed(4)}`);
  console.log('Por provider:', stats.byProvider);
  console.log('Total de chamadas:', stats.entries);
}

// ============================================================================
// 5. BUDGET CONTROL
// ============================================================================

async function exemploBudget() {
  console.log('\n=== EXEMPLO 5: Budget Control ===\n');

  const userId = 1;
  const BUDGET_LIMIT = 1.0; // $1 máximo

  const tasks = [
    'Summarize article 1',
    'Summarize article 2',
    'Summarize article 3',
    // ... mais tarefas
  ];

  for (const task of tasks) {
    const currentCost = aiCostTracker.getUserTotalCost(userId);

    if (currentCost >= BUDGET_LIMIT) {
      console.log('⚠️ Budget limit reached!');
      console.log(`Total spent: $${currentCost.toFixed(4)}`);
      break;
    }

    // Usa modelo gratuito
    await ai.complete({
      model: 'ollama:gemma3:4b',
      messages: [{ role: 'user', content: task }],
    });

    console.log(`✅ Completed: ${task}`);
  }

  const finalCost = aiCostTracker.getUserTotalCost(userId);
  console.log(`\nFinal cost: $${finalCost.toFixed(4)}`);
}

// ============================================================================
// 6. PROMPT TEMPLATES
// ============================================================================

async function exemploTemplates() {
  console.log('\n=== EXEMPLO 6: Prompt Templates ===\n');

  // Lista templates disponíveis
  const templates = ai.prompts.list('code');
  console.log('Templates de código:', templates.map((t) => t.id));

  // Usa template para gerar componente React
  const prompt = ai.prompts.render('react-component', {
    variables: {
      componentName: 'PricingCard',
      description: 'Card component for pricing plans with tier selection',
      props: 'tier: string, price: number, features: string[], onSelect: () => void',
    },
  });

  console.log('\nPrompt gerado:', prompt.slice(0, 200), '...');

  // Executa com modelo recomendado
  const rec = smartModelRouter.autoSelect(prompt);

  const result = await ai.complete({
    model: rec.model,
    messages: [{ role: 'user', content: prompt }],
  });

  console.log('\nComponente gerado:', result.content.slice(0, 300), '...');
}

// ============================================================================
// 7. TEMPLATE GENERATOR
// ============================================================================

async function exemploTemplateGenerator() {
  console.log('\n=== EXEMPLO 7: Template Generator ===\n');

  const template = await templateGenerator.generate({
    name: 'SaaS Landing Page',
    description: 'Modern landing page for a SaaS product',
    category: 'landing',
    features: ['hero', 'features', 'pricing', 'testimonials', 'cta'],
    style: {
      theme: 'dark',
      primaryColor: '#3b82f6',
      font: 'Inter',
    },
  });

  console.log('Template gerado:', template.name);
  console.log('Blocos detectados:', template.blocks);
  console.log('Tamanho HTML:', template.html.length, 'chars');
  console.log('Modelo usado:', template.metadata.model);
  console.log('Tokens:', template.metadata.tokens);
}

// ============================================================================
// 8. COMPONENT LIBRARY
// ============================================================================

async function exemploComponentes() {
  console.log('\n=== EXEMPLO 8: Component Library ===\n');

  const component = await componentLibrary.generate({
    name: 'DataTable',
    description: 'Sortable and filterable data table with pagination',
    category: 'data',
    props: {
      data: {
        type: 'Array<any>',
        required: true,
        description: 'Array of data to display',
      },
      columns: {
        type: 'Column[]',
        required: true,
        description: 'Column configuration',
      },
      pageSize: {
        type: 'number',
        required: false,
        description: 'Items per page',
        default: 10,
      },
    },
  });

  console.log('Componente gerado:', component.name);
  console.log('Categoria:', component.category);
  console.log('Props:', Object.keys(component.props || {}));
  console.log('Exemplo de uso:', component.usage);
  console.log('Código:', component.code.slice(0, 200), '...');
}

// ============================================================================
// 9. CODE EXECUTOR
// ============================================================================

async function exemploExecutor() {
  console.log('\n=== EXEMPLO 9: Code Executor ===\n');

  // Gera código com AI
  const codeResult = await ai.complete({
    model: 'ollama:gemma3:4b',
    messages: [
      {
        role: 'user',
        content: 'Write a JavaScript function that calculates factorial',
      },
    ],
  });

  console.log('Código gerado:', codeResult.content.slice(0, 200), '...');

  // Executa o código gerado
  const execResult = await codeExecutor.execute({
    code: codeResult.content,
    language: 'javascript',
    timeout: 5000,
  });

  console.log('\nExecução:');
  console.log('Success:', execResult.success);
  console.log('Output:', execResult.output);
  console.log('Errors:', execResult.errors || 'None');
  console.log('Execution time:', execResult.executionTime, 'ms');
}

// ============================================================================
// 10. WORKFLOWS
// ============================================================================

async function exemploWorkflow() {
  console.log('\n=== EXEMPLO 10: Workflow Completo ===\n');

  // Workflow: Gerar projeto completo (template + componentes)
  const result = await workflowEngine.generateFullProject({
    name: 'E-commerce Dashboard',
    description: 'Admin dashboard for e-commerce platform',
    features: ['products', 'orders', 'customers', 'analytics'],
    componentCount: 4,
  });

  console.log('Workflow success:', result.success);
  console.log('Steps completed:', result.completedSteps.length);
  console.log('Total time:', result.context.metadata.duration, 'ms');

  if (result.success) {
    console.log('\nOutputs:');
    console.log('- Template:', result.context.outputs['generate-template']?.name);
    console.log('- Components:', Object.keys(result.context.outputs).filter((k) =>
      k.startsWith('generate-component'),
    ).length);
  } else {
    console.log('Failed at step:', result.failedStep);
    console.log('Errors:', result.context.errors);
  }
}

// ============================================================================
// 11. STREAMING
// ============================================================================

async function exemploStreaming() {
  console.log('\n=== EXEMPLO 11: Streaming ===\n');

  const stream = await ai.stream({
    model: 'groq:llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: 'Write a haiku about coding' }],
  });

  console.log('Streaming response...\n');

  // Processa stream
  const reader = stream.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    process.stdout.write(chunk);
  }

  console.log('\n\nStream completo!');
}

// ============================================================================
// 12. CACHE DEMONSTRATION
// ============================================================================

async function exemploCache() {
  console.log('\n=== EXEMPLO 12: Cache ===\n');

  const messages = [{ role: 'user', content: 'What is 2+2?' }];

  // Primeira chamada (sem cache)
  console.log('Primeira chamada (sem cache)...');
  const start1 = Date.now();
  await ai.complete({ model: 'ollama:gemma3:4b', messages });
  const time1 = Date.now() - start1;
  console.log('Tempo:', time1, 'ms');

  // Segunda chamada (com cache)
  console.log('\nSegunda chamada (com cache)...');
  const start2 = Date.now();
  await ai.complete({ model: 'ollama:gemma3:4b', messages });
  const time2 = Date.now() - start2;
  console.log('Tempo:', time2, 'ms');

  console.log('\nSpeedup:', (time1 / time2).toFixed(2), 'x');

  // Cache stats
  const stats = ai.cache.stats();
  console.log('\nCache stats:');
  console.log('Hit rate:', (stats.hitRate * 100).toFixed(1), '%');
  console.log('Total hits:', stats.hits);
  console.log('Total misses:', stats.misses);
}

// ============================================================================
// EXECUTAR TODOS OS EXEMPLOS
// ============================================================================

async function main() {
  console.log('🤖 Flow182 AI System - Exemplos Práticos\n');
  console.log('='.repeat(60));

  try {
    await exemploChat();
    await exemploRecomendacao();
    await exemploComparacao();
    await exemploCustos();
    await exemploBudget();
    await exemploTemplates();
    await exemploTemplateGenerator();
    await exemploComponentes();
    await exemploExecutor();
    await exemploWorkflow();
    await exemploStreaming();
    await exemploCache();

    console.log('\n' + '='.repeat(60));
    console.log('✅ Todos os exemplos executados com sucesso!');
  } catch (err) {
    console.error('\n❌ Erro:', err);
  }
}

// Executar se for chamado diretamente
if (require.main === module) {
  main();
}

export {
  exemploChat,
  exemploRecomendacao,
  exemploComparacao,
  exemploCustos,
  exemploBudget,
  exemploTemplates,
  exemploTemplateGenerator,
  exemploComponentes,
  exemploExecutor,
  exemploWorkflow,
  exemploStreaming,
  exemploCache,
};
