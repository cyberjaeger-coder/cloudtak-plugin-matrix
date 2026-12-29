/**
 * Where the configuration lives, in order of authority:
 *
 *  1. server   CloudTAK's per-plugin settings (14.7+). Everyone reads, only
 *              System Administrators write. When this store exists it is the
 *              only place a configuration can be changed.
 *  2. embedded A configuration compiled into a site build. Fixed.
 *  3. local    This browser's storage. Only used when neither of the above
 *              exists (CloudTAK older than 14.7 with the generic build).
 *
 * Whatever comes out of any store is validated again before use.
 */
import { reactive } from 'vue';
import { validateConfig, parseConfig, serializeConfig } from './config.ts';
import type { ChatConfig } from './config.ts';
import { EMBEDDED } from './embedded.ts';
import { KEYS } from './keys.ts';

export type Source = 'server' | 'embedded' | 'local' | 'none';

interface SettingsApi {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<unknown>;
    delete(key: string): Promise<unknown>;
}

export const state = reactive({
    config: null as ChatConfig | null,
    source: 'none' as Source,
    /** CloudTAK offers a server-side settings store for this plugin */
    serverStore: false,
    loaded: false,
    floatOpen: false,
    /** Rooms with unread notifications, as the chat last reported */
    unread: 0,
    /** The person's own choice about notifications; null until they make one */
    choice: null as boolean | null,
    /** The position the chat last asked the map to show */
    shown: null as { label: string } | null
});

const SERVER_TIMEOUT_MS = 5000;

/** CloudTAK 14.7+ exposes `api.settings` to uploaded plugins; older versions and compiled-in plugins do not */
export function settingsOf(api: unknown): SettingsApi | undefined {
    try {
        const settings = (api as { settings?: Partial<SettingsApi> }).settings;
        if (settings && typeof settings.get === 'function' && typeof settings.set === 'function' && typeof settings.delete === 'function') {
            return settings as SettingsApi;
        }
    } catch {
        // Accessing api.settings throws for compiled-in plugins
    }
    return undefined;
}

function timeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), ms);
        promise.then(
            (value) => { clearTimeout(timer); resolve(value); },
            (err: unknown) => { clearTimeout(timer); reject(err instanceof Error ? err : new Error(String(err))); }
        );
    });
}

function embedded(): ChatConfig | null {
    const result = validateConfig(EMBEDDED);
    return result.ok ? result.config : null;
}

function readLocal(): ChatConfig | null {
    try {
        const stored = globalThis.localStorage?.getItem(KEYS.local);
        if (!stored) return null;
        const result = parseConfig(stored);
        return result.ok ? result.config : null;
    } catch {
        return null;
    }
}

/** Which store an upload would go to, or 'none' when the configuration is fixed */
export function writableStore(): 'server' | 'local' | 'none' {
    if (state.serverStore) return 'server';
    if (embedded()) return 'none';
    return 'local';
}

function set(config: ChatConfig | null, source: Source): void {
    state.config = config;
    state.source = config ? source : 'none';
}

export async function loadConfig(api: unknown): Promise<void> {
    const settings = settingsOf(api);
    state.serverStore = settings !== undefined;

    if (settings) {
        try {
            const result = validateConfig(await timeout(settings.get(KEYS.setting), SERVER_TIMEOUT_MS));
            if (result.ok) {
                set(result.config, 'server');
                state.loaded = true;
                return;
            }
        } catch {
            // Offline or the server refused: fall through to what this build carries
        }
    }

    const built = embedded();
    if (built) {
        set(built, 'embedded');
    } else if (!settings) {
        set(readLocal(), 'local');
    } else {
        set(null, 'none');
    }

    state.loaded = true;
}

/** Store a validated configuration. Throws when the store refuses (for the server: not an administrator). */
export async function saveConfig(api: unknown, config: ChatConfig): Promise<void> {
    const target = writableStore();

    if (target === 'server') {
        const settings = settingsOf(api);
        if (!settings) throw new Error('No server store');
        await settings.set(KEYS.setting, JSON.parse(serializeConfig(config)));
        set(config, 'server');
    } else if (target === 'local') {
        globalThis.localStorage.setItem(KEYS.local, serializeConfig(config));
        set(config, 'local');
    } else {
        throw new Error('Configuration is fixed in this build');
    }
}

/** Remove the stored configuration and fall back to whatever remains */
export async function removeConfig(api: unknown): Promise<void> {
    if (state.source === 'server') {
        const settings = settingsOf(api);
        if (!settings) throw new Error('No server store');
        await settings.delete(KEYS.setting);
    } else if (state.source === 'local') {
        globalThis.localStorage.removeItem(KEYS.local);
    } else {
        throw new Error('Nothing to remove');
    }

    const built = embedded();
    set(built, 'embedded');
}

/** For tests */
export function resetState(): void {
    state.config = null;
    state.source = 'none';
    state.serverStore = false;
    state.loaded = false;
    state.floatOpen = false;
    state.unread = 0;
    state.choice = null;
    state.shown = null;
}
