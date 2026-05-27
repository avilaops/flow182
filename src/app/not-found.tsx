import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6 text-white">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-10 text-center">
        <div className="mb-4 text-6xl font-bold">
          <span className="gradient-text">404</span>
        </div>
        <h1 className="mb-2 text-2xl font-bold">Página não encontrada</h1>
        <p className="mb-6 text-sm text-white/60">
          O link expirou, foi removido, ou nunca existiu.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/" className="btn-primary !px-5 !py-2.5 text-sm">
            Voltar ao início
          </Link>
          <Link
            href="/explore"
            className="rounded-full border border-white/10 px-5 py-2.5 text-sm text-white/80 hover:bg-white/5"
          >
            Explorar comunidade
          </Link>
        </div>
      </div>
    </main>
  );
}
