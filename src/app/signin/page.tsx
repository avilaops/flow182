'use client';
import Link from 'next/link';
import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';

function SignInInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setLoading(true);
    const r = await fetch('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await r.json();
    if (!r.ok) { setError(data.error || 'Credenciais inválidas'); setLoading(false); return; }
    router.push(next && next.startsWith('/') ? next : '/dashboard');
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-8">
        <Link href="/" className="mb-6 inline-block text-sm text-white/60 hover:text-white">← Voltar</Link>
        <h1 className="mb-2 text-3xl font-bold">Bem-vindo de volta</h1>
        <p className="mb-6 text-sm text-white/60">Entre para continuar construindo.</p>
        <form onSubmit={submit} className="space-y-3">
          <input className="input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
          <input className="input" type="password" placeholder="Senha" value={password} onChange={e => setPassword(e.target.value)} required />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button disabled={loading} className="btn-primary w-full !py-3">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Entrar <ArrowRight className="h-4 w-4" /></>}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-white/60">
          Sem conta? <Link href="/signup" className="text-flow-pink hover:underline">Criar grátis</Link>
        </p>
      </div>
      <style jsx global>{`
        .input { width: 100%; padding: 12px 16px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: #fff; outline: none; }
        .input:focus { border-color: #FF3D7F; }
      `}</style>
    </main>
  );
}

export default function SignIn() {
  return <Suspense fallback={null}><SignInInner /></Suspense>;
}
