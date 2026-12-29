/**
 * Finds positions written in a chat message: MGRS grids and decimal
 * latitude/longitude pairs. Pure functions, no access to the page.
 *
 * MGRS is matched in capitals only ("31U DQ 12345 67890", "31UDQ1234567890"),
 * 100 m precision or finer: in lower case and with fewer digits ordinary text
 * such as "12 lat 2020" would turn into a grid.
 */
import { toPoint } from 'mgrs';

export interface Position {
    /** What the button shows: the grid or the pair in a normalised spelling */
    label: string;
    lat: number;
    lon: number;
}

export const MAX_POSITIONS = 6;
const MAX_TEXT = 8000;

// zone 1-60, latitude band, 100 km square, then easting and northing with equal digit counts
const MGRS = /(?<![A-Za-z0-9])(\d{1,2}) ?([C-HJ-NP-X]) ?([A-HJ-NP-Z]{2}) ?(?:(\d{3,5}) (\d{3,5})|(\d{6,10}))(?![A-Za-z0-9])/g;
// two decimal numbers with at least four decimals each: "48.85837, 2.29448"
const LAT_LON = /(?<![\d.,-])(-?\d{1,2}\.\d{4,7})\s*[,;]\s*(-?\d{1,3}\.\d{4,7})(?![\d.])/g;

function fromMgrs(match: RegExpExecArray): Position | null {
    const [, zone, band, square, east, north, joined] = match;
    const digits = joined ?? `${east}${north}`;
    if (digits.length % 2 !== 0 || (east !== undefined && east.length !== north.length)) return null;
    if (Number(zone) < 1 || Number(zone) > 60) return null;

    const half = digits.length / 2;
    try {
        const [lon, lat] = toPoint(`${zone}${band}${square}${digits}`);
        if (!inRange(lat, lon)) return null;
        return { label: `${zone}${band} ${square} ${digits.slice(0, half)} ${digits.slice(half)}`, lat, lon };
    } catch {
        return null;    // letters that do not form a grid
    }
}

function fromLatLon(match: RegExpExecArray): Position | null {
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (!inRange(lat, lon)) return null;
    return { label: `${lat.toFixed(5)}, ${lon.toFixed(5)}`, lat, lon };
}

function inRange(lat: number, lon: number): boolean {
    return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

/** Positions in the order they appear in the text, each once, at most MAX_POSITIONS */
export function findPositions(text: string): Position[] {
    if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT);
    // Coordinates copied out of ATAK carry invisible direction marks between their parts
    // (U+200E), and text pasted from other apps non-breaking or thin spaces, or two in a row
    text = text.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\p{Zs}\t]+/gu, ' ');

    const found: Array<{ at: number; position: Position }> = [];
    for (const [pattern, read] of [[MGRS, fromMgrs], [LAT_LON, fromLatLon]] as const) {
        for (const match of text.matchAll(pattern)) {
            const position = read(match);
            if (position) found.push({ at: match.index, position });
        }
    }

    const seen = new Set<string>();
    return found
        .sort((a, b) => a.at - b.at)
        .map((item) => item.position)
        .filter((position) => !seen.has(position.label) && seen.add(position.label))
        .slice(0, MAX_POSITIONS);
}
