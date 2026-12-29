/**
 * The configuration file: its shape, its limits and the only code that turns
 * untrusted input (an uploaded file, stored JSON) into a config the plugin uses.
 *
 * Rules that make it safe to accept from a file:
 *  - unknown keys are refused, so nothing unexpected (tokens, scripts) rides along
 *  - the chat address must be https, without credentials or fragment
 *  - browser features for the frame come from a fixed list
 *  - every text has a length limit and no control characters; texts are only
 *    ever rendered as text, never as HTML
 */

export const SCHEMA = 1;
export const MAX_BYTES = 16 * 1024;

export const FEATURES = [
    'microphone',
    'camera',
    'clipboard-read',
    'clipboard-write',
    'fullscreen',
    'display-capture'
] as const;
export type Feature = typeof FEATURES[number];

export const LANGUAGES = ['auto', 'en', 'pl'] as const;
export type Language = typeof LANGUAGES[number];

export interface ChatConfig {
    schema: 1;
    /** Shown in the menu, the window title and the settings page */
    name: string;
    /** Address of the Matrix web client (Element or compatible) to show */
    chatUrl: string;
    /** Browser features the framed client may use */
    allow: Feature[];
    /** Offer the floating window and its bottom-bar button */
    window: boolean;
    /** Offer "copy map centre position" */
    copyPosition: boolean;
    /** Let the chat centre the map on a grid clicked in a message (needs the map-links module on the chat server) */
    mapLinks: boolean;
    /** Tell people about new chat messages unless they switch it off; keeps the chat loaded while CloudTAK is open */
    notifications: boolean;
    language: Language;
    /** Optional line shown in the help box, e.g. who to contact */
    note: string;
}

export type ConfigErrorCode =
    | 'tooLarge' | 'notJson' | 'notObject' | 'unknownKey' | 'schema' | 'name'
    | 'url' | 'urlHttps' | 'urlCredentials' | 'urlFragment' | 'allow' | 'type' | 'note';

export interface ConfigError {
    code: ConfigErrorCode;
    field?: string;
}

export type ConfigResult =
    | { ok: true; config: ChatConfig }
    | { ok: false; errors: ConfigError[] };

const KNOWN = new Set(['schema', 'name', 'chatUrl', 'allow', 'window', 'copyPosition', 'mapLinks', 'notifications', 'language', 'note']);
const DEFAULT_ALLOW: Feature[] = ['microphone', 'clipboard-write', 'fullscreen'];

/** What the settings form starts from: a copy of the configuration in force, or the defaults */
export function draftOf(config: ChatConfig | null): ChatConfig {
    if (config) return { ...config, allow: [...config.allow] };

    return {
        schema: SCHEMA,
        name: '',
        chatUrl: 'https://',
        allow: [...DEFAULT_ALLOW],
        window: true,
        copyPosition: true,
        mapLinks: true,
        notifications: false,
        language: 'auto',
        note: ''
    };
}

// C0 controls, DEL, C1 controls, and the bidirectional overrides used to disguise text
// eslint-disable-next-line no-control-regex
const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;

function text(value: unknown, min: number, max: number): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    if (trimmed.length < min || trimmed.length > max || UNSAFE_TEXT.test(trimmed)) return undefined;
    return trimmed;
}

/** Check a chat address and return it in normalised form, or the reason it is refused */
export function checkUrl(value: unknown): { url: string } | { code: ConfigErrorCode } {
    if (typeof value !== 'string' || value.length > 512 || UNSAFE_TEXT.test(value) || /\s/u.test(value)) return { code: 'url' };

    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return { code: 'url' };
    }

    if (url.protocol !== 'https:') return { code: 'urlHttps' };
    if (url.username !== '' || url.password !== '') return { code: 'urlCredentials' };
    if (url.hash !== '') return { code: 'urlFragment' };
    if (url.hostname === '') return { code: 'url' };

    return { url: url.href };
}

/** Validate an already-parsed value */
export function validateConfig(input: unknown): ConfigResult {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
        return { ok: false, errors: [{ code: 'notObject' }] };
    }

    const raw = input as Record<string, unknown>;
    const errors: ConfigError[] = [];

    for (const key of Object.keys(raw)) {
        if (!KNOWN.has(key)) errors.push({ code: 'unknownKey', field: key });
    }

    if (raw.schema !== SCHEMA) errors.push({ code: 'schema' });

    const name = text(raw.name, 1, 40);
    if (name === undefined) errors.push({ code: 'name' });

    const checked = checkUrl(raw.chatUrl);
    if ('code' in checked) errors.push({ code: checked.code, field: 'chatUrl' });

    let allow = DEFAULT_ALLOW;
    if (raw.allow !== undefined) {
        if (!Array.isArray(raw.allow) || raw.allow.some((item) => !(FEATURES as readonly unknown[]).includes(item))) {
            errors.push({ code: 'allow' });
        } else {
            allow = FEATURES.filter((feature) => (raw.allow as unknown[]).includes(feature));
        }
    }

    for (const key of ['window', 'copyPosition', 'mapLinks', 'notifications'] as const) {
        if (raw[key] !== undefined && typeof raw[key] !== 'boolean') errors.push({ code: 'type', field: key });
    }

    if (raw.language !== undefined && !(LANGUAGES as readonly unknown[]).includes(raw.language)) {
        errors.push({ code: 'type', field: 'language' });
    }

    let note = '';
    if (raw.note !== undefined && raw.note !== '') {
        const value = text(raw.note, 0, 300);
        if (value === undefined) errors.push({ code: 'note' });
        else note = value;
    }

    if (errors.length > 0 || name === undefined || 'code' in checked) return { ok: false, errors };

    return {
        ok: true,
        config: {
            schema: SCHEMA,
            name,
            chatUrl: checked.url,
            allow,
            window: raw.window !== false,
            copyPosition: raw.copyPosition !== false,
            mapLinks: raw.mapLinks !== false,
            notifications: raw.notifications === true,
            language: (raw.language as Language | undefined) ?? 'auto',
            note
        }
    };
}

/** Validate the text of a configuration file */
export function parseConfig(source: string): ConfigResult {
    if (new TextEncoder().encode(source).length > MAX_BYTES) return { ok: false, errors: [{ code: 'tooLarge' }] };

    let parsed: unknown;
    try {
        parsed = JSON.parse(source);
    } catch {
        return { ok: false, errors: [{ code: 'notJson' }] };
    }

    return validateConfig(parsed);
}

/** The file a user downloads: stable key order, every field spelled out */
export function serializeConfig(config: ChatConfig): string {
    return JSON.stringify({
        schema: config.schema,
        name: config.name,
        chatUrl: config.chatUrl,
        allow: config.allow,
        window: config.window,
        copyPosition: config.copyPosition,
        mapLinks: config.mapLinks,
        notifications: config.notifications,
        language: config.language,
        note: config.note
    }, null, 4) + '\n';
}

export function hostOf(config: ChatConfig): string {
    return new URL(config.chatUrl).host;
}

/**
 * Sandbox for the chat frame. It lets the web client run as itself (scripts,
 * its own storage, forms, downloads, pop-ups for links and sign-in) but leaves
 * out top-navigation: the framed site cannot redirect the CloudTAK tab.
 */
export const FRAME_SANDBOX = [
    'allow-scripts',
    'allow-same-origin',
    'allow-forms',
    'allow-popups',
    'allow-popups-to-escape-sandbox',
    'allow-downloads',
    'allow-modals'
].join(' ');
