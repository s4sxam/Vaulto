import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { PaymentMethod } from '../types/models';
import { PAYMENT_METHODS } from '../utils/constants';
import { formatDate, formatRupees } from '../utils/formatters';
import { CategoryIconBox } from './CategoryIcon';

interface ExpenseRowProps {
  iconKey?: string;
  category: string;
  note: string;
  amount: number;
  date: number;
  memberName: string;
  showMember: boolean;
  paymentMethod?: PaymentMethod;
  canEdit?: boolean;
  onEdit?: () => void;
  onDelete: () => void;
}

export const ExpenseRow: React.FC<ExpenseRowProps> = ({
  iconKey,
  category,
  note,
  amount,
  date,
  memberName,
  showMember,
  paymentMethod,
  canEdit = true,
  onEdit,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const methodMeta = paymentMethod
    ? PAYMENT_METHODS.find((m) => m.id === paymentMethod)
    : undefined;

  return (
    <div
      className="glass-panel card-lift group flex items-center gap-3.5 rounded-2xl p-3.5"
      onClick={() => {
        if (confirmDelete) setConfirmDelete(false);
      }}
      onContextMenu={(e) => {
        if (!canEdit) return;
        e.preventDefault();
        setConfirmDelete((prev) => !prev);
      }}
    >
      <CategoryIconBox iconKey={iconKey} name={category} size="lg" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-semibold text-text-primary">
            {category}
          </p>
          {methodMeta && (
            <span
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none"
              style={{
                backgroundColor: `${methodMeta.color}18`,
                color: methodMeta.color,
              }}
            >
              {methodMeta.label}
            </span>
          )}
        </div>
        {note && (
          <p className="mt-0.5 truncate text-xs text-text-secondary">{note}</p>
        )}
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-text-secondary/80 tabular-nums">
          {showMember && (
            <>
              <span className="font-medium text-family-blue">{memberName}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{formatDate(date)}</span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {!confirmDelete ? (
          <>
            <span className="privacy-amt mr-0.5 text-sm font-bold tabular-nums text-danger whitespace-nowrap">
              −{formatRupees(amount)}
            </span>
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                aria-label={`Edit ${category} expense`}
                title="Edit expense"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/50 transition-all hover:bg-saffron-container hover:text-saffron-dark focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-saffron sm:opacity-55 sm:group-hover:opacity-100"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmDelete(true);
                }}
                aria-label={`Remove ${category} expense`}
                title="Delete expense"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/50 transition-all hover:bg-danger-bg hover:text-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-danger sm:opacity-55 sm:group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDelete(false);
              }}
              className="rounded-lg bg-surface-variant px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              aria-label="Delete expense"
              className="flex items-center gap-1 rounded-lg bg-danger px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#b71c1c] whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
