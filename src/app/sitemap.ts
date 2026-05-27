import type { MetadataRoute } from 'next';
import { listPublicProjects } from '@/modules/projects';

export const runtime = 'nodejs';

const BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.APP_URL ||
  'https://flow182.dev';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    '',
    '/explore',
    '/templates',
    '/pricing',
    '/signin',
    '/signup',
    '/privacy',
    '/terms',
  ].map((path) => ({
    url: `${BASE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === '' ? 'daily' : 'weekly',
    priority: path === '' ? 1 : 0.6,
  }));

  let publicProjects: MetadataRoute.Sitemap = [];
  try {
    const projects = await listPublicProjects(500);
    publicProjects = projects.map((p) => ({
      url: `${BASE_URL}/share/${p.slug}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    }));
  } catch {
    // DB indisponível: ainda assim retornamos rotas estáticas
  }

  return [...staticRoutes, ...publicProjects];
}
