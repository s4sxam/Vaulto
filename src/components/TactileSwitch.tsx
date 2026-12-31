import React from 'react';

interface TactileSwitchProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  accent?: 'saffron' | 'purple' | 'blue' | 'green';
  checkedIcon?: React.ReactNode;
  uncheckedIcon?: React.ReactNode;
}

const ACCENT_STYLES: Record<
  NonNullable<TactileSwitchProps['accent']>,
  { trackOn: string; iconOn: string }
> = {
  saffron: {
    trackOn:
      'bg-gradient-to-r from-[#FF6B00] to-[#FF8C3A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.18),0_3px_10px_rgba(255,107,0,0.32)]',
    iconOn: 'text-saffron',
  },
  purple: {
    trackOn:
      'bg-gradient-to-r from-[#7B1FA2] to-[#A240E3] shadow-[inset_0_1px_2px_rgba(0,0,0,0.18),0_3px_10px_rgba(139,47,201,0.32)]',
    iconOn: 'text-personal-purple',
  },
  blue: {
    trackOn:
      'bg-gradient-to-r from-[#2563EB] to-[#3A86FF] shadow-[inset_0_1px_2px_rgba(0,0,0,0.18),0_3px_10px_rgba(58,134,255,0.32)]',
    iconOn: 'text-family-blue',
  },
  green: {
    trackOn:
      'bg-gradient-to-r from-[#15703E] to-[#1B8A4E] shadow-[inset_0_1px_2px_rgba(0,0,0,0.18),0_3px_10px_rgba(27,138,78,0.32)]',
    iconOn: 'text-deep-green',
  },
};

export const TactileSwitch: React.FC<TactileSwitchProps> = ({
  checked,
  onToggle,
  ariaLabel,
  accent = 'saffron',
  checkedIcon,
  uncheckedIcon,
}) => {
  const styles = ACCENT_STYLES[accent];

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className="group relative inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
    >
      <span
        className={`relative flex h-[30px] w-[54px] items-center rounded-full p-[3px] transition-all duration-300 ease-out ${
          checked
            ? styles.trackOn
            : 'bg-divider/90 shadow-[inset_0_1.5px_4px_rgba(20,21,39,0.16)] dark:bg-white/14 dark:shadow-[inset_0_1.5px_4px_rgba(0,0,0,0.5)]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-[0_2px_6px_rgba(20,21,39,0.22),inset_0_1px_1px_rgba(255,255,255,0.9)] transition-all duration-400 ease-[cubic-bezier(0.34,1.38,0.64,1)] group-active:w-7 ${
            checked
              ? `translate-x-6 group-active:translate-x-5 ${styles.iconOn}`
              : 'translate-x-0 text-text-secondary'
          }`}
        >
          {checked
            ? checkedIcon ?? null
            : uncheckedIcon ?? null}
        </span>
      </span>
    </button>
  );
};
