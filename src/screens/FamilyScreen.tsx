import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Loader2,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AvatarBadge } from '../components/AvatarBadge';
import { BudgetCard } from '../components/BudgetCard';
import { ExpenseRow } from '../components/ExpenseRow';
import { FamilyMemberSpendCard } from '../components/FamilyMemberSpendCard';
import { FamilySettleUpCard } from '../components/FamilySettleUpCard';
import { VaultoLogo } from '../components/VaultoLogo';
import { useVaulto } from '../context/VaultoContext';
import { Expense, SpaceType } from '../types/models';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import {
  formatMonthYear,
  formatRupees,
  isCurrentRealMonth,
} from '../utils/formatters';

interface FamilyScreenProps {
  onAddFamilyExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onOpenFamilySetup: () => void;
  onSettings: () => void;
}

export const FamilyScreen: React.FC<FamilyScreenProps> = ({
  onAddFamilyExpense,
  onEditExpense,
  onOpenFamilySetup,
  onSettings,
}) => {
  const {
    profile,
    family,
    isFamilyAdmin,
    joinRequests,
    memberPublicProfiles,
    familyExpenses,
    month,
    year,
    setMonth,
    updateFamilyBudget,
    deleteExpense,
    approveJoinRequest,
    rejectJoinRequest,
    addMemberByIdentifier,
    removeFamilyMember,
    promoteToAdmin,
    removeAdminRole,
    switchPrimaryAdmin,
    showToast,
  } = useVaulto();

  const [selectedMemberUid, setSelectedMemberUid] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [memberInput, setMemberInput] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [addFeedback, setAddFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    uid: string;
    type: 'remove' | 'switch';
  } | null>(null);

  const [monthSlideDir, setMonthSlideDir] = useState<'prev' | 'next' | null>(null);

  const isCurrentMonth = isCurrentRealMonth(month, year);
  const monthLabel = formatMonthYear(month, year);

  const shiftMonth = (delta: number) => {
    setMonthSlideDir(delta < 0 ? 'prev' : 'next');
    const next = new Date(year, month - 1 + delta, 1);
    setMonth(next.getMonth() + 1, next.getFullYear());
    setSelectedMemberUid(null);
  };

  const totalFamilySpent = useMemo(
    () => familyExpenses.reduce((sum, e) => sum + e.amount, 0),
    [familyExpenses]
  );

  const familyBudget = family?.monthlyBudget ?? 0;
  const familyRemaining = familyBudget - totalFamilySpent;

  const adminSet = useMemo(() => {
    if (!family) return new Set<string>();
    return new Set(
      family.admins.length > 0 ? family.admins : [family.createdBy]
    );
  }, [family]);

  const visibleExpenses = useMemo(() => {
    if (!selectedMemberUid) return familyExpenses;
    return familyExpenses.filter(
      (e) => (e.userId || e.userName) === selectedMemberUid
    );
  }, [familyExpenses, selectedMemberUid]);

  const getMemberInfo = (memberUid: string) => {
    const pub = memberPublicProfiles[memberUid];
    const snap = family?.memberProfiles?.[memberUid];
    const isYou = memberUid === profile?.uid;
    return {
      name:
        pub?.name ||
        snap?.name ||
        (isYou ? profile?.name : undefined) ||
        `Member ${memberUid.slice(0, 4)}`,
      username:
        pub?.username ||
        snap?.username ||
        (isYou ? profile?.username : undefined) ||
        '',
      emoji:
        pub?.emoji ||
        snap?.emoji ||
        (isYou ? profile?.emoji : undefined) ||
        'avatar:family',
      photoUrl: pub?.photoUrl || (isYou ? profile?.photoUrl : undefined) || '',
      isYou,
      isAdmin: adminSet.has(memberUid),
      isCreator: family?.createdBy === memberUid,
    };
  };

  const selectedMemberName = useMemo(() => {
    if (!selectedMemberUid || !family) return null;
    const pub = memberPublicProfiles[selectedMemberUid];
    const snap = family.memberProfiles?.[selectedMemberUid];
    if (pub?.name) return pub.name;
    if (snap?.name) return snap.name;
    const fromExp = familyExpenses.find(
      (e) => (e.userId || e.userName) === selectedMemberUid
    );
    return fromExp?.userName || 'Member';
  }, [selectedMemberUid, family, memberPublicProfiles, familyExpenses]);

  const copyText = async (text: string, key: string, toastLabel: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(toastLabel);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast('Could not copy to clipboard', 'warning');
    }
  };

  const handleUpdateBudget = async (amount: number) => {
    try {
      await updateFamilyBudget(amount);
      showToast(`Family budget updated to ${formatRupees(amount)}`);
    } catch (err) {
      showToast(
        formatFirestoreActionError(err, 'Could not update family budget.'),
        'warning'
      );
      throw err;
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      await deleteExpense(id);
    } catch (err) {
      showToast(
        formatFirestoreActionError(err, 'Could not delete expense.'),
        'warning'
      );
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberInput.trim() || addingMember) return;
    setAddingMember(true);
    setAddFeedback(null);
    try {
      const res = await addMemberByIdentifier(memberInput.trim());
      setAddFeedback(res);
      if (res.ok) {
        setMemberInput('');
        showToast(res.message);
      }
    } catch (err) {
      setAddFeedback({
        ok: false,
        message: formatFirestoreActionError(err, 'Could not add member.'),
      });
    } finally {
      setAddingMember(false);
    }
  };

  return (
    <div className="animate-page-in min-h-screen pb-28">
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <VaultoLogo size={32} className="shrink-0" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-text-primary leading-tight">
                Family
              </h1>
              <p className="text-xs font-medium text-text-secondary leading-tight">
                {family ? `${family.name} · ${monthLabel}` : monthLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-surface-variant hover:text-text-primary"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              disabled={isCurrentMonth}
              aria-label="Next month"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-surface-variant hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={onSettings}
              aria-label="Settings"
              title="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-surface-variant hover:text-text-primary"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-5 sm:px-6">
        {!family ? (
          <section className="glass-panel animate-rise-in flex flex-col items-center rounded-[26px] px-6 py-12 text-center">
            <span
              className="flex h-14 w-14 items-center justify-center rounded-2xl bg-family-blue/12 text-family-blue"
              aria-hidden="true"
            >
              <Users size={28} strokeWidth={2} />
            </span>
            <h2 className="mt-4 text-xl font-extrabold text-text-primary">
              No Family Group Yet
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-text-secondary">
              Create a family space as Admin or send a join request to an existing family so everyone can see who spent how much.
            </p>
            <button
              type="button"
              onClick={onOpenFamilySetup}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-2xl bg-family-blue px-6 text-sm font-bold text-white shadow-[0_8px_20px_rgba(58,134,255,0.28)] transition-colors hover:bg-[#2d74e6]"
            >
              <Users size={16} />
              <span>Create or Request to Join</span>
            </button>
          </section>
        ) : (
          <div
            key={`${year}-${month}`}
            className={`flex flex-col gap-4 ${
              monthSlideDir === 'next'
                ? 'animate-slide-next'
                : monthSlideDir === 'prev'
                ? 'animate-slide-prev'
                : ''
            }`}
          >
            {/* Family Hero Budget Card */}
            <div className="animate-rise-in">
              <BudgetCard
                spaceType={SpaceType.FAMILY}
                title={family.name}
                budget={familyBudget}
                spent={totalFamilySpent}
                remaining={familyRemaining}
                onUpdateBudget={isFamilyAdmin ? handleUpdateBudget : undefined}
              />
            </div>

            {/* Family Info & Quick Actions */}
            <section className="glass-panel animate-rise-in stagger-1 flex flex-wrap items-center justify-between gap-3 rounded-[22px] p-4">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-text-primary">
                    {family.members.length}{' '}
                    {family.members.length === 1 ? 'Member' : 'Members'}
                  </span>
                  {isFamilyAdmin ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-saffron-container px-2 py-0.5 text-[10px] font-bold text-saffron-dark dark:text-saffron-light">
                      <ShieldCheck size={11} />
                      You are Admin
                    </span>
                  ) : (
                    <span className="rounded-md bg-family-blue/12 px-2 py-0.5 text-[10px] font-bold text-family-blue">
                      Member
                    </span>
                  )}
                </div>
                <p className="truncate font-mono text-[11px] text-text-secondary">
                  Family ID: {family.id}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(family.id, 'family-id', 'Family ID copied')
                  }
                  className="glass-panel-subtle inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-text-primary hover:bg-surface-variant"
                >
                  {copiedKey === 'family-id' ? (
                    <Check size={13} className="text-deep-green" />
                  ) : (
                    <Copy size={13} />
                  )}
                  <span>{copiedKey === 'family-id' ? 'Copied' : 'Family ID'}</span>
                </button>
                <button
                  type="button"
                  onClick={onAddFamilyExpense}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-family-blue px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#2d74e6]"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>Add Expense</span>
                </button>
              </div>
            </section>

            {/* Admin-Only Pending Join Requests */}
            {isFamilyAdmin && joinRequests.length > 0 && (
              <section className="glass-panel animate-rise-in stagger-1 flex flex-col gap-3 rounded-[24px] border border-saffron/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-saffron-container text-saffron-dark">
                      <UserCheck size={16} />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-text-primary">
                        Pending Join Requests ({joinRequests.length})
                      </h2>
                      <p className="text-[11px] text-text-secondary">
                        Only Admins can approve new members
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {joinRequests.map((req) => (
                    <div
                      key={req.uid}
                      className="glass-panel-subtle flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AvatarBadge
                          avatarKey={req.emoji}
                          photoUrl={req.photoUrl}
                          name={req.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-text-primary">
                            {req.name}
                            {req.username ? (
                              <span className="ml-1.5 font-medium text-text-secondary">
                                @{req.username}
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate font-mono text-[10px] text-text-secondary">
                            ID: {req.uid}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyUid === req.uid}
                          onClick={async () => {
                            setBusyUid(req.uid);
                            try {
                              await approveJoinRequest(req);
                            } catch (err) {
                              showToast(
                                formatFirestoreActionError(err, 'Could not approve request.'),
                                'warning'
                              );
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-deep-green px-3 text-xs font-bold text-white hover:bg-[#15703e] disabled:opacity-50"
                        >
                          <Check size={13} />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === req.uid}
                          onClick={async () => {
                            setBusyUid(req.uid);
                            try {
                              await rejectJoinRequest(req.uid);
                            } catch (err) {
                              showToast(
                                formatFirestoreActionError(err, 'Could not decline request.'),
                                'warning'
                              );
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          aria-label={`Decline ${req.name}`}
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-danger-bg px-2.5 text-xs font-semibold text-danger hover:bg-danger/15 disabled:opacity-50"
                        >
                          <X size={13} />
                          <span>Decline</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Family Member Spend Chart & Breakdown */}
            <div className="animate-rise-in stagger-2">
              <FamilyMemberSpendCard
                expenses={familyExpenses}
                family={family}
                title="Who Spent How Much"
                subtitle="Tap a member to filter their family expenses below"
                selectedMemberUid={selectedMemberUid}
                onSelectMember={setSelectedMemberUid}
              />
            </div>

            {/* Family Settle-Up ("Who Owes Whom") */}
            <div className="animate-rise-in stagger-2">
              <FamilySettleUpCard
                family={family}
                expenses={familyExpenses}
                memberPublicProfiles={memberPublicProfiles}
                currentUid={profile?.uid}
                monthLabel={monthLabel}
              />
            </div>

            {/* Members Directory & Admin Controls */}
            <section className="glass-panel animate-rise-in stagger-2 flex flex-col gap-3.5 rounded-[24px] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-family-blue/12 text-family-blue">
                    <ShieldCheck size={16} />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-text-primary">
                      Members &amp; Admins
                    </h2>
                    <p className="text-[11px] text-text-secondary">
                      {isFamilyAdmin
                        ? 'Add members by @username or User ID, and manage admin roles'
                        : 'Only family admins can add members or change admin roles'}
                    </p>
                  </div>
                </div>
              </div>

              {isFamilyAdmin && (
                <form onSubmit={handleAddMember} className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={memberInput}
                      onChange={(e) => {
                        setMemberInput(e.target.value);
                        setAddFeedback(null);
                      }}
                      placeholder="Add by @username or User ID"
                      aria-label="Add family member by username or User ID"
                      className="glass-input h-10 min-w-0 flex-1 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-family-blue"
                    />
                    <button
                      type="submit"
                      disabled={addingMember || !memberInput.trim()}
                      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-family-blue px-3.5 text-xs font-bold text-white hover:bg-[#2d74e6] disabled:opacity-50"
                    >
                      {addingMember ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <UserPlus size={14} />
                      )}
                      <span>Add Member</span>
                    </button>
                  </div>
                  {addFeedback && (
                    <p
                      className={`text-xs font-semibold ${
                        addFeedback.ok ? 'text-deep-green' : 'text-danger'
                      }`}
                    >
                      {addFeedback.message}
                    </p>
                  )}
                </form>
              )}

              <div className="flex flex-col gap-2">
                {family.members.map((memberUid) => {
                  const info = getMemberInfo(memberUid);
                  const adminCount = adminSet.size;
                  const isPendingConfirm = confirmAction?.uid === memberUid;

                  return (
                    <div
                      key={memberUid}
                      className="glass-panel-subtle flex flex-col gap-2.5 rounded-2xl p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AvatarBadge
                            avatarKey={info.emoji}
                            photoUrl={info.photoUrl}
                            name={info.name}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-sm font-bold text-text-primary">
                                {info.name}
                              </span>
                              {info.username && (
                                <span className="text-xs font-medium text-text-secondary">
                                  @{info.username}
                                </span>
                              )}
                              {info.isAdmin && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-saffron-container px-1.5 py-0.5 text-[10px] font-bold text-saffron-dark dark:text-saffron-light">
                                  <Crown size={10} />
                                  Admin
                                </span>
                              )}
                              {info.isYou && (
                                <span className="rounded-md bg-family-blue/12 px-1.5 py-0.5 text-[10px] font-bold text-family-blue">
                                  You
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  memberUid,
                                  `uid-${memberUid}`,
                                  'User ID copied'
                                )
                              }
                              className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] text-text-secondary hover:text-text-primary"
                              title="Copy User ID"
                            >
                              <span>ID: {memberUid.slice(0, 14)}…</span>
                              {copiedKey === `uid-${memberUid}` ? (
                                <Check size={10} className="text-deep-green" />
                              ) : (
                                <Copy size={10} />
                              )}
                            </button>
                          </div>
                        </div>

                        {isFamilyAdmin && !info.isYou && !isPendingConfirm && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {info.isAdmin ? (
                              <>
                                {adminCount > 1 && (
                                  <button
                                    type="button"
                                    disabled={busyUid === memberUid}
                                    onClick={() => {
                                      setBusyUid(memberUid);
                                      void removeAdminRole(memberUid)
                                        .catch((err) =>
                                          showToast(
                                            formatFirestoreActionError(
                                              err,
                                              'Could not update admin.'
                                            ),
                                            'warning'
                                          )
                                        )
                                        .finally(() => setBusyUid(null));
                                    }}
                                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-surface-variant px-2 text-[11px] font-semibold text-text-primary hover:bg-divider"
                                  >
                                    <ShieldOff size={11} />
                                    <span>Remove Admin</span>
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busyUid === memberUid}
                                  onClick={() => {
                                    setBusyUid(memberUid);
                                    void promoteToAdmin(memberUid)
                                      .catch((err) =>
                                        showToast(
                                          formatFirestoreActionError(
                                            err,
                                            'Could not make admin.'
                                          ),
                                          'warning'
                                        )
                                      )
                                      .finally(() => setBusyUid(null));
                                  }}
                                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-saffron-container px-2 text-[11px] font-bold text-saffron-dark hover:opacity-90"
                                >
                                  <ShieldCheck size={11} />
                                  <span>Make Admin</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyUid === memberUid}
                                  onClick={() =>
                                    setConfirmAction({
                                      uid: memberUid,
                                      type: 'switch',
                                    })
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-family-blue/12 px-2 text-[11px] font-bold text-family-blue hover:bg-family-blue/20"
                                >
                                  <ArrowRightLeft size={11} />
                                  <span>Switch Admin</span>
                                </button>
                              </>
                            )}
                            {(!info.isAdmin || adminCount > 1) && (
                              <button
                                type="button"
                                disabled={busyUid === memberUid}
                                onClick={() =>
                                  setConfirmAction({
                                    uid: memberUid,
                                    type: 'remove',
                                  })
                                }
                                aria-label={`Remove ${info.name}`}
                                className="inline-flex h-7 items-center gap-1 rounded-lg bg-danger-bg px-2 text-[11px] font-semibold text-danger hover:bg-danger/15"
                              >
                                <UserMinus size={11} />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {isPendingConfirm && confirmAction && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-saffron-container/50 px-3 py-2 text-xs">
                          <span className="font-semibold text-text-primary">
                            {confirmAction.type === 'switch'
                              ? `Switch sole Admin to ${info.name}? You will become a regular member.`
                              : `Remove ${info.name} from ${family.name}?`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmAction(null)}
                              className="rounded-lg bg-card-bg px-2.5 py-1 text-[11px] font-semibold text-text-secondary"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={busyUid === memberUid}
                              onClick={() => {
                                const action = confirmAction.type;
                                setBusyUid(memberUid);
                                const run =
                                  action === 'switch'
                                    ? switchPrimaryAdmin(memberUid)
                                    : removeFamilyMember(memberUid);
                                void run
                                  .then(() => setConfirmAction(null))
                                  .catch((err) =>
                                    showToast(
                                      formatFirestoreActionError(
                                        err,
                                        'Action failed.'
                                      ),
                                      'warning'
                                    )
                                  )
                                  .finally(() => setBusyUid(null));
                              }}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold text-white ${
                                confirmAction.type === 'switch'
                                  ? 'bg-family-blue'
                                  : 'bg-danger'
                              }`}
                            >
                              Confirm
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Family Expense Feed */}
            <section className="animate-rise-in stagger-3 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-text-primary">
                  {selectedMemberName
                    ? `${selectedMemberName}'s Family Expenses`
                    : 'All Family Expenses'}
                </h2>
                {selectedMemberUid && (
                  <button
                    type="button"
                    onClick={() => setSelectedMemberUid(null)}
                    className="rounded-lg bg-family-blue/12 px-2.5 py-1 text-xs font-semibold text-family-blue hover:bg-family-blue/20"
                  >
                    Show all members
                  </button>
                )}
              </div>

              {visibleExpenses.length === 0 ? (
                <div className="glass-panel flex flex-col items-center justify-center rounded-[24px] px-6 py-10 text-center">
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-2xl bg-family-blue/12 text-family-blue"
                    aria-hidden="true"
                  >
                    <Receipt size={22} />
                  </span>
                  <p className="mt-3 text-sm font-bold text-text-primary">
                    {selectedMemberName
                      ? `No family expenses from ${selectedMemberName} in ${monthLabel}`
                      : `No family expenses logged for ${monthLabel}`}
                  </p>
                  <button
                    type="button"
                    onClick={onAddFamilyExpense}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-family-blue px-4 text-xs font-bold text-white hover:bg-[#2d74e6]"
                  >
                    <Plus size={14} />
                    <span>Add Family Expense</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {visibleExpenses.map((exp) => (
                    <ExpenseRow
                      key={exp.id}
                      iconKey={exp.categoryEmoji}
                      category={exp.categoryName}
                      note={exp.note}
                      amount={exp.amount}
                      date={exp.date}
                      memberName={exp.userName}
                      showMember
                      paymentMethod={exp.paymentMethod}
                      canEdit={exp.userId === profile?.uid}
                      onEdit={() => onEditExpense(exp)}
                      onDelete={() => void handleDeleteExpense(exp.id)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
