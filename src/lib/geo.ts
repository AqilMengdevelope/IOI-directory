/**
 * IOI City Mall on the map (WGS84). From Wikipedia's infobox; listings agree to within ~150 m.
 * https://en.wikipedia.org/wiki/IOI_City_Mall
 */
export const MALL_LOCATION = { lat: 2.9701, lng: 101.7149 };

/**
 * A phone this close to the mall's centre counts as being at the mall. The building with its car parks
 * runs roughly 700 m east to west, and indoor GPS readings drift by tens of metres.
 */
export const AT_MALL_RADIUS_M = 600;

const EARTH_RADIUS_M = 6_371_000;

/** Great-circle distance in metres between two lat/lng points. */
export function distanceMetres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "850 m" under a kilometre, "12.4 km" beyond. */
export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.round(metres / 10) * 10} m`;
  return `${(metres / 1000).toFixed(metres < 10_000 ? 1 : 0)} km`;
}
