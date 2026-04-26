'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, User, Lock, AlertTriangle, CreditCard, Loader2,
  Check, LogOut, Sparkles,
} from 'lucide-react';
import type { SessionUser } from '@/lib/auth';

export default function SettingsClient({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [name, setName] = useState(user.name || '');
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState('');

  const saveName = async () => {
    setSavingName(true);
    setNameMsg(null);
    try {
      const r = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || 'Erro');
      setNameMsg({ type: 'ok', text: 'Nome atualizado.' });
    } catch (e: any) {
      setNameMsg({ type: 'err', text: e.message });
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    setPwdMsg(null);
    if (newPwd.length < 8) {
      setPwdMsg({ type: 'err', text: 'Nova senha precisa ter ao menos 8 caracteres.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdMsg({ type: 'err', text: 'As senhas não coincidem.' });
      return;
    }
    setSavingPwd(true);
    try {
      const r = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || 'Erro');
      setPwdMsg({ type: 'ok', text: 'Senha alterada.' });
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (e: any) {
      setPwdMsg({ type: 'err', text: e.message });
    } finally {
      setSavingPwd(false);
    }
  };

  const deleteAccount = async () => {
    if (confirmDelete !== user.email) return;
    setDeleting(true);
    try {
      await fetch('/api/account', { method: 'DELETE' });
      router.push('/');
    } finally {
      setDeleting(false);
    }
  };

  const logout = async () => {
    await fetch('/api/auth/signout', { method: 'POST' });
    router.push('/');
  };

  return (
    <div className="min-h-screen bg-flow-bg text-white">
      <div className="aurora pointer-events-none fixed inset-0 -z-10 opacity-50" />

      <header className="sticky top-0 z-20 border-b border-white/10 bg-flow-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-sm text-white/70 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Link>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/70 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="mb-2 text-3xl font-bold">Configurações</h1>
        <p className="mb-8 text-sm text-white/60">Gerencie sua conta, senha e plano.</p>

        {/* Plan/Credits */}
        <section className="card mb-6 rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-flow-orange" />
            <h2 className="text-lg font-semibold">Plano</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Plano atual" value={user.plan?.toUpperCase() || 'FREE'} />
            <Stat label="Créditos" value={String(user.credits)} />
          </div>
          <Link
            href="/pricing"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-flow-pink to-flow-orange px-4 py-2 text-sm font-semibold hover:opacity-90"
          >
            <Sparkles className="h-4 w-4" /> Ver planos
          </Link>
        </section>

        {/* Profile */}
        <section className="card mb-6 rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-5 w-5 text-flow-pink" />
            <h2 className="text-lg font-semibold">Perfil</h2>
          </div>
          <Field label="E-mail" hint="Não pode ser alterado">
            <input
              aria-label="E-mail"
              value={user.email}
              disabled
              className="input-field bg-white/5 opacity-60"
            />
          </Field>
          <Field label="Nome">
            <input
              aria-label="Nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              className="input-field"
              placeholder="Seu nome"
            />
          </Field>
          <div className="flex items-center gap-3">
            <button
              onClick={saveName}
              disabled={savingName || name === (user.name || '')}
              className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
            >
              {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Salvar
            </button>
            {nameMsg && (
              <span
                className={`text-xs ${
                  nameMsg.type === 'ok' ? 'text-green-400' : 'text-red-400'
                }`}
              >
                {nameMsg.text}
              </span>
            )}
          </div>
        </section>

        {/* Password */}
        <section className="card mb-6 rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Lock className="h-5 w-5 text-flow-purple" />
            <h2 className="text-lg font-semibold">Senha</h2>
          </div>
          <Field label="Senha atual">
            <input
              aria-label="Senha atual"
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              className="input-field"
              autoComplete="current-password"
            />
          </Field>
          <Field label="Nova senha" hint="Mínimo 8 caracteres">
            <input
              aria-label="Nova senha"
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="input-field"
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirmar nova senha">
            <input
              aria-label="Confirmar nova senha"
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="input-field"
              autoComplete="new-password"
            />
          </Field>
          <div className="flex items-center gap-3">
            <button
              onClick={savePassword}
              disabled={savingPwd || !currentPwd || !newPwd}
              className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
            >
              {savingPwd ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Alterar senha
            </button>
            {pwdMsg && (
              <span
                className={`text-xs ${
                  pwdMsg.type === 'ok' ? 'text-green-400' : 'text-red-400'
                }`}
              >
                {pwdMsg.text}
              </span>
            )}
          </div>
        </section>

        {/* Danger zone */}
        <section className="rounded-2xl border border-red-500/30 bg-red-500/5 p-6">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-400" />
            <h2 className="text-lg font-semibold text-red-300">Zona de perigo</h2>
          </div>
          <p className="mb-4 text-sm text-white/70">
            Apagar a conta é irreversível. Todos os seus projetos e mensagens serão perdidos.
          </p>
          <Field
            label={`Digite "${user.email}" para confirmar`}
          >
            <input
              aria-label="Confirmar e-mail"
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              className="input-field"
              placeholder={user.email}
            />
          </Field>
          <button
            onClick={deleteAccount}
            disabled={confirmDelete !== user.email || deleting}
            className="inline-flex items-center gap-2 rounded-full bg-red-500/90 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
            Apagar minha conta
          </button>
        </section>

        <style jsx>{`
          .input-field {
            width: 100%;
            border-radius: 0.75rem;
            border: 1px solid rgba(255, 255, 255, 0.1);
            background: rgba(255, 255, 255, 0.05);
            padding: 0.625rem 0.875rem;
            font-size: 0.875rem;
            color: white;
            outline: none;
          }
          .input-field:focus {
            border-color: rgba(255, 255, 255, 0.25);
          }
        `}</style>
      </main>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 flex items-baseline justify-between text-xs text-white/60">
        <span>{label}</span>
        {hint && <span className="text-[10px] text-white/40">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="text-[10px] uppercase tracking-wider text-white/40">{label}</div>
      <div className="mt-1 text-xl font-bold gradient-text">{value}</div>
    </div>
  );
}
