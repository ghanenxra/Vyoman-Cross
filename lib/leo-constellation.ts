import * as satellite from 'satellite.js';
import type { TleRecord, ObserverLocation } from './types';
import seedSatellites from '@/data/satellites.json';

export interface LeoSatellite {
  noradId: number;
  name: string;
  category: 'station' | 'telescope' | 'starlink' | 'other';
  altKm: number;
  inclinationRad: number;
  raanRad: number;
  phaseRad: number;
  angularVelRadS: number;
  velocityKmS: number;
  tle?: TleRecord;
}

const EARTH_RADIUS_KM = 6371;
const MU_EARTH = 398600.4418; // km^3 / s^2
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Deterministic PRNG (Mulberry32) so all 10,000 satellites are reproducible across client & SSR */
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circularVelocityKmS(altKm: number): number {
  return Math.sqrt(MU_EARTH / (EARTH_RADIUS_KM + altKm));
}

function extractKeplerFromTle(tle: TleRecord): Omit<LeoSatellite, 'noradId' | 'name' | 'category' | 'tle'> {
  try {
    const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
    const now = new Date();
    const res = satellite.propagate(satrec, now);
    let altKm = 415;
    if (res.position && typeof res.position !== 'boolean') {
      const gmst = satellite.gstime(now);
      const gd = satellite.eciToGeodetic(res.position as satellite.EciVec3<number>, gmst);
      altKm = Math.min(495, Math.max(330, gd.height));
    }
    const velocityKmS = circularVelocityKmS(altKm);
    return {
      altKm,
      inclinationRad: satrec.inclo,
      raanRad: satrec.nodeo,
      phaseRad: satrec.mo,
      angularVelRadS: velocityKmS / (EARTH_RADIUS_KM + altKm),
      velocityKmS,
    };
  } catch {
    const altKm = 410;
    const velocityKmS = circularVelocityKmS(altKm);
    return {
      altKm,
      inclinationRad: 53 * DEG2RAD,
      raanRad: 0,
      phaseRad: 0,
      angularVelRadS: velocityKmS / (EARTH_RADIUS_KM + altKm),
      velocityKmS,
    };
  }
}

let cachedCatalog: LeoSatellite[] | null = null;

/**
 * Build the 10,000 active LEO satellite catalog (< 500 km altitude):
 *  - ~9,000 Starlink satellites (330-490 km)
 *  - ~1,000 Other LEO satellites (380-495 km, including ISS & Tiangong at 380-410 km)
 *  - Orbital speeds ~7.6 km/s
 */
export function getLeoConstellation(): LeoSatellite[] {
  if (cachedCatalog) return cachedCatalog;

  const rand = createRng(20261126);
  const list: LeoSatellite[] = [];

  let starlinkCount = 0;
  let otherCount = 0;
  for (const raw of seedSatellites as TleRecord[]) {
    const cat = raw.category || (raw.name.includes('STARLINK') ? 'starlink' : 'other');
    const kepler = extractKeplerFromTle(raw);
    if (raw.noradId === 25544 || raw.noradId === 48274) {
      kepler.altKm = raw.noradId === 25544 ? 408 : 392;
      kepler.velocityKmS = circularVelocityKmS(kepler.altKm);
      kepler.angularVelRadS = kepler.velocityKmS / (EARTH_RADIUS_KM + kepler.altKm);
    }
    list.push({
      noradId: raw.noradId,
      name: raw.name,
      category: cat,
      ...kepler,
      tle: raw,
    });
    if (cat === 'starlink') starlinkCount++;
    else otherCount++;
  }

  // Fill remaining Starlink shells up to 9,000 total (330-490 km)
  const starlinkTarget = 9000;
  const starlinkInclinations = [43, 53, 53.2, 70, 97.6];
  for (let i = starlinkCount; i < starlinkTarget; i++) {
    const plane = i % 72;
    const altKm = 330 + rand() * 160;
    const incDeg = starlinkInclinations[plane % starlinkInclinations.length] + (rand() - 0.5) * 0.4;
    const raanRad = ((plane / 72) * 360 + (rand() - 0.5) * 1.5) * DEG2RAD;
    const phaseRad = rand() * Math.PI * 2;
    const velocityKmS = circularVelocityKmS(altKm);

    list.push({
      noradId: 70000 + i,
      name: `STARLINK-${31000 + i}`,
      category: 'starlink',
      altKm,
      inclinationRad: incDeg * DEG2RAD,
      raanRad,
      phaseRad,
      angularVelRadS: velocityKmS / (EARTH_RADIUS_KM + altKm),
      velocityKmS,
    });
  }

  // Fill remaining Other LEO satellites up to 1,000 total (380-495 km)
  const otherTarget = 1000;
  const otherPrefixes = ['ONEWEB', 'IRIDIUM', 'PLANET', 'SPIRE', 'LEMUR', 'CAPELLA', 'ICEYE', 'CUBE-LEO', 'COSMOS', 'YAOGAN'];
  for (let i = otherCount; i < otherTarget; i++) {
    const prefix = otherPrefixes[i % otherPrefixes.length];
    const altKm = 380 + rand() * 115;
    const incDeg = 28 + rand() * 70;
    const raanRad = rand() * Math.PI * 2;
    const phaseRad = rand() * Math.PI * 2;
    const velocityKmS = circularVelocityKmS(altKm);

    list.push({
      noradId: 80000 + i,
      name: `${prefix}-${100 + i}`,
      category: 'other',
      altKm,
      inclinationRad: incDeg * DEG2RAD,
      raanRad,
      phaseRad,
      angularVelRadS: velocityKmS / (EARTH_RADIUS_KM + altKm),
      velocityKmS,
    });
  }

  cachedCatalog = list;
  return list;
}

/**
 * Fast geodetic propagation for any LeoSatellite at a given Date.
 */
export function getSatGeodeticAtTime(
  sat: LeoSatellite,
  date: Date,
): { lat: number; lng: number; alt: number; velocityKmS: number } {
  if (sat.tle) {
    try {
      const satrec = satellite.twoline2satrec(sat.tle.line1, sat.tle.line2);
      const res = satellite.propagate(satrec, date);
      if (res.position && typeof res.position !== 'boolean') {
        const gmst = satellite.gstime(date);
        const gd = satellite.eciToGeodetic(res.position as satellite.EciVec3<number>, gmst);
        let vel = sat.velocityKmS;
        if (res.velocity && typeof res.velocity !== 'boolean') {
          const v = res.velocity as satellite.EciVec3<number>;
          vel = Math.hypot(v.x, v.y, v.z);
        }
        return {
          lat: gd.latitude * RAD2DEG,
          lng: gd.longitude * RAD2DEG,
          alt: gd.height,
          velocityKmS: vel,
        };
      }
    } catch {
      // Fallback to Keplerian below
    }
  }

  const tSec = date.getTime() / 1000;
  const u = sat.phaseRad + sat.angularVelRadS * tSec;
  const sinU = Math.sin(u);
  const cosU = Math.cos(u);
  const sinI = Math.sin(sat.inclinationRad);
  const cosI = Math.cos(sat.inclinationRad);

  const earthRot = (2 * Math.PI * tSec) / 86164.0905;
  const omega = sat.raanRad - earthRot;
  const sinO = Math.sin(omega);
  const cosO = Math.cos(omega);

  const x = cosO * cosU - sinO * sinU * cosI;
  const y = sinO * cosU + cosO * sinU * cosI;
  const z = sinU * sinI;

  const lat = Math.asin(Math.max(-1, Math.min(1, z))) * RAD2DEG;
  const lng = Math.atan2(y, x) * RAD2DEG;

  return { lat, lng, alt: sat.altKm, velocityKmS: sat.velocityKmS };
}

/**
 * Compute full orbit ring (geodetic points for 1 revolution) for any LeoSatellite.
 */
export function computeLeoOrbitPoints(
  sat: LeoSatellite,
  steps: number = 180,
  baseDate: Date = new Date(),
): Array<{ lat: number; lng: number; alt: number }> {
  const periodSec = (2 * Math.PI) / sat.angularVelRadS;
  const stepMs = (periodSec * 1000) / steps;
  const pts: Array<{ lat: number; lng: number; alt: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const d = new Date(baseDate.getTime() + i * stepMs);
    pts.push(getSatGeodeticAtTime(sat, d));
  }
  return pts;
}

/**
 * Compute observer look angles (azimuth, elevation, range) for any LeoSatellite.
 */
export function computeLeoObserverLook(
  sat: LeoSatellite,
  observer: ObserverLocation,
  date: Date = new Date(),
): {
  azimuthDeg: number;
  elevationDeg: number;
  rangeKm: number;
  lat: number;
  lng: number;
  alt: number;
  velocityKmS: number;
} {
  const geo = getSatGeodeticAtTime(sat, date);
  const satEcf = satellite.geodeticToEcf({
    latitude: geo.lat * DEG2RAD,
    longitude: geo.lng * DEG2RAD,
    height: geo.alt,
  });
  const obsGd = {
    latitude: observer.latitude * DEG2RAD,
    longitude: observer.longitude * DEG2RAD,
    height: (observer.elevationMeters || 0) / 1000,
  };
  const look = satellite.ecfToLookAngles(obsGd, satEcf);
  return {
    azimuthDeg: ((look.azimuth * RAD2DEG) % 360 + 360) % 360,
    elevationDeg: look.elevation * RAD2DEG,
    rangeKm: look.rangeSat,
    ...geo,
  };
}
