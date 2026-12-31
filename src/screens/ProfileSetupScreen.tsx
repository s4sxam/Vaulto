import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  Camera,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AVATAR_PRESETS, AvatarBadge } from '../components/AvatarBadge';
import { useVaulto } from '../context/VaultoContext';
import {
  formatFirestoreActionError,
  isValidUsername,
  normalizeUsernameInput,
  sanitizePhotoUrl,
} from '../utils/firestoreSanitizers';
import { compressProfilePhoto } from '../utils/imageUpload';

interface ProfileSetupScreenProps {
  onComplete: () => void;
}

export const ProfileSetupScreen: React.FC<ProfileSetupScreenProps> = ({
  onComplete,
}) => {
  const {
    firebaseUser,
    profile,
    checkUsernameAvailable,
    saveProfileSetup,
    showToast,
    signOut,
  } = useVaulto();

  const suggestedUsername = (() => {
    const base = normalizeUsernameInput(
      profile?.username ||
        profile?.email?.split('@')[0] ||
        profile?.name?.replace(/\s+/g, '_') ||
        ''
    ).replace(/[^a-z0-9_]/g, '');
    return base.slice(0, 20);
  })();

  const [name, setName] = useState(profile?.name || firebaseUser?.displayName || '');
  const [username, setUsername] = useState(profile?.username || suggestedUsername);
  const [emoji, setEmoji] = useState(profile?.emoji || 'avatar:father');
  const [photoUrl, setPhotoUrl] = useState(profile?.photoUrl || '');
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'invalid' | 'available' | 'taken'
  >('idle');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const googlePhoto = sanitizePhotoUrl(firebaseUser?.photoURL || '');

  useEffect(() => {
    const clean = normalizeUsernameInput(username);
    if (!clean) {
      setUsernameStatus('idle');
      return;
    }
    if (!isValidUsername(clean)) {
      setUsernameStatus('invalid');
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
  }, [username, checkUsernameAvailable]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setError('');
    try {
      const compressed = await compressProfilePhoto(file);
      setPhotoUrl(compressed);
      showToast('Photo ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load selected photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCopyUserId = async () => {
    if (!profile?.uid) return;
    try {
      await navigator.clipboard.writeText(profile.uid);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const cleanUsername = normalizeUsernameInput(username);
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (!isValidUsername(cleanUsername)) {
      setError('Username must be 3–20 lowercase letters, numbers, or underscores.');
      return;
    }
    if (usernameStatus === 'taken') {
      setError('That username is already taken. Please pick another.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await saveProfileSetup({
        name: trimmedName,
        username: cleanUsername,
        emoji,
        photoUrl,
      });
      showToast('Profile saved');
      onComplete();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : formatFirestoreActionError(err, 'Could not save profile.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="bg-canvas-dots flex min-h-screen items-center justify-center bg-cream px-4 py-8">
      <div className="glass-panel flex w-full max-w-md flex-col rounded-[28px] p-6 shadow-[0_18px_44px_rgba(26,26,46,0.08)] sm:p-8">
        <div className="flex flex-col items-center text-center">
          <AvatarBadge
            avatarKey={emoji}
            photoUrl={photoUrl}
            name={name}
            size="xl"
            variant="tinted"
          />
          <h1 className="mt-3.5 text-2xl font-extrabold tracking-tight text-text-primary">
            Personalize Your Profile
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Choose your display name, unique username, and avatar or custom photo before joining a family.
          </p>
          {profile?.uid && (
            <button
              type="button"
              onClick={() => void handleCopyUserId()}
              className="glass-panel-subtle mt-2.5 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-mono text-text-secondary hover:text-text-primary"
              title="Copy your User ID"
            >
              <span>ID: {profile.uid.slice(0, 12)}…</span>
              {copiedId ? (
                <Check size={11} className="text-deep-green" />
              ) : (
                <Copy size={11} />
              )}
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          {/* Display Name */}
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-text-primary">Your Name</span>
            <input
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Tanay Guha"
              className="glass-input h-11 rounded-xl px-3.5 text-sm font-semibold text-text-primary outline-none focus:border-saffron"
            />
          </label>

          {/* Unique Username */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="setup-username" className="text-xs font-bold text-text-primary">
              Unique Username
            </label>
            <div className="relative">
              <AtSign
                size={15}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-text-secondary"
              />
              <input
                id="setup-username"
                type="text"
                maxLength={20}
                value={username}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .replace(/^@+/, '')
                    .toLowerCase()
                    .replace(/[^a-z0-9_]/g, '');
                  setUsername(cleaned);
                  setError('');
                }}
                placeholder="e.g. tanay_07"
                className={`glass-input h-11 w-full rounded-xl pl-9 pr-9 text-sm font-semibold text-text-primary outline-none ${
                  usernameStatus === 'taken' || usernameStatus === 'invalid'
                    ? 'border-danger'
                    : usernameStatus === 'available'
                    ? 'border-deep-green'
                    : 'focus:border-saffron'
                }`}
              />
              <span className="absolute top-1/2 right-3 -translate-y-1/2">
                {checkingUsername ? (
                  <Loader2 size={15} className="animate-spin text-text-secondary" />
                ) : usernameStatus === 'available' ? (
                  <CheckCircle2 size={16} className="text-deep-green" />
                ) : usernameStatus === 'taken' || usernameStatus === 'invalid' ? (
                  <XCircle size={16} className="text-danger" />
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
                ? 'Already taken — choose another unique username.'
                : usernameStatus === 'invalid'
                ? 'Use 3–20 lowercase letters, numbers, or underscores (_).'
                : usernameStatus === 'available'
                ? `@${normalizeUsernameInput(username)} is available and reserved for you!`
                : 'Admins can also invite you directly using this @username.'}
            </p>
          </div>

          {/* Photo upload or Avatar picker */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-text-primary">
                Avatar or Upload Photo
              </span>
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
                {googlePhoto && photoUrl !== googlePhoto && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl(googlePhoto)}
                    className="glass-panel-subtle h-8 rounded-xl px-2.5 text-[11px] font-semibold text-text-secondary hover:text-text-primary"
                  >
                    Google Photo
                  </button>
                )}
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    aria-label="Remove custom photo"
                    className="inline-flex h-8 items-center gap-1 rounded-xl bg-danger-bg px-2 text-[11px] font-semibold text-danger"
                  >
                    <Trash2 size={11} />
                    <span>Use Avatar</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {AVATAR_PRESETS.map(({ key, label, emoji: sym }) => {
                const selected = !photoUrl && emoji === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setEmoji(key);
                      setPhotoUrl('');
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 transition-all ${
                      selected
                        ? 'border-saffron bg-saffron-container ring-2 ring-saffron/25'
                        : 'glass-panel-subtle border-divider hover:bg-surface-variant'
                    }`}
                  >
                    <span className="text-xl leading-none" aria-hidden="true">
                      {sym}
                    </span>
                    <span className="text-[9px] font-semibold text-text-secondary">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-danger">{error}</p>}

          <button
            type="submit"
            disabled={
              saving ||
              checkingUsername ||
              !name.trim() ||
              !isValidUsername(normalizeUsernameInput(username)) ||
              usernameStatus === 'taken'
            }
            className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-saffron text-sm font-bold text-white shadow-[0_8px_20px_rgba(255,107,0,0.28)] transition-colors hover:bg-saffron-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <>
                <span>Save &amp; Continue</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-3 text-center text-xs font-medium text-text-secondary hover:text-text-primary"
        >
          Switch Google account
        </button>
      </div>
    </main>
  );
};
