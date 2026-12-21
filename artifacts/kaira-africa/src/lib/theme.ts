export type KairaTheme = 'light' | 'dark' | 'system';

let systemThemeQuery: MediaQueryList | null = null;
let systemThemeListener: (() => void) | null = null;

/** Apply and persist the appearance preference for every route, including public/auth screens. */
export function applyKairaTheme(theme: KairaTheme): void {
  if (typeof window === 'undefined') return;

  if (systemThemeQuery && systemThemeListener) {
    if (typeof systemThemeQuery.removeEventListener === 'function') {
      systemThemeQuery.removeEventListener('change', systemThemeListener);
    } else {
      systemThemeQuery.removeListener(systemThemeListener);
    }
  }

  const root = window.document.documentElement;
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const useDark = theme === 'dark' || (theme === 'system' && query.matches);
    root.classList.toggle('dark', useDark);
    root.style.colorScheme = useDark ? 'dark' : 'light';
  };

  apply();
  systemThemeQuery = theme === 'system' ? query : null;
  systemThemeListener = theme === 'system' ? apply : null;

  if (systemThemeQuery && systemThemeListener) {
    if (typeof systemThemeQuery.addEventListener === 'function') {
      systemThemeQuery.addEventListener('change', systemThemeListener);
    } else {
      systemThemeQuery.addListener(systemThemeListener);
    }
  }

  try {
    window.localStorage.setItem('kaira-theme', theme);
  } catch {
    // Appearance still applies for this session when browser storage is unavailable.
  }
}

/** Run before React renders so saved/system appearance is correct on every entry route. */
export function initializeKairaTheme(): void {
  if (typeof window === 'undefined') return;
  let theme: KairaTheme = 'system';
  try {
    const savedTheme = window.localStorage.getItem('kaira-theme');
    if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
      theme = savedTheme;
    }
  } catch {
    // Use the device appearance when local storage is unavailable.
  }
  applyKairaTheme(theme);
}
