/**
 * Theme management utility.
 *
 * Supports three modes:
 *   'light'  — always light
 *   'dark'   — always dark
 *   'device' — follows the OS preference (prefers-color-scheme)
 *
 * State is persisted to localStorage under THEME_STORAGE_KEY and reflected
 * on document.documentElement via data-theme-mode, data-theme-resolved, the
 * 'dark' CSS class, and color-scheme. Cross-tab sync is handled by the
 * storage event subscription.
 */

export type ThemeMode = 'light' | 'dark' | 'device';
export type ResolvedThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'theme-mode';
export const DEFAULT_THEME_MODE: ThemeMode = 'dark';
export const DARK_THEME_CLASS = 'dark';
const THEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export function isThemeMode(value: unknown): value is ThemeMode {
    return value === 'light' || value === 'dark' || value === 'device';
}

export function normalizeThemeModePreference(raw: unknown, fallback: ThemeMode = DEFAULT_THEME_MODE): ThemeMode {
    return isThemeMode(raw) ? raw : fallback;
}

export function resolveThemeMode(mode: ThemeMode, prefersDark: boolean): ResolvedThemeMode {
    if (mode === 'device') {
        return prefersDark ? 'dark' : 'light';
    }
    return mode;
}

export function getSystemThemePreference(win: Window = window): boolean {
    return typeof win.matchMedia === 'function'
        ? win.matchMedia(THEME_MEDIA_QUERY).matches
        : DEFAULT_THEME_MODE === 'dark';
}

export function readStoredThemeMode(storage: Storage = window.localStorage): ThemeMode | null {
    try {
        const storedValue = storage.getItem(THEME_STORAGE_KEY);
        return isThemeMode(storedValue) ? storedValue : null;
    } catch {
        return null;
    }
}

export function persistThemeMode(mode: ThemeMode, storage: Storage = window.localStorage): void {
    try {
        storage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
        // Ignore storage write failures; the in-memory UI still reflects the choice.
    }
}

export function readThemeModeFromDocument(doc: Document = document): ThemeMode {
    return normalizeThemeModePreference(doc.documentElement.dataset.themeMode);
}

export function getPreferredThemeMode(doc: Document = document, win: Window = window): ThemeMode {
    return readStoredThemeMode(win.localStorage) ?? readThemeModeFromDocument(doc);
}

export function applyThemeMode(
    mode: ThemeMode,
    doc: Document = document,
    win: Window = window,
): ResolvedThemeMode {
    const resolvedMode = resolveThemeMode(mode, getSystemThemePreference(win));
    const root = doc.documentElement;

    root.dataset.themeMode = mode;
    root.dataset.themeResolved = resolvedMode;
    root.classList.toggle(DARK_THEME_CLASS, resolvedMode === 'dark');
    root.style.colorScheme = resolvedMode;

    return resolvedMode;
}

export function subscribeToSystemThemeChanges(
    onChange: () => void,
    win: Window = window,
): () => void {
    if (typeof win.matchMedia !== 'function') return () => undefined;

    const mediaQuery = win.matchMedia(THEME_MEDIA_QUERY);
    const handler = () => onChange();

    if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handler);
        return () => mediaQuery.removeEventListener('change', handler);
    }

    // Safari < 14 fallback
    mediaQuery.addListener(handler);
    return () => mediaQuery.removeListener(handler);
}

export function subscribeToThemeStorage(
    onChange: (mode: ThemeMode) => void,
    win: Window = window,
): () => void {
    const handler = (event: StorageEvent) => {
        if (event.key !== THEME_STORAGE_KEY) return;
        const nextMode = normalizeThemeModePreference(event.newValue);
        onChange(nextMode);
    };

    win.addEventListener('storage', handler);
    return () => win.removeEventListener('storage', handler);
}
