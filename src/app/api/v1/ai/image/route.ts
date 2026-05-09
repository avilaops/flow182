/**
 * API Endpoint: /api/v1/ai/image
 * 
 * Gera imagens usando Stable Diffusion local
 */

import { NextRequest, NextResponse } from 'next/server';

// ============================================================================
// GET /api/v1/ai/image - Status
// ============================================================================

export async function GET() {
  const sdUrl = process.env.STABLE_DIFFUSION_URL || 'http://localhost:7860';
  
  try {
    // Testar se SD está rodando
    const response = await fetch(`${sdUrl}/sdapi/v1/sd-models`, {
      signal: AbortSignal.timeout(3000)
    });

    if (response.ok) {
      const models = await response.json();
      return NextResponse.json({
        success: true,
        status: 'online',
        url: sdUrl,
        models: models.length || 0
      });
    }

    return NextResponse.json({
      success: false,
      status: 'error',
      error: 'Stable Diffusion returned error'
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      status: 'offline',
      url: sdUrl,
      error: 'Stable Diffusion is not running',
      help: 'Start it with: cd ../stable-diffusion && .\\webui-user.bat'
    });
  }
}

// ============================================================================
// POST /api/v1/ai/image
// ============================================================================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    return NextResponse.json({
      success: false,
      error: 'Image generation not yet implemented',
      help: 'Configure Stable Diffusion first'
    }, { status: 501 });

  } catch (error) {
    console.error('[Image API] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
