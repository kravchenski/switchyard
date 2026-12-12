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

type PeerNetwork = { base: number; mask: number };

function ipv4(address: string) {
    const parts = address.toLowerCase().replace(/^::ffff:/, '').split('.');
    if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return undefined;
    return parts.reduce((value, part) => value * 256 + Number(part), 0);
}

/** Parses TRUSTED_PEERS: comma-separated IPv4 addresses or CIDR ranges; malformed entries are skipped. */
export function parsePeers(value: string | undefined): PeerNetwork[] {
    return (value ?? '').split(',').map(entry => entry.trim()).filter(Boolean).flatMap(entry => {
        const [address, bits = '32'] = entry.split('/');
        const ip = ipv4(address ?? '');
        const prefix = Number(bits);
        if (ip === undefined || !/^\d{1,2}$/.test(bits) || prefix > 32) return [];
        const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
        return [{ base: (ip & mask) >>> 0, mask }];
    });
}

function inNetworks(address: string | undefined, networks: readonly PeerNetwork[]) {
    const ip = ipv4(address ?? '');
    return ip !== undefined && networks.some(network => ((ip & network.mask) >>> 0) === network.base);
}

export function isLocalPeer(server: unknown, request: Request, trusted: readonly PeerNetwork[] = []) {
    if (!server || typeof server !== 'object' || !('requestIP' in server) || typeof server.requestIP !== 'function') return true;
    const peer: unknown = server.requestIP(request);
    const address = peer && typeof peer === 'object' && 'address' in peer && typeof peer.address === 'string' ? peer.address : undefined;
    return isLoopbackAddress(address) || inNetworks(address, trusted);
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

const EXTENSION_SCHEME = 'chrome-extension://';

/** The configured extension origins, or any Chrome extension when none is configured; never a web page. */
export function isExtensionOrigin(origin: string | null, trustedOrigins: ReadonlySet<string>) {
    const value = origin?.toLowerCase() ?? '';
    return value.startsWith(EXTENSION_SCHEME) && (trustedOrigins.size === 0 || trustedOrigins.has(value));
}

/** Native clients such as the desktop app and command-line tools send neither Origin nor a cross-site Sec-Fetch-Site. */
export function isNativeClient(request: Request) {
    const site = request.headers.get('sec-fetch-site');
    return !request.headers.has('origin') && (site === null || site === 'none');
}

export function isFromWebPage(request: Request, trustedOrigins: ReadonlySet<string>) {
    return !isNativeClient(request) && !isExtensionOrigin(request.headers.get('origin'), trustedOrigins);
}

export function isSameOrigin(request: Request) {
    const url = new URL(request.url);
    const host = request.headers.get('host') ?? url.host;
    return request.headers.get('origin')?.toLowerCase() === `${url.protocol}//${host}`.toLowerCase();
}

export function isJsonRequest(request: Request) {
    const type = request.headers.get('content-type') ?? '';
    return type.split(';')[0]!.trim().toLowerCase() === 'application/json';
}

export function isForwardableResponseHeader(name: string) {
    return !HOP_BY_HOP_HEADERS.has(name.toLowerCase());
}
