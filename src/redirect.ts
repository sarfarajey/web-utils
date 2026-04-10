/**
 * Post-auth redirect sanitization.
 *
 * Prevents XSS and open-redirect attacks when redirecting users to a
 * caller-supplied path after login. Only accepts same-origin relative paths;
 * rejects external URLs, protocol-relative URLs, and backslash-based bypasses.
 *
 * Configurable auth prefix (default: '/auth') is always blocked as a
 * redirect destination to prevent redirect loops.
 */

const DEFAULT_AUTH_PREFIX = '/auth';

function normalizeTrailingSlash(pathname: string): string {
    if (pathname === '/' || pathname.endsWith('/')) return pathname;
    const lastSegment = pathname.split('/').pop() ?? '';
    if (lastSegment.includes('.')) return pathname; // file path — no trailing slash
    return `${pathname}/`;
}

/**
 * Validate and sanitize a redirect path.
 *
 * @param value         The raw path string (e.g. from a query param).
 * @param authPrefix    Paths starting with this prefix are rejected (default: '/auth').
 * @returns             The sanitized path with normalized trailing slash, or null if invalid.
 */
export function sanitizeRedirectPath(
    value: string | null | undefined,
    authPrefix = DEFAULT_AUTH_PREFIX,
): string | null {
    if (typeof value !== 'string') return null;

    const trimmed = value.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) return null;

    let parsed: URL;
    try {
        parsed = new URL(trimmed, 'https://local.invalid');
    } catch {
        return null;
    }

    if (parsed.origin !== 'https://local.invalid') return null;
    if (parsed.pathname.startsWith(authPrefix)) return null;

    return `${normalizeTrailingSlash(parsed.pathname)}${parsed.search}${parsed.hash}`;
}

/**
 * Extract and sanitize a `redirect` query param from a URL search string.
 *
 * @param search  `window.location.search` or equivalent.
 */
export function getSafeRedirectFromSearch(search: string): string | null {
    const params = new URLSearchParams(search);
    return sanitizeRedirectPath(params.get('redirect'));
}

/**
 * Resolve the post-auth redirect destination.
 *
 * @param search    `window.location.search` or equivalent.
 * @param fallback  Path to use when no valid `?redirect=` param is present.
 */
export function getPostAuthRedirect(search: string, fallback = '/'): string {
    return getSafeRedirectFromSearch(search) ?? fallback;
}
