'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, ChevronRight, ChevronLeft, Sparkles, Database, Boxes } from 'lucide-react';

import type {
  OnboardingAnswers,
  Question,
} from '@/core/builder/questionnaire';

interface SchemaResponse {
  questions: Question[];
  templates: { id: string; name: string; short: string }[];
  blocks: { id: string; name: string; category: string }[];
}

interface PreviewResponse {
  templateId: string;
  blocks: string[];
  schema: {
    tables: { name: string; label: string; columns: { name: string; type: string }[] }[];
    sql: string;
  };
}

export default function OnboardingClient() {
  const router = useRouter();
  const [schema, setSchema] = useState<SchemaResponse | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [modular, setModular] = useState(false);

  // Persist the "Modo modular (beta)" preference between sessions so users
  // who opted into the deterministic pipeline don't have to re-check the
  // box on every onboarding run. Wrapped in try/catch because localStorage
  // can throw on private mode / quota / SSR edge cases.
  //
  // Precedence: an explicit ?mode=modular or ?mode=legacy in the URL wins
  // over the stored preference, so deep links / docs / support tickets can
  // pin the flow without changing the user's saved choice.
  const searchParams = useSearchParams();
  useEffect(() => {
    const urlMode = searchParams?.get('mode');
    if (urlMode === 'modular') {
      setModular(true);
      return;
    }
    if (urlMode === 'legacy') {
      setModular(false);
      return;
    }
    try {
      const saved = localStorage.getItem('flow182:onboarding:modular');
      if (saved === '1') setModular(true);
    } catch {}
  }, [searchParams]);
  useEffect(() => {
    try {
      localStorage.setItem('flow182:onboarding:modular', modular ? '1' : '0');
    } catch {}
  }, [modular]);

  useEffect(() => {
    fetch('/api/onboarding/schema', { cache: 'no-store' })
      .then(r => r.json())
      .then(setSchema)
      .catch(() => setError('Falha ao carregar questionário.'));
  }, []);

  // Carrega o preview quando o usuário chega no último passo (nome do app)
  // e tem respostas suficientes para o classificador inferir algo útil.
  const questionsLen = schema?.questions.length ?? 0;
  const isOnNameStep = step === questionsLen;
  useEffect(() => {
    if (!isOnNameStep) return;
    if (!answers.project_type) return;
    let cancelled = false;
    setPreviewLoading(true);
    fetch('/api/onboarding/preview', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ answers }),
    })
      .then(r => r.json())
      .then((data: PreviewResponse) => {
        if (!cancelled) setPreview(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOnNameStep, answers]);

  const questions = schema?.questions ?? [];
  // +1 step extra no final para o nome do app.
  const total = questions.length + 1;
  const isNameStep = step === questions.length;
  const current = questions[step];

  const canAdvance = useMemo(() => {
    if (isNameStep) return Boolean(answers.name?.trim());
    if (!current) return false;
    if (!current.required) return true;
    const v = (answers as any)[current.id];
    if (current.type === 'multi') return Array.isArray(v) && v.length > 0;
    return Boolean(v);
  }, [current, answers, isNameStep]);

  function setSingle(qid: string, value: string) {
    setAnswers(a => ({ ...a, [qid]: value }));
  }
  function toggleMulti(qid: string, value: string) {
    setAnswers(a => {
      const list = (a as any)[qid] as string[] | undefined;
      const set = new Set(list ?? []);
      set.has(value) ? set.delete(value) : set.add(value);
      return { ...a, [qid]: Array.from(set) };
    });
  }

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const r = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ answers, mode: modular ? 'modular' : 'legacy' }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || 'Falha na geração');
      // Modular (Fase 10) → vai direto para a árvore de arquivos do projeto.
      if (data?.mode === 'modular') {
        router.push(`/app/${data.project_id}/files`);
      } else {
        router.push(`/app?project=${data.project_id}`);
      }
    } catch (e: any) {
      setError(e?.message || 'Erro inesperado');
      setSubmitting(false);
    }
  }

  if (!schema) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white px-4 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 flex items-center gap-2">
          <Sparkles className="text-orange-400" />
          <h1 className="text-2xl font-bold">Vamos montar seu app</h1>
        </div>

        <div className="h-2 bg-slate-800 rounded-full overflow-hidden mb-8">
          <div
            className="h-full bg-gradient-to-r from-pink-500 via-purple-500 to-orange-500 transition-all"
            style={{ width: `${((step + 1) / total) * 100}%` }}
          />
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 backdrop-blur">
          {!isNameStep && current && (
            <>
              <div className="text-xs uppercase tracking-wider text-slate-400 mb-2">
                Passo {step + 1} de {total}
              </div>
              <h2 className="text-xl font-semibold mb-6">{current.title}</h2>

              {current.type === 'single' && (
                <div className="space-y-2">
                  {current.options!.map(opt => {
                    const selected = (answers as any)[current.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setSingle(current.id, opt.id)}
                        className={`w-full text-left px-4 py-3 rounded-xl border transition ${
                          selected
                            ? 'border-orange-500 bg-orange-500/10'
                            : 'border-slate-700 hover:border-slate-500 bg-slate-800/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {current.type === 'multi' && (
                <div className="grid grid-cols-2 gap-2">
                  {current.options!.map(opt => {
                    const list = ((answers as any)[current.id] as string[]) ?? [];
                    const selected = list.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        onClick={() => toggleMulti(current.id, opt.id)}
                        className={`text-left px-4 py-3 rounded-xl border transition ${
                          selected
                            ? 'border-purple-500 bg-purple-500/10'
                            : 'border-slate-700 hover:border-slate-500 bg-slate-800/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {current.type === 'text' && (
                <textarea
                  value={(answers as any)[current.id] ?? ''}
                  onChange={e => setSingle(current.id, e.target.value)}
                  placeholder={current.placeholder}
                  rows={4}
                  className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-800/40 focus:border-orange-500 focus:outline-none"
                />
              )}
            </>
          )}

          {isNameStep && (
            <>
              <div className="text-xs uppercase tracking-wider text-slate-400 mb-2">
                Último passo
              </div>
              <h2 className="text-xl font-semibold mb-6">Como vai se chamar seu app?</h2>
              <input
                type="text"
                value={answers.name ?? ''}
                onChange={e => setAnswers(a => ({ ...a, name: e.target.value }))}
                placeholder="Ex.: FlowDesk"
                className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-800/40 focus:border-orange-500 focus:outline-none"
                autoFocus
              />

              {/* Preview do que será gerado (template + blocos + schema) */}
              <div className="mt-6 space-y-4">
                {previewLoading && (
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Loader2 size={14} className="animate-spin" />
                    Calculando arquitetura…
                  </div>
                )}

                {preview && (
                  <>
                    <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-4">
                      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400 mb-2">
                        <Boxes size={14} /> Blocos selecionados
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {preview.blocks.map(b => (
                          <span
                            key={b}
                            className="px-2 py-1 rounded-md bg-slate-700/60 text-xs text-slate-200"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>

                    {preview.schema.tables.length > 0 && (
                      <div className="rounded-xl border border-slate-700/60 bg-slate-800/30 p-4">
                        <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400 mb-2">
                          <Database size={14} /> Modelo de dados
                        </div>
                        <ul className="space-y-1 text-sm">
                          {preview.schema.tables.map(t => (
                            <li key={t.name}>
                              <span className="font-medium text-slate-100">{t.label}</span>{' '}
                              <span className="text-slate-400">
                                ({t.columns
                                  .filter(
                                    c => c.name !== 'created_at' && c.name !== 'updated_at',
                                  )
                                  .map(c => c.name)
                                  .join(', ')})
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Toggle Fase 10: modo modular (sem LLM, gera projeto real). */}
              <label className="mt-6 flex items-start gap-3 rounded-xl border border-slate-700/60 bg-slate-800/30 p-4 cursor-pointer hover:border-orange-500/60 transition">
                <input
                  type="checkbox"
                  checked={modular}
                  onChange={e => setModular(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-orange-500"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                    <Sparkles size={14} className="text-orange-400" />
                    Modo modular (beta)
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Gera projeto Next.js + TypeScript real (árvore de
                    arquivos, schema SQL, blocos), sem LLM, em &lt; 1s.
                    Você é levado direto para a página de arquivos.
                  </p>
                </div>
              </label>
            </>
          )}

          {error && (
            <div className="mt-4 text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-between mt-8">
            <button
              onClick={() => setStep(s => Math.max(0, s - 1))}
              disabled={step === 0 || submitting}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-slate-700 disabled:opacity-40"
            >
              <ChevronLeft size={16} /> Voltar
            </button>

            {!isNameStep ? (
              <button
                onClick={() => setStep(s => Math.min(total - 1, s + 1))}
                disabled={!canAdvance}
                className="inline-flex items-center gap-1 px-5 py-2 rounded-lg bg-gradient-to-r from-pink-500 to-orange-500 disabled:opacity-40"
              >
                Próximo <ChevronRight size={16} />
              </button>
            ) : (
              <button
                onClick={submit}
                disabled={!canAdvance || submitting}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gradient-to-r from-pink-500 via-purple-500 to-orange-500 disabled:opacity-40"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {submitting ? 'Gerando…' : 'Gerar app'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
