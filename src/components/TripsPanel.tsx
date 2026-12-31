import React, { useState } from 'react';
import {
  Calendar,
  Loader2,
  Pencil,
  Plane,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CategoryIconBox } from './CategoryIcon';
import { LiquidButton } from './LiquidButton';
import { SmoothAccordion } from './SmoothAccordion';
import { useVaulto } from '../context/VaultoContext';
import { computeTripSummary, MAX_TRIP_ITEMS } from '../domain/trips';
import { TripBudget } from '../types/models';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatRupees, sanitizeNumericInput } from '../utils/formatters';

interface TripsPanelProps {
  showForm: boolean;
  onSetShowForm: (open: boolean) => void;
}

const TRIP_STARTERS = [
  { title: 'Goa Weekend', budget: '18000', emoji: 'icon:transport', color: '#3A86FF' },
  { title: 'Wedding Event', budget: '35000', emoji: 'icon:shopping', color: '#EC4899' },
  { title: 'Diwali Shopping', budget: '20000', emoji: 'icon:tag', color: '#FF6B00' },
  { title: 'Road Trip', budget: '12000', emoji: 'icon:transport', color: '#0D9488' },
];

const ACCENT_OPTIONS = ['#3A86FF', '#FF6B00', '#0D9488', '#EC4899', '#8B5CF6'];

export const TripsPanel: React.FC<TripsPanelProps> = ({
  showForm,
  onSetShowForm,
}) => {
  const {
    trips,
    categories,
    addTrip,
    updateTrip,
    addTripItem,
    deleteTripItem,
    deleteTrip,
    showToast,
  } = useVaulto();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [accentColor, setAccentColor] = useState('#3A86FF');
  const [emoji, setEmoji] = useState('icon:transport');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [itemTitle, setItemTitle] = useState('');
  const [itemAmount, setItemAmount] = useState('');
  const [itemCategory, setItemCategory] = useState('Food');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setBudget('');
    setStartDate('');
    setEndDate('');
    setAccentColor('#3A86FF');
    setEmoji('icon:transport');
    setNote('');
    onSetShowForm(false);
  };

  const openEdit = (trip: TripBudget) => {
    setEditingId(trip.id);
    setTitle(trip.title);
    setBudget(String(trip.budget));
    setStartDate(trip.startDate);
    setEndDate(trip.endDate);
    setAccentColor(trip.accentColor);
    setEmoji(trip.emoji);
    setNote(trip.note);
    onSetShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const budgetNum = Number(budget);
    if (!title.trim() || !(budgetNum > 0)) {
      showToast('Enter a trip name and positive budget', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        budget: budgetNum,
        startDate,
        endDate,
        emoji,
        accentColor,
        note: note.trim(),
      };
      if (editingId) {
        await updateTrip(editingId, payload);
      } else {
        await addTrip(payload);
      }
      resetForm();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save trip.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = async (e: React.FormEvent, trip: TripBudget) => {
    e.preventDefault();
    const amt = Number(itemAmount);
    if (!itemTitle.trim() || !(amt > 0)) {
      showToast('Enter an item name and amount', 'warning');
      return;
    }
    setBusyId(trip.id);
    try {
      await addTripItem(trip, {
        title: itemTitle.trim(),
        amount: amt,
        categoryName: itemCategory,
      });
      setItemTitle('');
      setItemAmount('');
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not add item.'), 'warning');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 animate-rise-in">
      {showForm && (
        <form
          onSubmit={handleSaveTrip}
          className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text-primary">
              {editingId ? 'Edit Trip / Event' : 'New Trip or Event Budget'}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close trip form"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
            >
              <X size={15} />
            </button>
          </div>

          {!editingId && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {TRIP_STARTERS.map((s) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => {
                    setTitle(s.title);
                    setBudget(s.budget);
                    setEmoji(s.emoji);
                    setAccentColor(s.color);
                  }}
                  className="glass-panel-subtle h-7 shrink-0 rounded-lg px-2.5 text-[11px] font-semibold text-text-secondary hover:bg-surface-variant hover:text-text-primary"
                >
                  {s.title}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Trip / Event Name
              </span>
              <input
                type="text"
                maxLength={40}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Goa Trip 2026"
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Total Budget (₹)
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={budget}
                onChange={(e) => setBudget(sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 9 }))}
                placeholder="25000"
                className="glass-input h-10 rounded-xl px-3.5 text-sm tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Start Date (optional)
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                End Date (optional)
              </span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-text-secondary">Color</span>
              {ACCENT_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentColor(hex)}
                  aria-label={`Select accent color ${hex}`}
                  className={`h-6 w-6 rounded-full transition-transform ${
                    accentColor === hex ? 'scale-110 ring-2 ring-text-primary/40' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <input
              type="text"
              maxLength={100}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Short note (optional)"
              className="glass-input h-9 min-w-0 flex-1 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-saffron sm:max-w-[260px]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <LiquidButton type="submit" variant="primary" disabled={saving} className="h-10 rounded-xl px-4 text-xs">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              <span>{editingId ? 'Save Changes' : 'Create Trip'}</span>
            </LiquidButton>
          </div>
        </form>
      )}

      {trips.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-[24px] px-6 py-12 text-center">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-family-blue/12 text-family-blue"
            aria-hidden="true"
          >
            <Plane size={22} />
          </span>
          <p className="mt-3 text-sm font-bold text-text-primary">
            No trip or event budgets yet
          </p>
          <p className="mt-1 max-w-xs text-xs text-text-secondary">
            Track vacations, weddings, or festival spending separately from your monthly budget.
          </p>
          <button
            type="button"
            onClick={() => onSetShowForm(true)}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-family-blue px-4 text-xs font-bold text-white hover:bg-[#2d74e6]"
          >
            <Plus size={14} />
            <span>Create Trip Budget</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {trips.map((trip) => {
            const summary = computeTripSummary(trip);
            const isExpanded = activeTripId === trip.id;
            const isBusy = busyId === trip.id;
            return (
              <div
                key={trip.id}
                className="glass-panel flex flex-col gap-3 rounded-[22px] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryIconBox
                      iconKey={trip.emoji}
                      name={trip.title}
                      size="md"
                      colorHex={trip.accentColor}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-text-primary">
                        {trip.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-text-secondary">
                        {(trip.startDate || trip.endDate) && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar size={11} />
                            {trip.startDate || 'TBD'}
                            {trip.endDate ? ` → ${trip.endDate}` : ''}
                          </span>
                        )}
                        <span className="tabular-nums">
                          {summary.itemCount}/{MAX_TRIP_ITEMS} items · {formatRupees(summary.dailyBurn)}/day
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {confirmDeleteId === trip.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-surface-variant px-2 py-1 text-[11px] font-semibold text-text-secondary"
                        >
                          No
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteTrip(trip.id).catch((err) =>
                              showToast(formatFirestoreActionError(err, 'Could not delete trip.'), 'warning')
                            );
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-danger px-2 py-1 text-[11px] font-bold text-white"
                        >
                          Del
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(trip)}
                          aria-label={`Edit ${trip.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/70 hover:bg-saffron-container hover:text-saffron-dark"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(trip.id)}
                          aria-label={`Delete ${trip.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/70 hover:bg-danger-bg hover:text-danger"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between text-xs tabular-nums">
                    <span className="privacy-amt font-bold text-text-primary">
                      {formatRupees(summary.spent)} spent
                    </span>
                    <span
                      className={`privacy-amt font-semibold ${
                        summary.isOverBudget ? 'text-danger' : 'text-text-secondary'
                      }`}
                    >
                      {summary.isOverBudget
                        ? `${formatRupees(Math.abs(summary.remaining))} over`
                        : `${formatRupees(summary.remaining)} left of ${formatRupees(trip.budget)}`}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-divider">
                    <div
                      className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                        summary.isOverBudget ? 'bar-fill-over' : ''
                      }`}
                      style={{
                        width: `${summary.pctUsed}%`,
                        backgroundColor: summary.isOverBudget ? '#DC2626' : trip.accentColor,
                      }}
                    />
                  </div>
                </div>

                {trip.note && (
                  <p className="text-xs text-text-secondary">{trip.note}</p>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTripId(isExpanded ? null : trip.id)}
                  className="glass-panel-subtle flex h-8 items-center justify-center rounded-xl text-xs font-bold text-text-primary hover:bg-surface-variant"
                >
                  {isExpanded ? 'Hide items' : `Manage items (${trip.items.length})`}
                </button>

                <SmoothAccordion open={isExpanded}>
                  <div className="flex flex-col gap-2.5 border-t border-divider/60 pt-3">
                    <form
                      onSubmit={(e) => void handleAddItem(e, trip)}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px_110px_auto]"
                    >
                      <input
                        type="text"
                        maxLength={40}
                        value={itemTitle}
                        onChange={(e) => setItemTitle(e.target.value)}
                        placeholder="Hotel, train, food..."
                        className="glass-input h-9 rounded-xl px-3 text-xs text-text-primary outline-none focus:border-saffron"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={itemAmount}
                        onChange={(e) => setItemAmount(sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 8 }))}
                        placeholder="Amount"
                        className="glass-input h-9 rounded-xl px-3 text-xs tabular-nums text-text-primary outline-none focus:border-saffron"
                      />
                      <select
                        value={itemCategory}
                        onChange={(e) => setItemCategory(e.target.value)}
                        aria-label="Trip item category"
                        className="glass-input h-9 rounded-xl px-2.5 text-xs text-text-primary outline-none focus:border-saffron"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={isBusy || trip.items.length >= MAX_TRIP_ITEMS}
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-[#141527] px-3 text-xs font-bold text-white hover:bg-saffron disabled:opacity-50 dark:bg-saffron dark:hover:bg-saffron-dark"
                      >
                        {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                        <span>Add</span>
                      </button>
                    </form>

                    {trip.items.length === 0 ? (
                      <p className="text-center text-xs text-text-secondary py-2">
                        No trip expenses logged yet.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {trip.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-surface-variant/60 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-text-primary">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-text-secondary">
                                {item.categoryName}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="privacy-amt font-bold tabular-nums text-text-primary">
                                {formatRupees(item.amount)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void deleteTripItem(trip, item.id).catch((err) =>
                                    showToast(formatFirestoreActionError(err, 'Could not remove item.'), 'warning')
                                  )
                                }
                                aria-label={`Remove ${item.title}`}
                                className="flex h-6 w-6 items-center justify-center rounded-lg text-text-secondary/65 hover:bg-danger-bg hover:text-danger"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </SmoothAccordion>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
