import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  AtSign,
  Bell,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Eye,
  EyeOff,
  Lock,
  Loader2,
  LogOut,
  Moon,
  Pencil,
  Repeat,
  ShieldCheck,
  Smartphone,
  Sun,
  Tag,
  Trash2,
  Upload,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { AVATAR_PRESETS, AvatarBadge } from '../components/AvatarBadge';
import { CategoryBudgetsCard } from '../components/CategoryBudgetsCard';
import { CategoryIconBox } from '../components/CategoryIcon';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { TactileSwitch } from '../components/TactileSwitch';
import { ThemeSwitch } from '../components/ThemeSwitch';
import { useVaulto } from '../context/VaultoContext';
import { budgetRepository } from '../data/budgetRepository';
import { financeRepository } from '../data/financeRepository';
import { PaymentMethod, SpaceType } from '../types/models';
import { downloadJsonBackup } from '../utils/export';
import {
  formatFirestoreActionError,
  isValidUsername,
  MAX_TIMESTAMP_MS,
  MIN_TIMESTAMP_MS,
  normalizeUsernameInput,
  sanitizePhotoUrl,
} from '../utils/firestoreSanitizers';
import { formatRupees } from '../utils/formatters';
import { compressProfilePhoto } from '../utils/imageUpload';
import { countActionableReminders } from '../utils/reminderStatus';

interface ImportPreviewRow {
  dateMs: number;
  categoryName: string;
  note: string;
  amount: number;
  paymentMethod: PaymentMethod;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

const VALID_METHODS: PaymentMethod[] = ['UPI', 'CASH', 'CARD', 'BANK'];

function parseImportFile(text: string, isJson: boolean): ImportPreviewRow[] {
  const rows: ImportPreviewRow[] = [];
  if (isJson) {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const rawList = Array.isArray(parsed.expenses)
      ? parsed.expenses
      : Array.isArray(parsed.expensesCurrentMonth)
      ? parsed.expensesCurrentMonth
      : [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const amt = Number(obj.amount);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      const rawDate = Number(obj.date ?? obj.spentAt);
      const dateMs =
        Number.isFinite(rawDate) && rawDate >= MIN_TIMESTAMP_MS && rawDate <= MAX_TIMESTAMP_MS
          ? Math.round(rawDate)
          : Date.now();
      const rawMethod = String(obj.paymentMethod ?? 'UPI').toUpperCase() as PaymentMethod;
      rows.push({
        dateMs,
        categoryName: String(obj.categoryName ?? 'Other').trim() || 'Other',
        note: String(obj.note ?? '').trim().slice(0, 100),
        amount: Math.min(amt, 999_999),
        paymentMethod: VALID_METHODS.includes(rawMethod) ? rawMethod : 'UPI',
      });
    }
    return rows.slice(0, 100);
  }

  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return rows;
  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const dateIdx = header.findIndex((h) => h.includes('date'));
  const catIdx = header.findIndex((h) => h.includes('category'));
  const noteIdx = header.findIndex((h) => h.includes('note'));
  const methodIdx = header.findIndex((h) => h.includes('method'));
  const amtIdx = header.findIndex((h) => h.includes('amount'));
  if (amtIdx === -1) return rows;

  for (let i = 1; i < lines.length && rows.length < 100; i++) {
    const cols = parseCsvLine(lines[i]);
    const amt = Number((cols[amtIdx] ?? '').replace(/[₹,\s']/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const rawDateStr = dateIdx >= 0 ? cols[dateIdx]?.trim() : '';
    const parsedDate = rawDateStr ? Date.parse(rawDateStr) : NaN;
    const safeDateMs =
      !Number.isNaN(parsedDate) && parsedDate >= MIN_TIMESTAMP_MS && parsedDate <= MAX_TIMESTAMP_MS
        ? Math.round(parsedDate)
        : Date.now();
    const rawMethod =
      methodIdx >= 0 ? (cols[methodIdx] ?? '').trim().toUpperCase() : 'UPI';
    const cleanNote = noteIdx >= 0 ? (cols[noteIdx] ?? '').replace(/^'/, '').trim() : '';
    const cleanCat = catIdx >= 0 ? (cols[catIdx] ?? '').replace(/^'/, '').trim() : 'Other';
    rows.push({
      dateMs: safeDateMs,
      categoryName: cleanCat || 'Other',
      note: cleanNote.slice(0, 100),
      amount: Math.min(amt, 999_999),
      paymentMethod: VALID_METHODS.includes(rawMethod as PaymentMethod)
        ? (rawMethod as PaymentMethod)
        : 'UPI',
    });
  }
  return rows;
}

interface SettingsScreenProps {
  onBack: () => void;
  onOpenFamilySetup: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onBack,
  onOpenFamilySetup,
}) => {
  const {
    firebaseUser,
    profile,
    family,
    isFamilyAdmin,
    memberPublicProfiles,
    reminders,
    plans,
    incomes,
    expenses,
    categories,
    categoryBudgets,
    splits,
    activeSpace,
    month,
    year,
    darkMode,
    toggleDarkMode,
    privacyMode,
    togglePrivacyMode,
    rolloverEnabled,
    toggleRollover,
    personalBudget,
    setPersonalBudget,
    updateFamilyBudget,
    renameFamily,
    leaveFamily,
    checkUsernameAvailable,
    saveProfileSetup,
    updateEmoji,
    deleteCustomCategory,
    addExpense,
    showToast,
    signOut,
  } = useVaulto();

  const [personalInput, setPersonalInput] = useState('');
  const [familyInput, setFamilyInput] = useState('');
  const [familyNameInput, setFamilyNameInput] = useState(family?.name ?? '');
  const [editingFamilyName, setEditingFamilyName] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileNameInput, setProfileNameInput] = useState(profile?.name ?? '');
  const [profileUsernameInput, setProfileUsernameInput] = useState(
    profile?.username ?? ''
  );
  const [profilePhotoInput, setProfilePhotoInput] = useState(
    profile?.photoUrl ?? ''
  );
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'invalid' | 'available' | 'taken'
  >('idle');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [copiedUserId, setCopiedUserId] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [importRows, setImportRows] = useState<ImportPreviewRow[] | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const customCategories = useMemo(
    () => categories.filter((c) => !c.isDefault),
    [categories]
  );
  const [notifState, setNotifState] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const googlePhoto = sanitizePhotoUrl(firebaseUser?.photoURL || '');

  const adminSet = useMemo(() => {
    if (!family) return new Set<string>();
    return new Set(family.admins.length > 0 ? family.admins : [family.createdBy]);
  }, [family]);

  const isSoleAdminWithOthers = Boolean(
    family &&
      firebaseUser?.uid &&
      isFamilyAdmin &&
      adminSet.size <= 1 &&
      family.members.length > 1
  );

  useEffect(() => {
    if (!editingProfile) {
      setProfileNameInput(profile?.name ?? '');
      setProfileUsernameInput(profile?.username ?? '');
      setProfilePhotoInput(profile?.photoUrl ?? '');
    }
  }, [editingProfile, profile?.name, profile?.username, profile?.photoUrl]);

  useEffect(() => {
    if (!editingProfile) return;
    const clean = normalizeUsernameInput(profileUsernameInput);
    if (!clean) {
      setUsernameStatus('idle');
      return;
    }
    if (!isValidUsername(clean)) {
      setUsernameStatus('invalid');
      return;
    }
    if (clean === profile?.username) {
      setUsernameStatus('available');
      return;
    }
    let cancelled = false;
    setCheckingUsername(true);
    const timer = window.setTimeout(() => {
      void checkUsernameAvailable(clean)
        .then((res) => {
          if (cancelled) return;
          if (!res.valid) {
            setUsernameStatus('invalid');
          } else {
            setUsernameStatus(res.available ? 'available' : 'taken');
          }
        })
        .catch(() => {
          if (!cancelled) setUsernameStatus('idle');
        })
        .finally(() => {
          if (!cancelled) setCheckingUsername(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [editingProfile, profileUsernameInput, profile?.username, checkUsernameAvailable]);

  useEffect(() => {
    if (personalBudget > 0 && personalInput === '') {
      setPersonalInput(String(Math.round(personalBudget)));
    }
  }, [personalBudget, personalInput]);

  useEffect(() => {
    const current = family?.monthlyBudget ?? 0;
    if (current > 0 && familyInput === '') {
      setFamilyInput(String(Math.round(current)));
    }
  }, [family?.monthlyBudget, familyInput]);

  useEffect(() => {
    if (family?.name) {
      setFamilyNameInput(family.name);
    }
  }, [family?.name]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!copiedUserId) return;
    const t = window.setTimeout(() => setCopiedUserId(false), 2000);
    return () => window.clearTimeout(t);
  }, [copiedUserId]);

  const handleCopyId = async () => {
    if (!family) return;
    try {
      await navigator.clipboard.writeText(family.id);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyUserId = async () => {
    if (!profile?.uid) return;
    try {
      await navigator.clipboard.writeText(profile.uid);
      setCopiedUserId(true);
      showToast('User ID copied');
    } catch {
      setCopiedUserId(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setProfileError('');
    try {
      const compressed = await compressProfilePhoto(file);
      if (editingProfile) {
        setProfilePhotoInput(compressed);
      } else if (profile?.username) {
        await saveProfileSetup({
          name: profile.name,
          username: profile.username,
          emoji: profile.emoji,
          photoUrl: compressed,
        });
        showToast('Profile photo updated');
      } else {
        setProfilePhotoInput(compressed);
        setEditingProfile(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load photo.';
      setProfileError(msg);
      showToast(msg, 'warning');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const trimmedName = profileNameInput.trim();
    const cleanUsername = normalizeUsernameInput(profileUsernameInput);
    if (!trimmedName) {
      setProfileError('Please enter your name.');
      return;
    }
    if (!isValidUsername(cleanUsername)) {
      setProfileError('Username must be 3–20 lowercase letters, numbers, or underscores.');
      return;
    }
    if (usernameStatus === 'taken') {
      setProfileError('That username is already taken.');
      return;
    }
    setSavingProfile(true);
    setProfileError('');
    try {
      await saveProfileSetup({
        name: trimmedName,
        username: cleanUsername,
        emoji: profile.emoji || 'avatar:family',
        photoUrl: profilePhotoInput,
      });
      setEditingProfile(false);
      showToast('Profile updated');
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : formatFirestoreActionError(err, 'Could not update profile.')
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleBillAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications not supported here', 'warning');
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
      setNotifState(perm);
    }
    if (perm === 'granted') {
      const due = countActionableReminders(reminders);
      new Notification('Vaulto Bill Alerts Active', {
        body:
          due > 0
            ? `You have ${due} ${due === 1 ? 'bill' : 'bills'} due or overdue.`
            : 'All your bills are up to date right now.',
        icon: '/pwa-192x192.png',
      });
      showToast('Bill alerts enabled');
    } else {
      showToast('Notifications blocked in browser settings', 'warning');
    }
  };

  const personalValid = Number(personalInput) > 0;
  const familyValid = Number(familyInput) > 0;

  return (
    <div className="animate-page-in min-h-screen pb-14">
      <header className="glass-bar sticky top-0 z-20 border-b">
        <div className="mx-auto flex w-full max-w-2xl items-center gap-2.5 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text-primary transition-colors hover:bg-surface-variant focus-visible:outline-2 focus-visible:outline-saffron"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>
          <h1 className="text-lg font-bold text-text-primary">Settings</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-5 sm:px-6">
        {/* Appearance & App */}
        <SettingsSection
          title="Appearance & App"
          icon={
            darkMode ? (
              <Moon size={16} strokeWidth={2.2} />
            ) : (
              <Sun size={16} strokeWidth={2.2} />
            )
          }
          tint="#FF6B00"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-text-primary">
                Dark Glass Mode
              </p>
              <p className="text-xs text-text-secondary">
                Switch between light warm glass and midnight glass
              </p>
            </div>
            <ThemeSwitch
              size="md"
              darkMode={darkMode}
              onToggle={toggleDarkMode}
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-divider pt-3">
            <div className="flex items-center gap-2.5">
              {privacyMode ? (
                <EyeOff size={16} className="text-saffron" aria-hidden="true" />
              ) : (
                <Eye size={16} className="text-text-secondary" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Hide Amounts (Privacy Mode)
                </p>
                <p className="text-xs text-text-secondary">
                  Blur rupee balances when viewing in public
                </p>
              </div>
            </div>
            <TactileSwitch
              checked={privacyMode}
              onToggle={togglePrivacyMode}
              ariaLabel="Hide Amounts (Privacy Mode)"
              accent="saffron"
              checkedIcon={<EyeOff size={12} strokeWidth={2.4} />}
              uncheckedIcon={<Eye size={12} strokeWidth={2.4} />}
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-divider pt-3">
            <div className="flex items-center gap-2.5">
              <Bell size={16} className="text-family-blue" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Bill Browser Alerts
                </p>
                <p className="text-xs text-text-secondary">
                  {notifState === 'granted'
                    ? 'Active — tap to test due-bill notification'
                    : 'Get a browser alert for due or overdue bills'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleBillAlerts}
              className="h-9 shrink-0 rounded-xl bg-family-blue/12 px-3.5 text-xs font-bold text-family-blue hover:bg-family-blue/20"
            >
              {notifState === 'granted' ? 'Test Alert' : 'Enable'}
            </button>
          </div>

          <div className="border-t border-divider pt-3">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-text-secondary">
              <Smartphone size={13} aria-hidden="true" />
              <span>Install App (PWA)</span>
            </div>
            <PWAInstallButton />
          </div>
        </SettingsSection>

        {/* Your Profile */}
        <SettingsSection
          title="Your Profile"
          icon={<User size={16} strokeWidth={2.2} />}
          tint="#FF6B00"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <AvatarBadge
                avatarKey={profile?.emoji}
                photoUrl={editingProfile ? profilePhotoInput : profile?.photoUrl}
                name={profile?.name}
                size="lg"
                variant="tinted"
              />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-text-primary">
                  {profile?.name || ''}
                </p>
                {profile?.username && (
                  <p className="truncate text-xs font-bold text-saffron-dark dark:text-saffron-light">
                    @{profile.username}
                  </p>
                )}
                <p className="truncate text-xs text-text-secondary">
                  {profile?.email || ''}
                </p>
              </div>
            </div>

            {!editingProfile && (
              <button
                type="button"
                onClick={() => {
                  setProfileError('');
                  setEditingProfile(true);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-surface-variant px-2.5 text-xs font-semibold text-text-primary hover:bg-divider"
              >
                <Pencil size={12} />
                <span>Edit Profile</span>
              </button>
            )}
          </div>

          {profile?.uid && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-divider bg-surface-variant/40 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-text-secondary">
                  Your User ID
                </p>
                <p className="truncate font-mono text-xs text-text-primary">
                  {profile.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyUserId()}
                className="glass-panel-subtle inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-text-primary hover:bg-surface-variant"
              >
                {copiedUserId ? (
                  <>
                    <Check size={12} className="text-deep-green" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>
          )}

          {editingProfile && (
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="glass-panel-subtle flex flex-col gap-3 rounded-2xl p-3.5"
            >
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold text-text-primary">Display Name</span>
                <input
                  type="text"
                  maxLength={60}
                  value={profileNameInput}
                  onChange={(e) => {
                    setProfileNameInput(e.target.value);
                    setProfileError('');
                  }}
                  className="glass-input h-10 rounded-xl px-3 text-sm font-semibold text-text-primary outline-none focus:border-saffron"
                />
              </label>

              <div className="flex flex-col gap-1">
                <label htmlFor="settings-username" className="text-xs font-bold text-text-primary">
                  Unique Username
                </label>
                <div className="relative">
                  <AtSign
                    size={14}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
                  />
                  <input
                    id="settings-username"
                    type="text"
                    maxLength={20}
                    value={profileUsernameInput}
                    onChange={(e) => {
                      const cleaned = e.target.value
                        .replace(/^@+/, '')
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, '');
                      setProfileUsernameInput(cleaned);
                      setProfileError('');
                    }}
                    placeholder="unique_username"
                    className={`glass-input h-10 w-full rounded-xl pl-8 pr-8 text-sm font-semibold text-text-primary outline-none ${
                      usernameStatus === 'taken' || usernameStatus === 'invalid'
                        ? 'border-danger'
                        : usernameStatus === 'available'
                        ? 'border-deep-green'
                        : 'focus:border-saffron'
                    }`}
                  />
                  <span className="absolute top-1/2 right-2.5 -translate-y-1/2">
                    {checkingUsername ? (
                      <Loader2 size={14} className="animate-spin text-text-secondary" />
                    ) : usernameStatus === 'available' ? (
                      <CheckCircle2 size={14} className="text-deep-green" />
                    ) : usernameStatus === 'taken' || usernameStatus === 'invalid' ? (
                      <XCircle size={14} className="text-danger" />
                    ) : null}
                  </span>
                </div>
                <p
                  className={`text-[11px] font-medium ${
                    usernameStatus === 'taken' || usernameStatus === 'invalid'
                      ? 'text-danger'
                      : usernameStatus === 'available'
                      ? 'text-deep-green'
                      : 'text-text-secondary'
                  }`}
                >
                  {usernameStatus === 'taken'
                    ? 'That username is already taken.'
                    : usernameStatus === 'invalid'
                    ? '3–20 lowercase letters, numbers, or underscores.'
                    : usernameStatus === 'available'
                    ? `@${normalizeUsernameInput(profileUsernameInput)} is available.`
                    : 'Changing your username releases your previous username.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-family-blue/12 px-2.5 text-[11px] font-bold text-family-blue hover:bg-family-blue/20">
                  {uploadingPhoto ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Camera size={12} />
                  )}
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={(e) => void handlePhotoUpload(e)}
                  />
                </label>
                {googlePhoto && profilePhotoInput !== googlePhoto && (
                  <button
                    type="button"
                    onClick={() => setProfilePhotoInput(googlePhoto)}
                    className="glass-panel-subtle h-8 rounded-xl px-2.5 text-[11px] font-semibold text-text-secondary hover:text-text-primary"
                  >
                    Use Google Photo
                  </button>
                )}
                {profilePhotoInput && (
                  <button
                    type="button"
                    onClick={() => setProfilePhotoInput('')}
                    className="inline-flex h-8 items-center gap-1 rounded-xl bg-danger-bg px-2.5 text-[11px] font-semibold text-danger"
                  >
                    <Trash2 size={11} />
                    <span>Use Avatar</span>
                  </button>
                )}
              </div>

              {profileError && (
                <p className="text-xs font-semibold text-danger">{profileError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProfile(false);
                    setProfileError('');
                  }}
                  className="h-9 rounded-xl bg-surface-variant px-3.5 text-xs font-semibold text-text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    savingProfile ||
                    checkingUsername ||
                    !profileNameInput.trim() ||
                    !isValidUsername(normalizeUsernameInput(profileUsernameInput)) ||
                    usernameStatus === 'taken'
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-saffron px-4 text-xs font-bold text-white disabled:opacity-50"
                >
                  {savingProfile && <Loader2 size={13} className="animate-spin" />}
                  <span>Save Profile</span>
                </button>
              </div>
            </form>
          )}

          <div className="mt-1 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-text-secondary">
                Profile Emblem {profile?.photoUrl ? '(Tap an emblem to switch from photo)' : ''}
              </span>
              {!editingProfile && (
                <label className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-family-blue/12 px-2 text-[11px] font-bold text-family-blue hover:bg-family-blue/20">
                  {uploadingPhoto ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <Camera size={11} />
                  )}
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingPhoto}
                    onChange={(e) => void handlePhotoUpload(e)}
                  />
                </label>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {AVATAR_PRESETS.map(({ key, label, emoji }) => {
                const selected = !profile?.photoUrl && profile?.emoji === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      void updateEmoji(key).catch((err) =>
                        showToast(
                          formatFirestoreActionError(err, 'Could not update profile emblem.'),
                          'warning'
                        )
                      )
                    }
                    title={label}
                    aria-label={`Select ${label} emblem`}
                    aria-pressed={selected}
                    className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-1.5 py-2.5 transition-all duration-200 ${
                      selected
                        ? 'scale-[1.03] border-saffron bg-saffron-container shadow-sm ring-2 ring-saffron/25'
                        : 'glass-panel-subtle border-divider hover:scale-[1.03] hover:bg-surface-variant'
                    }`}
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {emoji}
                    </span>
                    <span
                      className={`text-[10px] font-semibold leading-none whitespace-nowrap ${
                        selected
                          ? 'text-saffron-dark dark:text-saffron-light'
                          : 'text-text-secondary'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </SettingsSection>

        {/* Personal Budget */}
        <SettingsSection
          title="Personal Budget"
          icon={<Lock size={15} strokeWidth={2.2} />}
          tint="#9C27B0"
        >
          <p className="text-sm text-text-secondary tabular-nums">
            Current limit:{' '}
            <strong className="privacy-amt font-semibold text-text-primary">
              {formatRupees(personalBudget)}
            </strong>
          </p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={personalInput}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || (/^\d+$/.test(v) && v.length <= 7)) {
                  setPersonalInput(v);
                }
              }}
              placeholder="Monthly Budget (₹)"
              aria-label="Personal Monthly Budget"
              className="glass-input h-11 flex-1 rounded-xl px-4 text-sm font-semibold tabular-nums text-text-primary outline-none focus:border-personal-purple"
            />
            <button
              type="button"
              onClick={async () => {
                const n = Number(personalInput);
                if (n <= 0) return;
                try {
                  await setPersonalBudget(n);
                  showToast('Personal budget updated');
                } catch (err) {
                  showToast(
                    formatFirestoreActionError(err, 'Could not update personal budget.'),
                    'warning'
                  );
                }
              }}
              disabled={!personalValid}
              className="h-11 rounded-xl bg-personal-purple px-5 text-sm font-bold text-white transition-colors hover:bg-[#7e1fa2] disabled:opacity-50"
            >
              Set
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-divider pt-3">
            <div className="flex items-center gap-2.5">
              <Repeat size={15} className="text-personal-purple" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Budget Rollover
                </p>
                <p className="text-xs text-text-secondary">
                  Carry unused budget from last month into the current month
                </p>
              </div>
            </div>
            <TactileSwitch
              checked={rolloverEnabled}
              onToggle={toggleRollover}
              ariaLabel="Budget Rollover"
              accent="purple"
              checkedIcon={<Check size={12} strokeWidth={2.8} />}
              uncheckedIcon={<Repeat size={11} strokeWidth={2.4} />}
            />
          </div>
        </SettingsSection>

        {/* Category Budgets Manager */}
        <CategoryBudgetsCard />

        {/* Custom Categories Manager */}
        {customCategories.length > 0 && (
          <SettingsSection
            title="Custom Categories"
            icon={<Tag size={15} strokeWidth={2.2} />}
            tint="#0FA39A"
          >
            <p className="text-xs text-text-secondary">
              Remove custom categories you no longer need. Existing expenses keep their saved label.
            </p>
            <div className="flex flex-col gap-2">
              {customCategories.map((cat) => {
                const confirming = confirmDeleteCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="glass-panel-subtle flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CategoryIconBox
                        iconKey={cat.emoji}
                        name={cat.name}
                        size="sm"
                        colorHex={cat.colorHex}
                      />
                      <span className="truncate text-sm font-semibold text-text-primary">
                        {cat.name}
                      </span>
                    </div>
                    {confirming ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(null)}
                          className="rounded-lg bg-surface-variant px-2.5 py-1 text-xs font-semibold text-text-secondary"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteCustomCategory(cat.id);
                              setConfirmDeleteCatId(null);
                            } catch (err) {
                              showToast(
                                formatFirestoreActionError(err, 'Could not delete category.'),
                                'warning'
                              );
                            }
                          }}
                          className="rounded-lg bg-danger px-2.5 py-1 text-xs font-bold text-white"
                        >
                          Delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatId(cat.id)}
                        aria-label={`Delete ${cat.name} category`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </SettingsSection>
        )}

        {/* Family section */}
        {family ? (
          <SettingsSection
            title={`Family: ${family.name}`}
            icon={<span className="text-base leading-none">👨‍👩‍👧‍👦</span>}
            tint="#3A86FF"
          >
            {/* Rename family (Admin only) */}
            {editingFamilyName && isFamilyAdmin ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={30}
                  value={familyNameInput}
                  onChange={(e) => setFamilyNameInput(e.target.value)}
                  aria-label="New family name"
                  className="glass-input h-10 flex-1 rounded-xl px-3.5 text-sm font-semibold text-text-primary outline-none focus:border-family-blue"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!familyNameInput.trim()) return;
                    try {
                      await renameFamily(familyNameInput.trim());
                      setEditingFamilyName(false);
                    } catch (err) {
                      showToast(
                        formatFirestoreActionError(err, 'Could not rename family.'),
                        'warning'
                      );
                    }
                  }}
                  className="h-10 rounded-xl bg-family-blue px-4 text-xs font-bold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFamilyNameInput(family.name);
                    setEditingFamilyName(false);
                  }}
                  className="h-10 rounded-xl bg-surface-variant px-3 text-xs font-semibold text-text-secondary"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text-secondary">
                  Group Name: <strong className="text-text-primary">{family.name}</strong>
                </span>
                {isFamilyAdmin ? (
                  <button
                    type="button"
                    onClick={() => setEditingFamilyName(true)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-surface-variant px-2.5 text-xs font-semibold text-text-primary hover:bg-divider"
                  >
                    <Pencil size={12} />
                    <span>Rename</span>
                  </button>
                ) : (
                  <span className="rounded-md bg-family-blue/12 px-2 py-0.5 text-[10px] font-bold text-family-blue">
                    Admin manages group
                  </span>
                )}
              </div>
            )}

            {/* Family ID */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-family-blue/20 bg-family-blue/8 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-family-blue">
                  Family ID (requires Admin approval to join)
                </p>
                <p className="truncate font-mono text-sm text-text-primary">
                  {family.id.length > 20 ? `${family.id.slice(0, 20)}…` : family.id}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label={copied ? 'Copied' : 'Copy Family ID'}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-card-bg px-3 text-xs font-semibold text-family-blue ring-1 ring-family-blue/25 transition-colors hover:bg-family-blue/10"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            {/* Members list with photos, @usernames, and Admin badge */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-text-secondary">
                <div className="flex items-center gap-1.5">
                  <Users size={13} aria-hidden="true" />
                  <span>Members ({family.members.length})</span>
                </div>
                {isFamilyAdmin && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-saffron-dark dark:text-saffron-light">
                    <ShieldCheck size={11} />
                    Manage roles in Family tab
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {family.members.map((memberUid, idx) => {
                  const pub = memberPublicProfiles[memberUid];
                  const mp = family.memberProfiles?.[memberUid];
                  const isYou = memberUid === firebaseUser?.uid;
                  const label =
                    pub?.name ||
                    mp?.name ||
                    (isYou ? profile?.name || 'You' : `Member ${idx + 1}`);
                  const username =
                    pub?.username ||
                    mp?.username ||
                    (isYou ? profile?.username : '');
                  const emojiKey =
                    pub?.emoji ||
                    mp?.emoji ||
                    (isYou ? profile?.emoji : 'avatar:family');
                  const photoUrl =
                    pub?.photoUrl || (isYou ? profile?.photoUrl : '') || '';
                  const isAdmin = adminSet.has(memberUid);
                  return (
                    <div
                      key={memberUid}
                      className="glass-panel-subtle flex items-center gap-2 rounded-xl px-2.5 py-1.5"
                    >
                      <AvatarBadge
                        avatarKey={emojiKey}
                        photoUrl={photoUrl}
                        name={label}
                        size="sm"
                        variant="tinted"
                      />
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-xs font-semibold text-text-primary">
                          {label}
                          {isYou ? ' (You)' : ''}
                        </span>
                        {username && (
                          <span className="text-[10px] text-text-secondary">
                            @{username}
                          </span>
                        )}
                        {isAdmin && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-saffron-container px-1 py-0.5 text-[9px] font-bold text-saffron-dark dark:text-saffron-light">
                            <Crown size={9} />
                            Admin
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Shared Budget (Admin only) */}
            {isFamilyAdmin ? (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={familyInput}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '' || (/^\d+$/.test(v) && v.length <= 7)) {
                      setFamilyInput(v);
                    }
                  }}
                  placeholder="Family Budget (₹)"
                  aria-label="Family Monthly Budget"
                  className="glass-input h-11 flex-1 rounded-xl px-4 text-sm font-semibold tabular-nums text-text-primary outline-none focus:border-family-blue"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const n = Number(familyInput);
                    if (n <= 0) return;
                    try {
                      await updateFamilyBudget(n);
                      showToast('Family budget updated');
                    } catch (err) {
                      showToast(
                        formatFirestoreActionError(err, 'Could not update family budget.'),
                        'warning'
                      );
                    }
                  }}
                  disabled={!familyValid}
                  className="h-11 rounded-xl bg-family-blue px-5 text-sm font-bold text-white transition-colors hover:bg-[#2d74e6] disabled:opacity-50"
                >
                  Update
                </button>
              </div>
            ) : (
              <p className="pt-1 text-xs text-text-secondary tabular-nums">
                Family monthly budget:{' '}
                <strong className="privacy-amt font-semibold text-text-primary">
                  {formatRupees(family.monthlyBudget)}
                </strong>{' '}
                (Admin only)
              </p>
            )}

            {/* Leave Family inline confirm */}
            <div className="border-t border-divider pt-3">
              {!confirmLeave ? (
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="text-xs font-semibold text-danger hover:underline"
                >
                  Leave family group
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-danger-bg px-3.5 py-2.5">
                  <p className="text-xs font-semibold text-danger">
                    {isSoleAdminWithOthers
                      ? 'You are the only Admin. Switch or promote another Admin in the Family tab before leaving.'
                      : `Leave “${family.name}”? You’ll need an admin’s approval to rejoin.`}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLeave(false)}
                      className="rounded-lg bg-card-bg px-3 py-1.5 text-xs font-semibold text-text-primary"
                    >
                      Cancel
                    </button>
                    {!isSoleAdminWithOthers && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await leaveFamily();
                            setConfirmLeave(false);
                          } catch (err) {
                            showToast(
                              formatFirestoreActionError(err, 'Could not leave family group.'),
                              'warning'
                            );
                          }
                        }}
                        className="rounded-lg bg-danger px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Leave
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </SettingsSection>
        ) : (
          <SettingsSection
            title="Family Group"
            icon={<span className="text-base leading-none">👨‍👩‍👧‍👦</span>}
            tint="#3A86FF"
          >
            <p className="text-sm text-text-secondary">
              You are currently using Personal mode only. Create or join a family group anytime.
            </p>
            <button
              type="button"
              onClick={onOpenFamilySetup}
              className="h-11 w-full rounded-xl bg-family-blue text-sm font-bold text-white transition-colors hover:bg-[#2d74e6]"
            >
              Set Up Family
            </button>
          </SettingsSection>
        )}

        {/* Backup & Data */}
        <SettingsSection
          title="Backup & Data"
          icon={<Download size={15} strokeWidth={2.2} />}
          tint="#1B8A4E"
        >
          <p className="text-xs text-text-secondary">
            Download an all-time JSON backup of your profile, categories, budgets, reminders, wishlist plans, split history, and all recorded expenses &amp; income (up to 1,000 expenses / 500 income entries).
          </p>
          <button
            type="button"
            disabled={backingUp}
            onClick={async () => {
              const uid = firebaseUser?.uid;
              if (!uid) return;
              setBackingUp(true);
              try {
                const ownerOrFamilyId =
                  activeSpace === SpaceType.FAMILY && family ? family.id : uid;
                const [allExp, allInc] = await Promise.all([
                  budgetRepository.fetchAllExpenses(activeSpace, ownerOrFamilyId),
                  financeRepository.fetchAllIncomes(uid),
                ]);
                downloadJsonBackup(
                  {
                    exportedAt: new Date().toISOString(),
                    spaceType: activeSpace,
                    month,
                    year,
                    profile: profile
                      ? {
                          name: profile.name,
                          emoji: profile.emoji,
                          personalBudget,
                        }
                      : null,
                    family: family
                      ? {
                          name: family.name,
                          monthlyBudget: family.monthlyBudget,
                          memberCount: family.members.length,
                        }
                      : null,
                    customCategories,
                    categoryBudgets,
                    reminders,
                    plans,
                    splits,
                    incomes: allInc.length > 0 ? allInc : incomes,
                    expenses: allExp.length > 0 ? allExp : expenses,
                  },
                  profile?.name || 'account'
                );
                showToast(
                  `Backup saved (${allExp.length} expenses, ${allInc.length} incomes)`
                );
              } catch (err) {
                showToast(
                  formatFirestoreActionError(err, 'Could not export backup.'),
                  'warning'
                );
              } finally {
                setBackingUp(false);
              }
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-deep-green/12 text-xs font-bold text-deep-green transition-colors hover:bg-deep-green/20 disabled:opacity-50"
          >
            {backingUp ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Download size={15} />
            )}
            <span>{backingUp ? 'Preparing Backup...' : 'Download All-Time JSON Backup'}</span>
          </button>

          {/* Import CSV / JSON expenses */}
          <div className="flex flex-col gap-2.5 border-t border-divider pt-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Import Expenses (CSV or JSON)
                </p>
                <p className="text-xs text-text-secondary">
                  Imports into your active space ({activeSpace === SpaceType.FAMILY ? family?.name || 'Family' : 'Personal'}), up to 100 rows per file.
                </p>
              </div>
              <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-family-blue/12 px-3 text-xs font-bold text-family-blue hover:bg-family-blue/20">
                <Upload size={13} />
                <span>Choose File</span>
                <input
                  type="file"
                  accept=".csv,.json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      const rows = parseImportFile(
                        text,
                        file.name.toLowerCase().endsWith('.json')
                      );
                      if (rows.length === 0) {
                        showToast('No valid expense rows found in file', 'warning');
                        return;
                      }
                      setImportFileName(file.name);
                      setImportRows(rows);
                    } catch {
                      showToast('Could not parse file', 'warning');
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>

            {importRows && (
              <div className="glass-panel-subtle flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5">
                <div className="min-w-0 text-xs">
                  <p className="truncate font-bold text-text-primary">
                    {importFileName}
                  </p>
                  <p className="text-text-secondary tabular-nums">
                    {importRows.length} rows · Total{' '}
                    {formatRupees(importRows.reduce((s, r) => s + r.amount, 0))}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => setImportRows(null)}
                    className="rounded-lg bg-surface-variant px-3 py-1.5 text-xs font-semibold text-text-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={async () => {
                      setImporting(true);
                      try {
                        for (const row of importRows) {
                          const cat =
                            categories.find(
                              (c) =>
                                c.name.toLowerCase() === row.categoryName.toLowerCase()
                            ) ?? categories[0];
                          if (!cat) continue;
                          await addExpense(
                            cat,
                            row.amount,
                            row.note,
                            row.dateMs,
                            row.paymentMethod
                          );
                        }
                        showToast(`Imported ${importRows.length} expenses`);
                        setImportRows(null);
                      } catch (err) {
                        showToast(
                          formatFirestoreActionError(err, 'Could not import expenses.'),
                          'warning'
                        );
                      } finally {
                        setImporting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-family-blue px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {importing && <Loader2 size={12} className="animate-spin" />}
                    <span>Import {importRows.length}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </SettingsSection>

        {/* Sign Out */}
        <button
          type="button"
          onClick={() =>
            void signOut().catch((err) =>
              showToast(formatFirestoreActionError(err, 'Could not sign out.'), 'warning')
            )
          }
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-card-bg text-sm font-bold text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </main>
    </div>
  );
};

interface SettingsSectionProps {
  title: string;
  icon: React.ReactNode;
  tint: string;
  children: React.ReactNode;
}

const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  icon,
  tint,
  children,
}) => (
  <section className="glass-panel flex flex-col gap-3.5 rounded-[24px] p-5">
    <div className="flex items-center gap-2.5">
      <span
        className="flex h-8 w-8 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${tint}16`, color: tint }}
        aria-hidden="true"
      >
        {icon}
      </span>
      <h2 className="text-base font-bold text-text-primary">{title}</h2>
    </div>
    <div className="h-px w-full bg-divider" aria-hidden="true" />
    {children}
  </section>
);
