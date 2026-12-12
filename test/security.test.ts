import { describe, expect, test } from 'bun:test';

import { bearerToken, isExtensionOrigin, isForwardableResponseHeader, isFromWebPage, isJsonRequest, isLocalPeer, isLocalRequest, isLoopbackAddress, isSameOrigin, parseOrigins, parsePeers, tokenMatches } from '../src/gateway/security.ts';

describe('security boundaries', () => {
    test('protects the gateway with timing-safe bearer checks', () => {
        expect(bearerToken('Bearer local-secret')).toBe('local-secret');
        expect(bearerToken('Basic local-secret')).toBeNull();
        expect(tokenMatches('local-secret', 'local-secret')).toBeTrue();
        expect(tokenMatches('wrong', 'local-secret')).toBeFalse();
        expect(tokenMatches(null, undefined)).toBeTrue();
    });

    test('does not forward hop-by-hop upstream headers', () => {
        expect(isForwardableResponseHeader('content-type')).toBeTrue();
        expect(isForwardableResponseHeader('transfer-encoding')).toBeFalse();
        expect(isForwardableResponseHeader('Content-Length')).toBeFalse();
    });
});

describe('tokenMatches edge cases', () => {
    test('rejects tokens of different length and prefixes', () => {
        expect(tokenMatches('local', 'local-secret')).toBeFalse();
        expect(tokenMatches('local-secret-extra', 'local-secret')).toBeFalse();
        expect(tokenMatches('', 'local-secret')).toBeFalse();
    });

    test('compares multibyte tokens by bytes', () => {
        expect(tokenMatches('key-✓-€', 'key-✓-€')).toBeTrue();
        expect(tokenMatches('key-x-€', 'key-✓-€')).toBeFalse();
    });
});

describe('isLocalRequest', () => {
    const request = (headers: Record<string, string>) => isLocalRequest(new Request('http://unknown.invalid/', { headers }));

    test('accepts loopback hosts without a foreign origin', () => {
        expect(request({ host: 'localhost:3260' })).toBeTrue();
        expect(request({ host: '127.0.0.1:3260' })).toBeTrue();
        expect(request({ host: '[::1]:3260' })).toBeTrue();
        expect(request({ host: 'localhost:3260', origin: 'http://localhost:3000' })).toBeTrue();
    });

    test('rejects other hosts and rebinding names', () => {
        expect(request({ host: '192.168.1.20:3260' })).toBeFalse();
        expect(request({ host: 'attacker.example:3260' })).toBeFalse();
        expect(request({})).toBeFalse();
    });

    test('falls back to the request URL when there is no Host header', () => {
        expect(isLocalRequest(new Request('http://localhost/v1/models'))).toBeTrue();
        expect(isLocalRequest(new Request('http://gateway.lan/v1/models'))).toBeFalse();
    });

    test('rejects pages from other origins', () => {
        expect(request({ host: 'localhost:3260', origin: 'https://attacker.example' })).toBeFalse();
        expect(request({ host: '127.0.0.1:3260', origin: 'null' })).toBeFalse();
    });
});

describe('trusted extension origins', () => {
    const extension = 'chrome-extension://dammhajbcgfiiaokdhfchhncfaknaemj';
    const trusted = parseOrigins(` ${extension}/ , chrome-extension://other `);
    const request = (headers: Record<string, string>) => isLocalRequest(new Request('http://unknown.invalid/', { headers }), trusted);

    test('parses a comma-separated list', () => {
        expect([...trusted]).toEqual([extension, 'chrome-extension://other']);
        expect(parseOrigins('none').size).toBe(0);
        expect(parseOrigins(undefined).size).toBe(0);
    });

    test('accepts a trusted extension calling localhost', () => {
        expect(request({ host: '127.0.0.1:3260', origin: extension })).toBeTrue();
        expect(request({ host: 'localhost:3260', origin: 'chrome-extension://DAMMHAJBCGFIIAOKDHFCHHNCFAKNAEMJ' })).toBeTrue();
    });

    test('still rejects other extensions and non-local hosts', () => {
        expect(request({ host: '127.0.0.1:3260', origin: 'chrome-extension://someoneelse' })).toBeFalse();
        expect(request({ host: 'gateway.lan:3260', origin: extension })).toBeFalse();
        expect(isLocalRequest(new Request('http://localhost/', { headers: { origin: extension } }))).toBeFalse();
    });
});

describe('isLoopbackAddress', () => {
  test('accepts only addresses on this machine', () => {
    for (const address of ['127.0.0.1', '127.1.2.3', '::1', '::ffff:127.0.0.1']) expect(isLoopbackAddress(address)).toBe(true);
    for (const address of ['192.168.1.20', '10.0.0.5', '::ffff:10.0.0.5', '0.0.0.0', '', undefined]) expect(isLoopbackAddress(address)).toBe(false);
  });
});

describe('isLocalPeer', () => {
  const request = new Request('http://localhost/v1/models', { headers: { host: 'localhost' } });
  const from = (address: string) => ({ requestIP: () => ({ address }) });
  test('trusts the connection address, not the Host header', () => {
    expect(isLocalPeer(from('127.0.0.1'), request)).toBe(true);
    expect(isLocalPeer(from('192.168.1.20'), request)).toBe(false);
  });
  test('also trusts the networks listed in TRUSTED_PEERS, such as the Docker bridge', () => {
    const docker = parsePeers('172.16.0.0/12');
    expect(isLocalPeer(from('172.18.0.1'), request, docker)).toBe(true);
    expect(isLocalPeer(from('::ffff:172.17.0.1'), request, docker)).toBe(true);
    expect(isLocalPeer(from('172.32.0.1'), request, docker)).toBe(false);
    expect(isLocalPeer(from('192.168.1.20'), request, docker)).toBe(false);
  });

  test('ignores malformed TRUSTED_PEERS entries', () => {
    expect(parsePeers('nonsense, 10.0.0.0/33, ,10.1.2.3')).toHaveLength(1);
    expect(isLocalPeer(from('10.1.2.3'), request, parsePeers('10.1.2.3'))).toBe(true);
    expect(isLocalPeer(from('10.1.2.4'), request, parsePeers(undefined))).toBe(false);
  });

  test('trusts calls made inside the process, which have no connection', () => {
    expect(isLocalPeer(undefined, request)).toBe(true);
  });
});

describe('isExtensionOrigin', () => {
    const extension = 'chrome-extension://dammhajbcgfiiaokdhfchhncfaknaemj';

    test('accepts only a configured extension origin', () => {
        const trusted = parseOrigins(extension);
        expect(isExtensionOrigin(extension, trusted)).toBeTrue();
        expect(isExtensionOrigin('chrome-extension://DAMMHAJBCGFIIAOKDHFCHHNCFAKNAEMJ', trusted)).toBeTrue();
        expect(isExtensionOrigin('chrome-extension://someoneelse', trusted)).toBeFalse();
    });

    test('accepts any Chrome extension when none is configured', () => {
        expect(isExtensionOrigin('chrome-extension://someoneelse', new Set())).toBeTrue();
    });

    test('never accepts web pages or a missing origin', () => {
        for (const trusted of [new Set<string>(), parseOrigins('http://localhost:5173')]) {
            expect(isExtensionOrigin('http://localhost:5173', trusted)).toBeFalse();
            expect(isExtensionOrigin('https://attacker.example', trusted)).toBeFalse();
            expect(isExtensionOrigin('null', trusted)).toBeFalse();
            expect(isExtensionOrigin(null, trusted)).toBeFalse();
        }
    });
});

describe('isFromWebPage', () => {
    const extension = 'chrome-extension://dammhajbcgfiiaokdhfchhncfaknaemj';
    const trusted = parseOrigins(extension);
    const fromPage = (headers: Record<string, string>) => isFromWebPage(new Request('http://localhost/mcp', { method: 'POST', headers }), trusted);

    test('lets command-line clients and the extension through', () => {
        expect(fromPage({})).toBeFalse();
        expect(fromPage({ 'sec-fetch-site': 'none' })).toBeFalse();
        expect(fromPage({ origin: extension, 'sec-fetch-site': 'cross-site' })).toBeFalse();
    });

    test('flags requests a web page sent', () => {
        expect(fromPage({ origin: 'http://localhost:5173' })).toBeTrue();
        expect(fromPage({ origin: 'null' })).toBeTrue();
        expect(fromPage({ 'sec-fetch-site': 'same-site' })).toBeTrue();
        expect(fromPage({ 'sec-fetch-site': 'cross-site' })).toBeTrue();
        expect(fromPage({ origin: 'chrome-extension://someoneelse' })).toBeTrue();
    });
});

describe('isJsonRequest', () => {
    const json = (contentType?: string) => isJsonRequest(new Request('http://localhost/mcp', { method: 'POST', headers: contentType ? { 'content-type': contentType } : {} }));

    test('accepts application/json with or without parameters', () => {
        expect(json('application/json')).toBeTrue();
        expect(json('Application/JSON; charset=utf-8')).toBeTrue();
    });

    test('rejects bodies a page can send without a preflight', () => {
        expect(json('text/plain')).toBeFalse();
        expect(json('application/x-www-form-urlencoded')).toBeFalse();
        expect(json('multipart/form-data; boundary=x')).toBeFalse();
        expect(json()).toBeFalse();
    });
});

describe('isSameOrigin', () => {
    const same = (origin?: string) => isSameOrigin(new Request('http://127.0.0.1:3260/v1/chat/completions', { headers: { host: '127.0.0.1:3260', ...(origin ? { origin } : {}) } }));

    test('matches only the gateway origin', () => {
        expect(same('http://127.0.0.1:3260')).toBeTrue();
        expect(same('http://127.0.0.1:5173')).toBeFalse();
        expect(same('http://localhost:3260')).toBeFalse();
        expect(same('https://127.0.0.1:3260')).toBeFalse();
        expect(same()).toBeFalse();
    });
});
