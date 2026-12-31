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

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-toast-in glass-dock fixed top-4 left-1/2 z-50 flex max-w-[92vw] items-center gap-2.5 rounded-2xl py-2.5 pr-2 pl-3.5 text-sm font-semibold text-text-primary"
    >
      <Icon size={17} strokeWidth={2.2} className={`shrink-0 ${colorClass}`} aria-hidden="true" />
      <span className="truncate">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-black/5 hover:text-text-primary"
      >
        <X size={14} />
      </button>
    </div>
  );
};
