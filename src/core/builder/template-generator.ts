/**
 * Template Generator - Gera templates dinamicamente usando AI
 * 
 * Permite criar novos templates sem hardcoding, usando o AI Provider.
 * Templates gerados são salvos e podem ser reutilizados.
 */

import { ai } from '@/core/ai';
import type { AIMessage } from '@/core/ai';

export interface TemplateGenerationRequest {
  name: string;
  description: string;
  category: 'landing' | 'saas' | 'dashboard' | 'ecommerce' | 'blog' | 'portfolio' | 'custom';
  features: string[];
  style?: {
    theme?: 'light' | 'dark' | 'auto';
    primaryColor?: string;
    font?: string;
  };
  targetAudience?: string;
}

export interface GeneratedTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  html: string;
  blocks: string[];
  metadata: {
    generatedAt: string;
    model: string;
    tokens: number | null;
  };
}

const TEMPLATE_SYSTEM_PROMPT = `You are a professional web template generator.

Generate modern, responsive, production-ready HTML templates using:
- Tailwind CSS (via CDN)
- React 18 (via CDN)
- Framer Motion for animations
- Lucide icons

REQUIREMENTS:
1. Single self-contained HTML file
2. Beautiful, modern design
3. Fully responsive (mobile-first)
4. Semantic HTML
5. Accessible (ARIA labels, alt text)
6. Dark theme with vibrant accents
7. Smooth animations and micro-interactions

OUTPUT FORMAT:
Return ONLY the HTML code, no explanations.
The HTML must work standalone in a browser.`;

export class TemplateGenerator {
  async generate(request: TemplateGenerationRequest): Promise<GeneratedTemplate> {
    const userPrompt = this.buildPrompt(request);

    const messages: AIMessage[] = [
      { role: 'system', content: TEMPLATE_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ];

    const result = await ai.complete({
      model: process.env.OLLAMA_MODEL || 'ollama:gemma3:4b',
      messages,
      temperature: 0.7,
      maxTokens: 12000,
    });

    // Extract HTML from markdown code blocks if present
    const html = this.extractHTML(result.content);

    // Detect blocks used in the template
    const blocks = this.detectBlocks(html);

    return {
      id: this.generateId(request.name),
      name: request.name,
      description: request.description,
      category: request.category,
      html,
      blocks,
      metadata: {
        generatedAt: new Date().toISOString(),
        model: result.model,
        tokens: result.totalTokens,
      },
    };
  }

  private buildPrompt(request: TemplateGenerationRequest): string {
    const parts: string[] = [];

    parts.push(`Create a ${request.category} template called "${request.name}".`);
    parts.push(`Description: ${request.description}`);

    if (request.features.length > 0) {
      parts.push('\nFeatures to include:');
      request.features.forEach((f) => parts.push(`- ${f}`));
    }

    if (request.targetAudience) {
      parts.push(`\nTarget audience: ${request.targetAudience}`);
    }

    if (request.style) {
      parts.push('\nStyle preferences:');
      if (request.style.theme) parts.push(`- Theme: ${request.style.theme}`);
      if (request.style.primaryColor) parts.push(`- Primary color: ${request.style.primaryColor}`);
      if (request.style.font) parts.push(`- Font: ${request.style.font}`);
    }

    parts.push('\nGenerate a complete, production-ready HTML template.');

    return parts.join('\n');
  }

  private extractHTML(content: string): string {
    // Try to extract HTML from markdown code blocks
    const htmlBlockMatch = content.match(/```html\n([\s\S]*?)\n```/);
    if (htmlBlockMatch) {
      return htmlBlockMatch[1].trim();
    }

    // If no code block, assume entire content is HTML
    if (content.includes('<!DOCTYPE html>') || content.includes('<html')) {
      return content.trim();
    }

    // Fallback: wrap in basic HTML structure
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Generated Template</title>
<script src="https://cdn.tailwindcss.com"></script>
</head>
<body>
${content}
</body>
</html>`;
  }

  private detectBlocks(html: string): string[] {
    const blocks: string[] = [];

    // Detect common blocks based on content patterns
    const patterns: Record<string, RegExp> = {
      hero: /<section[^>]*class="[^"]*hero[^"]*"/i,
      navbar: /<nav[^>]*>|<header[^>]*class="[^"]*nav[^"]*"/i,
      footer: /<footer[^>]*>/i,
      cta: /class="[^"]*cta[^"]*"|call.*to.*action/i,
      testimonials: /testimonial|review|feedback/i,
      pricing: /pricing|plan|subscription/i,
      features: /features?|benefit/i,
      faq: /faq|question|answer/i,
      contact: /contact|form|email/i,
      gallery: /gallery|portfolio|showcase/i,
    };

    Object.entries(patterns).forEach(([block, pattern]) => {
      if (pattern.test(html)) {
        blocks.push(block);
      }
    });

    return blocks;
  }

  private generateId(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
}

export const templateGenerator = new TemplateGenerator();
