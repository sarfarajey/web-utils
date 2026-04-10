/**
 * Environment detection utility for browser + SSR contexts.
 *
 * Distinguishes:
 *   'development' — localhost / 127.0.0.1, or Vite's import.meta.env.DEV
 *   'preview'     — user-supplied previewHosts, or *.pages.dev CF aliases
 *   'production'  — user-supplied productionHosts, or everything else
 *
 * Call configureEnv() once at app bootstrap before using getEnvironment().
 */

export type AppEnvironment = 'development' | 'preview' | 'production';

export interface EnvConfig {
    /** Hostnames (or domain suffixes) that resolve to 'production'. */
    productionHosts?: string[];
    /** Hostnames (or domain suffixes) that resolve to 'preview'. Cloudflare
     *  Pages `*.pages.dev` preview aliases are always treated as preview
     *  regardless of this list. */
    previewHosts?: string[];
    /**
     * Custom resolver — called before built-in hostname matching.
     * Return a value to short-circuit, or null to fall through to defaults.
     */
    resolveHost?: (host: string) => AppEnvironment | null;
}

let _config: EnvConfig = {};

/**
 * Configure the environment resolver. Call once at app bootstrap.
 *
 * @example
 * configureEnv({
 *   productionHosts: ['example.com', 'www.example.com'],
 *   previewHosts: ['preview.example.com'],
 * });
 */
export function configureEnv(config: EnvConfig): void {
    _config = config;
}

function resolveFromHostname(host: string): AppEnvironment {
    const { productionHosts = [], previewHosts = [], resolveHost } = _config;

    if (resolveHost) {
        const result = resolveHost(host);
        if (result != null) return result;
    }

    if (previewHosts.some((h) => host === h || host.endsWith(`.${h}`))) return 'preview';
    if (host.endsWith('.pages.dev')) return 'preview';
    if (productionHosts.some((h) => host === h || host.endsWith(`.${h}`))) return 'production';
    return 'production';
}

/**
 * Get the current runtime environment.
 *
 * Detection order:
 *   1. Vite dev mode (import.meta.env.DEV)
 *   2. localhost / 127.0.0.1
 *   3. configureEnv() host lists + *.pages.dev heuristic
 *   4. Default → 'production'
 */
export function getEnvironment(): AppEnvironment {
    try {
        // @ts-ignore — import.meta.env is Vite-specific; safe to access in non-Vite contexts
        if (import.meta.env?.DEV) return 'development';
    } catch {
        // Not a Vite environment
    }

    if (typeof window !== 'undefined') {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') return 'development';
        return resolveFromHostname(host);
    }

    return 'production';
}

/**
 * Returns true when a record's stored environment matches the current one.
 * Records with no environment field are treated as 'production' (legacy data).
 *
 * @param recordEnv  The `environment` field on a stored record.
 */
export function isCurrentEnv(recordEnv: string | undefined): boolean {
    const current = getEnvironment();
    const effectiveEnv = recordEnv || 'production';
    return effectiveEnv === current;
}
