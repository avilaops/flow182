'use client';
import Link from 'next/link';
import { useState, Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, AlertCircle } from 'lucide-react';
import Button from '@/components/ui/Button';

function passwordScore(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string; color: string } {
  let s = 0;
  if (pw.length >= 6) s++;
  if (pw.length >= 10) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s++;
  const labels = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'] as const;
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-emerald-500'];
  return { score: s as 0 | 1 | 2 | 3 | 4, label: labels[s], color: colors[s] };
}

function ResetInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const token = sp.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pwInfo = useMemo(() => passwordScore(password), [password]);
  const match = password.length === 0 || confirm.length === 0 || password === confirm;
  const canSubmit = password.length >= 6 && password === confirm && !!token && !loading;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(''); setLoading(true);
    try {
      const r = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(data.error || 'Não foi possível redefinir.');
        setLoading(false);
        return;
      }
      router.push('/dashboard');
    } catch {
      setError('Falha de rede. Verifique sua conexão.');
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6 py-10">
        <div className="aurora" />
        <div className="card relative z-10 w-full max-w-md p-8">
          <div className="mb-4 flex items-center gap-3 text-red-300">
            <AlertCircle className="h-6 w-6" />
            <h1 className="text-2xl font-bold">Link inválido</h1>
          </div>
          <p className="mb-6 text-sm text-white/60">
            O link de recuperação está incompleto ou expirou. Solicite um novo abaixo.
          </p>
          <Link href="/forgot-password" className="btn-primary w-full !py-3">
            Solicitar novo link <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6 py-10">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-8">
        <Link href="/signin" className="mb-6 inline-block text-sm text-white/60 hover:text-white">← Voltar para login</Link>
        <h1 className="mb-2 text-3xl font-bold">Nova senha</h1>
        <p className="mb-6 text-sm text-white/60">Defina uma nova senha para sua conta.</p>

        <form onSubmit={submit} className="space-y-3" noValidate>
          <div className="relative">
            <input
              className="input pr-11"
              type={showPw ? 'text' : 'password'}
              placeholder="Nova senha (mín 6)"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPw(s => !s)}
              aria-label={showPw ? 'Ocultar senha' : 'Mostrar senha'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-white/50 hover:text-white"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {password.length > 0 && (
            <div className="space-y-1">
              <div className="flex gap-1">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className={`h-1 flex-1 rounded ${i < pwInfo.score ? pwInfo.color : 'bg-white/10'}`} />
                ))}
              </div>
              <p className="text-xs text-white/50">{pwInfo.label}</p>
            </div>
          )}

          <div>
            <input
              className={`input ${!match ? 'input-error' : ''}`}
              type={showPw ? 'text' : 'password'}
              placeholder="Confirmar nova senha"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
              minLength={6}
            />
            {!match && <p className="mt-1 text-xs text-red-400">As senhas não coincidem.</p>}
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
            Redefinir senha
          </Button>
        </form>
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

export default function ResetPassword() {
  return <Suspense fallback={null}><ResetInner /></Suspense>;
}
