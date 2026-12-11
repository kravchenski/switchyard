import { completionRejection } from './client.ts';

const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://chat.deepseek.com';

export async function checkDeepSeekToken(token: string, fetchFn: typeof fetch = fetch): Promise<string | undefined> {
    const response = await fetchFn(`${baseUrl}/api/v0/users/current`, {
        headers: { authorization: `Bearer ${token}`, origin: baseUrl, referer: `${baseUrl}/` },
    });
    if (!response.ok) return `HTTP ${response.status}`;
    return completionRejection(await response.json().catch(() => null));
}
