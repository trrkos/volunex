import { useState, useEffect, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return mode === 'dark';
}

function getStoredMode(): ThemeMode {
  const stored = localStorage.getItem('theme');
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  return 'system';
}

export function useDarkMode() {
  const [mode, setMode] = useState<ThemeMode>(getStoredMode);
  const [isDark, setIsDark] = useState(() => resolveIsDark(getStoredMode()));

  useEffect(() => {
    const resolved = resolveIsDark(mode);
    setIsDark(resolved);
    document.documentElement.classList.toggle('dark', resolved);
    localStorage.setItem('theme', mode);
  }, [mode]);

  useEffect(() => {
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setIsDark(e.matches);
      document.documentElement.classList.toggle('dark', e.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [mode]);

  const toggle = useCallback(() => {
    setMode((prev) => (resolveIsDark(prev) ? 'light' : 'dark'));
  }, []);

  return { isDark, mode, setMode, toggle } as const;
}
