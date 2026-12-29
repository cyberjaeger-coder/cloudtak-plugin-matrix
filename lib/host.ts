/**
 * The one frame the chat runs in.
 *
 * Element runs in one place at a time, and a frame that is moved within the page starts
 * over. So there is a single frame, created under <body> and never moved. A view (the
 * panel or the window) lends it a place: the frame is laid over that view's slot and
 * follows it around. With no view the frame is out of sight, and it stays loaded only
 * while the person wants to be told about new messages; otherwise it is removed.
 *
 * This is also the only place that listens to the chat, and it listens to nothing but
 * this frame at the configured address: map requests and the unread count.
 */
import type { PluginAPI } from '@tak-ps/cloudtak';
import { FRAME_SANDBOX } from './config.ts';
import { KEYS } from './keys.ts';
import { state } from './store.ts';
import { readFocus, showOnMap, clearMark } from './focus.ts';
import { readUnread, unreadChanged, notifying, seen } from './notify.ts';

let api: PluginAPI | undefined;
let frame: HTMLIFrameElement | undefined;
let slot: HTMLElement | undefined;
let placed = '';

const AWAY = 'position: fixed; border: 0; left: -10000px; top: 0; width: 440px; height: 600px; visibility: hidden';

/** What the frame was built from: when it changes, the frame is built anew */
function built(): string {
    const config = state.config;
    return config ? `${config.chatUrl} ${config.allow.join(' ')} ${config.name}` : '';
}

function create(): HTMLIFrameElement {
    const config = state.config!;
    const element = document.createElement('iframe');
    element.dataset.role = KEYS.frame;
    element.dataset.built = built();
    element.setAttribute('title', config.name);
    element.setAttribute('allow', config.allow.join('; '));
    element.setAttribute('sandbox', FRAME_SANDBOX);
    element.setAttribute('referrerpolicy', 'no-referrer');
    element.style.cssText = AWAY;
    element.setAttribute('src', config.chatUrl);
    document.body.append(element);
    placed = '';
    return element;
}

function remove(): void {
    frame?.remove();
    frame = undefined;
    unreadChanged(0, true);
    if (api) clearMark(api.map);
}

/**
 * The z-index the slot's surroundings have among the page's top layers. The frame takes
 * the same one and, coming later in the page, is drawn just above them: over its own
 * panel or window, under whatever CloudTAK puts above those.
 */
function layerOf(element: HTMLElement): string {
    let layer = 'auto';
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
        const own = getComputedStyle(node).zIndex;
        if (own && own !== 'auto') layer = own;
    }
    return layer;
}

function place(): void {
    if (!frame) return;

    if (!slot) {
        if (placed !== 'away') frame.style.cssText = AWAY;
        placed = 'away';
        frame.dataset.place = 'away';
        return;
    }

    const box = slot.getBoundingClientRect();
    const layer = layerOf(slot);
    const where = `${box.left} ${box.top} ${box.width} ${box.height} ${layer}`;
    if (where === placed) return;
    placed = where;
    frame.dataset.place = 'view';
    frame.style.cssText = `position: fixed; border: 0; left: ${box.left}px; top: ${box.top}px; width: ${box.width}px; height: ${box.height}px; z-index: ${layer}`;
}

/** Keep the frame on its slot while the slot moves: panels resize, windows are dragged */
function follow(): void {
    place();
    if (!slot || !frame) return;
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(follow);
    else (setTimeout(follow, 100) as { unref?: () => void }).unref?.();
}

/** Bring the frame in line with the configuration, the views and the person's choice */
export function settle(): void {
    const wanted = api !== undefined && state.config !== null && (slot !== undefined || notifying());

    if (frame && (!wanted || frame.dataset.built !== built())) remove();
    if (wanted && !frame) frame = create();
    place();
}

/** A view offers its slot: the chat shows there from now on */
export function lend(element: HTMLElement): void {
    const idle = slot === undefined;
    slot = element;
    settle();
    seen();
    if (idle) follow();
}

/**
 * A view is going away. The frame goes out of sight at once; whether it is removed is
 * decided a moment later, so that a view opening in the same breath (window closed,
 * panel takes over) finds the chat as it was.
 */
export function reclaim(element: HTMLElement): void {
    if (slot !== element) return;
    slot = undefined;
    place();
    setTimeout(settle, 0);
}

/** Start the chat over, as "Reload chat" promises */
export function reload(): void {
    remove();
    settle();
}

function inSight(): boolean {
    return slot !== undefined && document.visibilityState === 'visible' && document.hasFocus();
}

function onMessage(event: MessageEvent): void {
    const config = state.config;
    if (!config || !frame || event.source !== frame.contentWindow || event.origin !== new URL(config.chatUrl).origin) return;

    const rooms = readUnread(event.data);
    if (rooms !== null) {
        unreadChanged(rooms, inSight());
        return;
    }

    const focus = config.mapLinks && api ? readFocus(event.data) : null;
    if (focus && api) {
        showOnMap(api.map, focus);
        state.shown = { label: focus.label };
    }
}

export function startHost(cloudtak: PluginAPI): void {
    api = cloudtak;
    window.addEventListener('message', onMessage);
    settle();
}

export function stopHost(): void {
    window.removeEventListener('message', onMessage);
    slot = undefined;
    remove();
    api = undefined;
}
