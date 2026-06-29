// ──────────────────────────────────────────────────────────────────────────
// Geo-compliance service — Reg 6(2)(h), 4th & 11th Amendments.
//
// An attached medical college / hospital must be within 10 km BY ROAD of the
// dental college. The limit relaxes to 30 km ONLY when the college owns and
// manages a 100-bed general hospital on its own campus.
//
// Road distance is resolved in priority order:
//   1. Explicit manual / uploaded-proof distance (operator-entered).
//   2. Google Maps Distance Matrix API (when GOOGLE_MAPS_API_KEY is set).
//   3. Haversine straight-line distance from lat/lng × a road-winding factor
//      (graceful fallback so the app never crashes without an API key).
//
// Returns a normalised result the Application model + frontend badge consume.
// ──────────────────────────────────────────────────────────────────────────
import env from '../config/env.js';

export const GEO_RULE = {
  baseKm: 10,
  relaxedKm: 30,
  // Roads are rarely straight — scale crow-flies distance up when we only have
  // coordinates and no routing API. ~1.3 is a reasonable urban average.
  roadWindingFactor: 1.3,
  text:
    'Attached medical college must be ≤ 10 km by road (physically verified). ' +
    'Relaxable to 30 km only if the college owns & manages a 100-bed general ' +
    'hospital (Annexure I) on its own campus.',
};

const toRad = (deg) => (deg * Math.PI) / 180;

// Great-circle distance in km between two {lat,lng} points.
export function haversineKm(a, b) {
  if (!a || !b || a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  const R = 6371; // km
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Query Google Maps Distance Matrix for driving distance. Returns km or null.
async function googleRoadDistanceKm(origin, destination) {
  const key = env.googleMapsApiKey;
  if (!key || origin?.lat == null || destination?.lat == null) return null;
  try {
    const params = new URLSearchParams({
      origins: `${origin.lat},${origin.lng}`,
      destinations: `${destination.lat},${destination.lng}`,
      mode: 'driving',
      key,
    });
    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?${params}`;
    // Node 18+/24 has global fetch; abort after 6s so we never hang a request.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const data = await res.json();
    const meters = data?.rows?.[0]?.elements?.[0]?.distance?.value;
    return typeof meters === 'number' ? meters / 1000 : null;
  } catch {
    return null; // network/quota/key issues must never crash the workflow
  }
}

// Query the public OSRM router for free driving distance (no API key needed).
// Returns km or null. Used when no Google key is configured.
async function osrmRoadDistanceKm(origin, destination) {
  if (origin?.lat == null || destination?.lat == null) return null;
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=false`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const data = await res.json();
    const meters = data?.routes?.[0]?.distance;
    return typeof meters === 'number' ? meters / 1000 : null;
  } catch {
    return null; // network/quota issues must never crash the workflow
  }
}

/**
 * Resolve the road distance (km) and the source used.
 * @param attachment subset of Application.medicalAttachment
 * @returns { km, source } | { km: null, source: null }
 */
export async function resolveRoadDistance(attachment = {}) {
  const { dentalCollege, medical, roadDistanceKm, distanceSource } = attachment;

  // 1. Operator supplied a manual / uploaded-proof distance → trust it.
  if (roadDistanceKm != null && roadDistanceKm !== '' && distanceSource && distanceSource !== 'Google Maps') {
    return { km: Number(roadDistanceKm), source: distanceSource };
  }

  // 2. Google Maps Distance Matrix (when key + coordinates are present).
  const fromGoogle = await googleRoadDistanceKm(dentalCollege, medical);
  if (fromGoogle != null) return { km: Math.round(fromGoogle * 10) / 10, source: 'Google Maps' };

  // 3. Free OSRM road routing (no key) when coordinates are present.
  const fromOsrm = await osrmRoadDistanceKm(dentalCollege, medical);
  if (fromOsrm != null) return { km: Math.round(fromOsrm * 10) / 10, source: 'OpenStreetMap (OSRM)' };

  // 4. Haversine × winding factor fallback.
  const straight = haversineKm(dentalCollege, medical);
  if (straight != null) {
    return { km: Math.round(straight * GEO_RULE.roadWindingFactor * 10) / 10, source: 'Estimated (no API key)' };
  }

  // 4. Last resort: whatever distance was stored, else nothing.
  if (roadDistanceKm != null && roadDistanceKm !== '') return { km: Number(roadDistanceKm), source: distanceSource || 'Manual' };
  return { km: null, source: null };
}

/**
 * Evaluate Reg 6(2)(h) compliance for a medical attachment.
 * Pure given a resolved distance — safe for defensive/missing data.
 */
export function evaluateCompliance({ km, ownCampus100BedHospital, hospitalBeds }) {
  const ownsCampusHospital = !!ownCampus100BedHospital && Number(hospitalBeds || 0) >= 100;

  if (km == null) {
    return {
      status: 'Pending Proof',
      rule: 'Distance not measured',
      reason: 'Road distance to the attached medical college/hospital has not been measured. Provide coordinates, a Google Maps measurement, or upload distance proof.',
      limitKm: GEO_RULE.baseKm,
    };
  }
  if (km <= GEO_RULE.baseKm) {
    return {
      status: 'Passed',
      rule: '≤ 10 km',
      reason: `Medical college ${km} km by road — within the 10 km limit.`,
      limitKm: GEO_RULE.baseKm,
    };
  }
  if (km <= GEO_RULE.relaxedKm && ownsCampusHospital) {
    return {
      status: 'Relaxed',
      rule: '≤ 30 km + campus 100-bed hospital',
      reason: `Medical college ${km} km by road — within the 30 km relaxation (owns & runs a ${hospitalBeds}-bed campus hospital).`,
      limitKm: GEO_RULE.relaxedKm,
    };
  }
  const overRelaxed = km > GEO_RULE.relaxedKm;
  return {
    status: 'Failed',
    rule: overRelaxed ? '> 30 km' : '> 10 km, no campus hospital',
    reason: overRelaxed
      ? `Medical college ${km} km by road — exceeds even the 30 km relaxed limit.`
      : `Medical college ${km} km by road — exceeds the 10 km limit, and no owned campus 100-bed hospital qualifies for the 30 km relaxation.`,
    limitKm: ownsCampusHospital ? GEO_RULE.relaxedKm : GEO_RULE.baseKm,
  };
}

/**
 * End-to-end geo-compliance: resolve distance then evaluate the rule.
 * @returns { roadDistanceKm, distanceSource, compliance, googleMapsConfigured }
 */
export async function computeGeoCompliance(attachment = {}) {
  const { km, source } = await resolveRoadDistance(attachment);
  const compliance = evaluateCompliance({
    km,
    ownCampus100BedHospital: attachment.ownCampus100BedHospital,
    hospitalBeds: attachment.hospitalBeds,
  });
  return {
    roadDistanceKm: km,
    distanceSource: source,
    compliance: { ...compliance, evaluatedAt: new Date() },
    googleMapsConfigured: !!env.googleMapsApiKey,
  };
}

export default { computeGeoCompliance, evaluateCompliance, resolveRoadDistance, haversineKm, GEO_RULE };
