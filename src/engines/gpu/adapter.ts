import type { EngineAdapter, EngineGenerateInput, EngineGenerateOutput } from '../types';

/**
 * GPU engine — placeholder (Fase 05 doc: "apenas estrutura base").
 * Substituir por WGSL/WebGPU shaders quando a Fase 3 da empresa subir.
 */
const PLACEHOLDER_WGSL = `// placeholder shader (WebGPU)
@vertex
fn vs_main(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4<f32> {
  let positions = array<vec2<f32>, 3>(
    vec2<f32>(0.0,  0.5),
    vec2<f32>(-0.5, -0.5),
    vec2<f32>(0.5, -0.5),
  );
  return vec4<f32>(positions[vertexIndex], 0.0, 1.0);
}

@fragment
fn fs_main() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0, 0.4, 0.2, 1.0);
}
`;

export const gpuEngineAdapter: EngineAdapter = {
  kind: 'gpu',
  async generateProject(_input: EngineGenerateInput): Promise<EngineGenerateOutput> {
    return {
      reply: '[gpu engine placeholder]',
      artifact: PLACEHOLDER_WGSL,
      model: 'placeholder',
      tokens: null,
    };
  },
  async build(_projectId: string): Promise<void> {
    console.warn('[engine:gpu] build is a no-op placeholder');
  },
  async deploy(_projectId: string): Promise<void> {
    console.warn('[engine:gpu] deploy is a no-op placeholder');
  },
};
