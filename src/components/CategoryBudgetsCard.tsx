import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useVaulto } from '../context/VaultoContext';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatRupees, sanitizeNumericInput } from '../utils/formatters';
import { CategoryIconBox } from './CategoryIcon';

interface CategoryBudgetsCardProps {
  compact?: boolean;
}

export const CategoryBudgetsCard: React.FC<CategoryBudgetsCardProps> = ({
  compact = false,
}) => {
  const {
    categories,
    expenses,
    categoryBudgets,
    setCategoryBudget,
    deleteCategoryBudget,
    showToast,
  } = useVaulto();

  const [selectedCat, setSelectedCat] = useState(
    categories[0]?.name ?? 'Food'
  );
  const [limitInput, setLimitInput] = useState('');
  const [saving, setSaving] = useState(false);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.categoryName, (map.get(e.categoryName) ?? 0) + e.amount);
    }
    return map;
  }, [expenses]);

  const rows = useMemo(() => {
    return categoryBudgets.map((cb) => {
      const spent = spentByCategory.get(cb.categoryName) ?? 0;
      const pct = cb.limit > 0 ? (spent / cb.limit) * 100 : 0;
      const catMeta = categories.find((c) => c.name === cb.categoryName);
      return {
        ...cb,
        spent,
        pct,
        iconKey: catMeta?.emoji,
        colorHex: catMeta?.colorHex,
        isOver: pct > 100,
        isNear: pct >= 80 && pct <= 100,
      };
    });
  }, [categoryBudgets, spentByCategory, categories]);

  const alertRows = rows.filter((r) => r.isOver || r.isNear);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(limitInput);
    if (!selectedCat || !n || n <= 0 || saving) return;
    setSaving(true);
    try {
      await setCategoryBudget(selectedCat, n);
      setLimitInput('');
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save category cap.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  if (compact && rows.length === 0) {
    return null;
  }

  return (
    <section className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-text-primary">
            Category Budgets
          </h2>
          <p className="text-xs text-text-secondary">
            Monthly spending caps with automatic near-limit alerts
          </p>
        </div>
        {alertRows.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-danger-bg px-2.5 py-1 text-[11px] font-bold text-danger">
            <AlertTriangle size={12} aria-hidden="true" />
            <span>
              {alertRows.length} {alertRows.length === 1 ? 'alert' : 'alerts'}
            </span>
          </span>
        )}
      </div>

      {!compact && (
        <form onSubmit={handleSave} className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
            aria-label="Category"
            className="glass-input h-10 flex-1 min-w-[130px] rounded-xl px-3 text-sm font-medium text-text-primary outline-none"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            inputMode="decimal"
            value={limitInput}
            onChange={(e) =>
              setLimitInput(
                sanitizeNumericInput(e.target.value, {
                  allowDecimal: true,
                  maxDigits: 8,
                })
              )
            }
            placeholder="Cap (₹)"
            aria-label="Category monthly cap"
            className="glass-input h-10 w-28 rounded-xl px-3 text-sm font-bold tabular-nums text-text-primary outline-none focus:border-saffron"
          />
          <button
            type="submit"
            disabled={!Number(limitInput) || saving}
            className="inline-flex h-10 items-center gap-1 rounded-xl bg-saffron px-4 text-xs font-bold text-white transition-colors hover:bg-saffron-dark disabled:opacity-50"
          >
            <Plus size={14} />
            <span>Set</span>
          </button>
        </form>
      )}

      {rows.length === 0 ? (
        <p className="text-xs text-text-secondary">
          No category caps set yet. Pick a category above to cap spending (e.g. Dining ₹4,000/mo).
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => {
            const barColor = r.isOver
              ? '#D32F2F'
              : r.isNear
                ? '#FF6B00'
                : '#1B8A4E';
            return (
              <div key={r.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CategoryIconBox
                      iconKey={r.iconKey}
                      name={r.categoryName}
                      size="sm"
                      colorHex={r.colorHex}
                    />
                    <span className="truncate text-sm font-semibold text-text-primary">
                      {r.categoryName}
                    </span>
                    {r.isOver && (
                      <span className="shrink-0 rounded-full bg-danger-bg px-2 py-0.5 text-[10px] font-bold text-danger">
                        Over cap
                      </span>
                    )}
                    {r.isNear && (
                      <span className="shrink-0 rounded-full bg-saffron-container px-2 py-0.5 text-[10px] font-bold text-saffron-dark dark:text-saffron-light">
                        {Math.round(r.pct)}% used
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs font-bold tabular-nums text-text-primary">
                      {formatRupees(r.spent)}{' '}
                      <span className="font-medium text-text-secondary">
                        / {formatRupees(r.limit)}
                      </span>
                    </span>
                    {!compact && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteCategoryBudget(r.id).catch((err) =>
                            showToast(
                              formatFirestoreActionError(err, 'Could not remove category cap.'),
                              'warning'
                            )
                          )
                        }
                        aria-label={`Remove ${r.categoryName} cap`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary/60 hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-divider">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${Math.min(r.pct, 100)}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
