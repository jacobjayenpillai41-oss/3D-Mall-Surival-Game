import * as THREE from 'three';

/**
 * Cached procedural baked lighting, ambient occlusion, and soft radial shadow decals.
 * Every offscreen HTML5 2D <canvas> texture is generated ONCE on first access and reused
 * forever with zero per-frame redraws and zero real-time shadow maps.
 */

let _softShadowTex: THREE.CanvasTexture | null = null;
let _softCharShadowMat: THREE.MeshBasicMaterial | null = null;
let _staticPropShadowMat: THREE.MeshBasicMaterial | null = null;

let _atriumLightmapTex: THREE.CanvasTexture | null = null;
let _atriumLightmapMat: THREE.MeshBasicMaterial | null = null;

let _storeLightmapTex: THREE.CanvasTexture | null = null;
let _storeLightmapMat: THREE.MeshBasicMaterial | null = null;

let _wallAoTex: THREE.CanvasTexture | null = null;
const _bakedWallMatCache = new Map<string, THREE.MeshLambertMaterial>();

/**
 * Smooth feathered dark alpha radial gradient used for both static prop shadows
 * (shelves, beds, benches, planters, escalators) and dynamic character contact shadows.
 */
export function getSoftShadowTexture(): THREE.CanvasTexture {
  if (_softShadowTex) return _softShadowTex;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0.0, 'rgba(2, 6, 23, 0.64)');
  grad.addColorStop(0.35, 'rgba(2, 6, 23, 0.46)');
  grad.addColorStop(0.66, 'rgba(2, 6, 23, 0.19)');
  grad.addColorStop(0.88, 'rgba(2, 6, 23, 0.04)');
  grad.addColorStop(1.0, 'rgba(2, 6, 23, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  _softShadowTex = tex;
  return tex;
}

export function getSoftCharShadowMat(): THREE.MeshBasicMaterial {
  if (_softCharShadowMat) return _softCharShadowMat;
  _softCharShadowMat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _softCharShadowMat;
}

export function getStaticPropShadowMat(): THREE.MeshBasicMaterial {
  if (_staticPropShadowMat) return _staticPropShadowMat;
  _staticPropShadowMat = new THREE.MeshBasicMaterial({
    map: getSoftShadowTexture(),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _staticPropShadowMat;
}

/**
 * Baked Atrium Floor Lightmap & AO Overlay:
 * - Subtle darker ambient-occlusion gradients along north/south storefront walls & east/west ends
 * - Soft warm-white overhead skylight pools aligned along the central atrium walkway bays
 * - Warm storefront threshold light spills aligned with the 10 store entrances
 */
export function getAtriumLightmapMat(): THREE.MeshBasicMaterial {
  if (_atriumLightmapMat) return _atriumLightmapMat;

  if (!_atriumLightmapTex) {
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    // 1. Subtle wall-edge ambient occlusion along north & south storefront edges
    const aoNorth = ctx.createLinearGradient(0, 0, 0, h * 0.24);
    aoNorth.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    aoNorth.addColorStop(0.45, 'rgba(15, 23, 42, 0.14)');
    aoNorth.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aoNorth;
    ctx.fillRect(0, 0, w, h * 0.24);

    const aoSouth = ctx.createLinearGradient(0, h, 0, h * 0.76);
    aoSouth.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
    aoSouth.addColorStop(0.45, 'rgba(15, 23, 42, 0.14)');
    aoSouth.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aoSouth;
    ctx.fillRect(0, h * 0.76, w, h * 0.24);

    // 2. East & West outer-wall AO gradients
    const aoWest = ctx.createLinearGradient(0, 0, w * 0.1, 0);
    aoWest.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
    aoWest.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aoWest;
    ctx.fillRect(0, 0, w * 0.1, h);

    const aoEast = ctx.createLinearGradient(w, 0, w * 0.9, 0);
    aoEast.addColorStop(0, 'rgba(15, 23, 42, 0.38)');
    aoEast.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aoEast;
    ctx.fillRect(w * 0.9, 0, w * 0.1, h);

    // 3. Soft warm-white overhead skylight pools along central atrium walkway
    const bayPositions = [-36, -24, -12, 0, 12, 24, 36];
    for (const bx of bayPositions) {
      const u = ((bx + 45) / 90) * w;
      const v = h * 0.5;
      const r = 64;
      const pool = ctx.createRadialGradient(u, v, 6, u, v, r);
      pool.addColorStop(0, 'rgba(255, 251, 235, 0.30)');
      pool.addColorStop(0.55, 'rgba(255, 250, 232, 0.12)');
      pool.addColorStop(1, 'rgba(255, 250, 232, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(u - r, v - r, r * 2, r * 2);
    }

    // 4. Warm doorway light spills outside all 10 store entrances
    const doorXs = [-36, -18, 0, 18, 36];
    for (const dx of doorXs) {
      const u = ((dx + 45) / 90) * w;
      for (const vy of [h * 0.08, h * 0.92]) {
        const spill = ctx.createRadialGradient(u, vy, 2, u, vy, 38);
        spill.addColorStop(0, 'rgba(255, 252, 240, 0.26)');
        spill.addColorStop(0.6, 'rgba(255, 252, 240, 0.08)');
        spill.addColorStop(1, 'rgba(255, 252, 240, 0)');
        ctx.fillStyle = spill;
        ctx.fillRect(u - 38, vy - 38, 76, 76);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _atriumLightmapTex = tex;
  }

  _atriumLightmapMat = new THREE.MeshBasicMaterial({
    map: _atriumLightmapTex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _atriumLightmapMat;
}

/**
 * Baked Store Interior Floor Lightmap & AO Overlay:
 * - Soft corner and wall-perimeter ambient occlusion vignette
 * - Warm overhead retail ceiling fixture light pool in the center
 */
export function getStoreLightmapMat(): THREE.MeshBasicMaterial {
  if (_storeLightmapMat) return _storeLightmapMat;

  if (!_storeLightmapTex) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    // Wall perimeter AO gradients on all 4 sides
    const band = size * 0.22;
    const topAo = ctx.createLinearGradient(0, 0, 0, band);
    topAo.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    topAo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = topAo;
    ctx.fillRect(0, 0, size, band);

    const botAo = ctx.createLinearGradient(0, size, 0, size - band);
    botAo.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    botAo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = botAo;
    ctx.fillRect(0, size - band, size, band);

    const leftAo = ctx.createLinearGradient(0, 0, band, 0);
    leftAo.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    leftAo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = leftAo;
    ctx.fillRect(0, 0, band, size);

    const rightAo = ctx.createLinearGradient(size, 0, size - band, 0);
    rightAo.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    rightAo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = rightAo;
    ctx.fillRect(size - band, 0, band, size);

    // Center overhead light pool
    const center = size / 2;
    const pool = ctx.createRadialGradient(center, center, 8, center, center, size * 0.44);
    pool.addColorStop(0, 'rgba(255, 252, 238, 0.28)');
    pool.addColorStop(0.55, 'rgba(255, 250, 232, 0.10)');
    pool.addColorStop(1, 'rgba(255, 250, 232, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _storeLightmapTex = tex;
  }

  _storeLightmapMat = new THREE.MeshBasicMaterial({
    map: _storeLightmapTex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _storeLightmapMat;
}

/**
 * Cached vertical wall AO & overhead light gradient texture.
 * Multiplies natively onto BoxGeometry walls via MeshLambertMaterial.map
 * to deliver floor-base contact AO + soft upper light roll-off with zero extra draw calls.
 */
function getWallAoTexture(): THREE.CanvasTexture {
  if (_wallAoTex) return _wallAoTex;

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical gradient: subtle cornice AO at top (y=0), bright warm mid-band, floor-seam AO at bottom (y=h)
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#C7D1DF');
  vGrad.addColorStop(0.14, '#F5F7FA');
  vGrad.addColorStop(0.45, '#FFFFFF');
  vGrad.addColorStop(0.8, '#EDF1F7');
  vGrad.addColorStop(0.94, '#B9C4D4');
  vGrad.addColorStop(1.0, '#96A3B8');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal corner-edge AO vignette
  const hLeft = ctx.createLinearGradient(0, 0, w * 0.14, 0);
  hLeft.addColorStop(0, 'rgba(15, 23, 42, 0.13)');
  hLeft.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = hLeft;
  ctx.fillRect(0, 0, w * 0.14, h);

  const hRight = ctx.createLinearGradient(w, 0, w * 0.86, 0);
  hRight.addColorStop(0, 'rgba(15, 23, 42, 0.13)');
  hRight.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = hRight;
  ctx.fillRect(w * 0.86, 0, w * 0.14, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  _wallAoTex = tex;
  return tex;
}

export function getBakedWallMat(color: string): THREE.MeshLambertMaterial {
  let mat = _bakedWallMatCache.get(color);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color,
      map: getWallAoTexture(),
    });
    _bakedWallMatCache.set(color, mat);
  }
  return mat;
}
