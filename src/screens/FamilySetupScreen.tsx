import React, { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';

interface FamilySetupScreenProps {
  onSkip: () => void;
  onComplete: () => void;
}

export const FamilySetupScreen: React.FC<FamilySetupScreenProps> = ({
  onSkip,
  onComplete,
}) => {
  const { profile, createFamily, joinFamily } = useVaulto();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [familyName, setFamilyName] = useState('');
  const [budget, setBudget] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [loading, setLoading] = useState(false);

  const firstName = profile?.name?.split(' ')[0] || 'there';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const budgetVal = Number(budget);
    if (!familyName.trim()) return;
    if (!budget || Number.isNaN(budgetVal) || budgetVal <= 0) {
      setBudgetError('Enter a budget greater than ₹0');
      return;
    }
    setLoading(true);
    try {
      const created = await createFamily(familyName.trim(), budgetVal);
      if (created) onComplete();
    } catch (err) {
      setBudgetError(
        formatFirestoreActionError(
          err,
          'Could not create family group. Please try again.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setLoading(true);
    setJoinError('');
    try {
      const ok = await joinFamily(joinCode.trim());
      if (ok) {
        onComplete();
      } else {
        setJoinError('Family not found or full. Check the ID and try again.');
      }
    } catch (err) {
      setJoinError(
        formatFirestoreActionError(
          err,
          'Could not join family. Check the ID and try again.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="bg-canvas-dots flex min-h-screen items-center justify-center bg-cream px-5 py-10">
      <div className="flex w-full max-w-md flex-col items-center rounded-[28px] border border-divider bg-card-bg p-7 shadow-[0_18px_44px_rgba(26,26,46,0.06)] sm:p-9">
        <span
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-family-blue/12 text-family-blue ring-1 ring-family-blue/20"
          aria-hidden="true"
        >
          <span className="text-3xl leading-none">👨‍👩‍👧‍👦</span>
        </span>
        <h1 className="mt-4 text-center text-2xl font-extrabold tracking-tight text-text-primary">
          Set Up Your Family
        </h1>
        <p className="mt-1.5 text-center text-sm leading-relaxed text-text-secondary">
          Hi {firstName}. Create a new household budget group or join one with an invite ID.
        </p>

        {/* Tab selector */}
        <div
          className="mt-6 grid w-full grid-cols-2 rounded-xl bg-surface-variant p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'create'}
            onClick={() => setTab('create')}
            className={`rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === 'create'
                ? 'bg-card-bg text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Create Family
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'join'}
            onClick={() => setTab('join')}
            className={`rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              tab === 'join'
                ? 'bg-card-bg text-text-primary shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Join Family
          </button>
        </div>

        {tab === 'create' ? (
          <form onSubmit={handleCreate} className="mt-5 flex w-full flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text-primary">
                Family Name
              </span>
              <input
                type="text"
                value={familyName}
                onChange={(e) => {
                  if (e.target.value.length <= 30) setFamilyName(e.target.value);
                }}
                placeholder="e.g. Sharma Family"
                className="h-12 w-full rounded-[14px] border border-divider bg-surface px-4 text-base text-text-primary outline-none transition-colors placeholder:text-text-secondary/60 focus:border-saffron focus:bg-card-bg"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text-primary">
                Monthly Family Budget (₹)
              </span>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base font-semibold text-text-secondary"
                >
                  ₹
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={budget}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || (/^\d+$/.test(val) && val.length <= 7)) {
                      setBudget(val);
                      setBudgetError('');
                    }
                  }}
                  placeholder="e.g. 30000"
                  className={`h-12 w-full rounded-[14px] border bg-surface pl-9 pr-4 text-base tabular-nums text-text-primary outline-none transition-colors placeholder:text-text-secondary/60 focus:bg-card-bg ${
                    budgetError
                      ? 'border-danger'
                      : 'border-divider focus:border-saffron'
                  }`}
                />
              </div>
              <span
                className={`text-xs ${
                  budgetError ? 'font-medium text-danger' : 'text-text-secondary'
                }`}
              >
                {budgetError || 'You can update this anytime in Settings'}
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || !familyName.trim()}
              className="mt-1 flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-family-blue text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#2d74e6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-family-blue disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-label="Creating" />
              ) : (
                <>
                  <span>Create Family Group</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="mt-5 flex w-full flex-col gap-4">
            <p className="text-center text-xs leading-relaxed text-text-secondary">
              Ask a family member for their Family ID from Vaulto Settings.
            </p>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-text-primary">
                Family ID
              </span>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value);
                  setJoinError('');
                }}
                placeholder="Paste family ID here"
                className={`h-12 w-full rounded-[14px] border bg-surface px-4 font-mono text-sm text-text-primary outline-none transition-colors placeholder:font-sans placeholder:text-text-secondary/60 focus:bg-card-bg ${
                  joinError
                    ? 'border-danger'
                    : 'border-divider focus:border-family-blue'
                }`}
              />
              {joinError && (
                <span className="text-xs font-medium text-danger">
                  {joinError}
                </span>
              )}
            </label>

            <button
              type="submit"
              disabled={loading || !joinCode.trim()}
              className="mt-1 flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] bg-family-blue text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#2d74e6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-family-blue disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-label="Joining" />
              ) : (
                <>
                  <span>Join Family</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={onSkip}
          className="mt-4 w-full rounded-xl py-2.5 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          Skip for now — continue in Personal mode
        </button>
      </div>
    </main>
  );
};
