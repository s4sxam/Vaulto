import React from 'react';

interface ThemeSwitchProps {
  darkMode: boolean;
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Celestial Day ↔ Night toggle switch.
 * Uses pure GPU-composited transforms and opacity without CSS blur filters for locked 60-120fps motion.
 */
export const ThemeSwitch: React.FC<ThemeSwitchProps> = ({
  darkMode,
  onToggle,
  size = 'md',
  className = '',
}) => {
  const isSmall = size === 'sm';
  const trackSize = isSmall ? 'h-[30px] w-[58px]' : 'h-[36px] w-[72px]';
  const orbSize = isSmall ? 'h-[22px] w-[22px]' : 'h-[28px] w-[28px]';
  const orbShift = isSmall ? 'translate-x-[28px]' : 'translate-x-[36px]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={darkMode}
      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      title={darkMode ? 'Switch to Day (Light Glass)' : 'Switch to Night (Dark Glass)'}
      onClick={onToggle}
      className={`group relative inline-flex min-h-[40px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron ${className}`}
    >
      <span
        className={`relative block overflow-hidden rounded-full p-1 ring-1 ${trackSize} ${
          darkMode
            ? 'shadow-[inset_0_2px_6px_rgba(0,0,0,0.65),0_2px_10px_rgba(58,134,255,0.22)] ring-white/15'
            : 'shadow-[inset_0_2px_5px_rgba(14,116,144,0.22),0_3px_12px_rgba(56,189,248,0.28)] ring-white/80'
        }`}
      >
        {/* Daylight Azure Sky Layer */}
        <span
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-300 ease-out ${
            darkMode ? 'opacity-0' : 'opacity-100'
          }`}
          style={{
            background:
              'linear-gradient(135deg, #2FA8FF 0%, #63C7FF 52%, #B5E6FF 100%)',
          }}
        />

        {/* Midnight Indigo Cosmos Layer */}
        <span
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-300 ease-out ${
            darkMode ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'linear-gradient(135deg, #0A0F24 0%, #171D3D 55%, #282B5E 100%)',
          }}
        />

        {/* Soft Daytime Horizon Glow & Drifting Clouds */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            darkMode
              ? 'translate-y-3 scale-90 opacity-0'
              : 'translate-y-0 scale-100 opacity-100'
          }`}
        >
          <span
            className={`absolute right-1.5 bottom-1 rounded-full bg-white/75 ${
              isSmall ? 'h-2.5 w-6' : 'h-3 w-7'
            }`}
          />
          <span
            className={`absolute rounded-full bg-white/90 ${
              isSmall ? 'right-3 bottom-2 h-2.5 w-2.5' : 'right-3.5 bottom-2.5 h-3 w-3'
            }`}
          />
          <span
            className={`absolute rounded-full bg-white/85 ${
              isSmall ? 'right-1.5 bottom-2 h-2 w-2' : 'right-1.5 bottom-2.5 h-2.5 w-2.5'
            }`}
          />
          <span
            className="absolute -top-2 -left-2 h-8 w-8 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(253,230,138,0.45) 0%, transparent 70%)',
            }}
          />
        </span>

        {/* Nighttime Stars & Sparkles */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            darkMode
              ? 'translate-y-0 scale-100 opacity-100'
              : '-translate-y-2 scale-75 opacity-0'
          }`}
        >
          <svg
            viewBox="0 0 16 16"
            className={`absolute text-amber-100 transition-transform duration-300 ${
              darkMode ? 'scale-100 rotate-0' : 'scale-50 -rotate-45'
            } ${isSmall ? 'top-1.5 left-2.5 h-2.5 w-2.5' : 'top-2 left-3 h-3 w-3'}`}
            fill="currentColor"
          >
            <path d="M8 0L9.7 6.3L16 8L9.7 9.7L8 16L6.3 9.7L0 8L6.3 6.3Z" />
          </svg>
          <svg
            viewBox="0 0 16 16"
            className={`absolute text-sky-200/90 transition-transform duration-300 ${
              darkMode ? 'scale-100 rotate-0' : 'scale-50 rotate-45'
            } ${isSmall ? 'bottom-1.5 left-4.5 h-2 w-2' : 'bottom-2 left-6 h-2.5 w-2.5'}`}
            fill="currentColor"
          >
            <path d="M8 0L9.7 6.3L16 8L9.7 9.7L8 16L6.3 9.7L0 8L6.3 6.3Z" />
          </svg>
          <span
            className={`absolute rounded-full bg-white/85 ${
              isSmall ? 'top-3 left-1.5 h-0.5 w-0.5' : 'top-4 left-2 h-1 w-1'
            }`}
          />
          <span
            className={`absolute rounded-full bg-indigo-200/80 ${
              isSmall ? 'top-1.5 left-6 h-0.5 w-0.5' : 'top-2 left-8 h-1 w-1'
            }`}
          />
        </span>

        {/* Sliding Sun ↔ Moon Celestial Orb */}
        <span
          aria-hidden="true"
          className={`relative block rounded-full transition-transform duration-350 ease-[cubic-bezier(0.34,1.32,0.64,1)] will-change-transform group-active:scale-[0.92] ${orbSize} ${
            darkMode ? orbShift : 'translate-x-0'
          }`}
        >
          {/* Halo using radial-gradient (zero filter-blur cost) */}
          <span
            className="absolute -inset-1.5 rounded-full transition-opacity duration-300"
            style={{
              background: darkMode
                ? 'radial-gradient(circle, rgba(165,180,252,0.34) 0%, transparent 70%)'
                : 'radial-gradient(circle, rgba(252,211,77,0.62) 0%, transparent 70%)',
            }}
          />

          {/* Sun Sphere */}
          <span
            className={`absolute inset-0 rounded-full transition-[transform,opacity] duration-300 ${
              darkMode
                ? 'scale-75 rotate-90 opacity-0'
                : 'scale-100 rotate-0 opacity-100'
            }`}
            style={{
              background:
                'radial-gradient(circle at 32% 30%, #FFF7B2 0%, #FFD43B 45%, #FF9F1C 100%)',
              boxShadow:
                'inset -2px -2px 4px rgba(217, 119, 6, 0.45), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.85), 0 2px 6px rgba(245, 158, 11, 0.45)',
            }}
          />

          {/* Moon Sphere with Craters */}
          <span
            className={`absolute inset-0 overflow-hidden rounded-full transition-[transform,opacity] duration-300 ${
              darkMode
                ? 'scale-100 rotate-0 opacity-100'
                : 'scale-75 -rotate-90 opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(circle at 30% 28%, #FFFFFF 0%, #E2E8F0 55%, #94A3B8 100%)',
              boxShadow:
                'inset -2px -2px 5px rgba(71, 85, 105, 0.5), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9), 0 2px 8px rgba(148, 163, 184, 0.4)',
            }}
          >
            <span
              className={`absolute rounded-full bg-slate-400/45 ${
                isSmall ? 'top-1.5 right-1 h-1.5 w-1.5' : 'top-2 right-1.5 h-2 w-2'
              }`}
            />
            <span
              className={`absolute rounded-full bg-slate-400/35 ${
                isSmall ? 'bottom-1 left-1.5 h-1.5 w-1.5' : 'bottom-1.5 left-2 h-2 w-2'
              }`}
            />
            <span
              className={`absolute rounded-full bg-slate-400/30 ${
                isSmall ? 'top-1 left-2 h-1 w-1' : 'top-1.5 left-2.5 h-1 w-1'
              }`}
            />
          </span>
        </span>
      </span>
    </button>
  );
};
