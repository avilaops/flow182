/**
 * Prompt Templates - Sistema de templates de prompts reutilizáveis
 * 
 * Centraliza prompts comuns para garantir consistência e qualidade.
 * Permite variáveis dinâmicas usando {{variavel}}.
 */

export interface PromptTemplate {
  id: string;
  name: string;
  description: string;
  category: 'system' | 'code' | 'design' | 'content' | 'analysis';
  template: string;
  variables: string[];
  examples?: Array<{
    variables: Record<string, string>;
    expectedOutput: string;
  }>;
}

export interface PromptRenderOptions {
  variables: Record<string, string>;
  escapeHtml?: boolean;
}

class PromptTemplateManager {
  private templates: Map<string, PromptTemplate> = new Map();

  constructor() {
    this.registerDefaultTemplates();
  }

  /**
   * Registra templates padrão
   */
  private registerDefaultTemplates(): void {
    // Template: Gerar componente React
    this.register({
      id: 'react-component',
      name: 'React Component Generator',
      description: 'Generates a React component with TypeScript',
      category: 'code',
      template: `Create a React component called {{componentName}}.

Description: {{description}}

Requirements:
- Use TypeScript
- Use Tailwind CSS for styling
- Make it responsive
- Add proper ARIA labels
{{#if props}}
Props:
{{props}}
{{/if}}

Return only the component code, no explanations.`,
      variables: ['componentName', 'description', 'props'],
    });

    // Template: Gerar API endpoint
    this.register({
      id: 'api-endpoint',
      name: 'API Endpoint Generator',
      description: 'Generates Next.js API route handler',
      category: 'code',
      template: `Create a Next.js API route handler for {{endpoint}}.

Purpose: {{purpose}}

Method: {{method}}

{{#if authentication}}
- Requires authentication
{{/if}}

{{#if validation}}
Request validation:
{{validation}}
{{/if}}

{{#if database}}
Database operations:
{{database}}
{{/if}}

Return the complete route.ts file with TypeScript.`,
      variables: ['endpoint', 'purpose', 'method', 'authentication', 'validation', 'database'],
    });

    // Template: Gerar página
    this.register({
      id: 'page-generator',
      name: 'Page Generator',
      description: 'Generates a complete Next.js page',
      category: 'design',
      template: `Create a Next.js page for {{pageName}}.

Description: {{description}}

{{#if sections}}
Sections to include:
{{sections}}
{{/if}}

{{#if features}}
Features:
{{features}}
{{/if}}

Style: {{style}}

Return complete page.tsx with TypeScript and Tailwind CSS.`,
      variables: ['pageName', 'description', 'sections', 'features', 'style'],
    });

    // Template: Code review
    this.register({
      id: 'code-review',
      name: 'Code Review',
      description: 'Reviews code for quality and best practices',
      category: 'analysis',
      template: `Review the following {{language}} code:

\`\`\`{{language}}
{{code}}
\`\`\`

Check for:
1. Code quality and best practices
2. Security issues
3. Performance problems
4. TypeScript/ESLint violations
5. Accessibility issues

Provide:
- Issues found (with severity: critical, high, medium, low)
- Suggestions for improvement
- Refactored code if needed`,
      variables: ['language', 'code'],
    });

    // Template: Documentation
    this.register({
      id: 'generate-docs',
      name: 'Documentation Generator',
      description: 'Generates documentation from code',
      category: 'content',
      template: `Generate documentation for the following {{type}}:

\`\`\`{{language}}
{{code}}
\`\`\`

Include:
1. Overview and purpose
2. API reference (params, return values)
3. Usage examples
4. Edge cases and gotchas

Format: Markdown`,
      variables: ['type', 'language', 'code'],
    });

    // Template: Bug fix
    this.register({
      id: 'fix-bug',
      name: 'Bug Fix Generator',
      description: 'Suggests fixes for bugs',
      category: 'code',
      template: `Fix the bug in the following code:

\`\`\`{{language}}
{{code}}
\`\`\`

Error:
{{error}}

{{#if stackTrace}}
Stack trace:
{{stackTrace}}
{{/if}}

Provide:
1. Root cause analysis
2. Fixed code
3. Explanation of the fix
4. How to prevent similar bugs`,
      variables: ['language', 'code', 'error', 'stackTrace'],
    });

    // Template: Otimização
    this.register({
      id: 'optimize-code',
      name: 'Code Optimization',
      description: 'Optimizes code for performance',
      category: 'code',
      template: `Optimize the following {{language}} code for {{target}}:

\`\`\`{{language}}
{{code}}
\`\`\`

{{#if constraints}}
Constraints:
{{constraints}}
{{/if}}

Provide:
1. Performance analysis
2. Optimized code
3. Performance improvements (quantified if possible)
4. Trade-offs`,
      variables: ['language', 'code', 'target', 'constraints'],
    });

    // Template: Test generation
    this.register({
      id: 'generate-tests',
      name: 'Test Generator',
      description: 'Generates unit tests',
      category: 'code',
      template: `Generate {{framework}} tests for the following code:

\`\`\`{{language}}
{{code}}
\`\`\`

Test cases to include:
- Happy path
- Edge cases
- Error handling
- Boundary conditions

{{#if coverage}}
Target coverage: {{coverage}}%
{{/if}}

Use {{assertions}} for assertions.`,
      variables: ['framework', 'language', 'code', 'coverage', 'assertions'],
    });
  }

  /**
   * Registra um novo template
   */
  register(template: PromptTemplate): void {
    this.templates.set(template.id, template);
  }

  /**
   * Busca um template por ID
   */
  get(id: string): PromptTemplate | undefined {
    return this.templates.get(id);
  }

  /**
   * Lista todos os templates
   */
  list(category?: PromptTemplate['category']): PromptTemplate[] {
    const all = Array.from(this.templates.values());
    return category ? all.filter((t) => t.category === category) : all;
  }

  /**
   * Renderiza um template com variáveis
   */
  render(templateId: string, options: PromptRenderOptions): string {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    let result = template.template;

    // Substituir variáveis simples {{variavel}}
    Object.entries(options.variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      const escapedValue = options.escapeHtml ? this.escapeHtml(value) : value;
      result = result.replace(regex, escapedValue || '');
    });

    // Processar condicionais {{#if variavel}}...{{/if}}
    result = result.replace(/{{#if\s+(\w+)}}([\s\S]*?){{\/if}}/g, (_, varName, content) => {
      return options.variables[varName] ? content : '';
    });

    // Limpar linhas vazias extras
    result = result.replace(/\n{3,}/g, '\n\n');

    return result.trim();
  }

  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, (m) => map[m] || m);
  }

  /**
   * Busca templates por query
   */
  search(query: string): PromptTemplate[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.templates.values()).filter(
      (t) =>
        t.name.toLowerCase().includes(lowerQuery) ||
        t.description.toLowerCase().includes(lowerQuery) ||
        t.id.toLowerCase().includes(lowerQuery),
    );
  }
}

// Singleton
export const promptTemplates = new PromptTemplateManager();
