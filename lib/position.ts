/** Format a WGS84 position as "lat, lon" with 5 decimals (about 1 m) */
export function formatPosition(lat: number, lon: number): string {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('Invalid position');
    if (lat < -90 || lat > 90) throw new Error('Latitude out of range');

    // Wrap longitude into [-180, 180); maps can report values past the antimeridian
    const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;

    return `${lat.toFixed(5)}, ${wrapped.toFixed(5)}`;
}
