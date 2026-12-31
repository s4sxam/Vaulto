import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['⌘K', 'Ctrl+K'], label: 'Open global search & quick actions' },
  { keys: ['N'], label: 'Add a new expense' },
  { keys: ['P'], label: 'Toggle privacy blur on amounts' },
  { keys: ['S'], label: 'Switch between Personal & Family space' },
  { keys: ['←', '→'], label: 'Move to previous / next month' },
  { keys: ['/'], label: 'Focus expense list filter (on Home)' },
  { keys: ['?'], label: 'Show this shortcut guide' },
  { keys: ['ESC'], label: 'Close open modal or overlay' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in glass-panel w-full max-w-md overflow-hidden rounded-[24px] border border-white/60 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-divider px-5 py-4">
          <div className="flex items-center gap-2">
            <Keyboard size={17} className="text-saffron" />
            <h2 className="text-sm font-extrabold text-text-primary">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-divider/60 px-5 py-2">
          {SHORTCUTS.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <span className="text-xs font-medium text-text-primary">
                {s.label}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-lg border border-divider bg-surface-variant px-2 py-0.5 text-[10px] font-bold text-text-secondary"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
