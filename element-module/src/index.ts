/**
 * Element Web module for a chat framed in CloudTAK with the Matrix Chat plugin.
 *
 * - Grids and coordinates in messages become buttons; a click tells the page
 *   the chat is framed in to centre its map there.
 * - The number of rooms with unread notifications is reported to that page, so
 *   it can show a badge and notify while the chat is out of sight.
 * - Signing in works from inside the frame: the sign-in pages open in a window
 *   of their own and the frame finishes the sign-in (see signin.ts).
 *
 * It does nothing unless config.json names the map's address, and then only in
 * a chat that runs inside a frame, or in the window such a chat opened for its
 * sign-in:
 *
 *     "modules": ["/modules/map-links/index.js"],
 *     "cloudtak_map_links": { "map_origins": ["https://map.example.org"] }
 *
 * Add "report_unread": false there to keep the unread count inside the chat.
 *
 * What leaves the chat, to those addresses only:
 * - per click: { type, v, lat, lon, label }
 * - when the unread count changes: { type, v, rooms }
 * No message text, sender or room name.
 */
import type { Api, Module, ModuleFactory } from '@element-hq/element-web-module-api';
import type * as ReactNamespace from 'react';
import { findPositions } from './positions.ts';
import type { Position } from './positions.ts';
import { unreadRooms } from './unread.ts';
import { callbackOf, handBack, signInByWindow, signInTexts } from './signin.ts';

export { findPositions, unreadRooms, callbackOf, handBack, signInByWindow, signInTexts };

export const CONFIG_KEY = 'cloudtak_map_links';

declare module '@element-hq/element-web-module-api' {
    interface Config {
        [CONFIG_KEY]?: unknown;
    }
}

export const MESSAGE_TYPE = 'cloudtak-matrix-chat/focus';
export const UNREAD_TYPE = 'cloudtak-matrix-chat/unread';
const TEXT_TYPES = new Set(['m.text', 'm.notice', 'm.emote']);
const TITLES: Record<string, string> = { en: 'Show on the map', pl: 'Pokaż na mapie' };

/** The https origins listed in the module's configuration; anything else is dropped */
export function mapOrigins(raw: unknown): string[] {
    const list = (raw as { map_origins?: unknown } | undefined)?.map_origins;
    if (!Array.isArray(list)) return [];

    return list.flatMap((item) => {
        try {
            const url = new URL(String(item));
            return url.protocol === 'https:' && url.origin === String(item).replace(/\/$/, '') ? [url.origin] : [];
        } catch {
            return [];
        }
    });
}

class MapLinksModule implements Module {
    public static readonly moduleApiVersion = '^2.0.0';

    public constructor(private readonly api: Api) {}

    /** Tell the framing page how many rooms have unread notifications, now and at every change */
    private reportUnread(origins: string[]): void {
        let reported = -1;
        const report = (): void => {
            const rooms = unreadRooms(document.title);
            if (rooms === reported) return;
            reported = rooms;
            for (const origin of origins) window.parent.postMessage({ type: UNREAD_TYPE, v: 1, rooms }, origin);
        };

        new MutationObserver(report).observe(document.head, { subtree: true, childList: true, characterData: true });
        report();
    }

    public async load(): Promise<void> {
        const origins = mapOrigins(this.api.config.get(CONFIG_KEY));
        if (origins.length === 0) return;

        const texts = signInTexts(this.api.i18n.language);
        if (window.parent === window) {
            // Not framed. If a framed chat opened this window for its sign-in, the frame
            // finishes it: the chat must not start here, so loading never ends.
            if (handBack(window, texts)) await new Promise(() => {});
            return;
        }
        signInByWindow(window, texts);

        if ((this.api.config.get(CONFIG_KEY) as { report_unread?: unknown }).report_unread !== false) {
            this.reportUnread(origins);
        }

        const React = (window as unknown as { React: typeof ReactNamespace }).React;
        const title = TITLES[this.api.i18n.language.slice(0, 2)] ?? TITLES.en;

        const show = (position: Position): void => {
            const message = { type: MESSAGE_TYPE, v: 1, lat: position.lat, lon: position.lon, label: position.label };
            // A page at any other address does not receive it: the browser checks the target origin
            for (const origin of origins) window.parent.postMessage(message, origin);
        };

        // The filter and the renderer both need the positions of the message being drawn
        let last: { body: string; positions: Position[] } = { body: '', positions: [] };
        const positionsIn = (content: Record<string, unknown>): Position[] => {
            const body = content.body;
            if (typeof body !== 'string' || !TEXT_TYPES.has(String(content.msgtype))) return [];
            if (body !== last.body) last = { body, positions: findPositions(body) };
            return last.positions;
        };

        this.api.customComponents.registerMessageRenderer(
            (event) => event.type === 'm.room.message' && positionsIn(event.content).length > 0,
            (props, original) => React.createElement(
                React.Fragment,
                null,
                original?.(),
                React.createElement(
                    'div',
                    { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px' } },
                    positionsIn(props.mxEvent.content).map((position) => React.createElement(
                        'button',
                        {
                            key: position.label,
                            type: 'button',
                            title: title,
                            'aria-label': `${title}: ${position.label}`,
                            'data-map-link': position.label,
                            onClick: () => show(position),
                            style: BUTTON
                        },
                        React.createElement(
                            'svg',
                            { width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true, style: { flexShrink: 0 } },
                            React.createElement('circle', { cx: 12, cy: 12, r: 7 }),
                            React.createElement('path', { d: 'M12 1v6M12 17v6M1 12h6M17 12h6' })
                        ),
                        React.createElement('span', { style: LABEL }, position.label)
                    ))
                )
            )
        );
    }
}

const BUTTON = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    font: 'inherit',
    fontSize: '0.85em',
    padding: '1px 8px',
    borderRadius: '10px',
    border: '1px solid var(--cpd-color-border-interactive-secondary, currentColor)',
    background: 'transparent',
    color: 'var(--cpd-color-text-action-accent, inherit)',
    cursor: 'pointer',
    // one line, and no wider than the message: in a narrow panel the label is cut, not the layout
    whiteSpace: 'nowrap',
    maxWidth: '100%'
} as const;

const LABEL = { overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 } as const;

export default MapLinksModule satisfies ModuleFactory;
