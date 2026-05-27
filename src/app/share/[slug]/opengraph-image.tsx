/* eslint-disable */
// Inline styles são obrigatórios na API ImageResponse do Next.js (next/og).
import { ImageResponse } from 'next/og';
import { getPublicProjectBySlug, getProjectAuthor } from '@/modules/projects';

export const runtime = 'nodejs';
export const alt = 'Flow 182 — App compartilhado';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage({ params }: { params: { slug: string } }) {
  const data = await getPublicProjectBySlug(params.slug);
  const name = data?.project.name || 'Flow 182';
  const description = data?.project.description || 'App criado com IA no Flow 182';
  const author = data ? (await getProjectAuthor(data.project.id))?.name || 'anônimo' : 'comunidade';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          background:
            'radial-gradient(circle at 20% 20%, rgba(255,61,127,0.35), transparent 50%),' +
            'radial-gradient(circle at 80% 80%, rgba(123,92,255,0.35), transparent 55%),' +
            '#0A0612',
          color: 'white',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #FF3D7F, #FF7847, #7B5CFF)',
            }}
          />
          <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.5 }}>Flow 182</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              fontSize: 78,
              fontWeight: 800,
              letterSpacing: -2,
              lineHeight: 1.05,
              maxWidth: 1000,
            }}
          >
            {name}
          </div>
          <div
            style={{
              fontSize: 30,
              color: 'rgba(255,255,255,0.7)',
              maxWidth: 1000,
              lineHeight: 1.3,
            }}
          >
            {description.slice(0, 140)}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            color: 'rgba(255,255,255,0.55)',
            fontSize: 24,
          }}
        >
          <div>por {author}</div>
          <div
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.15)',
              fontWeight: 600,
              color: 'white',
            }}
          >
            Forkar este app →
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
