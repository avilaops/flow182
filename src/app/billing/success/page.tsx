import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default function BillingSuccessPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-8 text-center">
        <CheckCircle2 className="mx-auto mb-4 h-14 w-14 text-emerald-400" />
        <h1 className="mb-2 text-2xl font-bold">Bem-vindo ao Pro!</h1>
        <p className="mb-6 text-sm text-white/60">
          Sua assinatura foi confirmada. Você tem 7 dias de teste grátis e os créditos
          serão atualizados em instantes.
        </p>
        <div className="flex flex-col gap-2">
          <Link
            href="/dashboard"
            className="inline-block rounded-full bg-gradient-to-r from-flow-pink to-flow-orange px-6 py-2.5 text-sm font-semibold text-white"
          >
            Ir para o Dashboard
          </Link>
          <Link href="/settings" className="text-xs text-white/50 hover:text-white">
            Gerenciar assinatura
          </Link>
        </div>
      </div>
    </main>
  );
}
