/**
 * Unread chat rooms: the number on the chat button, and telling the person while the
 * chat is out of sight.
 *
 * All the plugin ever learns is how many rooms have unread notifications. The number
 * comes from the chat server's map-links module; host.ts decides whose message counts.
 * No message text, sender or room name reaches CloudTAK.
 *
 * Whether to be told is each person's own choice, kept in their browser. The
 * configuration only sets what applies until they choose.
 */
import type { PluginAPI } from '@tak-ps/cloudtak';
import { KEYS } from './keys.ts';
import { state } from './store.ts';
import { currentT } from './i18n.ts';
import { announcers as extra } from './extension.ts';

export const UNREAD_MESSAGE = 'cloudtak-matrix-chat/unread';
const MAX_ROOMS = 9999;

/** Turn untrusted message data into a room count, or null when it is anything else */
export function readUnread(data: unknown): number | null {
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;

    const raw = data as Record<string, unknown>;
    if (raw.type !== UNREAD_MESSAGE || raw.v !== 1 || Object.keys(raw).length !== 3) return null;
    return Number.isInteger(raw.rooms) && (raw.rooms as number) >= 0 && (raw.rooms as number) <= MAX_ROOMS ? raw.rooms as number : null;
}

/** What a person is told: the chat's name, a count, and where a click should lead */
export interface Notice {
    title: string;
    body: string;
    /** Route of the chat panel inside CloudTAK */
    path: string;
}

/** One way of telling the person. Both calls may fail or do nothing; neither may throw into the plugin. */
export interface Announcer {
    announce(notice: Notice): void | Promise<void>;
    clear(): void | Promise<void>;
}
export type AnnouncerFactory = (api: PluginAPI) => Announcer;

/** The browser's own notification, shown by the CloudTAK page once the person has allowed it */
const browser: AnnouncerFactory = (api) => {
    let shown: Notification | undefined;
    return {
        announce(notice) {
            if (browserPermission() !== 'granted') return;
            shown?.close();
            shown = new Notification(notice.title, { body: notice.body, tag: KEYS.menu });
            shown.onclick = () => {
                globalThis.focus?.();
                void api.router.push(notice.path);
                shown?.close();
            };
        },
        clear() {
            shown?.close();
            shown = undefined;
        }
    };
};

let active: Announcer[] = [];
let chatPath = '/';

function each(run: (announcer: Announcer) => void | Promise<void>): void {
    for (const announcer of active) {
        try {
            void Promise.resolve(run(announcer)).catch(() => { /* telling is best effort */ });
        } catch { /* telling is best effort */ }
    }
}

export function startNotify(api: PluginAPI): void {
    active = [browser, ...extra].map((make) => make(api));
    try {
        chatPath = api.router.resolve({ name: KEYS.route }).fullPath;
    } catch { /* route not registered: a click leads to the map */ }

    try {
        const stored = globalThis.localStorage?.getItem(KEYS.choice);
        state.choice = stored === '1' ? true : stored === '0' ? false : null;
    } catch {
        state.choice = null;
    }
}

export function stopNotify(): void {
    each((announcer) => announcer.clear());
    active = [];
    state.unread = 0;
}

/** The chat reported its unread rooms; `inSight` says whether the person is looking at the chat */
export function unreadChanged(rooms: number, inSight: boolean): void {
    const before = state.unread;
    state.unread = rooms;

    if (rooms === 0) {
        each((announcer) => announcer.clear());
    } else if (notifying() && rooms > before && !inSight) {
        const notice: Notice = { title: state.config?.name ?? currentT().generic, body: `${currentT().unreadRooms}: ${rooms}`, path: chatPath };
        each((announcer) => announcer.announce(notice));
    }
}

/** The person has the chat in front of them: nothing more to point at */
export function seen(): void {
    each((announcer) => announcer.clear());
}

/** Whether this person is told about new messages: their own choice, else the configuration's default */
export function notifying(): boolean {
    return state.choice ?? state.config?.notifications ?? false;
}

export function browserPermission(): NotificationPermission | 'unsupported' {
    return 'Notification' in globalThis ? Notification.permission : 'unsupported';
}

/** Store the person's choice; switching on asks the browser for permission if it was never asked */
export async function chooseNotify(on: boolean): Promise<void> {
    state.choice = on;
    try {
        globalThis.localStorage?.setItem(KEYS.choice, on ? '1' : '0');
    } catch { /* private mode: the choice lasts until the page is closed */ }

    if (on && browserPermission() === 'default') {
        try {
            await Notification.requestPermission();
        } catch { /* the badge still works without it */ }
    }
    if (!on) each((announcer) => announcer.clear());
}
