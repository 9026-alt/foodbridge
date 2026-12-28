const EARTH_RADIUS_KM = 6371;

function toRadians(degrees) {
  return (Number(degrees) * Math.PI) / 180;
}

/**
 * Calculates great-circle distance between two coordinates in kilometers
 * using the Haversine formula.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Computes a fast latitude/longitude bounding box for PostgreSQL index pre-filtering
 * before applying exact Haversine distance filtering.
 */
export function getBoundingBox(lat, lng, radiusKm) {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.cos(toRadians(lat));
  const lngDelta = radiusKm / (111.32 * Math.max(Math.abs(cosLat), 0.01));

  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLng: Math.max(-180, lng - lngDelta),
    maxLng: Math.min(180, lng + lngDelta),
  };
}
