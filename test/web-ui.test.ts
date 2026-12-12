import { describe, expect, test } from 'bun:test';

import { app, createWebApp } from '../src/web/server.ts';

async function pageFormatter() {
  const html = await (await app.fetch(new Request('http://localhost/'))).text();
  const source = html.slice(html.indexOf('function escapeHtml'), html.indexOf('prompt.focus();'));
  return new Function(`${source}; return formatHTML;`)() as (text: string) => string;
}

describe('web UI', () => {
  test('refuses API calls from other sites and hosts', async () => {
    const chat = (url: string, headers: Record<string, string> = {}) =>
      app.fetch(new Request(url, { method: 'POST', headers: { 'content-type': 'text/plain', ...headers }, body: '{"message":"hi"}' }));
    expect((await chat('http://localhost:3000/api/chat', { origin: 'https://attacker.example' })).status).toBe(403);
    expect((await chat('http://attacker.example:3000/api/chat')).status).toBe(403);
  });

  test('serves a script the browser can parse', async () => {
    const html = await (await app.fetch(new Request('http://localhost/'))).text();
    const script = html.slice(html.indexOf('<script>') + '<script>'.length, html.indexOf('</script>'));
    expect(() => new Function(script)).not.toThrow();
  });

  test('escapes HTML in model output before formatting it', async () => {
    const formatHTML = await pageFormatter();
    expect(formatHTML('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(formatHTML('**bold** and `<b>`')).toBe('<strong>bold</strong> and <code>&lt;b&gt;</code>');
    expect(formatHTML('```ts\nconst a = 1;\n```')).toBe('<pre><code>const a = 1;<br></code></pre>');
  });

  test('checks the peer address and only lends the gateway key to local peers', async () => {
    const remote = { requestIP: () => ({ address: '203.0.113.7', family: 'IPv4', port: 5000 }) };
    const loopback = { requestIP: () => ({ address: '127.0.0.1', family: 'IPv4', port: 5000 }) };
    const sent: Array<string | null> = [];
    const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      sent.push(new Headers(init?.headers).get('authorization'));
      return Response.json({ ok: true });
    }) as typeof fetch;
    const chat = (headers: Record<string, string> = {}) =>
      new Request('http://localhost:3000/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost', ...headers }, body: '{"message":"hi"}' });

    const open = createWebApp({ endpoint: 'http://gateway.test/api', fetch: fakeFetch });
    expect((await open.fetch(chat(), remote)).status).toBe(403);
    expect((await open.fetch(chat(), loopback)).status).toBe(200);

    const keyed = createWebApp({ apiKey: 'server-key', endpoint: 'http://gateway.test/api', fetch: fakeFetch });
    expect((await keyed.fetch(chat(), remote)).status).toBe(403);
    expect((await keyed.fetch(chat({ authorization: 'Bearer wrong' }), remote)).status).toBe(403);
    expect((await keyed.fetch(chat({ authorization: 'Bearer server-key' }), remote)).status).toBe(200);
    expect((await keyed.fetch(chat(), loopback)).status).toBe(200);
    expect(sent).toEqual([null, 'Bearer server-key', 'Bearer server-key']);

    const trusting = createWebApp({ endpoint: 'http://gateway.test/api', fetch: fakeFetch, trustedPeers: '203.0.113.0/24' });
    expect((await trusting.fetch(chat(), remote)).status).toBe(200);
  });
});
