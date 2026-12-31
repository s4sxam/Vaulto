import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { budgetRepository } from '../data/budgetRepository';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';

interface FamilySetupScreenProps {
  onSkip: () => void;
  onComplete: () => void;
}

export const FamilySetupScreen: React.FC<FamilySetupScreenProps> = ({
  onSkip,
  onComplete,
}) => {
  const {
    profile,
    createFamily,
    requestJoinFamily,
    cancelJoinRequest,
    showToast,
  } = useVaulto();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [familyName, setFamilyName] = useState('');
  const [budget, setBudget] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [pendingInfo, setPendingInfo] = useState<{
    familyId: string;
    familyName: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedCred, setCopiedCred] = useState<'username' | 'uid' | null>(null);

  const firstName = profile?.name?.split(' ')[0] || 'there';

  // Restore pending join request state across logout/login
  useEffect(() => {
    const pendingId = profile?.pendingFamilyId;
    const uid = profile?.uid;
    if (!pendingId || !uid) {
      setPendingInfo(null);
      return;
    }
    let cancelled = false;
    void budgetRepository
      .checkPendingJoinRequest(pendingId, uid)
      .then((res) => {
        if (cancelled) return;
        if (res.exists) {
          setPendingInfo({ familyId: pendingId, familyName: res.familyName });
          setTab('join');
        } else {
          setPendingInfo(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [profile?.pendingFamilyId, profile?.uid]);

  const handleCopy = async (val: string, kind: 'username' | 'uid') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedCred(kind);
      window.setTimeout(() => setCopiedCred(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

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

  const handleRequestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setLoading(true);
    setJoinError('');
    try {
      const outcome = await requestJoinFamily(joinCode.trim());
      if (outcome.status === 'already_member') {
        showToast('Welcome back to your family!');
        onComplete();
      } else if (
        outcome.status === 'requested' ||
        outcome.status === 'already_requested'
      ) {
        setPendingInfo({
          familyId: outcome.familyId,
          familyName: outcome.familyName,
        });
        showToast(`Request sent to ${outcome.familyName} admin`);
      } else if (outcome.status === 'full') {
        setJoinError('This family group is full (20 members maximum).');
      } else {
        setJoinError('Family not found. Check the Family ID and try again.');
      }
    } catch (err) {
      setJoinError(
        formatFirestoreActionError(
          err,
          'Could not send join request. Check the Family ID and try again.'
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
          Hi {firstName}. Create a family group (you&apos;ll be Admin) or request approval to join an existing one.
        </p>

        {/* Tab selector */}
        <div
          className="relative mt-6 grid w-full grid-cols-2 rounded-xl bg-surface-variant p-1"
          role="tablist"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-card-bg shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.32,0.64,1)] ${
              tab === 'join' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'create'}
            onClick={() => setTab('create')}
            className={`relative z-10 rounded-lg py-2.5 text-sm font-semibold transition-colors duration-200 active:scale-[0.98] whitespace-nowrap ${
              tab === 'create'
                ? 'text-text-primary'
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
            className={`relative z-10 rounded-lg py-2.5 text-sm font-semibold transition-colors duration-200 active:scale-[0.98] whitespace-nowrap ${
              tab === 'join'
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Request to Join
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
                placeholder="e.g. Guha Family"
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
                {budgetError || 'As creator, you start as Admin and can approve or switch admins anytime.'}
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
          <div className="mt-5 flex w-full flex-col gap-4">
            {pendingInfo ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-family-blue/25 bg-family-blue/8 p-4 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-family-blue/15 text-family-blue">
                  <Clock size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold text-text-primary">
                    Waiting for Admin Approval
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    Your request to join <strong>{pendingInfo.familyName}</strong> was sent. Only a family admin can approve your access.
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-text-secondary">
                    ID: {pendingInfo.familyId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void cancelJoinRequest(pendingInfo.familyId).then(() =>
                      setPendingInfo(null)
                    )
                  }
                  className="mx-auto inline-flex items-center gap-1 rounded-xl bg-card-bg px-3.5 py-2 text-xs font-semibold text-danger ring-1 ring-danger/25 hover:bg-danger-bg"
                >
                  <X size={13} />
                  <span>Cancel Request</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestJoin} className="flex flex-col gap-4">
                <div className="flex items-start gap-2 rounded-xl bg-family-blue/8 p-3 text-xs text-text-secondary">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-family-blue" />
                  <span>
                    Admin approval is required for every family. Enter the Family ID to send a request, or ask the Admin to add your <strong>@{profile?.username || 'username'}</strong> or <strong>User ID</strong>.
                  </span>
                </div>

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
                    <Loader2 className="h-5 w-5 animate-spin" aria-label="Requesting" />
                  ) : (
                    <>
                      <span>Send Join Request</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Shareable username & User ID for admin invite */}
            {profile && (
              <div className="flex flex-col gap-1.5 rounded-xl border border-divider bg-surface p-3 text-xs">
                <p className="font-semibold text-text-secondary">
                  Or share your credentials with a Family Admin:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {profile.username && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(`@${profile.username}`, 'username')}
                      className="inline-flex items-center gap-1 rounded-lg bg-card-bg px-2.5 py-1 font-semibold text-text-primary ring-1 ring-divider"
                    >
                      <span>@{profile.username}</span>
                      {copiedCred === 'username' ? (
                        <Check size={11} className="text-deep-green" />
                      ) : (
                        <Copy size={11} />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopy(profile.uid, 'uid')}
                    className="inline-flex items-center gap-1 rounded-lg bg-card-bg px-2.5 py-1 font-mono text-[11px] text-text-secondary ring-1 ring-divider"
                  >
                    <span>ID: {profile.uid.slice(0, 10)}…</span>
                    {copiedCred === 'uid' ? (
                      <Check size={11} className="text-deep-green" />
                    ) : (
                      <Copy size={11} />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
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
