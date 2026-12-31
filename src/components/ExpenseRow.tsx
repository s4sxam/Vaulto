import React, { useRef, useState } from 'react';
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

const SWIPE_SNAP = 68;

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
  const [removing, setRemoving] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const startOffsetRef = useRef<number>(0);

  const methodMeta = paymentMethod
    ? PAYMENT_METHODS.find((m) => m.id === paymentMethod)
    : undefined;

  const triggerDelete = () => {
    if (removing) return;
    setRemoving(true);
    window.setTimeout(() => {
      onDelete();
    }, 240);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!canEdit || removing) return;
    startXRef.current = e.touches[0].clientX;
    startOffsetRef.current = offsetX;
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!canEdit || startXRef.current === null) return;
    const raw = startOffsetRef.current + (e.touches[0].clientX - startXRef.current);
    const maxRight = onEdit ? SWIPE_SNAP + 18 : 0;
    const maxLeft = -(SWIPE_SNAP + 22);
    // Rubber-band resistance beyond bounds
    if (raw > maxRight) {
      setOffsetX(maxRight + (raw - maxRight) * 0.25);
    } else if (raw < maxLeft) {
      setOffsetX(maxLeft + (raw - maxLeft) * 0.25);
    } else {
      setOffsetX(raw);
    }
  };

  const handleTouchEnd = () => {
    if (startXRef.current === null) return;
    startXRef.current = null;
    setDragging(false);
    if (offsetX < -38) {
      setOffsetX(-SWIPE_SNAP);
    } else if (offsetX > 38 && onEdit) {
      setOffsetX(SWIPE_SNAP);
    } else {
      setOffsetX(0);
    }
  };

  return (
    <div
      className={`accordion-grid ${removing ? '' : 'is-open'} transition-[grid-template-rows,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]`}
    >
      <div className="accordion-inner">
        <div className="relative overflow-hidden rounded-2xl">
          {/* Revealed swipe actions (only mounted visually behind card when editing is allowed) */}
          {canEdit && offsetX !== 0 && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-between px-1"
            >
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setOffsetX(0);
                  onEdit?.();
                }}
                className={`flex h-full w-16 items-center justify-center rounded-2xl bg-saffron text-white transition-opacity ${
                  offsetX > 0 ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <Pencil size={16} />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setOffsetX(0);
                  setConfirmDelete(true);
                }}
                className={`flex h-full w-16 items-center justify-center rounded-2xl bg-danger text-white transition-opacity ${
                  offsetX < 0 ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}

          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            style={{
              transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
            }}
            className={`glass-panel card-lift group relative z-10 flex items-center gap-3.5 rounded-2xl p-3.5 ${
              dragging
                ? '!transition-none'
                : 'transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
            onClick={() => {
              if (offsetX !== 0) {
                setOffsetX(0);
                return;
              }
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
                      className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary/50 hover:bg-saffron-container hover:text-saffron-dark focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-saffron sm:opacity-55 sm:group-hover:opacity-100"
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
                      className="tactile-press flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-text-secondary/50 hover:bg-danger-bg hover:text-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-danger sm:opacity-55 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              ) : (
                <div className="animate-modal-in flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete(false);
                    }}
                    className="tactile-press cursor-pointer rounded-lg bg-surface-variant px-2.5 py-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerDelete();
                    }}
                    aria-label="Delete expense"
                    className="tactile-press flex cursor-pointer items-center gap-1 rounded-lg bg-danger px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#b71c1c] whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
