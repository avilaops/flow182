/**
 * Skeleton Next.js + TypeScript para o template `saas`.
 *
 * Política Flow182:
 *   - Sem CDN. Sem HTML standalone. Saída sempre Next.js + TS modular.
 *   - Esses arquivos são copiados como base; a IA pode acrescentar páginas
 *     e componentes, nunca trocar a stack.
 */

import type { ProjectFile } from './types';

const PACKAGE_JSON = `{
  "name": "{{slug}}",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "^14.2.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0"
  },
  "devDependencies": {
    "@types/node": "^20.11.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0",
    "tailwindcss": "^3.4.0",
    "typescript": "^5.4.0"
  }
}
`;

const TSCONFIG = `{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
`;

const NEXT_CONFIG = `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};
module.exports = nextConfig;
`;

const TAILWIND_CONFIG = `import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: [],
};
export default config;
`;

const POSTCSS_CONFIG = `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`;

const GLOBALS_CSS = `@tailwind base;
@tailwind components;
@tailwind utilities;
`;

const LAYOUT_TSX = `import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: '{{name}}',
  description: '{{purpose}}',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
`;

const PAGE_TSX = `export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">{{name}}</h1>
      <p className="mt-4 text-lg text-slate-600">{{purpose}}</p>
    </main>
  );
}
`;

const NEXT_ENV = `/// <reference types="next" />
/// <reference types="next/image-types/global" />
`;

const GITIGNORE = `node_modules
.next
out
.env*.local
`;

export const SAAS_SKELETON: ProjectFile[] = [
  { path: 'package.json', content: PACKAGE_JSON, language: 'json' },
  { path: 'tsconfig.json', content: TSCONFIG, language: 'json' },
  { path: 'next.config.js', content: NEXT_CONFIG, language: 'js' },
  { path: 'tailwind.config.ts', content: TAILWIND_CONFIG, language: 'ts' },
  { path: 'postcss.config.js', content: POSTCSS_CONFIG, language: 'js' },
  { path: 'next-env.d.ts', content: NEXT_ENV, language: 'ts' },
  { path: '.gitignore', content: GITIGNORE, language: 'plaintext' },
  { path: 'src/app/globals.css', content: GLOBALS_CSS, language: 'css' },
  { path: 'src/app/layout.tsx', content: LAYOUT_TSX, language: 'tsx' },
  { path: 'src/app/page.tsx', content: PAGE_TSX, language: 'tsx' },
];

/**
 * Skeleton "landing page" (subset do SaaS — sem dashboard).
 * Reutiliza tudo menos page.tsx, que vira hero simples.
 */
const LANDING_PAGE_TSX = `export default function HomePage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-24 text-center">
      <h1 className="text-5xl font-semibold tracking-tight">{{name}}</h1>
      <p className="mt-6 text-xl text-slate-600">{{purpose}}</p>
      <a
        href="#cta"
        className="mt-10 inline-block rounded-lg bg-slate-900 px-6 py-3 text-white"
      >
        Começar
      </a>
    </main>
  );
}
`;

export const LANDING_SKELETON: ProjectFile[] = SAAS_SKELETON.map((f) =>
  f.path === 'src/app/page.tsx'
    ? { ...f, content: LANDING_PAGE_TSX }
    : f
);

/** Skeleton "internal tool" — mesma base, page.tsx focada em utilitário. */
const INTERNAL_PAGE_TSX = `export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">{{name}}</h1>
        <p className="text-sm text-slate-500">{{purpose}}</p>
      </header>
      <section className="rounded-xl border border-slate-200 p-6">
        <p className="text-sm text-slate-600">
          Ferramenta interna. Adicione páginas em <code>src/app/</code>.
        </p>
      </section>
    </main>
  );
}
`;

export const INTERNAL_SKELETON: ProjectFile[] = SAAS_SKELETON.map((f) =>
  f.path === 'src/app/page.tsx'
    ? { ...f, content: INTERNAL_PAGE_TSX }
    : f
);
