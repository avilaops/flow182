'use client';
import Link from 'next/link';
import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';

function Form() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialPrompt = sp.get('prompt') || '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setLoading(true);
    const r = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await r.json();
    if (!r.ok) { setError(data.error || 'Erro ao criar conta'); setLoading(false); return; }
    const target = initialPrompt
      ? `/app?prompt=${encodeURIComponent(initialPrompt)}`
      : '/dashboard';
    router.push(target);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input className="input" placeholder="Seu nome" value={name} onChange={e => setName(e.target.value)} />
      <input className="input" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required />
      <input className="input" type="password" placeholder="Senha (mín 6)" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button disabled={loading} className="btn-primary w-full !py-3">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Criar conta grátis <ArrowRight className="h-4 w-4" /></>}
      </button>
    </form>
  );
}

export default function SignUp() {
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-flow-bg px-6">
      <div className="aurora" />
      <div className="card relative z-10 w-full max-w-md p-8">
        <Link href="/" className="mb-6 inline-block text-sm text-white/60 hover:text-white">← Voltar</Link>
        <h1 className="mb-2 text-3xl font-bold">Crie sua conta</h1>
        <p className="mb-6 text-sm text-white/60">50 mensagens grátis. Sem cartão.</p>
        <Suspense fallback={null}><Form /></Suspense>
        <p className="mt-6 text-center text-sm text-white/60">
          Já tem conta? <Link href="/signin" className="text-flow-pink hover:underline">Entrar</Link>
        </p>
      </div>
      <style jsx global>{`
        .input { width: 100%; padding: 12px 16px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: #fff; outline: none; }
        .input:focus { border-color: #FF3D7F; }
      `}</style>
    </main>
  );
}
