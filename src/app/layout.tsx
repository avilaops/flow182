import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Flow 182 — Construa apps web conversando com IA',
  description:
    'Crie apps e websites incríveis em minutos. Descreva, a IA constrói, você publica. Powered by Groq + AvilaOps.',
  metadataBase: new URL('https://flow182.avilaops.com'),
  openGraph: {
    title: 'Flow 182 — AI App Builder',
    description: 'Construa apps web conversando com IA. Deploy instantâneo.',
    type: 'website',
    url: 'https://flow182.avilaops.com',
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
