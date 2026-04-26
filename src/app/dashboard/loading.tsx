import { Loader2 } from 'lucide-react';

export default function DashboardLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-flow-bg text-white/60">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-flow-pink" />
        <p className="text-sm">Carregando seus projetos...</p>
      </div>
    </main>
  );
}
