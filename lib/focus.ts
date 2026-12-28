/**
 * "Show on the map": the one thing the framed chat may ask of the map.
 *
 * A chat server that runs the map-links module (element-module/) turns grids
 * and coordinates in messages into buttons; a click posts a FOCUS message to
 * this page. ChatFrame accepts it only from the chat's own address and frame.
 * The message carries a position and a short label, nothing else, and all it
 * can do is move the map and mark the spot for a while.
 */
import type { PluginAPI } from '@tak-ps/cloudtak';

type MapGL = PluginAPI['map'];

export const FOCUS_MESSAGE = 'cloudtak-matrix-chat/focus';

export interface Focus {
    lat: number;
    lon: number;
    /** The grid or coordinates as written in the chat; shown as text only */
    label: string;
}

const KNOWN = new Set(['type', 'v', 'lat', 'lon', 'label']);
const LABEL = /^[A-Za-z0-9 .,+-]{1,40}$/;
const MARK = 'plugin-matrix-chat-focus';
const MIN_ZOOM = 14;
const MARK_SECONDS = 30;

function coordinate(value: unknown, limit: number): value is number {
    return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;
}

/** Turn untrusted message data into a Focus, or null when it is anything else */
export function readFocus(data: unknown): Focus | null {
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;

    const raw = data as Record<string, unknown>;
    if (raw.type !== FOCUS_MESSAGE || raw.v !== 1) return null;
    if (Object.keys(raw).some((key) => !KNOWN.has(key))) return null;
    if (!coordinate(raw.lat, 90) || !coordinate(raw.lon, 180)) return null;

    const label = typeof raw.label === 'string' && LABEL.test(raw.label) ? raw.label : `${raw.lat.toFixed(5)}, ${raw.lon.toFixed(5)}`;
    return { lat: raw.lat, lon: raw.lon, label };
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Take the mark off the map; safe to call when there is none */
export function clearMark(map: MapGL): void {
    if (timer) clearTimeout(timer);
    timer = undefined;
    try {
        if (map.getLayer(MARK)) map.removeLayer(MARK);
        if (map.getSource(MARK)) map.removeSource(MARK);
    } catch { /* the map or its style is gone: nothing left to remove */ }
}

/** Centre the map on the position, zooming in if it is far out, and ring the spot for half a minute */
export function showOnMap(map: MapGL, focus: Focus): void {
    const center: [number, number] = [focus.lon, focus.lat];
    map.flyTo({ center, zoom: Math.max(map.getZoom(), MIN_ZOOM) });

    clearMark(map);
    try {
        map.addSource(MARK, { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: center } } });
        map.addLayer({
            id: MARK,
            type: 'circle',
            source: MARK,
            paint: {
                'circle-radius': 14,
                'circle-color': '#ff3b30',
                'circle-opacity': 0.15,
                'circle-stroke-color': '#ff3b30',
                'circle-stroke-width': 3
            }
        });
        timer = setTimeout(() => clearMark(map), MARK_SECONDS * 1000);
    } catch { /* style still loading: the map has moved, the ring is skipped */ }
}
