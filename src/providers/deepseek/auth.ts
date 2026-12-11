import { prompt } from '../../utils/prompt.ts';
import { askHidden } from '../../utils/hiddenPrompt.ts';
import {
    addDeepSeekAccount,
    loadDeepSeekAccounts,
    removeDeepSeekAccount,
    type DeepSeekAccount
} from './accounts.ts';
import { completionRejection } from './client.ts';
import { normalizeToken } from '../../core/accounts/token.ts';

const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://chat.deepseek.com';

export async function checkDeepSeekToken(token: string, fetchFn: typeof fetch = fetch): Promise<string | undefined> {
    const response = await fetchFn(`${baseUrl}/api/v0/users/current`, {
        headers: { authorization: `Bearer ${token}`, origin: baseUrl, referer: `${baseUrl}/` },
    });
    if (!response.ok) return `HTTP ${response.status}`;
    return completionRejection(await response.json().catch(() => null));
}

export async function addDeepSeekAccountFromToken(options: {
    replaceId?: string;
    ask?: (question: string) => Promise<string>;
    check?: (token: string) => Promise<string | undefined>;
    save?: (account: DeepSeekAccount) => void;
} = {}) {
    console.log('\n======================================================');
    console.log(options.replaceId ? `New token for DeepSeek account: ${options.replaceId}` : 'Adding a DeepSeek account from a token');
    console.log('1. Sign in at chat.deepseek.com in your usual browser.');
    console.log('2. DevTools (F12) > Application > Local Storage > https://chat.deepseek.com');
    console.log('3. Copy the value of "userToken" (the whole JSON or just its "value").');
    console.log('The token gives full access to the account; it is saved only in session/deepseek.');
    console.log('======================================================');
    const token = normalizeToken(await (options.ask ?? askHidden)('DeepSeek userToken (hidden): '));
    if (!token) throw new Error('No token entered');
    const rejected = await (options.check ?? checkDeepSeekToken)(token);
    if (rejected) throw new Error(`DeepSeek did not accept this token: ${rejected}`);
    const id = options.replaceId || `deepseek_${Date.now()}`;
    (options.save ?? addDeepSeekAccount)({ id, token, cookies: [], invalid: false, resetAt: null });
    console.log(`DeepSeek account ${id} saved.`);
    return id;
}

function printAccounts(accounts: DeepSeekAccount[]) {
    console.log('\nDeepSeek accounts:');
    if (!accounts.length) console.log('  (none)');
    accounts.forEach((account, index) => {
        const status = account.invalid ? '❌ Invalid' : '✅ OK';
        console.log(`${String(index + 1).padStart(2, ' ')} | ${account.id} | ${status}`);
    });
}

async function pickAccount(question: string) {
    const accounts = loadDeepSeekAccounts();
    printAccounts(accounts);
    if (!accounts.length) return null;
    const choice = Number(await prompt(question));
    return Number.isInteger(choice) && choice >= 1 && choice <= accounts.length ? accounts[choice - 1] : null;
}

export async function reloginDeepSeekAccountInteractive() {
    const account = await pickAccount('Account number to sign in again: ');
    if (!account) return;
    await addDeepSeekAccountFromToken({ replaceId: account.id });
}

export async function removeDeepSeekAccountInteractive() {
    const account = await pickAccount('Account number to remove: ');
    if (!account) return;
    const confirmation = await prompt(`Remove ${account.id}? (y/N): `);
    if (confirmation.toLowerCase() === 'y') removeDeepSeekAccount(account.id);
}

export async function runDeepSeekAccountMenu() {
    while (true) {
        const accounts = loadDeepSeekAccounts();
        printAccounts(accounts);
        console.log('\n=== DeepSeek menu ===');
        console.log('1 - Add an account with a token from your browser');
        console.log('2 - Replace the token of an account');
        console.log('3 - Start the proxy (default)');
        console.log('4 - Remove an account');
        let choice = await prompt('Your choice (Enter = 3): ');
        if (!choice) choice = '3';
        const report = (error: unknown) => console.log(error instanceof Error ? error.message : error);
        if (choice === '1') await addDeepSeekAccountFromToken().catch(report);
        else if (choice === '2') await reloginDeepSeekAccountInteractive().catch(report);
        else if (choice === '4') await removeDeepSeekAccountInteractive();
        else if (choice === '3') {
            if (accounts.some(account => !account.invalid)) return;
            console.log('At least one valid DeepSeek account is required.');
        }
    }
}
