import React, { useMemo, useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { ParsedImportRow } from '../domain/csvImport';
import { Category } from '../types/models';
import { formatRupees } from '../utils/formatters';

interface CsvImportPreviewModalProps {
  fileName: string;
  initialRows: ParsedImportRow[];
  categories: Category[];
  importing: boolean;
  onCancel: () => void;
  onConfirm: (selectedRows: ParsedImportRow[]) => Promise<void>;
}

export const CsvImportPreviewModal: React.FC<CsvImportPreviewModalProps> = ({
  fileName,
  initialRows,
  categories,
  importing,
  onCancel,
  onConfirm,
}) => {
  const [rows, setRows] = useState<ParsedImportRow[]>(initialRows);
  const [hideDuplicates, setHideDuplicates] = useState(false);

  const duplicateCount = useMemo(
    () => rows.filter((r) => r.isDuplicate).length,
    [rows]
  );

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected),
    [rows]
  );

  const selectedTotal = useMemo(
    () => selectedRows.reduce((sum, r) => sum + r.amount, 0),
    [selectedRows]
  );

  const visibleRows = useMemo(
    () => (hideDuplicates ? rows.filter((r) => !r.isDuplicate) : rows),
    [rows, hideDuplicates]
  );

  const toggleRow = (id: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, selected: !r.selected } : r))
    );
  };

  const updateCategory = (id: string, categoryName: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, categoryName, guessedCategory: false } : r
      )
    );
  };

  const selectAllNew = () => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: !r.isDuplicate })));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Review CSV import"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 backdrop-blur-xs sm:items-center sm:p-5"
    >
      <div className="animate-modal-in glass-panel flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/60">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-divider px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-extrabold text-text-primary">
              Review Statement Import
            </h2>
            <p className="truncate text-xs text-text-secondary">
              {fileName} · {rows.length} expenses found
              {duplicateCount > 0 ? ` · ${duplicateCount} likely duplicates skipped` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={onCancel}
            aria-label="Close import preview"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
          >
            <X size={16} />
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider/60 bg-surface-variant/35 px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={selectAllNew}
              className="rounded-lg bg-card-bg px-2.5 py-1 font-semibold text-text-primary ring-1 ring-divider hover:bg-surface-variant"
            >
              Select all new
            </button>
            {duplicateCount > 0 && (
              <label className="flex cursor-pointer items-center gap-1.5 font-medium text-text-secondary">
                <input
                  type="checkbox"
                  checked={hideDuplicates}
                  onChange={(e) => setHideDuplicates(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#FF6B00]"
                />
                <span>Hide duplicates ({duplicateCount})</span>
              </label>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary">
            <Sparkles size={11} className="text-saffron" />
            <span>Auto-categorized</span>
          </span>
        </div>

        {/* Scrollable Rows */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {visibleRows.length === 0 ? (
            <p className="py-10 text-center text-xs text-text-secondary">
              All rows are duplicates of existing expenses.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {visibleRows.map((row) => (
                <div
                  key={row.id}
                  className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 transition-colors ${
                    row.selected
                      ? 'border-saffron/30 bg-card-bg/85'
                      : 'border-divider/70 bg-surface-variant/40 opacity-75'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={row.selected}
                      onChange={() => toggleRow(row.id)}
                      aria-label={`Include ${row.note || row.categoryName}`}
                      className="mt-1 h-4 w-4 shrink-0 accent-[#FF6B00]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-xs font-bold text-text-primary">
                          {row.note || row.categoryName}
                        </p>
                        {row.isDuplicate && (
                          <span className="rounded-md bg-saffron-container px-1.5 py-0.5 text-[9px] font-bold text-saffron-dark dark:text-saffron-light">
                            Duplicate
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-text-secondary tabular-nums">
                        {row.dateStr} · {row.paymentMethod}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      value={row.categoryName}
                      onChange={(e) => updateCategory(row.id, e.target.value)}
                      aria-label={`Category for ${row.note || row.dateStr}`}
                      className="glass-input h-8 rounded-lg px-2 text-[11px] font-semibold text-text-primary outline-none focus:border-saffron"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <span className="privacy-amt min-w-[68px] text-right text-xs font-extrabold tabular-nums text-text-primary">
                      {formatRupees(row.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider px-5 py-3.5">
          <div className="text-xs">
            <span className="font-bold text-text-primary tabular-nums">
              {selectedRows.length} selected
            </span>
            <span className="text-text-secondary tabular-nums">
              {' '}
              · {formatRupees(selectedTotal)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={importing}
              onClick={onCancel}
              className="h-9 cursor-pointer rounded-xl bg-surface-variant px-3.5 text-xs font-semibold text-text-secondary hover:text-text-primary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={importing || selectedRows.length === 0}
              onClick={() => void onConfirm(selectedRows)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-family-blue px-4 text-xs font-bold text-white hover:bg-[#2d74e6] disabled:opacity-50"
            >
              {importing ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Check size={13} />
              )}
              <span>Import {selectedRows.length}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
