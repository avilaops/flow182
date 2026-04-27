'use client';
import Link from 'next/link';
import { useState, Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Check } from 'lucide-react';
import Button from '@/components/ui/Button';

function passwordScore(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string; color: string } {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'] as const;
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-emerald-500'];
  return { score: score as 0 | 1 | 2 | 3 | 4, label: labels[score], color: colors[score] };
}

function isEmailValid(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
}

function Form() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialPrompt = sp.get('prompt') || '';
  const planParam = sp.get('plan');
  const checkoutFlag = sp.get('checkout');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const emailValid = useMemo(() => email.length === 0 || isEmailValid(email), [email]);
  const pwInfo = useMemo(() => passwordScore(password), [password]);
  const canSubmit = name.trim().length > 0 && isEmailValid(email) && password.length >= 6 && !loading;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(''); setLoading(true);
    try {
      const r = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(data.error || 'Erro ao criar conta. Tente novamente.');
        setLoading(false);
        return;
      }
      // One-click upgrade flow: pricing → signup → Stripe checkout
      if (checkoutFlag === '1' && planParam && ['pro', 'business'].includes(planParam)) {
        window.location.href = `/api/billing/checkout?plan=${encodeURIComponent(planParam)}`;
        return;
      }
      const target = initialPrompt
        ? `/app?prompt=${encodeURIComponent(initialPrompt)}`
        : '/dashboard';
      router.push(target);
    } catch {
      setError('Falha de rede. Verifique sua conexão.');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {checkoutFlag === '1' && planParam && (
        <div className="rounded-lg border border-flow-pink/30 bg-flow-pink/10 px-3 py-2 text-xs text-flow-pink">
          Você está assinando o plano <strong className="capitalize">{planParam}</strong> · 7 dias grátis após criar a conta.
        </div>
      )}
      <input
        className="input"
        placeholder="Seu nome"
        value={name}
        onChange={e => setName(e.target.value)}
        autoComplete="name"
        required
      />

      <div>
        <input
          className={`input ${!emailValid ? 'input-error' : ''}`}
          type="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        {!emailValid && (
          <p className="mt-1 text-xs text-red-400">Digite um email válido.</p>
        )}
      </div>

      <div className="relative">
        <input
          className="input pr-11"
          type={showPw ? 'text' : 'password'}
          placeholder="Senha (mín 6)"
          value={password}
          onChange={e => setPassword(e.target.value)}
          autoComplete="new-password"
          required
          minLength={6}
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
              <div
                key={i}
                className={`h-1 flex-1 rounded ${i < pwInfo.score ? pwInfo.color : 'bg-white/10'}`}
              />
            ))}
          </div>
          <p className="text-xs text-white/50">{pwInfo.label}</p>
        </div>
      )}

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
        Criar conta grátis
      </Button>

      <ul className="mt-2 space-y-1 text-xs text-white/50">
        <li className="flex items-center gap-2">
          <Check className="h-3 w-3 text-flow-pink" /> 50 mensagens grátis ao criar a conta
        </li>
        <li className="flex items-center gap-2">
          <Check className="h-3 w-3 text-flow-pink" /> Sem cartão de crédito
        </li>
      </ul>
    </form>
  );
}

export default function SignUp() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6 py-10">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-8">
        <Link href="/" className="mb-6 inline-block text-sm text-white/60 hover:text-white">← Voltar</Link>
        <h1 className="mb-2 text-3xl font-bold">Crie sua conta</h1>
        <p className="mb-6 text-sm text-white/60">50 mensagens grátis. Sem cartão.</p>
        <Suspense fallback={null}><Form /></Suspense>

        <div className="mt-5 flex items-center gap-3 text-xs text-white/40">
          <div className="h-px flex-1 bg-white/10" />
          <span>ou</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <a
          href="/api/auth/github/start"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/10"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.9 1.3 1.9 1.3 1.1 1.9 2.9 1.3 3.6 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.3.5-2.4 1.3-3.2-.1-.3-.6-1.6.1-3.3 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.2 3 .1 3.3.8.8 1.3 1.9 1.3 3.2 0 4.7-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3"/>
          </svg>
          Continuar com GitHub
        </a>

        <p className="mt-6 text-center text-sm text-white/60">
          Já tem conta? <Link href="/signin" className="text-flow-pink hover:underline">Entrar</Link>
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
