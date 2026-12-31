import React, { useState } from 'react';
import { Check, Lock, ShieldCheck, Unlock } from 'lucide-react';
import {
  disablePinLock,
  enablePinLock,
  isValidPinFormat,
  PinAutoLock,
  PinLockConfig,
  readPinLockConfig,
  updatePinAutoLock,
  verifyPinLock,
} from '../utils/pinLock';

interface PinLockSettingsCardProps {
  onLockNow: () => void;
  showToast: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

export const PinLockSettingsCard: React.FC<PinLockSettingsCardProps> = ({
  onLockNow,
  showToast,
}) => {
  const [config, setConfig] = useState<PinLockConfig | null>(() => readPinLockConfig());
  const [mode, setMode] = useState<'idle' | 'setup' | 'change' | 'disable'>('idle');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [autoLock, setAutoLock] = useState<PinAutoLock>(config?.autoLock ?? '1m');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setMode('idle');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'disable') {
        const ok = await verifyPinLock(currentPin);
        if (!ok) {
          setError('Current PIN is incorrect.');
          return;
        }
        disablePinLock();
        setConfig(null);
        resetForm();
        showToast('App PIN lock disabled', 'info');
        return;
      }

      if (mode === 'change') {
        const ok = await verifyPinLock(currentPin);
        if (!ok) {
          setError('Current PIN is incorrect.');
          return;
        }
      }

      if (!isValidPinFormat(newPin)) {
        setError('Enter a 4-digit numeric PIN.');
        return;
      }
      if (newPin !== confirmPin) {
        setError('PINs do not match.');
        return;
      }

      const saved = await enablePinLock(newPin, autoLock);
      setConfig(saved);
      resetForm();
      showToast(mode === 'change' ? 'App PIN updated' : 'App PIN lock enabled');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update PIN lock.');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoLockChange = (next: PinAutoLock) => {
    setAutoLock(next);
    const updated = updatePinAutoLock(next);
    if (updated) {
      setConfig(updated);
      showToast('Auto-lock timer updated', 'info');
    }
  };

  return (
    <div className="flex flex-col gap-3 border-t border-divider pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {config ? (
            <ShieldCheck size={16} className="text-deep-green" aria-hidden="true" />
          ) : (
            <Lock size={16} className="text-text-secondary" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-semibold text-text-primary">
              PIN App Lock (Privacy Shield)
            </p>
            <p className="text-xs text-text-secondary">
              {config
                ? 'Active on this device · 4-digit salted SHA-256 lock'
                : 'Require a 4-digit PIN when reopening Vaulto on this device'}
            </p>
          </div>
        </div>

        {mode === 'idle' && (
          <div className="flex items-center gap-1.5">
            {config ? (
              <>
                <button
                  type="button"
                  onClick={onLockNow}
                  className="h-8 cursor-pointer rounded-xl bg-deep-green/12 px-2.5 text-xs font-bold text-deep-green hover:bg-deep-green/20"
                >
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('change');
                  }}
                  className="glass-panel-subtle h-8 cursor-pointer rounded-xl px-2.5 text-xs font-semibold text-text-primary hover:bg-surface-variant"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('disable');
                  }}
                  className="h-8 cursor-pointer rounded-xl bg-danger-bg px-2.5 text-xs font-semibold text-danger hover:bg-danger/15"
                >
                  Off
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('setup');
                }}
                className="h-9 cursor-pointer rounded-xl bg-saffron-container px-3.5 text-xs font-bold text-saffron-dark hover:opacity-90 dark:text-saffron-light"
              >
                Set PIN
              </button>
            )}
          </div>
        )}
      </div>

      {config && mode === 'idle' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-text-secondary">
            Auto-lock:
          </span>
          {(
            [
              ['reload', 'On reload'],
              ['1m', 'After 1 min away'],
              ['5m', 'After 5 min away'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => handleAutoLockChange(val)}
              className={`h-7 cursor-pointer rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                config.autoLock === val
                  ? 'bg-[#141527] text-white dark:bg-saffron'
                  : 'glass-panel-subtle text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode !== 'idle' && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="glass-panel-subtle flex flex-col gap-2.5 rounded-2xl p-3.5"
        >
          <p className="text-xs font-bold text-text-primary">
            {mode === 'setup'
              ? 'Create a 4-digit PIN'
              : mode === 'change'
              ? 'Change your 4-digit PIN'
              : 'Enter current PIN to turn off lock'}
          </p>

          {(mode === 'change' || mode === 'disable') && (
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Current PIN"
              aria-label="Current PIN"
              className="glass-input h-10 rounded-xl px-3 text-sm font-bold tracking-widest text-text-primary outline-none focus:border-saffron"
            />
          )}

          {mode !== 'disable' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="New 4-digit PIN"
                aria-label="New 4-digit PIN"
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tracking-widest text-text-primary outline-none focus:border-saffron"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm PIN"
                aria-label="Confirm PIN"
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tracking-widest text-text-primary outline-none focus:border-saffron"
              />
            </div>
          )}

          {error && <p className="text-xs font-semibold text-danger">{error}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="h-8 cursor-pointer rounded-xl bg-surface-variant px-3 text-xs font-semibold text-text-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl px-3.5 text-xs font-bold text-white disabled:opacity-50 ${
                mode === 'disable' ? 'bg-danger' : 'bg-deep-green'
              }`}
            >
              {mode === 'disable' ? <Unlock size={12} /> : <Check size={12} />}
              <span>
                {mode === 'disable' ? 'Disable Lock' : mode === 'change' ? 'Update PIN' : 'Enable Lock'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
