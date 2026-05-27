'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, MessageSquare } from 'lucide-react';
import Button from '@/components/ui/Button';

function isEmailValid(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
}

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [subject, setSubject] = useState('Plano Business');
  const [message, setMessage] = useState('');
  // Honeypot. Se um bot preencher, o backend ignora silenciosamente.
  const [website, setWebsite] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const emailValid = useMemo(() => email.length === 0 || isEmailValid(email), [email]);
  const canSubmit =
    name.trim().length > 0 &&
    isEmailValid(email) &&
    subject.trim().length >= 3 &&
    message.trim().length >= 10 &&
    !loading;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError('');
    setLoading(true);
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, company, subject, message, website }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(data?.error || 'Não foi possível enviar.');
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
    <main className="relative min-h-screen bg-flow-bg px-6 py-14 text-white">
      <div className="aurora pointer-events-none fixed inset-0 -z-10 opacity-50" />
      <div className="relative z-10 mx-auto max-w-2xl">
        <Link href="/" className="inline-flex items-center gap-1 text-xs text-white/60 hover:text-white">
          <ArrowLeft className="h-3 w-3" /> Início
        </Link>

        <header className="mt-4 mb-8">
          <h1 className="text-4xl font-bold sm:text-5xl">
            Vamos <span className="gradient-text">conversar</span>
          </h1>
          <p className="mt-3 text-base text-white/60">
            Plano Business, parcerias, imprensa ou suporte avançado — fale com a gente.
            Respondemos em até 1 dia útil.
          </p>
        </header>

        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InfoTile
            Icon={Mail}
            label="E-mail direto"
            value="hello@flow182.dev"
            href="mailto:hello@flow182.dev"
          />
          <InfoTile
            Icon={MessageSquare}
            label="Suporte (clientes)"
            value="suporte@flow182.dev"
            href="mailto:suporte@flow182.dev"
          />
        </div>

        {done ? (
          <section className="card rounded-2xl p-8 text-center">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-400" />
            <h2 className="text-xl font-semibold">Mensagem enviada!</h2>
            <p className="mt-2 text-sm text-white/60">
              Obrigado, <strong>{name.trim()}</strong>. Vamos responder em <strong>{email}</strong> em
              breve.
            </p>
            <Link href="/" className="btn-primary mt-6 inline-flex !px-5 !py-2.5 text-sm">
              Voltar ao início <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        ) : (
          <form onSubmit={submit} className="card space-y-3 rounded-2xl p-6" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Nome">
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={80}
                  autoComplete="name"
                  aria-label="Nome"
                />
              </Field>
              <Field label="E-mail" error={!emailValid ? 'E-mail inválido' : undefined}>
                <input
                  className={`input ${!emailValid ? 'input-error' : ''}`}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  aria-label="E-mail"
                />
              </Field>
            </div>

            <Field label="Empresa (opcional)">
              <input
                className="input"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                maxLength={120}
                autoComplete="organization"
                aria-label="Empresa"
              />
            </Field>

            <Field label="Assunto">
              <input
                className="input"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                maxLength={200}
                aria-label="Assunto"
              />
            </Field>

            <Field
              label="Mensagem"
              hint={`${message.length}/5000`}
            >
              <textarea
                className="input min-h-[140px] resize-y"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                maxLength={5000}
                aria-label="Mensagem"
                placeholder="Conte sobre seu projeto, time, volume esperado..."
              />
            </Field>

            {/* Honeypot — invisível para humanos, irresistível para bots. */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, width: 0, overflow: 'hidden' }}>
              <label>
                Não preencha este campo:
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </label>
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
              Enviar mensagem
            </Button>

            <p className="pt-1 text-center text-[11px] text-white/40">
              Ao enviar, você concorda com nossa{' '}
              <Link href="/privacy" className="hover:text-white/70">Política de Privacidade</Link>.
            </p>
          </form>
        )}
      </div>

      <style jsx global>{`
        .input { width: 100%; padding: 12px 16px; border-radius: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: #fff; outline: none; transition: border-color .15s; font: inherit; }
        .input::placeholder { color: rgba(255,255,255,0.4); }
        .input:focus { border-color: #FF3D7F; }
        .input-error { border-color: rgba(248, 113, 113, 0.5); }
      `}</style>
    </main>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
        <label className="text-white/70">{label}</label>
        {hint && <span className="text-white/40">{hint}</span>}
      </div>
      {children}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}

function InfoTile({
  Icon,
  label,
  value,
  href,
}: {
  Icon: typeof Mail;
  label: string;
  value: string;
  href: string;
}) {
  return (
    <a
      href={href}
      className="card flex items-center gap-3 rounded-2xl p-4 transition hover:border-white/20"
    >
      <Icon className="h-5 w-5 text-flow-pink" />
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-white/40">{label}</div>
        <div className="truncate text-sm font-medium">{value}</div>
      </div>
    </a>
  );
}
