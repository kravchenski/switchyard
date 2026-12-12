export interface BrowserToolDefinition {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
}

type BrowserToolContent =
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string };

export interface BrowserToolResult {
    content: BrowserToolContent[];
    isError?: boolean;
}

export interface BridgeSocket {
    send(data: string): void;
    close(code?: number, reason?: string): void;
}

export interface ToolListStore {
    load(): string | undefined;
    save(value: string): void;
}

type ExtensionMessage =
    | { type: 'hello'; version?: unknown; tools?: unknown }
    | { type: 'result'; id: string; result: BrowserToolResult }
    | { type: 'ping' };

interface PendingCall {
    resolve(result: BrowserToolResult): void;
    timer: ReturnType<typeof setTimeout>;
}

const DEFAULT_CALL_TIMEOUT_MS = 120_000;
const MAX_TOOLS = 100;
const MAX_DESCRIPTION_LENGTH = 2048;
const MAX_SCHEMA_LENGTH = 16_384;
const MAX_VERSION_LENGTH = 64;
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseTool(value: unknown): BrowserToolDefinition[] {
    if (!isRecord(value)) return [];
    const { name, description, inputSchema } = value;
    if (typeof name !== 'string' || !TOOL_NAME.test(name)) return [];
    if (!isRecord(inputSchema) || JSON.stringify(inputSchema).length > MAX_SCHEMA_LENGTH) return [];
    return [{ name, description: typeof description === 'string' ? description.slice(0, MAX_DESCRIPTION_LENGTH) : '', inputSchema }];
}

function parseTools(value: unknown): BrowserToolDefinition[] | undefined {
    return Array.isArray(value) ? value.slice(0, MAX_TOOLS).flatMap(parseTool) : undefined;
}

function errorResult(text: string): BrowserToolResult {
    return { content: [{ type: 'text', text }], isError: true };
}

/** Connects MCP clients to the browser extension: one extension socket, many tool calls matched by id. */
export class BrowserHub {
    private socket: BridgeSocket | undefined;
    private extensionVersion: string | undefined;
    private toolList: BrowserToolDefinition[] | undefined;
    private readonly pending = new Map<string, PendingCall>();
    private nextId = 0;

    constructor(private readonly store?: ToolListStore, private readonly callTimeoutMs = DEFAULT_CALL_TIMEOUT_MS) {}

    get connected() {
        return this.socket !== undefined;
    }

    status() {
        return { connected: this.connected, extensionVersion: this.extensionVersion, tools: this.tools().length };
    }

    /** Tools the extension offered, remembered across restarts so agents see them before the browser connects. */
    tools(): BrowserToolDefinition[] {
        if (!this.toolList) {
            try {
                const saved = this.store?.load();
                this.toolList = (saved ? parseTools(JSON.parse(saved)) : undefined) ?? [];
            } catch {
                this.toolList = [];
            }
        }
        return this.toolList;
    }

    close(socket: BridgeSocket) {
        if (this.socket === socket) this.detach();
    }

    private detach() {
        this.socket = undefined;
        this.extensionVersion = undefined;
        for (const [id, call] of this.pending) {
            clearTimeout(call.timer);
            call.resolve(errorResult('The browser extension disconnected before the tool finished'));
            this.pending.delete(id);
        }
    }

    private accept(socket: BridgeSocket) {
        const previous = this.socket;
        if (previous === socket) return;
        if (previous) {
            this.detach();
            previous.close(4000, 'Replaced by a newer connection');
        }
        this.socket = socket;
    }

    private hello(socket: BridgeSocket, version: unknown, offered: unknown) {
        const tools = parseTools(offered);
        if (!tools) return;
        this.accept(socket);
        this.extensionVersion = typeof version === 'string' ? version.slice(0, MAX_VERSION_LENGTH) : undefined;
        this.toolList = tools;
        this.store?.save(JSON.stringify(tools));
    }

    message(socket: BridgeSocket, raw: string) {
        let message: ExtensionMessage;
        try {
            message = JSON.parse(raw) as ExtensionMessage;
        } catch {
            return;
        }
        if (!isRecord(message)) return;
        if (message.type === 'ping') {
            socket.send(JSON.stringify({ type: 'pong' }));
        } else if (message.type === 'hello') {
            this.hello(socket, message.version, message.tools);
        } else if (message.type === 'result' && socket === this.socket) {
            const call = this.pending.get(message.id);
            if (!call) return;
            clearTimeout(call.timer);
            this.pending.delete(message.id);
            call.resolve(message.result ?? errorResult('The extension returned no result'));
        }
    }

    call(name: string, args: unknown): Promise<BrowserToolResult> {
        const socket = this.socket;
        if (!socket) {
            return Promise.resolve(errorResult('The Switchyard browser extension is not connected. Open Chrome with the extension installed and check that the bridge is on in its settings.'));
        }
        const id = String(++this.nextId);
        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                this.pending.delete(id);
                resolve(errorResult(`The browser did not answer ${name} within ${Math.round(this.callTimeoutMs / 1000)} s`));
            }, this.callTimeoutMs);
            this.pending.set(id, { resolve, timer });
            socket.send(JSON.stringify({ type: 'call', id, name, args: args ?? {} }));
        });
    }
}
