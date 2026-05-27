'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info, X as XIcon } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export type Toast = {
  id: number;
  variant: ToastVariant;
  message: string;
};

type ToastApi = {
  toast: (message: string, variant?: ToastVariant) => number;
  success: (message: string) => number;
  error: (message: string) => number;
  info: (message: string) => number;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const idRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    setItems((xs) => xs.filter((t) => t.id !== id));
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = idRef.current++;
      setItems((xs) => [...xs, { id, message, variant }].slice(-5));
      const handle = setTimeout(() => dismiss(id), variant === 'error' ? 6000 : 4000);
      timersRef.current.set(id, handle);
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    return () => {
      for (const h of timersRef.current.values()) clearTimeout(h);
      timersRef.current.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      toast,
      success: (m: string) => toast(m, 'success'),
      error: (m: string) => toast(m, 'error'),
      info: (m: string) => toast(m, 'info'),
      dismiss,
    }),
    [toast, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none"
      >
        {items.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const tone =
    toast.variant === 'success'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
      : toast.variant === 'error'
        ? 'border-red-500/40 bg-red-500/10 text-red-100'
        : 'border-white/10 bg-zinc-900/90 text-zinc-100';
  const Icon =
    toast.variant === 'success' ? CheckCircle2 : toast.variant === 'error' ? AlertTriangle : Info;
  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex max-w-sm items-start gap-2 rounded-lg border px-3 py-2 text-sm shadow-lg backdrop-blur ${tone}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1 whitespace-pre-wrap break-words">{toast.message}</div>
      <button
        type="button"
        onClick={onClose}
        className="ml-2 rounded p-0.5 text-current/70 hover:bg-white/10 hover:text-current"
        aria-label="Fechar"
      >
        <XIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Safe no-op fallback for components rendered outside the provider.
    // Keeps tests/storybook from blowing up if someone forgets to wrap.
    return {
      toast: () => 0,
      success: () => 0,
      error: () => 0,
      info: () => 0,
      dismiss: () => {},
    };
  }
  return ctx;
}
