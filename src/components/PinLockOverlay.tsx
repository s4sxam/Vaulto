import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import {
  clearPinCooldown,
  PIN_LENGTH,
  readPinCooldown,
  recordFailedPinAttempt,
  verifyPinLock,
} from '../utils/pinLock';
import { VaultoLogo } from './VaultoLogo';

interface PinLockOverlayProps {
  onUnlock: () => void;
  userName?: string;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({
  onUnlock,
  userName,
}) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<number>(
    () => readPinCooldown().lockedUntil
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const remainingSec =
    lockedUntil > nowMs ? Math.ceil((lockedUntil - nowMs) / 1000) : 0;

  useEffect(() => {
    if (remainingSec <= 0) return undefined;
    const t = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [remainingSec]);

  const submitPin = useCallback(
    async (candidate: string) => {
      if (verifying || remainingSec > 0) return;
      setVerifying(true);
      try {
        const ok = await verifyPinLock(candidate);
        if (ok) {
          clearPinCooldown();
          setDigits('');
          setError('');
          onUnlock();
          return;
        }
        const state = recordFailedPinAttempt();
        setLockedUntil(state.lockedUntil);
        setNowMs(Date.now());
        setDigits('');
        setShaking(true);
        setError(
          state.lockedUntil > Date.now()
            ? 'Too many attempts. Wait 30s and try again.'
            : 'Incorrect PIN. Please try again.'
        );
        window.setTimeout(() => setShaking(false), 380);
      } catch {
        setError('Could not verify PIN on this device.');
        setDigits('');
      } finally {
        setVerifying(false);
      }
    },
    [onUnlock, remainingSec, verifying]
  );

  const pressDigit = useCallback(
    (d: string) => {
      if (verifying || remainingSec > 0) return;
      setError('');
      setDigits((prev) => {
        if (prev.length >= PIN_LENGTH) return prev;
        const next = prev + d;
        if (next.length === PIN_LENGTH) {
          window.setTimeout(() => void submitPin(next), 60);
        }
        return next;
      });
    },
    [remainingSec, submitPin, verifying]
  );

  const pressBack = useCallback(() => {
    if (verifying) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [verifying]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pressBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pressBack, pressDigit]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Vaulto PIN Lock"
      className="bg-glass-mesh fixed inset-0 z-50 flex flex-col items-center justify-center px-5 py-8"
    >
      <div className="glass-panel flex w-full max-w-xs flex-col items-center rounded-[30px] p-6 text-center">
        <div className="relative">
          <VaultoLogo size={46} />
          <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-saffron text-white shadow-sm">
            <Lock size={11} strokeWidth={2.5} />
          </span>
        </div>

        <h1 className="mt-4 text-lg font-extrabold text-text-primary">
          Vaulto Locked
        </h1>
        <p className="mt-0.5 text-xs text-text-secondary">
          {userName ? `Enter PIN to unlock ${userName}'s ledger` : 'Enter your 4-digit PIN'}
        </p>

        {/* PIN Dots */}
        <div
          className={`mt-5 flex items-center justify-center gap-3.5 ${
            shaking ? 'animate-shake' : ''
          }`}
          aria-live="polite"
        >
          {Array.from({ length: PIN_LENGTH }).map((_, i) => {
            const filled = i < digits.length;
            return (
              <span
                key={i}
                className={`h-3.5 w-3.5 rounded-full transition-all duration-150 ${
                  filled
                    ? 'scale-110 bg-saffron shadow-[0_0_10px_rgba(255,107,0,0.45)]'
                    : 'border-2 border-divider bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <p className="mt-3 min-h-[18px] text-[11px] font-semibold text-danger">
          {remainingSec > 0
            ? `Try again in ${remainingSec}s`
            : error || '\u00A0'}
        </p>

        {/* Keypad */}
        <div className="mt-3 grid w-full grid-cols-3 gap-2.5">
          {KEYPAD.map((key, idx) => {
            if (!key) return <span key={`empty-${idx}`} />;
            if (key === 'back') {
              return (
                <button
                  key="back"
                  type="button"
                  onClick={pressBack}
                  aria-label="Delete digit"
                  className="tactile-press glass-panel-subtle flex h-14 cursor-pointer items-center justify-center rounded-2xl text-text-secondary hover:bg-surface-variant hover:text-text-primary"
                >
                  <Delete size={18} />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                disabled={remainingSec > 0}
                onClick={() => pressDigit(key)}
                className="tactile-press glass-panel-subtle flex h-14 cursor-pointer items-center justify-center rounded-2xl text-xl font-bold tabular-nums text-text-primary hover:bg-surface-variant disabled:opacity-40"
              >
                {key}
              </button>
            );
          })}
        </div>

        <p className="mt-4 inline-flex items-center gap-1 text-[10px] font-medium text-text-secondary">
          <ShieldCheck size={12} className="text-deep-green" />
          <span>Salted SHA-256 lock stored only on this device</span>
        </p>
      </div>
    </div>
  );
};
