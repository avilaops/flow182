/**
 * API Endpoint: /api/v1/ai/generate
 * 
 * Permite gerar texto usando múltiplos provedores de IA
 * com fallback automático.
 */

import { NextRequest, NextResponse } from 'next/server';

// ============================================================================
// GET /api/v1/ai/generate - Status
// ============================================================================

export async function GET() {
  try {
    const config = {
      ollama: !!(process.env.OLLAMA_BASE_URL || process.env.OLLAMA_URL),
      groq: !!process.env.GROQ_API_KEY,
      gemini: !!process.env.GEMINI_API_KEY,
      deepseek: !!process.env.DEEPSEEK_API_KEY,
      stableDiffusion: !!process.env.STABLE_DIFFUSION_URL
    };

    const available = [];
    if (config.ollama) available.push('Ollama');
    if (config.groq) available.push('Groq');
    if (config.gemini) available.push('Gemini');
    if (config.deepseek) available.push('DeepSeek');

    return NextResponse.json({
      success: true,
      providers: {
        available,
        total: available.length
      },
      configuration: config
    });
  } catch (error) {
    console.error('[AI API] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// ============================================================================
// POST /api/v1/ai/generate
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const prompt = body.prompt || 'Hello';
    const provider = body.provider || 'auto';

    // Resposta simples para teste
    return NextResponse.json({
      success: true,
      result: `Echo from Flow182: ${prompt}`,
      provider: 'Test',
      tokensUsed: prompt.length
    });

  } catch (error) {
    console.error('[AI API] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
