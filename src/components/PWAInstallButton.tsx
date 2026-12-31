import React, { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
}) => {
  const { isInstalled, isInstallable, isIOS, installApp } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await installApp();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  if (!isInstallable && !isIOS) {
    return (
      <p className="text-xs text-text-secondary">
        Install Vaulto from your browser menu (Add to Home Screen or Install App) for quick offline access.
      </p>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-saffron px-4 text-sm font-bold text-white transition-colors hover:bg-saffron-dark ${className}`}
      >
        <Download size={16} strokeWidth={2.2} />
        <span>Install Vaulto App</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel animate-modal-in flex w-full max-w-sm flex-col gap-3 rounded-[26px] p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text-primary">
                Install on iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
              >
                <X size={16} />
              </button>
            </div>
            <ol className="flex flex-col gap-2.5 text-sm text-text-secondary">
              <li className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-family-blue/12 text-family-blue">
                  <Share size={14} />
                </span>
                <span>Tap the Share button in Safari.</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-saffron-container text-saffron-dark dark:text-saffron-light">
                  <PlusSquare size={14} />
                </span>
                <span>Scroll and tap “Add to Home Screen”.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-1 h-10 w-full rounded-xl bg-saffron text-xs font-bold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
