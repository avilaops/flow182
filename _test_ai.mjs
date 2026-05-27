#!/usr/bin/env node
/**
 * Test AI Router - Verifica se o sistema de providers está funcionando
 * 
 * Uso: node _test_ai.mjs
 */

import { ai } from './src/core/ai/index.ts';

async function testAIRouter() {
  console.log('🧪 Testando AI Router\n');

  // 1. Health check
  console.log('1️⃣ Health Check');
  const health = await ai.healthCheck();
  console.log('   Providers:', JSON.stringify(health, null, 2));
  console.log('');

  // 2. Listar modelos
  console.log('2️⃣ Modelos Disponíveis');
  const models = await ai.listModels();
  console.log(`   Total: ${models.length} modelos`);
  models.forEach((m) => {
    console.log(`   - ${m.id} (${m.provider}) - ${m.contextWindow} tokens`);
  });
  console.log('');

  // 3. Teste de completion (Ollama)
  console.log('3️⃣ Teste Ollama');
  try {
    const ollamaResult = await ai.complete({
      model: 'ollama:gemma3:4b',
      messages: [
        { role: 'user', content: 'Say "hello" in Portuguese' },
      ],
      temperature: 0.3,
      maxTokens: 50,
    });

    console.log(`   ✅ Modelo: ${ollamaResult.model}`);
    console.log(`   ✅ Provider: ${ollamaResult.provider}`);
    console.log(`   ✅ Tokens: ${ollamaResult.totalTokens}`);
    console.log(`   ✅ Resposta: ${ollamaResult.content.slice(0, 100)}...`);
  } catch (err) {
    console.log(`   ❌ Erro: ${err.message}`);
  }
  console.log('');

  // 4. Teste de completion (Groq) - só se tiver API key
  if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY !== 'placeholder') {
    console.log('4️⃣ Teste Groq');
    try {
      const groqResult = await ai.complete({
        model: 'groq:llama-3.3-70b-versatile',
        messages: [
          { role: 'user', content: 'Say "hello" in Portuguese' },
        ],
        temperature: 0.3,
        maxTokens: 50,
      });

      console.log(`   ✅ Modelo: ${groqResult.model}`);
      console.log(`   ✅ Provider: ${groqResult.provider}`);
      console.log(`   ✅ Tokens: ${groqResult.totalTokens}`);
      console.log(`   ✅ Resposta: ${groqResult.content.slice(0, 100)}...`);
    } catch (err) {
      console.log(`   ❌ Erro: ${err.message}`);
    }
    console.log('');
  } else {
    console.log('4️⃣ Teste Groq: SKIP (sem API key)');
    console.log('');
  }

  // 5. Teste automático (router escolhe provider)
  console.log('5️⃣ Teste Auto-routing');
  try {
    const autoResult = await ai.complete({
      model: process.env.OLLAMA_MODEL || 'gemma3:4b',
      messages: [
        { role: 'system', content: 'You are a helpful assistant.' },
        { role: 'user', content: 'What is 2+2?' },
      ],
      temperature: 0.1,
    });

    console.log(`   ✅ Modelo usado: ${autoResult.model}`);
    console.log(`   ✅ Provider: ${autoResult.provider}`);
    console.log(`   ✅ Resposta: ${autoResult.content}`);
  } catch (err) {
    console.log(`   ❌ Erro: ${err.message}`);
  }
  console.log('');

  console.log('✅ Testes concluídos!\n');
  console.log('📝 Próximos passos:');
  console.log('   - Configure .env com OLLAMA_BASE_URL e OLLAMA_MODEL');
  console.log('   - Opcionalmente adicione GROQ_API_KEY para fallback');
  console.log('   - Use ai.complete() ou ai.stream() em qualquer lugar');
  console.log('   - Novos providers: implemente AIProvider e adicione ao router');
}

testAIRouter().catch(console.error);
