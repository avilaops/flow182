'use client';
import Link from 'next/link';
import { useState, useMemo } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import Button from '@/components/ui/Button';

function isEmailValid(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
}

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const emailValid = useMemo(() => email.length === 0 || isEmailValid(email), [email]);
  const canSubmit = isEmailValid(email) && !loading;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(''); setLoading(true);
    try {
      const r = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!r.ok) {
        setError('Não foi possível processar agora. Tente novamente.');
        setLoading(false);
        return;
      }
      setDone(true);
    } catch {
      setError('Falha de rede. Verifique sua conexão.');
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6 py-10">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-8">
        <Link href="/signin" className="mb-6 inline-block text-sm text-white/60 hover:text-white">← Voltar para login</Link>
        <h1 className="mb-2 text-3xl font-bold">Recuperar senha</h1>
        <p className="mb-6 text-sm text-white/60">Digite seu email e enviaremos um link de recuperação.</p>

        {done ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
              <div className="text-sm text-emerald-200">
                Se existe uma conta com <strong>{email}</strong>, enviamos um email com o link de recuperação. Verifique sua caixa de entrada e a pasta de spam.
              </div>
            </div>
            <Link href="/signin" className="btn-primary w-full !py-3">
              Voltar para login <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <div>
              <input
                className={`input ${!emailValid ? 'input-error' : ''}`}
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                autoFocus
                required
              />
              {!emailValid && <p className="mt-1 text-xs text-red-400">Digite um email válido.</p>}
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={!canSubmit}
              loading={loading}
              fullWidth
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Enviar link de recuperação
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-white/60">
          Sem conta? <Link href="/signup" className="text-flow-pink hover:underline">Criar grátis</Link>
        </p>
      </div>
      <style jsx global>{`
        .input { width: 100%; padding: 12px 16px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: #fff; outline: none; transition: border-color .15s; }
        .input::placeholder { color: rgba(255,255,255,0.4); }
        .input:focus { border-color: #FF3D7F; }
        .input-error { border-color: rgba(248, 113, 113, 0.5); }
      `}</style>
    </main>
  );
}
