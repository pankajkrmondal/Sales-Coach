import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { ConfigProvider } from 'antd';
import { themes } from '../theme/index.js';

/**
 * Colour mode: "skyline" (the default, the look of the mera.work website) plus light and
 * dark (as in the aapna ATS). The choice is saved in localStorage ('sc.theme'); index.html
 * applies it before the first paint. The mode is written to <html data-theme> so the
 * CSS variables in global.css follow it, and the matching Ant Design theme is provided
 * to every component.
 */
const STORAGE_KEY = 'sc.theme';
const DEFAULT_MODE = 'skyline';
export const THEME_MODES = ['skyline', 'light', 'dark'];
const THEME_COLOR = { skyline: '#5a32d6', light: '#7a922e', dark: '#0a0e0c' };

const ThemeContext = createContext({ mode: DEFAULT_MODE, isDark: false, setTheme: () => {}, toggleTheme: () => {} });

function initialMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'merawork') return 'skyline'; // earlier name of the same theme
    if (THEME_MODES.includes(stored)) return stored;
  } catch {
    /* storage unavailable */
  }
  return DEFAULT_MODE;
}

function save(mode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(initialMode);

  useLayoutEffect(() => {
    const el = document.documentElement;
    el.setAttribute('data-theme', mode);
    el.style.colorScheme = mode === 'dark' ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[mode]);
  }, [mode]);

  const setTheme = useCallback((next) => {
    if (!THEME_MODES.includes(next)) return;
    save(next);
    setMode(next);
  }, []);

  /** Flips between light and dark (kept for callers that only know two modes). */
  const toggleTheme = useCallback(() => {
    setMode((m) => {
      const next = m === 'dark' ? 'light' : 'dark';
      save(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ mode, isDark: mode === 'dark', setTheme, toggleTheme }),
    [mode, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider theme={themes[mode]}>{children}</ConfigProvider>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
