import * as THREE from 'three';

/**
 * Module-level shared Three.js Geometry & MeshLambertMaterial / MeshBasicMaterial pools.
 * Eliminates per-render GPU buffer allocations and heavy PBR MeshStandardMaterial shaders
 * across Roblox-style blocky rigs, weapons, shelves, and mall props.
 */

const boxGeoCache = new Map<string, THREE.BoxGeometry>();
const cylGeoCache = new Map<string, THREE.CylinderGeometry>();
const circleGeoCache = new Map<string, THREE.CircleGeometry>();
const ringGeoCache = new Map<string, THREE.RingGeometry>();
const octGeoCache = new Map<string, THREE.OctahedronGeometry>();
const coneGeoCache = new Map<string, THREE.ConeGeometry>();
const planeGeoCache = new Map<string, THREE.PlaneGeometry>();

const lambertMatCache = new Map<string, THREE.MeshLambertMaterial>();
const basicMatCache = new Map<string, THREE.MeshBasicMaterial>();

function roundKey(n: number): string {
  return (Math.round(n * 1000) / 1000).toString();
}

export function getBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${roundKey(w)}_${roundKey(h)}_${roundKey(d)}`;
  let geo = boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    boxGeoCache.set(key, geo);
  }
  return geo;
}

export function getCylGeo(
  rt: number,
  rb: number,
  h: number,
  segs = 8
): THREE.CylinderGeometry {
  const key = `${roundKey(rt)}_${roundKey(rb)}_${roundKey(h)}_${segs}`;
  let geo = cylGeoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, segs);
    cylGeoCache.set(key, geo);
  }
  return geo;
}

export function getCircleGeo(radius: number, segs = 12): THREE.CircleGeometry {
  const key = `${roundKey(radius)}_${segs}`;
  let geo = circleGeoCache.get(key);
  if (!geo) {
    geo = new THREE.CircleGeometry(radius, segs);
    circleGeoCache.set(key, geo);
  }
  return geo;
}

export function getRingGeo(
  innerR: number,
  outerR: number,
  segs = 20
): THREE.RingGeometry {
  const key = `${roundKey(innerR)}_${roundKey(outerR)}_${segs}`;
  let geo = ringGeoCache.get(key);
  if (!geo) {
    geo = new THREE.RingGeometry(innerR, outerR, segs);
    ringGeoCache.set(key, geo);
  }
  return geo;
}

export function getOctGeo(radius: number): THREE.OctahedronGeometry {
  const key = roundKey(radius);
  let geo = octGeoCache.get(key);
  if (!geo) {
    geo = new THREE.OctahedronGeometry(radius, 0);
    octGeoCache.set(key, geo);
  }
  return geo;
}

export function getConeGeo(
  radius: number,
  height: number,
  segs = 6
): THREE.ConeGeometry {
  const key = `${roundKey(radius)}_${roundKey(height)}_${segs}`;
  let geo = coneGeoCache.get(key);
  if (!geo) {
    geo = new THREE.ConeGeometry(radius, height, segs);
    coneGeoCache.set(key, geo);
  }
  return geo;
}

export function getPlaneGeo(w: number, h: number): THREE.PlaneGeometry {
  const key = `${roundKey(w)}_${roundKey(h)}`;
  let geo = planeGeoCache.get(key);
  if (!geo) {
    geo = new THREE.PlaneGeometry(w, h);
    planeGeoCache.set(key, geo);
  }
  return geo;
}

export function getLambertMat(
  color: string,
  emissive?: string,
  emissiveIntensity = 0
): THREE.MeshLambertMaterial {
  const key = `${color}|${emissive ?? ''}|${roundKey(emissiveIntensity)}`;
  let mat = lambertMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color,
      ...(emissive ? { emissive, emissiveIntensity } : {}),
    });
    lambertMatCache.set(key, mat);
  }
  return mat;
}

export function getBasicMat(
  color: string,
  opacity = 1,
  doubleSide = false,
  depthWrite = true
): THREE.MeshBasicMaterial {
  const key = `${color}|${roundKey(opacity)}|${doubleSide ? 1 : 0}|${depthWrite ? 1 : 0}`;
  let mat = basicMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite,
    });
    basicMatCache.set(key, mat);
  }
  return mat;
}

// Reusable unit primitives & flat contact shadow disc
export const UNIT_BOX_GEO = getBoxGeo(1, 1, 1);
export const UNIT_CYL_GEO = getCylGeo(0.025, 0.025, 1, 5);
export const UNIT_PLANE_GEO = getPlaneGeo(1, 1);
export const SHADOW_DISC_GEO = getCircleGeo(1, 12);
export const SHADOW_DISC_MAT = getBasicMat('#020617', 0.34, false, false);
export const HP_BG_MAT = getBasicMat('#0F172A');
