/**
 * Exemplos Práticos - LangChain + MCP + RAG
 * 
 * Este arquivo contém exemplos prontos para copiar e usar
 * nos seus próprios projetos.
 */

import {
  createAgent,
  createRAGAgent,
  createCodeReviewAgent,
  createDebugAgent
} from '@/core/ai/langchain-agents';

import {
  createConversationalChain,
  createRagChain,
  createCodeGenerationChain
} from '@/core/ai/langchain-chains';

import {
  indexProjectFiles,
  retrieveEnhanced
} from '@/core/ai/enhanced-rag';

// ============================================================================
// EXEMPLO 1: Code Review Automático
// ============================================================================

export async function exampleCodeReview() {
  const projectId = 1;
  const userId = 1;

  // Criar agent de code review
  const reviewer = await createCodeReviewAgent(projectId, userId);

  // Executar review
  const result = await reviewer.call({
    input: `
Review o arquivo src/app/api/users/route.ts e sugira melhorias para:
- Segurança (validação, SQL injection, XSS)
- Performance (queries N+1, caching)
- Código limpo (DRY, SOLID)
- Error handling
`
  });

  console.log('=== CODE REVIEW ===');
  console.log(result.output);
  
  // Retornar resultado formatado
  return {
    file: 'src/app/api/users/route.ts',
    review: result.output,
    steps: result.intermediateSteps
  };
}

// ============================================================================
// EXEMPLO 2: Debug Assistido com RAG
// ============================================================================

export async function exampleDebugWithRAG() {
  const projectId = 1;
  const userId = 1;

  // Criar debug agent (usa RAG automaticamente)
  const debugAgent = await createDebugAgent(projectId, userId);

  // Reportar bug
  const result = await debugAgent.call({
    input: `
Erro encontrado:
TypeError: Cannot read property 'map' of undefined
  at UserList (src/components/UserList.tsx:15:20)

Contexto:
- Acontece quando carrego a página /users
- O componente deveria mostrar lista de usuários
- Funcionava antes, parou após atualização

Por favor:
1. Identifique a causa raiz
2. Explique por que acontece
3. Sugira correção específica
`
  });

  console.log('=== DEBUG ANALYSIS ===');
  console.log(result.output);

  return result.output;
}

// ============================================================================
// EXEMPLO 3: Geração de Código com Template
// ============================================================================

export async function exampleCodeGeneration() {
  // Criar chain de geração de código
  const codeChain = createCodeGenerationChain({
    language: 'TypeScript',
    framework: 'Next.js',
    includeTests: true
  });

  // Gerar componente
  const component = await codeChain.invoke({
    task: `
Criar um componente Modal React com:
- Props: isOpen, onClose, title, children
- TailwindCSS para estilização
- Animação de fade in/out
- Backdrop com click para fechar
- Botão X no canto
- Acessível (ARIA labels, keyboard navigation)
- TypeScript types
`
  });

  console.log('=== GENERATED COMPONENT ===');
  console.log(component);

  return component;
}

// ============================================================================
// EXEMPLO 4: Chat Conversacional com Memória
// ============================================================================

export async function exampleConversationalChat() {
  // Criar chain conversacional
  const chatChain = createConversationalChain({
    systemPrompt: `
Você é um assistente de desenvolvimento especializado em Next.js e React.
Ajude o usuário a implementar funcionalidades, debugar problemas e
aprender boas práticas.
`
  });

  // Conversa multi-turno
  const turn1 = await chatChain.call({
    input: 'Como posso implementar autenticação com JWT no Next.js?'
  });
  console.log('User: Como posso implementar autenticação com JWT no Next.js?');
  console.log('AI:', turn1.response);

  const turn2 = await chatChain.call({
    input: 'E onde eu armazeno o token no cliente?'
  });
  console.log('\nUser: E onde eu armazeno o token no cliente?');
  console.log('AI:', turn2.response);
  // Agent lembra do contexto anterior!

  const turn3 = await chatChain.call({
    input: 'Pode mostrar um exemplo de código?'
  });
  console.log('\nUser: Pode mostrar um exemplo de código?');
  console.log('AI:', turn3.response);

  return {
    conversation: [turn1, turn2, turn3]
  };
}

// ============================================================================
// EXEMPLO 5: Q&A com RAG (Busca em Documentação)
// ============================================================================

export async function exampleRAGQnA() {
  const projectId = 1;
  const userId = 1;

  // Indexar arquivos do projeto (fazer uma vez)
  await indexProjectFiles(projectId, [
    {
      path: 'README.md',
      content: `# My Project\n\nAuthentication uses JWT tokens...\n\nDatabase: PostgreSQL with Drizzle ORM`
    },
    {
      path: 'src/lib/auth.ts',
      content: `export async function signJWT(payload) { ... }`
    },
    {
      path: 'docs/API.md',
      content: `## Authentication\n\nPOST /api/auth/login - Returns JWT token`
    }
  ]);

  // Criar RAG chain
  const ragChain = await createRagChain({
    projectId,
    userId,
    topK: 3
  });

  // Fazer perguntas sobre o projeto
  const answer1 = await ragChain('Como funciona a autenticação?');
  console.log('Q: Como funciona a autenticação?');
  console.log('A:', answer1);

  const answer2 = await ragChain('Qual banco de dados está sendo usado?');
  console.log('\nQ: Qual banco de dados está sendo usado?');
  console.log('A:', answer2);

  return { answer1, answer2 };
}

// ============================================================================
// EXEMPLO 6: Busca Semântica vs Lexical
// ============================================================================

export async function exampleSemanticSearch() {
  const projectId = 1;
  const userId = 1;

  // Busca lexical (tradicional, palavra-chave)
  const lexicalResults = await retrieveEnhanced({
    text: 'authentication JWT',
    projectId,
    userId,
    useSemanticSearch: false,
    topK: 3
  });

  console.log('=== LEXICAL SEARCH ===');
  lexicalResults.forEach((doc, i) => {
    console.log(`[${i + 1}] ${doc.metadata.title} (score: ${doc.score})`);
    console.log(doc.content.substring(0, 100) + '...\n');
  });

  // Busca semântica (entende significado)
  const semanticResults = await retrieveEnhanced({
    text: 'como fazer login de usuários',
    projectId,
    userId,
    useSemanticSearch: true,
    topK: 3
  });

  console.log('=== SEMANTIC SEARCH ===');
  semanticResults.forEach((doc, i) => {
    console.log(`[${i + 1}] ${doc.metadata.title} (score: ${doc.score})`);
    console.log(doc.content.substring(0, 100) + '...\n');
  });

  // Busca híbrida (melhor dos dois mundos)
  const hybridResults = await retrieveEnhanced({
    text: 'autenticação de usuários',
    projectId,
    userId,
    hybridSearch: true,
    topK: 5
  });

  console.log('=== HYBRID SEARCH ===');
  hybridResults.forEach((doc, i) => {
    console.log(`[${i + 1}] ${doc.metadata.title} (score: ${doc.score})`);
    console.log(doc.content.substring(0, 100) + '...\n');
  });

  return { lexicalResults, semanticResults, hybridResults };
}

// ============================================================================
// EXEMPLO 7: Agent Customizado com Tools Específicas
// ============================================================================

export async function exampleCustomAgent() {
  const projectId = 1;
  const userId = 1;

  // Criar agent customizado
  const agent = await createAgent({
    projectId,
    userId,
    tools: 'full', // read, create, edit files
    systemPrompt: `
Você é um especialista em refactoring de código React.

Regras:
1. SEMPRE ler o arquivo antes de modificar
2. Fazer mudanças incrementais e testáveis
3. Preservar funcionalidade existente
4. Adicionar comentários explicativos
5. Seguir padrões React/Next.js modernos

Foque em:
- Extrair componentes reutilizáveis
- Remover código duplicado
- Melhorar legibilidade
- Adicionar types TypeScript
`,
    enableMemory: true,
    maxIterations: 15
  });

  // Executar tarefa complexa
  const result = await agent.call({
    input: `
Refatore o arquivo src/components/Dashboard.tsx:

1. Extrair lógica de fetch para custom hook
2. Separar componentes menores (Header, Stats, Chart)
3. Adicionar error boundaries
4. Melhorar loading states
5. Adicionar TypeScript types faltando

Faça as mudanças de forma incremental e me explique cada passo.
`
  });

  console.log('=== REFACTORING STEPS ===');
  console.log(result.output);

  // Ver passos intermediários
  result.intermediateSteps?.forEach((step, i) => {
    console.log(`\nStep ${i + 1}:`, step);
  });

  return result;
}

// ============================================================================
// EXEMPLO 8: Pipeline Completo (Indexar → Buscar → Gerar)
// ============================================================================

export async function exampleCompletePipeline() {
  const projectId = 1;
  const userId = 1;

  // 1. Indexar código do projeto
  console.log('Step 1: Indexando arquivos...');
  await indexProjectFiles(projectId, [
    {
      path: 'src/components/Button.tsx',
      content: `export function Button({ label, onClick }) { ... }`
    },
    {
      path: 'src/components/Card.tsx',
      content: `export function Card({ title, children }) { ... }`
    },
    {
      path: 'src/styles/theme.ts',
      content: `export const colors = { primary: '#007bff', ... }`
    }
  ]);

  // 2. Buscar componentes relacionados
  console.log('Step 2: Buscando componentes similares...');
  const similarComponents = await retrieveEnhanced({
    text: 'componentes de UI com props e styling',
    projectId,
    userId,
    hybridSearch: true,
    topK: 3
  });

  console.log('Componentes encontrados:');
  similarComponents.forEach(doc => {
    console.log('-', doc.metadata.title);
  });

  // 3. Gerar novo componente baseado nos existentes
  console.log('\nStep 3: Gerando novo componente...');
  const codeChain = createCodeGenerationChain({
    language: 'TypeScript',
    framework: 'React'
  });

  const contexto = similarComponents
    .map(doc => `${doc.metadata.title}:\n${doc.content}`)
    .join('\n\n');

  const novoComponente = await codeChain.invoke({
    task: `
Baseado nos componentes existentes abaixo, crie um novo componente Badge:

COMPONENTES EXISTENTES:
${contexto}

REQUISITOS:
- Props: variant ('primary' | 'success' | 'danger'), children
- Siga o mesmo padrão de estilização dos componentes existentes
- Use o theme.ts para cores
- TypeScript com interface de Props
`
  });

  console.log('\n=== NOVO COMPONENTE GERADO ===');
  console.log(novoComponente);

  return {
    indexed: 3,
    found: similarComponents.length,
    generated: novoComponente
  };
}

// ============================================================================
// EXPORT ALL EXAMPLES
// ============================================================================

export const examples = {
  codeReview: exampleCodeReview,
  debug: exampleDebugWithRAG,
  codeGeneration: exampleCodeGeneration,
  conversational: exampleConversationalChat,
  ragQnA: exampleRAGQnA,
  semanticSearch: exampleSemanticSearch,
  customAgent: exampleCustomAgent,
  completePipeline: exampleCompletePipeline
};

// ============================================================================
// RUNNER (Para testar)
// ============================================================================

if (require.main === module) {
  (async () => {
    console.log('🚀 Rodando exemplos LangChain + MCP + RAG\n');

    // Descomente o exemplo que quer testar:
    
    // await exampleCodeReview();
    // await exampleDebugWithRAG();
    // await exampleCodeGeneration();
    // await exampleConversationalChat();
    // await exampleRAGQnA();
    // await exampleSemanticSearch();
    // await exampleCustomAgent();
    await exampleCompletePipeline();

    console.log('\n✅ Exemplo concluído!');
  })();
}
