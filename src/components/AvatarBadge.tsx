import React, { useEffect, useState } from 'react';
import { sanitizePhotoUrl } from '../utils/firestoreSanitizers';

export interface AvatarPreset {
  key: string;
  label: string;
  emoji: string;
  color: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { key: 'avatar:father', label: 'Father', emoji: '👨', color: '#3A86FF' },
  { key: 'avatar:mother', label: 'Mother', emoji: '👩', color: '#DB2777' },
  { key: 'avatar:brother', label: 'Brother', emoji: '👦', color: '#0FA39A' },
  { key: 'avatar:sister', label: 'Sister', emoji: '👧', color: '#8B2FC9' },
  { key: 'avatar:son', label: 'Son', emoji: '🧑', color: '#1B8A4E' },
  { key: 'avatar:daughter', label: 'Daughter', emoji: '👱‍♀️', color: '#E11D48' },
  { key: 'avatar:grandpa', label: 'Grandpa', emoji: '👴', color: '#5E607D' },
  { key: 'avatar:grandma', label: 'Grandma', emoji: '👵', color: '#CC5500' },
  { key: 'avatar:uncle', label: 'Uncle', emoji: '🧔', color: '#141527' },
  { key: 'avatar:aunt', label: 'Aunt', emoji: '👩‍🦱', color: '#9C27B0' },
  { key: 'avatar:baby', label: 'Baby', emoji: '👶', color: '#D98E04' },
  { key: 'avatar:family', label: 'Family', emoji: '👨‍👩‍👧‍👦', color: '#FF6B00' },
];

export function resolveAvatarPreset(key?: string): AvatarPreset {
  return AVATAR_PRESETS.find((p) => p.key === key) ?? AVATAR_PRESETS[0];
}

interface AvatarBadgeProps {
  avatarKey?: string;
  photoUrl?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'tinted' | 'glass' | 'initials';
}

function getInitials(name?: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatarKey,
  photoUrl,
  name,
  size = 'md',
  variant = 'tinted',
}) => {
  const preset = resolveAvatarPreset(avatarKey);
  const safePhoto = sanitizePhotoUrl(photoUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [safePhoto]);

  const dims =
    size === 'sm'
      ? 'h-7 w-7 text-sm'
      : size === 'xl'
      ? 'h-16 w-16 text-3xl'
      : size === 'lg'
      ? 'h-12 w-12 text-2xl'
      : 'h-10 w-10 text-xl';

  if (safePhoto && !imgFailed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ${
          variant === 'glass' ? 'ring-white/30' : 'ring-divider'
        } ${dims}`}
      >
        <img
          src={safePhoto}
          alt={name || 'Avatar'}
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  if (variant === 'glass') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-white/18 text-white ring-1 ring-white/25 backdrop-blur-xs leading-none ${dims}`}
        aria-hidden="true"
      >
        {preset.emoji}
      </span>
    );
  }

  if (variant === 'initials') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight ${
          size === 'sm'
            ? 'h-7 w-7 text-[11px]'
            : size === 'xl'
            ? 'h-16 w-16 text-xl'
            : size === 'lg'
            ? 'h-12 w-12 text-base'
            : 'h-10 w-10 text-sm'
        }`}
        style={{
          backgroundColor: `${preset.color}1C`,
          color: preset.color,
        }}
        aria-hidden="true"
      >
        {getInitials(name)}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl leading-none ${dims}`}
      style={{
        backgroundColor: `${preset.color}18`,
      }}
      aria-hidden="true"
    >
      {preset.emoji}
    </span>
  );
};
