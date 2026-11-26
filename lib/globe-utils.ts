import * as THREE from 'three';
import worldBorders from '@/data/world-borders.json';
import {
  type LeoSatellite,
  computeLeoOrbitPoints,
  getSatGeodeticAtTime,
  computeLeoObserverLook,
} from './leo-constellation';

export const EARTH_RADIUS_KM = 6371;
export const GLOBE_RADIUS = 2.5;
const VISUAL_ALT_SCALE = 2.0;

/**
 * Convert geodetic coordinates (lat, lng, altitude in km) to Three.js Cartesian Vector3.
 */
export function latLngAltToVector3(
  lat: number,
  lng: number,
  altKm: number = 0,
  globeRadius: number = GLOBE_RADIUS,
): THREE.Vector3 {
  const phi = (lat * Math.PI) / 180;
  const theta = (lng * Math.PI) / 180;
  const r = globeRadius * (1 + (altKm / EARTH_RADIUS_KM) * VISUAL_ALT_SCALE);

  return new THREE.Vector3(
    -r * Math.cos(phi) * Math.cos(theta),
    r * Math.sin(phi),
    r * Math.cos(phi) * Math.sin(theta),
  );
}

/**
 * Write geodetic coordinates directly into a Float32Array at offset (zero allocation for 10k swarm).
 */
export function writeLatLngAltToBuffer(
  lat: number,
  lng: number,
  altKm: number,
  out: Float32Array,
  offset: number,
  globeRadius: number = GLOBE_RADIUS,
): void {
  const phi = (lat * Math.PI) / 180;
  const theta = (lng * Math.PI) / 180;
  const r = globeRadius * (1 + (altKm / EARTH_RADIUS_KM) * VISUAL_ALT_SCALE);
  const cosPhi = Math.cos(phi);

  out[offset] = -r * cosPhi * Math.cos(theta);
  out[offset + 1] = r * Math.sin(phi);
  out[offset + 2] = r * cosPhi * Math.sin(theta);
}

export function computeOrbitPath3D(
  sat: LeoSatellite,
  steps: number = 240,
  baseTime: Date = new Date(),
): THREE.Vector3[] {
  return computeLeoOrbitPoints(sat, steps, baseTime).map((p) =>
    latLngAltToVector3(p.lat, p.lng, p.alt),
  );
}

export function computeGroundTrack3D(
  sat: LeoSatellite,
  steps: number = 180,
  baseTime: Date = new Date(),
): THREE.Vector3[] {
  return computeLeoOrbitPoints(sat, steps, baseTime).map((p) =>
    latLngAltToVector3(p.lat, p.lng, 0, GLOBE_RADIUS + 0.01),
  );
}

export function getLiveSatelliteState(
  sat: LeoSatellite,
  now: Date = new Date(),
) {
  const geo = getSatGeodeticAtTime(sat, now);
  return {
    position3D: latLngAltToVector3(geo.lat, geo.lng, geo.alt),
    surface3D: latLngAltToVector3(geo.lat, geo.lng, 0, GLOBE_RADIUS + 0.01),
    lat: geo.lat,
    lng: geo.lng,
    alt: geo.alt,
    velocityKmS: geo.velocityKmS,
    periodMinutes: (2 * Math.PI) / sat.angularVelRadS / 60,
    inclinationDeg: (sat.inclinationRad * 180) / Math.PI,
  };
}

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function degToCompass(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  return COMPASS_POINTS[Math.round(normalized / 45) % 8];
}

export function getSunVector3(date: Date = new Date()): THREE.Vector3 {
  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;
  const sunLng = -(utcHours - 12) * 15;
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 0));
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86400000);
  const sunLat = 23.44 * Math.sin(((dayOfYear - 80) * 2 * Math.PI) / 365.25);
  return latLngAltToVector3(sunLat, sunLng, 0, 10).normalize();
}

export function computeObserverTelemetry(
  sat: LeoSatellite,
  observer: { latitude: number; longitude: number; elevationMeters?: number },
  now: Date = new Date(),
) {
  const look = computeLeoObserverLook(sat, observer, now);
  const sunDir = getSunVector3(now);
  const satDir = latLngAltToVector3(look.lat, look.lng, look.alt).normalize();
  const isEclipsed = satDir.dot(sunDir) < -0.1;

  return {
    azimuthDeg: look.azimuthDeg,
    elevationDeg: look.elevationDeg,
    rangeKm: look.rangeKm,
    compassHeading: degToCompass(look.azimuthDeg),
    isSunlit: !isEclipsed,
    lat: look.lat,
    lng: look.lng,
    alt: look.alt,
  };
}

/**
 * Create 3D vector LineSegments for all real-world country borders in crisp cartographic slate.
 */
export function createWorldBorders3D(
  globeRadius: number = GLOBE_RADIUS,
): THREE.LineSegments {
  const vertices: number[] = [];
  const rings = worldBorders as [number, number][][];

  for (const ring of rings) {
    for (let i = 0; i < ring.length - 1; i++) {
      const [lng1, lat1] = ring[i];
      const [lng2, lat2] = ring[i + 1];
      if (Math.abs(lng2 - lng1) > 180) continue;

      const v1 = latLngAltToVector3(lat1, lng1, 0, globeRadius + 0.004);
      const v2 = latLngAltToVector3(lat2, lng2, 0, globeRadius + 0.004);
      vertices.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));

  const material = new THREE.LineBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.72,
  });

  return new THREE.LineSegments(geometry, material);
}

/**
 * Light cartographic Earth texture: archival ocean blue, warm vellum land, subtle graticules.
 * Zero neon, zero glowing city lights.
 */
export function createProceduralEarthCanvas(): HTMLCanvasElement {
  const width = 4096;
  const height = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Archival light ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#cfdce8');
  oceanGrad.addColorStop(0.5, '#dde7f0');
  oceanGrad.addColorStop(1, '#cfdce8');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Graticule grid (15 deg)
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.12)';
  ctx.lineWidth = 1;
  for (let lng = -180; lng <= 180; lng += 15) {
    const x = ((lng + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -90; lat <= 90; lat += 15) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Equator & Prime Meridian
  ctx.strokeStyle = 'rgba(29, 78, 216, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();

  const toXY = (lng: number, lat: number): [number, number] => [
    ((lng + 180) / 360) * width,
    ((90 - lat) / 180) * height,
  ];

  // Warm parchment landmasses with subtle coastline stroke
  const rings = worldBorders as [number, number][][];
  ctx.fillStyle = '#f3f0e8';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.1;

  for (const ring of rings) {
    if (ring.length < 3) continue;
    ctx.beginPath();
    const [sx, sy] = toXY(ring[0][0], ring[0][1]);
    ctx.moveTo(sx, sy);
    for (let i = 1; i < ring.length; i++) {
      const [x, y] = toXY(ring[i][0], ring[i][1]);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return canvas;
}
