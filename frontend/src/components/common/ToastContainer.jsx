import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const VARIANT_STYLES = {
  success: {
    bar: 'bg-emerald-500',
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    title: 'Success',
    Icon: CheckCircle2,
  },
  error: {
    bar: 'bg-rose-500',
    iconBg: 'bg-rose-50 text-rose-700 border-rose-200',
    title: 'Action Failed',
    Icon: AlertCircle,
  },
  warning: {
    bar: 'bg-amber-500',
    iconBg: 'bg-amber-50 text-amber-800 border-amber-200',
    title: 'Attention',
    Icon: AlertTriangle,
  },
  info: {
    bar: 'bg-[#b45309]',
    iconBg: 'bg-amber-50 text-amber-900 border-amber-200',
    title: 'Notice',
    Icon: Info,
  },
};

export const ToastContainer = ({ toasts = [], onDismiss }) => {
  if (!Array.isArray(toasts) || toasts.length === 0) return null;

  return (
    <div
      data-testid="goldfx-toast-stack"
      aria-live="polite"
      aria-atomic="true"
      className="fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 w-[calc(100vw-2rem)] sm:w-96 pointer-events-none"
    >
      {toasts.map((t) => {
        const variant = VARIANT_STYLES[t.type] || VARIANT_STYLES.info;
        const Icon = variant.Icon;
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto relative overflow-hidden bg-white border border-[#e7dec7] rounded-xl shadow-lg shadow-slate-900/10 flex items-start gap-3 p-3.5 pr-9 animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${variant.bar}`} />
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${variant.iconBg}`}>
              <Icon size={15} strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 leading-tight">
                {t.title || variant.title}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 leading-snug break-words">
                {t.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss?.(t.id)}
              aria-label="Dismiss alert"
              className="absolute top-2.5 right-2.5 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
