import crypto from 'node:crypto';

const HOP_BY_HOP_HEADERS = new Set([
    'connection',
    'content-length',
    'keep-alive',
    'proxy-authenticate',
    'proxy-authorization',
    'te',
    'trailer',
    'transfer-encoding',
    'upgrade'
]);

export function bearerToken(header: unknown) {
    if (typeof header !== 'string') return null;
    const match = /^Bearer\s+(.+)$/i.exec(header.trim());
    return match?.[1]?.trim() || null;
}

export function tokenMatches(token: string | null, expected: string | undefined) {
    if (!expected) return true;
    if (!token) return false;
    const actual = Buffer.from(token);
    const reference = Buffer.from(expected);
    if (actual.length !== reference.length) {
        crypto.timingSafeEqual(reference, reference);
        return false;
    }
    return crypto.timingSafeEqual(actual, reference);
}

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function hostnameOf(value: string) {
    try {
        return new URL(value.includes('://') ? value : `http://${value}`).hostname.toLowerCase();
    } catch {
        return null;
    }
}

function isLocalHostname(hostname: string | null) {
    return hostname !== null && (LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost'));
}

export function isLoopbackAddress(address: string | undefined) {
    const ip = (address ?? '').toLowerCase().replace(/^::ffff:/, '');
    return ip === '::1' || /^127(\.\d{1,3}){3}$/.test(ip);
}

export function isLocalPeer(server: unknown, request: Request) {
    if (!server || typeof server !== 'object' || !('requestIP' in server) || typeof server.requestIP !== 'function') return true;
    const peer: unknown = server.requestIP(request);
    return isLoopbackAddress(peer && typeof peer === 'object' && 'address' in peer && typeof peer.address === 'string' ? peer.address : undefined);
}

/** Parses a comma-separated origin list; "none" turns it off. */
export function parseOrigins(value: string | undefined): ReadonlySet<string> {
    const origins = (value ?? '').split(',').map(origin => origin.trim().toLowerCase().replace(/\/+$/, '')).filter(Boolean);
    return new Set(origins.filter(origin => origin !== 'none'));
}

/** Local requests are sent to localhost from a local page, a trusted origin (such as the browser extension) or no page at all. */
export function isLocalRequest(request: Request, trustedOrigins: ReadonlySet<string> = new Set()) {
    const host = request.headers.get('host') ?? new URL(request.url).host;
    if (!isLocalHostname(hostnameOf(host))) return false;
    const origin = request.headers.get('origin');
    return !origin || isLocalHostname(hostnameOf(origin)) || trustedOrigins.has(origin.toLowerCase());
}

export function isForwardableResponseHeader(name: string) {
    return !HOP_BY_HOP_HEADERS.has(name.toLowerCase());
}
