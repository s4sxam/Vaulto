import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  History,
  Loader2,
  Lock,
  Pencil,
  PiggyBank,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { computeVaultSummary, getVaultEtaText } from '../domain/vaults';
import { SavingsVault, SpaceType, VaultActivityType } from '../types/models';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatDate, formatRupees, sanitizeNumericInput } from '../utils/formatters';
import { AnimatedNumber } from './AnimatedNumber';
import { CategoryIconBox, CUSTOM_CATEGORY_ICONS } from './CategoryIcon';
import { LiquidButton } from './LiquidButton';
import { SmoothAccordion } from './SmoothAccordion';
import { SparkleBurst } from './SparkleBurst';

type VaultFilter = 'all' | 'active' | 'completed' | 'family';

const VAULT_ACCENTS = [
  '#1B8A4E',
  '#FF6B00',
  '#3A86FF',
  '#8B2FC9',
  '#E11D48',
  '#0FA39A',
];

const VAULT_TEMPLATES = [
  {
    title: 'Emergency Fund',
    target: '150000',
    monthly: '8000',
    emoji: 'icon:medical',
    accent: '#1B8A4E',
    locked: true,
    note: '6-month safety cushion',
  },
  {
    title: 'Tax Reserve',
    target: '60000',
    monthly: '5000',
    emoji: 'icon:briefcase',
    accent: '#3A86FF',
    locked: true,
    note: 'Advance tax & year-end filing',
  },
  {
    title: 'Vacation Pot',
    target: '45000',
    monthly: '4500',
    emoji: 'icon:plane',
    accent: '#FF6B00',
    locked: false,
    note: 'Flights, stays & experiences',
  },
  {
    title: 'Home & Appliance',
    target: '80000',
    monthly: '6000',
    emoji: 'icon:home',
    accent: '#8B2FC9',
    locked: false,
    note: 'Household upgrade fund',
  },
  {
    title: 'Festive & Gifts',
    target: '25000',
    monthly: '2500',
    emoji: 'icon:gift',
    accent: '#E11D48',
    locked: false,
    note: 'Diwali, birthdays & family gifts',
  },
];

const VAULT_ICON_OPTIONS = [
  { key: 'icon:medical', label: 'Safety' },
  { key: 'icon:home', label: 'Home' },
  { key: 'icon:plane', label: 'Travel' },
  { key: 'icon:briefcase', label: 'Tax/Work' },
  { key: 'icon:gift', label: 'Gift' },
  { key: 'icon:graduation', label: 'Study' },
  { key: 'icon:zap', label: 'Bills' },
  { key: 'icon:sparkles', label: 'Goal' },
];

interface VaultsPanelProps {
  showForm: boolean;
  onCloseForm: () => void;
  onOpenForm: () => void;
}

export const VaultsPanel: React.FC<VaultsPanelProps> = ({
  showForm,
  onCloseForm,
  onOpenForm,
}) => {
  const {
    vaults,
    family,
    activeSpace,
    addVault,
    updateVault,
    transactVault,
    deleteVault,
    showToast,
  } = useVaulto();

  const [filter, setFilter] = useState<VaultFilter>('all');
  const [editingVaultId, setEditingVaultId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create / Edit form fields
  const [vTitle, setVTitle] = useState('');
  const [vTarget, setVTarget] = useState('');
  const [vCurrent, setVCurrent] = useState('');
  const [vMonthly, setVMonthly] = useState('');
  const [vEmoji, setVEmoji] = useState('icon:medical');
  const [vAccent, setVAccent] = useState('#1B8A4E');
  const [vSpace, setVSpace] = useState<SpaceType>(activeSpace);
  const [vTargetDate, setVTargetDate] = useState('');
  const [vLocked, setVLocked] = useState(false);
  const [vNote, setVNote] = useState('');

  // Inline transaction drawer per vault card
  const [txDrawer, setTxDrawer] = useState<{
    vaultId: string;
    mode: VaultActivityType;
  } | null>(null);
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txLogExpense, setTxLogExpense] = useState(false);
  const [txLockAck, setTxLockAck] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [sparkleState, setSparkleState] = useState<{
    vaultId: string;
    key: number;
  } | null>(null);

  const maybeCelebrateVaultGoal = (vault: SavingsVault, depositAmount: number) => {
    if (
      vault.targetAmount > 0 &&
      vault.currentAmount < vault.targetAmount &&
      vault.currentAmount + depositAmount >= vault.targetAmount
    ) {
      setSparkleState((prev) => ({
        vaultId: vault.id,
        key: (prev?.key ?? 0) + 1,
      }));
    }
  };

  const summary = useMemo(() => computeVaultSummary(vaults, 'ALL'), [vaults]);

  const filteredVaults = useMemo(() => {
    return vaults.filter((v) => {
      const done = v.targetAmount > 0 && v.currentAmount >= v.targetAmount;
      if (filter === 'active') return !done;
      if (filter === 'completed') return done;
      if (filter === 'family') return v.spaceType === SpaceType.FAMILY;
      return true;
    });
  }, [vaults, filter]);

  const resetForm = () => {
    setEditingVaultId(null);
    setVTitle('');
    setVTarget('');
    setVCurrent('');
    setVMonthly('');
    setVEmoji('icon:medical');
    setVAccent('#1B8A4E');
    setVSpace(activeSpace);
    setVTargetDate('');
    setVLocked(false);
    setVNote('');
    onCloseForm();
  };

  useEffect(() => {
    if (!showForm && !txDrawer && !confirmDeleteId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (txDrawer) {
          setTxDrawer(null);
          setTxLockAck(false);
        } else if (confirmDeleteId) {
          setConfirmDeleteId(null);
        } else if (showForm) {
          setEditingVaultId(null);
          onCloseForm();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm, txDrawer, confirmDeleteId, onCloseForm]);

  const openEdit = (v: SavingsVault) => {
    setEditingVaultId(v.id);
    setVTitle(v.title);
    setVTarget(String(v.targetAmount));
    setVCurrent(String(v.currentAmount));
    setVMonthly(v.monthlyTarget > 0 ? String(v.monthlyTarget) : '');
    setVEmoji(v.categoryEmoji);
    setVAccent(v.accentColor);
    setVSpace(v.spaceType);
    setVTargetDate(v.targetDate);
    setVLocked(v.locked);
    setVNote(v.note);
    onOpenForm();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveVault = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(vTarget);
    if (!vTitle.trim() || !target || target <= 0) return;

    setSaving(true);
    try {
      const common = {
        title: vTitle.trim(),
        targetAmount: target,
        monthlyTarget: Number(vMonthly) || 0,
        categoryEmoji: vEmoji,
        accentColor: vAccent,
        spaceType: family ? vSpace : SpaceType.PERSONAL,
        targetDate: vTargetDate,
        locked: vLocked,
        note: vNote.trim(),
      };
      if (editingVaultId) {
        await updateVault(editingVaultId, common);
      } else {
        await addVault({
          ...common,
          currentAmount: Number(vCurrent) || 0,
        });
      }
      resetForm();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save vault.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      showToast(
        err instanceof Error ? formatFirestoreActionError(err, err.message) : 'Action failed.',
        'warning'
      );
    } finally {
      setBusyId(null);
    }
  };

  const openTxDrawer = (vaultId: string, mode: VaultActivityType) => {
    if (txDrawer?.vaultId === vaultId && txDrawer.mode === mode) {
      setTxDrawer(null);
      return;
    }
    setTxDrawer({ vaultId, mode });
    setTxAmount('');
    setTxNote('');
    setTxLogExpense(false);
    setTxLockAck(false);
  };

  const handleTxSubmit = async (vault: SavingsVault, e: React.FormEvent) => {
    e.preventDefault();
    if (!txDrawer) return;
    const amt = Number(txAmount);
    if (!amt || amt <= 0) {
      showToast('Enter a valid amount', 'warning');
      return;
    }
    if (txDrawer.mode === 'WITHDRAW' && vault.locked && !txLockAck) {
      setTxLockAck(true);
      showToast('Locked vault: tap Confirm Withdraw again to continue', 'info');
      return;
    }
    await runAction(vault.id, async () => {
      const mode = txDrawer.mode;
      await transactVault(vault, {
        type: mode,
        amount: amt,
        note: txNote,
        alsoLogExpense: mode === 'DEPOSIT' && txLogExpense,
      });
      if (mode === 'DEPOSIT') {
        maybeCelebrateVaultGoal(vault, amt);
      }
      setTxDrawer(null);
      setTxAmount('');
      setTxNote('');
      setTxLogExpense(false);
      setTxLockAck(false);
    });
  };

  return (
    <div className="animate-rise-in flex flex-col gap-4">
      {/* Hero Summary Banner */}
      <div className="glass-dark relative overflow-hidden rounded-[24px] p-5 text-white">
        <div className="bg-card-grid pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-10 h-44 w-44 rounded-full bg-deep-green/25 blur-2xl"
        />
        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white/65">
                Total Saved Across Vaults ({summary.totalCount})
              </p>
              <p className="privacy-amt mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl">
                <AnimatedNumber value={summary.totalSaved} />{' '}
                {summary.totalTarget > 0 && (
                  <span className="text-sm font-medium text-white/60">
                    / {formatRupees(summary.totalTarget)}
                  </span>
                )}
              </p>
            </div>
            <span className="rounded-xl bg-white/12 px-3 py-1.5 text-xs font-bold tabular-nums text-white ring-1 ring-white/15">
              {Math.round(summary.overallPct)}% funded
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-[#1B8A4E] via-[#34D399] to-[#FF8C3A] transition-[width] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                summary.overallPct >= 100 ? 'bar-fill-glow' : ''
              }`}
              style={{ width: `${summary.overallPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/75 tabular-nums">
            <span>
              Monthly goal pace:{' '}
              <strong className="text-white">
                {formatRupees(summary.totalMonthlyTarget)}/mo
              </strong>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="rounded-lg bg-white/10 px-2 py-0.5 font-semibold text-white">
                {summary.activeCount} active
              </span>
              {summary.completedCount > 0 && (
                <span className="rounded-lg bg-[#1B8A4E]/35 px-2 py-0.5 font-semibold text-[#6ee7b7]">
                  {summary.completedCount} reached
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Create / Edit Vault Form */}
      {showForm && (
        <form
          onSubmit={handleSaveVault}
          className="animate-modal-in glass-panel flex flex-col gap-4 rounded-[24px] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-text-primary">
              {editingVaultId ? 'Edit Savings Vault' : 'Create a Goal Bucket'}
            </h2>
            {editingVaultId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-text-secondary hover:text-text-primary"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {!editingVaultId && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {VAULT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => {
                    setVTitle(tpl.title);
                    setVTarget(tpl.target);
                    setVMonthly(tpl.monthly);
                    setVEmoji(tpl.emoji);
                    setVAccent(tpl.accent);
                    setVLocked(tpl.locked);
                    setVNote(tpl.note);
                  }}
                  className="tactile-press glass-panel-subtle shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-variant whitespace-nowrap"
                >
                  {tpl.title}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Vault Name
              </span>
              <input
                type="text"
                required
                maxLength={40}
                value={vTitle}
                onChange={(e) => setVTitle(e.target.value)}
                placeholder="e.g. Emergency Fund, Japan Trip"
                className="glass-input h-11 rounded-xl px-3.5 text-sm font-medium text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Target Goal (₹)
              </span>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="100000"
                value={vTarget}
                onChange={(e) =>
                  setVTarget(
                    sanitizeNumericInput(e.target.value, {
                      allowDecimal: true,
                      maxDigits: 9,
                    })
                  )
                }
                className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {!editingVaultId && (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Opening Balance (₹)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={vCurrent}
                  onChange={(e) =>
                    setVCurrent(
                      sanitizeNumericInput(e.target.value, {
                        allowDecimal: true,
                        maxDigits: 9,
                      })
                    )
                  }
                  className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                />
              </label>
            )}
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Monthly Pace (₹)
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="5000"
                value={vMonthly}
                onChange={(e) =>
                  setVMonthly(
                    sanitizeNumericInput(e.target.value, {
                      allowDecimal: true,
                      maxDigits: 8,
                    })
                  )
                }
                className="glass-input h-10 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Target Month
              </span>
              <input
                type="month"
                min="2000-01"
                max="2099-12"
                value={vTargetDate}
                onChange={(e) => setVTargetDate(e.target.value)}
                className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
              />
            </label>
            {family && (
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-text-secondary">
                  Bucket Tag
                </span>
                <select
                  value={vSpace}
                  onChange={(e) => setVSpace(e.target.value as SpaceType)}
                  className="glass-input h-10 rounded-xl px-2.5 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
                >
                  <option value={SpaceType.PERSONAL}>Personal</option>
                  <option value={SpaceType.FAMILY}>Family</option>
                </select>
              </label>
            )}
          </div>

          {/* Icon & Accent Picker */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-text-secondary">Icon</span>
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {VAULT_ICON_OPTIONS.map((opt) => {
                  const selected = vEmoji === opt.key;
                  const matchedCustom = CUSTOM_CATEGORY_ICONS.find(
                    (c) => c.key === opt.key
                  );
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setVEmoji(opt.key)}
                      title={matchedCustom?.label ?? opt.label}
                      className={`tactile-press shrink-0 cursor-pointer rounded-xl p-1 transition-all ${
                        selected
                          ? 'ring-2 ring-saffron bg-saffron-container/40'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      <CategoryIconBox
                        iconKey={opt.key}
                        size="sm"
                        colorHex={vAccent}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-text-secondary">
                Accent Color
              </span>
              <div className="flex items-center gap-2 pt-1">
                {VAULT_ACCENTS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setVAccent(hex)}
                    aria-label={`Select accent color ${hex}`}
                    className={`tactile-press flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-transform ${
                      vAccent === hex ? 'scale-110 ring-2 ring-text-primary ring-offset-2 ring-offset-surface' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {vAccent === hex && <Check size={13} className="text-white" strokeWidth={2.8} />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Note (optional)
              </span>
              <input
                type="text"
                maxLength={100}
                value={vNote}
                onChange={(e) => setVNote(e.target.value)}
                placeholder="High-yield savings, auto-transfer..."
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>

            <button
              type="button"
              onClick={() => setVLocked((prev) => !prev)}
              className={`tactile-press mt-auto flex h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 text-xs font-semibold border transition-colors ${
                vLocked
                  ? 'border-deep-green/35 bg-deep-green/12 text-deep-green'
                  : 'glass-panel-subtle border-transparent text-text-secondary'
              }`}
            >
              <span className="flex items-center gap-2">
                {vLocked ? <Lock size={14} /> : <Unlock size={14} />}
                <span>
                  {vLocked
                    ? 'Soft-Lock Active (warns on withdraw)'
                    : 'Soft-Lock Withdraw Guard'}
                </span>
              </span>
              <span className="font-bold">{vLocked ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <LiquidButton
            type="submit"
            variant="emerald"
            disabled={saving}
            className="h-11 rounded-xl text-sm"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <span>{editingVaultId ? 'Update Vault' : 'Create Savings Vault'}</span>
            )}
          </LiquidButton>
        </form>
      )}

      {/* Filter Pills */}
      {vaults.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ['all', 'All Vaults'],
              ['active', 'Active'],
              ['completed', 'Goal Reached'],
              ...(family ? [['family', 'Family'] as const] : []),
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`tactile-press h-8 shrink-0 cursor-pointer rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                filter === key
                  ? 'bg-[#141527] text-white dark:bg-saffron'
                  : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Empty or Vault Cards Grid */}
      {filteredVaults.length === 0 ? (
        <div className="glass-panel flex flex-col items-center rounded-[24px] px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-deep-green-container text-deep-green">
            <PiggyBank size={24} strokeWidth={2} />
          </span>
          <p className="mt-3 text-base font-bold text-text-primary">
            {vaults.length === 0
              ? 'Build dedicated goal buckets'
              : 'No vaults match this filter'}
          </p>
          <p className="mt-1 max-w-sm text-sm text-text-secondary">
            Ring-fence money for emergencies, tax reserves, travel, or home goals with instant top-ups and withdrawal history.
          </p>
          {vaults.length === 0 && (
            <LiquidButton
              variant="primary"
              onClick={onOpenForm}
              className="mt-4 h-10 rounded-xl px-4 text-xs"
            >
              <Plus size={14} />
              <span>Create first vault</span>
            </LiquidButton>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {filteredVaults.map((vault) => {
            const pct =
              vault.targetAmount > 0
                ? Math.min((vault.currentAmount / vault.targetAmount) * 100, 100)
                : 0;
            const isComplete =
              vault.targetAmount > 0 && vault.currentAmount >= vault.targetAmount;
            const isBusy = busyId === vault.id;
            const isTxOpen = txDrawer?.vaultId === vault.id;
            const isHistoryOpen = expandedHistoryId === vault.id;

            return (
              <div
                key={vault.id}
                className="glass-panel card-lift relative flex flex-col gap-3 rounded-[22px] p-4"
              >
                <SparkleBurst
                  triggerKey={
                    sparkleState?.vaultId === vault.id ? sparkleState.key : 0
                  }
                />
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryIconBox
                      iconKey={vault.categoryEmoji}
                      name={vault.title}
                      size="md"
                      colorHex={vault.accentColor}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-text-primary">
                          {vault.title}
                        </p>
                        {vault.locked && (
                          <span
                            title="Soft-locked vault"
                            className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-deep-green/12 text-deep-green"
                          >
                            <Lock size={10} />
                          </span>
                        )}
                        {vault.spaceType === SpaceType.FAMILY && (
                          <span
                            title="Family shared goal"
                            className="inline-flex h-4 shrink-0 items-center gap-0.5 rounded-md bg-family-blue/12 px-1 text-[9px] font-bold text-family-blue"
                          >
                            <Users size={9} />
                            <span>Fam</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-text-secondary">
                        {getVaultEtaText(vault)}
                        {vault.targetDate ? ` · Due ${vault.targetDate}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {confirmDeleteId === vault.id ? (
                      <div className="animate-modal-in flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="tactile-press cursor-pointer rounded-lg bg-surface-variant px-2 py-1 text-[11px] font-semibold text-text-secondary"
                        >
                          No
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void runAction(vault.id, () => deleteVault(vault.id));
                            setConfirmDeleteId(null);
                          }}
                          className="tactile-press cursor-pointer rounded-lg bg-danger px-2 py-1 text-[11px] font-bold text-white"
                        >
                          Del
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEdit(vault)}
                          aria-label={`Edit ${vault.title}`}
                          className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary/65 hover:bg-saffron-container hover:text-saffron-dark"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(vault.id)}
                          aria-label={`Delete ${vault.title}`}
                          className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary/65 hover:bg-danger-bg hover:text-danger"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Progress */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between text-xs tabular-nums">
                    <span className="privacy-amt text-base font-extrabold text-text-primary">
                      {formatRupees(vault.currentAmount)}
                    </span>
                    <span className="privacy-amt font-semibold text-text-secondary">
                      {Math.round(pct)}% of {formatRupees(vault.targetAmount)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-divider">
                    <div
                      className={`h-full rounded-full transition-[width] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isComplete ? 'bar-fill-glow' : ''
                      }`}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isComplete ? '#1B8A4E' : vault.accentColor,
                      }}
                    />
                  </div>
                </div>

                {vault.note && (
                  <p className="text-xs text-text-secondary">{vault.note}</p>
                )}

                {/* Quick Top-Up & Withdraw Actions */}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                  {[500, 2000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void runAction(vault.id, async () => {
                          await transactVault(vault, {
                            type: 'DEPOSIT',
                            amount: amt,
                            note: 'Quick top-up',
                          });
                          maybeCelebrateVaultGoal(vault, amt);
                        })
                      }
                      className="tactile-press glass-panel-subtle h-8 cursor-pointer rounded-lg px-2.5 text-[11px] font-bold tabular-nums text-text-primary hover:bg-surface-variant"
                    >
                      +{amt >= 1000 ? `${amt / 1000}k` : amt}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openTxDrawer(vault.id, 'DEPOSIT')}
                    className={`tactile-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                      isTxOpen && txDrawer?.mode === 'DEPOSIT'
                        ? 'bg-deep-green text-white'
                        : 'bg-deep-green/12 text-deep-green hover:bg-deep-green/20'
                    }`}
                  >
                    <ArrowDownLeft size={12} />
                    <span>Add</span>
                  </button>

                  {vault.currentAmount > 0 && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openTxDrawer(vault.id, 'WITHDRAW')}
                      className={`tactile-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                        isTxOpen && txDrawer?.mode === 'WITHDRAW'
                          ? 'bg-saffron text-white'
                          : 'glass-panel-subtle text-text-secondary hover:bg-surface-variant hover:text-text-primary'
                      }`}
                    >
                      <ArrowUpRight size={12} />
                      <span>Use</span>
                    </button>
                  )}

                  {vault.recentActivity.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryId((prev) =>
                          prev === vault.id ? null : vault.id
                        )
                      }
                      aria-label={`Toggle activity for ${vault.title}`}
                      className="tactile-press ml-auto inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-text-secondary hover:bg-surface-variant hover:text-text-primary"
                    >
                      <History size={12} />
                      <span>{vault.recentActivity.length}</span>
                      <ChevronDown
                        size={12}
                        className={`transition-transform duration-200 ${
                          isHistoryOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* Inline Deposit / Withdraw Drawer */}
                {isTxOpen && txDrawer && (
                  <form
                    onSubmit={(e) => void handleTxSubmit(vault, e)}
                    className="animate-modal-in glass-panel-subtle flex flex-col gap-2.5 rounded-2xl p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span
                        className={
                          txDrawer.mode === 'DEPOSIT'
                            ? 'text-deep-green'
                            : 'text-saffron-dark dark:text-saffron-light'
                        }
                      >
                        {txDrawer.mode === 'DEPOSIT'
                          ? `Add money to ${vault.title}`
                          : `Withdraw from ${vault.title}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTxDrawer(null)}
                        className="text-[11px] text-text-secondary hover:text-text-primary"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        autoFocus
                        placeholder="Amount (₹)"
                        value={txAmount}
                        onChange={(e) => {
                          setTxLockAck(false);
                          setTxAmount(
                            sanitizeNumericInput(e.target.value, {
                              allowDecimal: true,
                              maxDigits: 9,
                            })
                          );
                        }}
                        className="glass-input h-9 rounded-xl px-3 text-xs font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="Note (optional)"
                        value={txNote}
                        onChange={(e) => setTxNote(e.target.value)}
                        className="glass-input h-9 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-saffron"
                      />
                    </div>

                    {txDrawer.mode === 'DEPOSIT' && (
                      <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-text-secondary">
                        <input
                          type="checkbox"
                          checked={txLogExpense}
                          onChange={(e) => setTxLogExpense(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#FF6B00]"
                        />
                        <span>Also log deposit in monthly expenses</span>
                      </label>
                    )}

                    {txDrawer.mode === 'WITHDRAW' && vault.locked && (
                      <p className="flex items-center gap-1.5 rounded-xl bg-saffron-container/70 px-2.5 py-1.5 text-[11px] font-semibold text-saffron-dark dark:text-saffron-light">
                        <ShieldCheck size={13} className="shrink-0" />
                        <span>
                          {txLockAck
                            ? 'Tap Confirm Withdraw below to unlock this withdrawal.'
                            : 'This vault is soft-locked for long-term goals.'}
                        </span>
                      </p>
                    )}

                    <LiquidButton
                      type="submit"
                      variant={txDrawer.mode === 'DEPOSIT' ? 'emerald' : 'saffron'}
                      disabled={isBusy}
                      className="h-9 rounded-xl text-xs"
                    >
                      {isBusy ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <span>
                          {txDrawer.mode === 'DEPOSIT'
                            ? 'Confirm Deposit'
                            : txLockAck
                            ? 'Confirm Withdraw'
                            : 'Withdraw'}
                        </span>
                      )}
                    </LiquidButton>
                  </form>
                )}

                {/* Collapsible Recent Activity Log */}
                {vault.recentActivity.length > 0 && (
                  <SmoothAccordion open={isHistoryOpen}>
                    <div className="flex flex-col gap-1.5 border-t border-divider pt-2.5">
                      {vault.recentActivity.slice(0, 5).map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                                act.type === 'DEPOSIT'
                                  ? 'bg-deep-green/12 text-deep-green'
                                  : 'bg-saffron-container text-saffron-dark'
                              }`}
                            >
                              {act.type === 'DEPOSIT' ? (
                                <ArrowDownLeft size={11} />
                              ) : (
                                <ArrowUpRight size={11} />
                              )}
                            </span>
                            <span className="truncate font-medium text-text-primary">
                              {act.note || (act.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal')}
                            </span>
                            <span className="shrink-0 text-text-secondary/75">
                              · {formatDate(act.createdAt)}
                            </span>
                          </div>
                          <span
                            className={`privacy-amt shrink-0 font-bold tabular-nums ${
                              act.type === 'DEPOSIT'
                                ? 'text-deep-green'
                                : 'text-saffron-dark'
                            }`}
                          >
                            {act.type === 'DEPOSIT' ? '+' : '−'}
                            {formatRupees(act.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </SmoothAccordion>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
