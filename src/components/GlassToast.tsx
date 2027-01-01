import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../context/VaultoContext';

interface GlassToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const GlassToast: React.FC<GlassToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const Icon =
    toast.tone === 'warning'
      ? AlertCircle
      : toast.tone === 'info'
      ? Info
      : CheckCircle2;

  const colorClass =
    toast.tone === 'warning'
      ? 'text-saffron-dark'
      : toast.tone === 'info'
      ? 'text-family-blue'
      : 'text-deep-green';

  const barColor =
    toast.tone === 'warning'
      ? 'bg-saffron'
      : toast.tone === 'info'
      ? 'bg-family-blue'
      : 'bg-deep-green';

  const durationMs = toast.actionLabel && toast.onAction ? 4500 : 2800;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="animate-toast-in glass-dock fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 z-50 flex max-w-[92vw] items-center gap-2.5 overflow-hidden rounded-2xl py-2.5 pr-2 pl-3.5 text-sm font-semibold text-text-primary"
    >
      <Icon size={17} strokeWidth={2.2} className={`shrink-0 ${colorClass}`} aria-hidden="true" />
      <span className="truncate">{toast.text}</span>
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          onClick={() => {
            const fn = toast.onAction;
            onDismiss();
            fn?.();
          }}
          className="tactile-press ml-1 shrink-0 cursor-pointer rounded-xl bg-saffron px-2.5 py-1 text-xs font-bold text-white transition-colors hover:bg-saffron-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
        >
          {toast.actionLabel}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="tactile-press ml-0.5 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-saffron"
      >
        <X size={14} />
      </button>
      <span
        aria-hidden="true"
        className={`animate-toast-progress pointer-events-none absolute right-0 bottom-0 left-0 h-[2.5px] opacity-80 ${barColor}`}
        style={{ animationDuration: `${durationMs}ms` }}
      />
    </div>
  );
};
