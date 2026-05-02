import { useCallback, useLayoutEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

function applyLightTheme() {
  document.documentElement.classList.remove('dark');
  try {
    localStorage.setItem('theme', 'light');
  } catch {
    // Ignore storage restrictions; the DOM class is the source of truth for the demo.
  }
}

export function useDarkMode() {
  const [mode, setInternalMode] = useState<ThemeMode>('light');

  useLayoutEffect(() => {
    applyLightTheme();
    setInternalMode('light');
  }, []);

  const setMode = useCallback((_nextMode: ThemeMode) => {
    applyLightTheme();
    setInternalMode('light');
  }, []);

  const toggle = useCallback(() => {
    setMode('light');
  }, [setMode]);

  return { isDark: false, mode, setMode, toggle } as const;
}
