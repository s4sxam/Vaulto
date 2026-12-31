import React from 'react';

interface TactileSwitchProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  accent?: 'saffron' | 'purple' | 'blue' | 'green';
  checkedIcon?: React.ReactNode;
  uncheckedIcon?: React.ReactNode;
}

const BUTTER_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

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
      className="group relative inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
    >
      <span className="relative flex h-[30px] w-[54px] items-center overflow-hidden rounded-full p-[3px] bg-divider/90 shadow-[inset_0_1.5px_4px_rgba(20,21,39,0.16)] dark:bg-white/14 dark:shadow-[inset_0_1.5px_4px_rgba(0,0,0,0.5)]">
        {/* Opacity-crossfading accent track (zero box-shadow/gradient snap) */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full transition-opacity duration-[360ms] ${
            checked ? 'opacity-100' : 'opacity-0'
          } ${styles.trackOn}`}
          style={{ transitionTimingFunction: BUTTER_EASE }}
        />

        {/* Pure translate3d sliding thumb */}
        <span
          aria-hidden="true"
          className="relative z-10 h-6 w-6 will-change-transform transition-transform duration-[360ms]"
          style={{
            transitionTimingFunction: BUTTER_EASE,
            transform: checked ? 'translate3d(24px, 0, 0)' : 'translate3d(0, 0, 0)',
            backfaceVisibility: 'hidden',
          }}
        >
          {/* Separate inner scale wrapper so press squish never fights horizontal slide */}
          <span
            className={`relative flex h-full w-full items-center justify-center rounded-full bg-white shadow-[0_2px_6px_rgba(20,21,39,0.22),inset_0_1px_1px_rgba(255,255,255,0.9)] transition-transform duration-150 ease-out group-hover:scale-[1.05] group-active:scale-[0.92] ${
              checked ? styles.iconOn : 'text-text-secondary'
            }`}
          >
            {checkedIcon !== undefined || uncheckedIcon !== undefined ? (
              <>
                <span
                  className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    checked
                      ? 'scale-100 rotate-0 opacity-100'
                      : 'scale-75 -rotate-45 opacity-0'
                  }`}
                >
                  {checkedIcon ?? null}
                </span>
                <span
                  className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    checked
                      ? 'scale-75 rotate-45 opacity-0'
                      : 'scale-100 rotate-0 opacity-100'
                  }`}
                >
                  {uncheckedIcon ?? null}
                </span>
              </>
            ) : null}
          </span>
        </span>
      </span>
    </button>
  );
};
