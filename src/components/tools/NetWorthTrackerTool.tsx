import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useVaulto } from '../../context/VaultoContext';
import {
  ASSET_CATEGORIES,
  computeNetWorthSummary,
  getNetWorthCategoryMeta,
  LIABILITY_CATEGORIES,
  SYNCED_VAULTS_ITEM_ID,
} from '../../domain/netWorth';
import { sumAmounts } from '../../domain/money';
import {
  NetWorthCategory,
  NetWorthItem,
  NetWorthKind,
} from '../../types/models';
import { formatFirestoreActionError } from '../../utils/firestoreSanitizers';
import { formatDate, formatRupees, sanitizeNumericInput } from '../../utils/formatters';
import { AnimatedNumber } from '../AnimatedNumber';
import { AnimatedSegmentedTabs } from '../AnimatedSegmentedTabs';
import { LiquidButton } from '../LiquidButton';

type NetWorthFilter = 'ALL' | 'ASSET' | 'LIABILITY';

const STARTER_TEMPLATES: {
  title: string;
  kind: NetWorthKind;
  category: NetWorthCategory;
  institution: string;
}[] = [
  { title: 'Savings Account', kind: 'ASSET', category: 'CASH_BANK', institution: 'Primary Bank' },
  { title: 'Mutual Funds / SIP', kind: 'ASSET', category: 'INVESTMENTS', institution: 'Broker / AMC' },
  { title: 'Fixed Deposit', kind: 'ASSET', category: 'CASH_BANK', institution: 'Bank FD' },
  { title: 'Gold & SGB', kind: 'ASSET', category: 'GOLD_OTHER', institution: 'Physical / Demat' },
  { title: 'Home Loan', kind: 'LIABILITY', category: 'HOME_LOAN', institution: 'Bank Loan' },
  { title: 'Credit Card Due', kind: 'LIABILITY', category: 'CREDIT_CARD', institution: 'Card Issuer' },
];

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(20, 21, 39, 0.94)',
  border: 'none',
  borderRadius: 12,
  color: '#fff',
  fontSize: 12,
};

export const NetWorthTrackerTool: React.FC = () => {
  const {
    netWorthItems,
    vaults,
    addNetWorthItem,
    updateNetWorthItem,
    syncVaultsToNetWorth,
    deleteNetWorthItem,
    showToast,
  } = useVaulto();

  const [filter, setFilter] = useState<NetWorthFilter>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineAmount, setInlineAmount] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncingVaults, setSyncingVaults] = useState(false);

  // Add / edit form state
  const [kind, setKind] = useState<NetWorthKind>('ASSET');
  const [category, setCategory] = useState<NetWorthCategory>('CASH_BANK');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [institution, setInstitution] = useState('');
  const [note, setNote] = useState('');

  const summary = useMemo(
    () => computeNetWorthSummary(netWorthItems),
    [netWorthItems]
  );

  const totalVaulted = useMemo(
    () => sumAmounts(vaults.map((v) => v.currentAmount)),
    [vaults]
  );

  const syncedVaultItem = useMemo(
    () => netWorthItems.find((i) => i.id === SYNCED_VAULTS_ITEM_ID) ?? null,
    [netWorthItems]
  );

  const filteredItems = useMemo(() => {
    if (filter === 'ALL') return netWorthItems;
    return netWorthItems.filter((i) => i.kind === filter);
  }, [netWorthItems, filter]);

  const categoryOptions =
    kind === 'ASSET' ? ASSET_CATEGORIES : LIABILITY_CATEGORIES;

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setKind('ASSET');
    setCategory('CASH_BANK');
    setTitle('');
    setAmount('');
    setInstitution('');
    setNote('');
  };

  useEffect(() => {
    if (!showForm && !inlineEditId && !confirmDeleteId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inlineEditId) {
          setInlineEditId(null);
          setInlineAmount('');
        } else if (confirmDeleteId) {
          setConfirmDeleteId(null);
        } else if (showForm) {
          resetForm();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm, inlineEditId, confirmDeleteId]);

  const handleKindChange = (nextKind: NetWorthKind) => {
    setKind(nextKind);
    const validForNext =
      nextKind === 'ASSET' ? ASSET_CATEGORIES : LIABILITY_CATEGORIES;
    if (!validForNext.some((c) => c.id === category)) {
      setCategory(validForNext[0].id);
    }
  };

  const openEdit = (item: NetWorthItem) => {
    setEditingId(item.id);
    setKind(item.kind);
    setCategory(item.category);
    setTitle(item.title);
    setAmount(String(item.amount));
    setInstitution(item.institution);
    setNote(item.note);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!title.trim()) {
      showToast('Enter an account or item name', 'warning');
      return;
    }
    if (!Number.isFinite(numeric) || numeric < 0) {
      showToast('Enter a valid balance', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        kind,
        category,
        title: title.trim(),
        amount: numeric,
        institution: institution.trim(),
        note: note.trim(),
      };
      if (editingId) {
        await updateNetWorthItem(editingId, payload);
      } else {
        await addNetWorthItem(payload);
      }
      resetForm();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save entry.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleInlineSave = async (item: NetWorthItem, e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(inlineAmount);
    if (!Number.isFinite(numeric) || numeric < 0) {
      showToast('Enter a valid balance', 'warning');
      return;
    }
    setBusyId(item.id);
    try {
      await updateNetWorthItem(item.id, {
        kind: item.kind,
        category: item.category,
        title: item.title,
        amount: numeric,
        institution: item.institution,
        note: item.note,
      });
      setInlineEditId(null);
      setInlineAmount('');
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not update balance.'), 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    setBusyId(itemId);
    try {
      await deleteNetWorthItem(itemId);
      setConfirmDeleteId(null);
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not remove entry.'), 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncVaults = async () => {
    setSyncingVaults(true);
    try {
      await syncVaultsToNetWorth();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not sync vaults.'), 'warning');
    } finally {
      setSyncingVaults(false);
    }
  };

  const balanceTotal = summary.totalAssets + summary.totalLiabilities;
  const assetBarPct =
    balanceTotal > 0 ? Math.min((summary.totalAssets / balanceTotal) * 100, 100) : 0;
  const vaultSyncOutOfDate =
    Boolean(syncedVaultItem && syncedVaultItem.amount !== totalVaulted) ||
    (!syncedVaultItem && totalVaulted > 0);

  return (
    <div className="animate-rise-in flex flex-col gap-4">
      {/* Dark Frosted Hero Balance Sheet */}
      <section className="glass-dark relative overflow-hidden rounded-[24px] p-5 text-white sm:p-6">
        <div className="bg-card-grid pointer-events-none absolute inset-0 opacity-60" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 h-48 w-48 rounded-full bg-family-blue/25 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-white/65">
                Net Worth · Assets minus Liabilities
              </p>
              <p
                className={`privacy-amt mt-1 text-3xl font-extrabold tabular-nums tracking-tight sm:text-4xl ${
                  summary.netWorth < 0 ? 'text-[#fda4af]' : 'text-white'
                }`}
              >
                {summary.netWorth < 0 ? '−' : ''}
                <AnimatedNumber value={Math.abs(summary.netWorth)} />
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(vaults.length > 0 || syncedVaultItem) && (
                <button
                  type="button"
                  disabled={syncingVaults}
                  onClick={() => void handleSyncVaults()}
                  className="tactile-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-white/12 px-3 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/20 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw
                    size={13}
                    className={syncingVaults ? 'animate-spin' : ''}
                  />
                  <span>
                    {syncedVaultItem
                      ? vaultSyncOutOfDate
                        ? 'Update Vaults Sync'
                        : 'Vaults Synced'
                      : 'Sync Vaults Savings'}
                  </span>
                </button>
              )}
              <LiquidButton
                variant="saffron"
                onClick={() => {
                  if (showForm) resetForm();
                  else setShowForm(true);
                }}
                className="h-9 rounded-xl px-3.5 text-xs"
              >
                {showForm ? <X size={14} /> : <Plus size={14} />}
                <span>{showForm ? 'Close' : 'Add Entry'}</span>
              </LiquidButton>
            </div>
          </div>

          {/* Assets vs Liabilities proportion bar */}
          {balanceTotal > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-[#34D399] transition-[width] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${assetBarPct}%` }}
                />
                <div
                  className="h-full bg-[#FB7185] transition-[width] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${100 - assetBarPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-white/70 tabular-nums">
                <span>
                  Assets {Math.round(assetBarPct)}% · Liabilities{' '}
                  {Math.round(100 - assetBarPct)}%
                </span>
                {summary.debtToAssetRatio !== null && (
                  <span>Debt-to-Asset {summary.debtToAssetRatio}%</span>
                )}
              </div>
            </div>
          )}

          {/* Key Balance Metrics */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/12 pt-3 sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-white/60">Total Assets</p>
              <p className="privacy-amt mt-0.5 text-base font-bold text-[#6ee7b7] tabular-nums">
                <AnimatedNumber value={summary.totalAssets} />
              </p>
            </div>
            <div>
              <p className="text-[11px] text-white/60">Total Liabilities</p>
              <p className="privacy-amt mt-0.5 text-base font-bold text-[#fda4af] tabular-nums">
                <AnimatedNumber value={summary.totalLiabilities} />
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] text-white/60">Liquid Cash &amp; Funds</p>
              <p className="privacy-amt mt-0.5 text-base font-bold text-white tabular-nums">
                <AnimatedNumber value={summary.liquidAssetsTotal} />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Add / Edit Frosted Drawer */}
      {showForm && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="animate-modal-in glass-panel flex flex-col gap-4 rounded-[24px] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-text-primary">
              {editingId ? 'Edit Balance Sheet Entry' : 'Add Asset or Liability'}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-text-secondary hover:text-text-primary"
            >
              Cancel
            </button>
          </div>

          {!editingId && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => {
                    setKind(tpl.kind);
                    setCategory(tpl.category);
                    setTitle(tpl.title);
                    setInstitution(tpl.institution);
                  }}
                  className="tactile-press glass-panel-subtle shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-variant whitespace-nowrap"
                >
                  {tpl.title}
                </button>
              ))}
            </div>
          )}

          <AnimatedSegmentedTabs
            ariaLabel="Entry type"
            size="sm"
            variant="subtle"
            activeId={kind}
            onChange={handleKindChange}
            items={[
              { id: 'ASSET', label: 'Asset (I own)', icon: <TrendingUp size={13} /> },
              { id: 'LIABILITY', label: 'Liability (I owe)', icon: <TrendingDown size={13} /> },
            ]}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Account / Item Name
              </span>
              <input
                type="text"
                required
                maxLength={40}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={kind === 'ASSET' ? 'e.g. HDFC Savings, Nifty 50 SIP' : 'e.g. Home Loan, Car Loan'}
                className="glass-input h-11 rounded-xl px-3.5 text-sm font-medium text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Current Value / Balance (₹)
              </span>
              <input
                type="text"
                inputMode="decimal"
                required
                placeholder="0"
                value={amount}
                onChange={(e) =>
                  setAmount(
                    sanitizeNumericInput(e.target.value, {
                      allowDecimal: true,
                      maxDigits: 10,
                    })
                  )
                }
                className="glass-input h-11 rounded-xl px-3.5 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NetWorthCategory)}
                className="glass-input h-10 rounded-xl px-3 text-xs font-semibold text-text-primary outline-none focus:border-saffron"
              >
                {categoryOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Institution (optional)
              </span>
              <input
                type="text"
                maxLength={40}
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Bank, broker, lender..."
                className="glass-input h-10 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Note (optional)
              </span>
              <input
                type="text"
                maxLength={60}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Interest rate, maturity..."
                className="glass-input h-10 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-saffron"
              />
            </label>
          </div>

          <LiquidButton
            type="submit"
            variant={kind === 'ASSET' ? 'emerald' : 'saffron'}
            disabled={saving}
            className="h-11 rounded-xl text-sm"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <span>
                {editingId
                  ? 'Save Changes'
                  : kind === 'ASSET'
                  ? 'Add Asset'
                  : 'Add Liability'}
              </span>
            )}
          </LiquidButton>
        </form>
      )}

      {/* Allocation Breakdown & Ledger */}
      {netWorthItems.length === 0 ? (
        <section className="glass-panel flex flex-col items-center rounded-[24px] px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-family-blue/12 text-family-blue">
            <Scale size={24} strokeWidth={2} />
          </span>
          <p className="mt-3 text-base font-bold text-text-primary">
            Start your personal balance sheet
          </p>
          <p className="mt-1 max-w-sm text-sm text-text-secondary">
            Track bank cash, investments, gold, and property alongside loans or credit cards to see your true Net Worth over time.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <LiquidButton
              variant="primary"
              onClick={() => setShowForm(true)}
              className="h-10 rounded-xl px-4 text-xs"
            >
              <Plus size={14} />
              <span>Add first entry</span>
            </LiquidButton>
            {totalVaulted > 0 && (
              <LiquidButton
                variant="glass"
                disabled={syncingVaults}
                onClick={() => void handleSyncVaults()}
                className="h-10 rounded-xl px-4 text-xs font-semibold"
              >
                <RefreshCw size={14} />
                <span>Sync Vaults ({formatRupees(totalVaulted)})</span>
              </LiquidButton>
            )}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Asset Mix Chart */}
          <section className="glass-panel flex flex-col gap-3 rounded-[24px] p-5 md:col-span-5">
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Asset Allocation
              </h2>
              <p className="text-xs text-text-secondary">
                {summary.assetCount} {summary.assetCount === 1 ? 'asset' : 'assets'} ·{' '}
                {summary.liabilityCount}{' '}
                {summary.liabilityCount === 1 ? 'liability' : 'liabilities'}
              </p>
            </div>

            {summary.allocationByCategory.length === 0 ? (
              <div className="flex h-44 items-center justify-center rounded-2xl bg-surface-variant/60 text-xs font-medium text-text-secondary">
                Add an asset to visualize your mix
              </div>
            ) : (
              <>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={summary.allocationByCategory}
                        dataKey="value"
                        nameKey="label"
                        innerRadius="54%"
                        outerRadius="82%"
                        paddingAngle={3}
                        stroke="none"
                      >
                        {summary.allocationByCategory.map((slice) => (
                          <Cell key={slice.category} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatRupees(Number(val))}
                        contentStyle={TOOLTIP_STYLE}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex flex-col gap-2 border-t border-divider pt-3">
                  {summary.allocationByCategory.map((slice) => (
                    <div
                      key={slice.category}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: slice.color }}
                        />
                        <span className="truncate font-semibold text-text-primary">
                          {slice.label}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        <span className="text-text-secondary">{slice.pct}%</span>
                        <span className="privacy-amt font-bold text-text-primary">
                          {formatRupees(slice.value)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Items Ledger */}
          <section className="glass-panel flex flex-col gap-3 rounded-[24px] p-5 md:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-text-primary">
                Balance Sheet Ledger
              </h2>
              <div className="flex items-center gap-1 rounded-xl bg-surface-variant/80 p-1">
                {(
                  [
                    ['ALL', 'All'],
                    ['ASSET', 'Assets'],
                    ['LIABILITY', 'Liabilities'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`tactile-press h-7 cursor-pointer rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                      filter === key
                        ? 'bg-[#141527] text-white dark:bg-saffron'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <p className="py-8 text-center text-xs font-medium text-text-secondary">
                No {filter === 'ASSET' ? 'assets' : 'liabilities'} recorded yet.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-divider">
                {filteredItems.map((item) => {
                  const meta = getNetWorthCategoryMeta(item.category);
                  const isAsset = item.kind === 'ASSET';
                  const isBusy = busyId === item.id;
                  const isSynced = item.id === SYNCED_VAULTS_ITEM_ID;
                  const isInlineEditing = inlineEditId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-2 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                            style={{ backgroundColor: meta.color }}
                            aria-hidden="true"
                          >
                            {isAsset ? (
                              item.category === 'SAVINGS_VAULTS' ? (
                                <Wallet size={16} />
                              ) : (
                                <Landmark size={16} />
                              )
                            ) : (
                              <CreditCard size={16} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-text-primary">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-text-secondary">
                              {meta.label}
                              {item.institution ? ` · ${item.institution}` : ''}
                              {isSynced ? ' · Auto-synced' : ''}
                              {item.updatedAt > 0 ? ` · ${formatDate(item.updatedAt)}` : ''}
                            </p>
                            {item.note && (
                              <p className="truncate text-[11px] text-text-secondary/80">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setInlineEditId(item.id);
                              setInlineAmount(String(item.amount));
                            }}
                            title="Quick update balance"
                            className={`privacy-amt tactile-press cursor-pointer text-right text-sm font-extrabold tabular-nums hover:underline ${
                              isAsset ? 'text-deep-green' : 'text-danger'
                            }`}
                          >
                            {isAsset ? '' : '−'}
                            {formatRupees(item.amount)}
                          </button>

                          {confirmDeleteId === item.id ? (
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
                                onClick={() => void handleDelete(item.id)}
                                className="tactile-press cursor-pointer rounded-lg bg-danger px-2 py-1 text-[11px] font-bold text-white"
                              >
                                Del
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-0.5">
                              {!isSynced && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => openEdit(item)}
                                  aria-label={`Edit ${item.title}`}
                                  className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary/65 hover:bg-saffron-container hover:text-saffron-dark"
                                >
                                  <Pencil size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Delete ${item.title}`}
                                className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary/65 hover:bg-danger-bg hover:text-danger"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {isInlineEditing && (
                        <form
                          onSubmit={(e) => void handleInlineSave(item, e)}
                          className="animate-modal-in glass-panel-subtle flex items-center gap-2 rounded-xl p-2"
                        >
                          <span className="pl-1 text-xs font-bold text-text-secondary">
                            ₹
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            autoFocus
                            value={inlineAmount}
                            onChange={(e) =>
                              setInlineAmount(
                                sanitizeNumericInput(e.target.value, {
                                  allowDecimal: true,
                                  maxDigits: 10,
                                })
                              )
                            }
                            aria-label={`New balance for ${item.title}`}
                            className="h-8 min-w-0 flex-1 bg-transparent text-xs font-bold tabular-nums text-text-primary outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isBusy}
                            aria-label="Save new balance"
                            className="tactile-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-deep-green text-white"
                          >
                            {isBusy ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Check size={14} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInlineEditId(null);
                              setInlineAmount('');
                            }}
                            aria-label="Cancel balance edit"
                            className="tactile-press flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-surface-variant text-text-secondary"
                          >
                            <X size={14} />
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
