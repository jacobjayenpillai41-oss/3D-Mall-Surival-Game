import * as THREE from 'three';

export interface ColoredGeoPart {
  geo: THREE.BufferGeometry;
  color: string;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

// Shared ultra-fast flat-shaded vertex-color materials (zero per-entity allocation)
export const VERTEX_LAMBERT_MAT = new THREE.MeshLambertMaterial({
  vertexColors: true,
  flatShading: true,
});

export const VERTEX_PLAYER_STD_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.78,
  metalness: 0.06,
});

export const VERTEX_HIT_FLASH_MAT = new THREE.MeshBasicMaterial({
  color: '#FFFFFF',
});

const _mergeMat4 = new THREE.Matrix4();
const _mergePos = new THREE.Vector3();
const _mergeQuat = new THREE.Quaternion();
const _mergeEuler = new THREE.Euler();
const _mergeScale = new THREE.Vector3();
const _mergeColor = new THREE.Color();
const _mergeNormMat = new THREE.Matrix3();
const _mergeV = new THREE.Vector3();
const _mergeN = new THREE.Vector3();

const _mergedGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Merges an array of positioned/rotated/scaled primitives into ONE cached non-indexed
 * BufferGeometry with baked linear RGB vertex colors and transformed normals.
 * Collapses 5–25 sub-meshes into a single WebGL draw call with zero visual loss.
 */
export function getCachedMergedGeo(
  cacheKey: string,
  buildParts: () => ColoredGeoPart[]
): THREE.BufferGeometry {
  const existing = _mergedGeoCache.get(cacheKey);
  if (existing) return existing;

  const parts = buildParts();
  let totalVerts = 0;
  const nonIndexedParts: Array<{ geo: THREE.BufferGeometry; part: ColoredGeoPart; count: number }> =
    [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    const posAttr = g.getAttribute('position');
    const count = posAttr ? posAttr.count : 0;
    if (count > 0) {
      totalVerts += count;
      nonIndexedParts.push({ geo: g, part, count });
    }
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (let i = 0; i < nonIndexedParts.length; i++) {
    const { geo, part, count } = nonIndexedParts[i];
    const posAttr = geo.getAttribute('position');
    const normAttr = geo.getAttribute('normal');

    if (part.pos) _mergePos.set(part.pos[0], part.pos[1], part.pos[2]);
    else _mergePos.set(0, 0, 0);

    if (part.rot) _mergeEuler.set(part.rot[0], part.rot[1], part.rot[2], 'XYZ');
    else _mergeEuler.set(0, 0, 0, 'XYZ');
    _mergeQuat.setFromEuler(_mergeEuler);

    if (part.scale) _mergeScale.set(part.scale[0], part.scale[1], part.scale[2]);
    else _mergeScale.set(1, 1, 1);

    _mergeMat4.compose(_mergePos, _mergeQuat, _mergeScale);
    _mergeNormMat.getNormalMatrix(_mergeMat4);

    // Three.js automatically converts CSS hex (sRGB) -> linear working color space
    _mergeColor.set(part.color);
    const cr = _mergeColor.r;
    const cg = _mergeColor.g;
    const cb = _mergeColor.b;

    for (let v = 0; v < count; v++) {
      _mergeV.fromBufferAttribute(posAttr, v).applyMatrix4(_mergeMat4);
      const out = (offset + v) * 3;
      positions[out] = _mergeV.x;
      positions[out + 1] = _mergeV.y;
      positions[out + 2] = _mergeV.z;

      if (normAttr) {
        _mergeN.fromBufferAttribute(normAttr, v).applyMatrix3(_mergeNormMat).normalize();
        normals[out] = _mergeN.x;
        normals[out + 1] = _mergeN.y;
        normals[out + 2] = _mergeN.z;
      } else {
        normals[out] = 0;
        normals[out + 1] = 1;
        normals[out + 2] = 0;
      }

      colors[out] = cr;
      colors[out + 1] = cg;
      colors[out + 2] = cb;
    }

    offset += count;
    // Dispose temporary non-indexed copy if created
    if (geo !== part.geo) {
      geo.dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();

  _mergedGeoCache.set(cacheKey, merged);
  return merged;
}
