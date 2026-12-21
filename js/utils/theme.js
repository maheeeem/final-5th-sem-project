/**
 * Open Schedule - Theme Manager (Light & Dark Mode)
 * Persists theme preference in localStorage and synchronizes with system preference.
 */

const THEME_KEY = 'open_schedule_theme';

export function getPreferredTheme() {
  if (typeof window === 'undefined' || !window.localStorage) return 'light';
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'dark' || stored === 'light') {
    return stored;
  }
  // If no preference stored, follow system dark mode
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyTheme(theme) {
  const effective = theme === 'system'
    ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme;

  document.documentElement.setAttribute('data-theme', effective);
  if (theme !== 'system') {
    localStorage.setItem(THEME_KEY, effective);
  } else {
    localStorage.removeItem(THEME_KEY);
  }
  return effective;
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || getPreferredTheme();
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

// Auto-apply on load
if (typeof window !== 'undefined') {
  applyTheme(getPreferredTheme());

  // Listen to system theme changes if no explicit user override
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem(THEME_KEY)) {
      applyTheme(e.matches ? 'dark' : 'light');
    }
  });
}
