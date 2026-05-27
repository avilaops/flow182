/**
 * Component Library - Biblioteca de componentes reutilizáveis gerados por AI
 * 
 * Mantém um catálogo de componentes React que podem ser combinados
 * para criar aplicações mais rapidamente.
 */

import { ai } from '@/core/ai';
import type { AIMessage } from '@/core/ai';

export interface ComponentSpec {
  name: string;
  description: string;
  category: 'ui' | 'form' | 'layout' | 'data' | 'navigation' | 'feedback' | 'custom';
  props?: Record<string, {
    type: string;
    required: boolean;
    description: string;
    default?: any;
  }>;
  examples?: string[];
}

export interface GeneratedComponent {
  id: string;
  name: string;
  category: string;
  description: string;
  code: string;
  props: ComponentSpec['props'];
  usage: string;
  metadata: {
    generatedAt: string;
    model: string;
    tokens: number | null;
  };
}

const COMPONENT_SYSTEM_PROMPT = `You are an expert React component developer.

Generate production-ready React components using:
- React 18 with hooks
- TypeScript for type safety
- Tailwind CSS for styling
- Framer Motion for animations (if needed)
- Lucide icons

REQUIREMENTS:
1. Clean, maintainable code
2. Proper TypeScript types
3. Accessible (ARIA labels)
4. Responsive design
5. Reusable and composable
6. Well-documented props

OUTPUT FORMAT:
Return ONLY the component code with TypeScript, no explanations.
Include prop types and a brief JSDoc comment.`;

export class ComponentLibrary {
  private components: Map<string, GeneratedComponent> = new Map();

  async generate(spec: ComponentSpec): Promise<GeneratedComponent> {
    const userPrompt = this.buildPrompt(spec);

    const messages: AIMessage[] = [
      { role: 'system', content: COMPONENT_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ];

    const result = await ai.complete({
      model: process.env.OLLAMA_MODEL || 'ollama:gemma3:4b',
      messages,
      temperature: 0.6,
      maxTokens: 8000,
    });

    const code = this.extractCode(result.content);
    const usage = this.generateUsageExample(spec);

    const component: GeneratedComponent = {
      id: this.generateId(spec.name),
      name: spec.name,
      category: spec.category,
      description: spec.description,
      code,
      props: spec.props || {},
      usage,
      metadata: {
        generatedAt: new Date().toISOString(),
        model: result.model,
        tokens: result.totalTokens,
      },
    };

    this.components.set(component.id, component);

    return component;
  }

  get(id: string): GeneratedComponent | undefined {
    return this.components.get(id);
  }

  list(category?: ComponentSpec['category']): GeneratedComponent[] {
    const all = Array.from(this.components.values());
    return category ? all.filter((c) => c.category === category) : all;
  }

  search(query: string): GeneratedComponent[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.components.values()).filter(
      (c) =>
        c.name.toLowerCase().includes(lowerQuery) ||
        c.description.toLowerCase().includes(lowerQuery),
    );
  }

  private buildPrompt(spec: ComponentSpec): string {
    const parts: string[] = [];

    parts.push(`Create a React component called "${spec.name}".`);
    parts.push(`Category: ${spec.category}`);
    parts.push(`Description: ${spec.description}`);

    if (spec.props && Object.keys(spec.props).length > 0) {
      parts.push('\nProps:');
      Object.entries(spec.props).forEach(([name, prop]) => {
        parts.push(
          `- ${name}: ${prop.type} (${prop.required ? 'required' : 'optional'}) - ${prop.description}`,
        );
      });
    }

    if (spec.examples && spec.examples.length > 0) {
      parts.push('\nUsage examples:');
      spec.examples.forEach((ex) => parts.push(`- ${ex}`));
    }

    parts.push('\nGenerate the complete TypeScript component code.');

    return parts.join('\n');
  }

  private extractCode(content: string): string {
    // Extract from code blocks
    const codeBlockMatch =
      content.match(/```(?:tsx?|typescript|javascript)\n([\s\S]*?)\n```/) ||
      content.match(/```\n([\s\S]*?)\n```/);

    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }

    // If no code block, return as-is
    return content.trim();
  }

  private generateUsageExample(spec: ComponentSpec): string {
    const propsStr = spec.props
      ? Object.entries(spec.props)
          .map(([name, prop]) => {
            if (prop.default !== undefined) {
              return `${name}="${prop.default}"`;
            }
            if (prop.type === 'string') {
              return `${name}="example"`;
            }
            if (prop.type === 'boolean') {
              return prop.required ? name : undefined;
            }
            if (prop.type === 'number') {
              return `${name}={42}`;
            }
            return `${name}={...}`;
          })
          .filter(Boolean)
          .join(' ')
      : '';

    return `<${spec.name}${propsStr ? ' ' + propsStr : ''} />`;
  }

  private generateId(name: string): string {
    return name
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
}

export const componentLibrary = new ComponentLibrary();
