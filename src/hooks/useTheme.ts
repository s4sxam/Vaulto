import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const STORAGE_KEY = 'vaulto-theme';

export function useTheme() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', darkMode ? '#090B14' : '#FF6B00');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
      };
    };

    if (prefersReduced || typeof doc.startViewTransition !== 'function') {
      setDarkMode((prev) => !prev);
      return;
    }

    // Pure GPU-composited opacity crossfade on flattened root textures (60-120fps)
    // avoids re-rasterizing backdrop-filter glass surfaces every frame, while
    // `.theme-switch-vt` keeps the switch orb live and un-ghosted on top.
    try {
      const next = !document.documentElement.classList.contains('dark');
      doc.startViewTransition(() => {
        flushSync(() => {
          document.documentElement.classList.toggle('dark', next);
          setDarkMode(next);
        });
      });
    } catch {
      setDarkMode((prev) => !prev);
    }
  }, []);

  return { darkMode, toggleDarkMode, setDarkMode };
}
