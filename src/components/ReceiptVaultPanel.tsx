import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  FileText,
  Loader2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { LiquidButton } from './LiquidButton';
import { useVaulto } from '../context/VaultoContext';
import { getWarrantyStatus } from '../domain/warranty';
import { WarrantyItem } from '../types/models';
import { formatFirestoreActionError } from '../utils/firestoreSanitizers';
import { formatRupees, generateId, sanitizeNumericInput } from '../utils/formatters';
import {
  compressReceiptImage,
  getReceiptPhotoLocal,
  saveReceiptPhotoLocal,
} from '../utils/receiptStorage';

interface ReceiptVaultPanelProps {
  showForm: boolean;
  onSetShowForm: (open: boolean) => void;
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const ReceiptVaultPanel: React.FC<ReceiptVaultPanelProps> = ({
  showForm,
  onSetShowForm,
}) => {
  const { firebaseUser, receipts, categories, addReceipt, deleteReceipt, showToast } =
    useVaulto();
  const uid = firebaseUser?.uid ?? '';

  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(todayStr);
  const [warrantyMonths, setWarrantyMonths] = useState('12');
  const [categoryName, setCategoryName] = useState('Shopping');
  const [note, setNote] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [viewingPhoto, setViewingPhoto] = useState<{ title: string; url: string } | null>(
    null
  );
  const fileRef = useRef<HTMLInputElement | null>(null);

  const summary = useMemo(() => {
    const now = new Date();
    let active = 0;
    let expiring = 0;
    for (const r of receipts) {
      const st = getWarrantyStatus(r, now);
      if (st.state === 'active') active += 1;
      else if (st.state === 'expiring') expiring += 1;
    }
    return { active, expiring };
  }, [receipts]);

  const resetForm = () => {
    setTitle('');
    setMerchant('');
    setAmount('');
    setPurchaseDate(todayStr());
    setWarrantyMonths('12');
    setCategoryName('Shopping');
    setNote('');
    setPhotoPreview(null);
    if (fileRef.current) fileRef.current.value = '';
    onSetShowForm(false);
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressReceiptImage(file);
      setPhotoPreview(dataUrl);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load photo.',
        'warning'
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!title.trim() || !(amt > 0) || !purchaseDate) {
      showToast('Enter an item title, purchase date, and amount', 'warning');
      return;
    }
    setSaving(true);
    try {
      const id = generateId();
      let storedLocal = false;
      if (photoPreview && uid) {
        storedLocal = await saveReceiptPhotoLocal(uid, id, photoPreview);
        if (!storedLocal) {
          showToast(
            'Browser blocked local photo storage; saving warranty metadata only.',
            'info'
          );
        }
      }
      await addReceipt({
        id,
        title: title.trim(),
        merchant: merchant.trim(),
        amount: amt,
        purchaseDate,
        warrantyMonths: Math.min(Math.max(Number(warrantyMonths) || 0, 0), 120),
        categoryName,
        note: note.trim(),
        hasLocalPhoto: storedLocal,
      });
      resetForm();
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Could not save receipt.'), 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleViewPhoto = async (item: WarrantyItem) => {
    if (!uid) return;
    const dataUrl = await getReceiptPhotoLocal(uid, item.id);
    if (!dataUrl) {
      showToast(
        'Receipt photo is not stored on this device/browser.',
        'info'
      );
      return;
    }
    setViewingPhoto({ title: item.title, url: dataUrl });
  };

  return (
    <div className="flex flex-col gap-4 animate-rise-in">
      {/* Compact privacy/sync note & counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="glass-panel rounded-2xl p-3.5">
          <p className="text-[11px] font-semibold text-text-secondary">Saved</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-text-primary">
            {receipts.length}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-3.5">
          <p className="text-[11px] font-semibold text-text-secondary">Active</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-deep-green">
            {summary.active}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-3.5">
          <p className="text-[11px] font-semibold text-text-secondary">Expiring</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-saffron-dark dark:text-saffron-light">
            {summary.expiring}
          </p>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-text-primary">
                Add Receipt &amp; Warranty
              </h2>
              <p className="text-[11px] text-text-secondary">
                Warranty details sync across devices. Attached photos stay private on this device.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              aria-label="Close receipt form"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Product / Item Name
              </span>
              <input
                type="text"
                maxLength={40}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sony Headphones"
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Store / Merchant
              </span>
              <input
                type="text"
                maxLength={40}
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder="e.g. Amazon / Croma"
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Purchase Amount (₹)
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(sanitizeNumericInput(e.target.value, { allowDecimal: true, maxDigits: 9 }))}
                placeholder="14999"
                className="glass-input h-10 rounded-xl px-3.5 text-sm tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Purchase Date
              </span>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="glass-input h-10 rounded-xl px-3.5 text-sm text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Warranty (months, 0 = none)
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(sanitizeNumericInput(e.target.value, { maxDigits: 3 }))}
                placeholder="12"
                className="glass-input h-10 rounded-xl px-3.5 text-sm tabular-nums text-text-primary outline-none focus:border-saffron"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-text-secondary">
                Category
              </span>
              <select
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="glass-input h-10 rounded-xl px-3 text-sm text-text-primary outline-none focus:border-saffron"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <input
            type="text"
            maxLength={100}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Serial number, invoice ID, or note (optional)"
            className="glass-input h-10 rounded-xl px-3.5 text-xs text-text-primary outline-none focus:border-saffron"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickPhoto(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="glass-panel-subtle inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-text-primary hover:bg-surface-variant"
              >
                <Camera size={14} />
                <span>{photoPreview ? 'Change Photo' : 'Attach Bill Photo'}</span>
              </button>
              {photoPreview && (
                <div className="flex items-center gap-1.5">
                  <img
                    src={photoPreview}
                    alt="Receipt preview"
                    className="h-9 w-9 rounded-lg object-cover border border-divider"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreview(null);
                      if (fileRef.current) fileRef.current.value = '';
                    }}
                    aria-label="Remove attached photo"
                    className="flex h-6 w-6 items-center justify-center rounded-lg text-text-secondary hover:bg-danger-bg hover:text-danger"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>

            <LiquidButton type="submit" variant="primary" disabled={saving} className="h-10 rounded-xl px-4 text-xs">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              <span>Save Receipt</span>
            </LiquidButton>
          </div>
        </form>
      )}

      {viewingPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Receipt for ${viewingPhoto.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setViewingPhoto(null)}
        >
          <div
            className="glass-panel flex max-h-[85vh] w-full max-w-lg flex-col gap-3 rounded-[24px] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="truncate text-sm font-bold text-text-primary">
                {viewingPhoto.title}
              </p>
              <button
                type="button"
                onClick={() => setViewingPhoto(null)}
                aria-label="Close receipt preview"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary hover:bg-surface-variant"
              >
                <X size={15} />
              </button>
            </div>
            <img
              src={viewingPhoto.url}
              alt={viewingPhoto.title}
              className="max-h-[70vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}

      {receipts.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center rounded-[24px] px-6 py-12 text-center">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-container text-saffron"
            aria-hidden="true"
          >
            <FileText size={22} />
          </span>
          <p className="mt-3 text-sm font-bold text-text-primary">
            No receipts or warranties saved
          </p>
          <p className="mt-1 max-w-xs text-xs text-text-secondary">
            Store invoice details, track warranty expiry dates, and attach bill photos privately on this device.
          </p>
          <button
            type="button"
            onClick={() => onSetShowForm(true)}
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-saffron px-4 text-xs font-bold text-white hover:bg-saffron-dark"
          >
            <Plus size={14} />
            <span>Add Receipt</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {receipts.map((item) => {
            const st = getWarrantyStatus(item);
            const statusClass =
              st.state === 'expired'
                ? 'text-danger'
                : st.state === 'expiring'
                ? 'text-saffron-dark dark:text-saffron-light'
                : st.state === 'active'
                ? 'text-deep-green'
                : 'text-text-secondary';
            return (
              <div
                key={item.id}
                className="glass-panel flex flex-col gap-2.5 rounded-[22px] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        st.state === 'expired'
                          ? 'bg-danger-bg text-danger'
                          : st.state === 'expiring'
                          ? 'bg-saffron-container text-saffron-dark dark:text-saffron-light'
                          : 'bg-deep-green/12 text-deep-green'
                      }`}
                    >
                      {st.state === 'expired' || st.state === 'expiring' ? (
                        <ShieldAlert size={17} />
                      ) : (
                        <ShieldCheck size={17} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-text-primary">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        {item.merchant ? `${item.merchant} · ` : ''}
                        Bought {item.purchaseDate} · {item.categoryName}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.hasLocalPhoto && (
                      <button
                        type="button"
                        onClick={() => void handleViewPhoto(item)}
                        aria-label={`View photo for ${item.title}`}
                        className="inline-flex h-8 items-center gap-1 rounded-xl bg-family-blue/12 px-2.5 text-[11px] font-bold text-family-blue hover:bg-family-blue/20"
                      >
                        <Eye size={13} />
                        <span>Bill</span>
                      </button>
                    )}
                    {confirmDeleteId === item.id ? (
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
                            void deleteReceipt(item.id).catch((err) =>
                              showToast(formatFirestoreActionError(err, 'Could not delete receipt.'), 'warning')
                            );
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-danger px-2 py-1 text-[11px] font-bold text-white"
                        >
                          Del
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-text-secondary/70 hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="privacy-amt font-extrabold text-text-primary">
                    {formatRupees(item.amount)}
                  </span>
                  <span className={`font-bold ${statusClass}`}>
                    {st.label}
                    {st.expiryDate ? ` · ends ${st.expiryDate}` : ''}
                  </span>
                </div>

                {item.note && (
                  <p className="text-xs text-text-secondary">{item.note}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
