'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { formatErrorMessage, sanitizeWhiteLabelText } from '@/lib/error-formatter';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  variant: ToastVariant;
  durationMs?: number;
}

interface ToastContextValue {
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const NOOP_TOAST: ToastContextValue = {
  addToast: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
  dismissToast: () => {},
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const duration = toast.durationMs ?? (toast.variant === 'error' ? 6500 : 4200);
    const cleanMessage =
      toast.variant === 'error'
        ? formatErrorMessage(toast.message)
        : sanitizeWhiteLabelText(toast.message);
    const cleanTitle = toast.title ? sanitizeWhiteLabelText(toast.title) : undefined;
    setToasts((prev) => [
      ...prev.slice(-4),
      { ...toast, message: cleanMessage, title: cleanTitle, id },
    ]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const success = useCallback(
    (message: string, title?: string) =>
      addToast({ message, title, variant: 'success' }),
    [addToast]
  );

  const error = useCallback(
    (message: string, title?: string) =>
      addToast({ message, title, variant: 'error' }),
    [addToast]
  );

  const warning = useCallback(
    (message: string, title?: string) =>
      addToast({ message, title, variant: 'warning' }),
    [addToast]
  );

  const info = useCallback(
    (message: string, title?: string) =>
      addToast({ message, title, variant: 'info' }),
    [addToast]
  );

  const contextValue = useMemo<ToastContextValue>(
    () => ({ addToast, success, error, warning, info, dismissToast }),
    [addToast, success, error, warning, info, dismissToast]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}

      {/* Global Toast Viewport */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const styles =
            toast.variant === 'success'
              ? 'border-emerald-200/80 shadow-emerald-950/10'
              : toast.variant === 'error'
              ? 'border-rose-200/80 shadow-rose-950/10'
              : toast.variant === 'warning'
              ? 'border-amber-200/80 shadow-amber-950/10'
              : 'border-[#C7CBFF] shadow-indigo-950/10';

          const accentBar =
            toast.variant === 'success'
              ? 'bg-emerald-500'
              : toast.variant === 'error'
              ? 'bg-rose-500'
              : toast.variant === 'warning'
              ? 'bg-amber-500'
              : 'bg-[#635BFF]';

          const iconWrap =
            toast.variant === 'success'
              ? 'bg-emerald-50 text-emerald-600 border-emerald-200/70'
              : toast.variant === 'error'
              ? 'bg-rose-50 text-rose-600 border-rose-200/70'
              : toast.variant === 'warning'
              ? 'bg-amber-50 text-amber-600 border-amber-200/70'
              : 'bg-[#EEF0FF] text-[#635BFF] border-[#C7CBFF]/70';

          const defaultTitle =
            toast.variant === 'success'
              ? 'Success'
              : toast.variant === 'error'
              ? 'Action Required'
              : toast.variant === 'warning'
              ? 'Heads Up'
              : 'Notice';

          const Icon =
            toast.variant === 'success'
              ? CheckCircle2
              : toast.variant === 'error'
              ? XCircle
              : toast.variant === 'warning'
              ? AlertTriangle
              : Info;

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 rounded-2xl border bg-white/95 backdrop-blur-md p-3.5 shadow-xl animate-slide-up ${styles}`}
            >
              <span
                className={`absolute left-0 top-0 bottom-0 w-1 ${accentBar}`}
                aria-hidden="true"
              />
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center flex-shrink-0 mt-0.5 ml-1 ${iconWrap}`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-xs font-bold text-[#20243A] leading-tight">
                  {toast.title || defaultTitle}
                </p>
                <p className="text-[11px] text-[#747B91] leading-relaxed break-words mt-0.5">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[#747B91] hover:text-[#20243A] hover:bg-[#F7F8FC] p-1 rounded-lg transition-colors flex-shrink-0"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  return ctx || NOOP_TOAST;
}
