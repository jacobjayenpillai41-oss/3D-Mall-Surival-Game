import * as THREE from 'three';

/**
 * Cached procedural baked lighting, ambient occlusion, 512x512 grime/roughness maps,
 * additive glow halo sprites, volumetric skylight shaft gradients, and flashlight cone textures.
 * Every offscreen HTML5 2D <canvas> texture is generated ONCE on first access and reused
 * forever with zero per-frame redraws and zero external file dependencies.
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

let _grimeFloorAlbedoTex: THREE.CanvasTexture | null = null;
let _grimeFloorRoughnessTex: THREE.CanvasTexture | null = null;
let _grimeWallAlbedoTex: THREE.CanvasTexture | null = null;
let _grimeWallRoughnessTex: THREE.CanvasTexture | null = null;
const _grimeWallStdMatCache = new Map<string, THREE.MeshStandardMaterial>();
const _grimeStoreFloorStdMatCache = new Map<string, THREE.MeshStandardMaterial>();

let _additiveGlowTex: THREE.CanvasTexture | null = null;
let _skylightShaftTex: THREE.CanvasTexture | null = null;
let _flashlightConeTex: THREE.CanvasTexture | null = null;

// Deterministic PRNG for organic repeatable grime & crack placement
function createSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Reusable 512x512 procedural abandoned-mall floor grime albedo (sRGB) +
 * matching linear roughness map (NoColorSpace) with weathered tile seams,
 * dusty smudge patches, damp scuffed streaks, and hairline cracks.
 */
export function getMallFloorGrimeTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  if (_grimeFloorAlbedoTex && _grimeFloorRoughnessTex) {
    return { albedo: _grimeFloorAlbedoTex, roughness: _grimeFloorRoughnessTex };
  }

  const size = 512;
  const rand = createSeededRand(7331);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base desaturated weathered terrazzo/concrete tone & baseline roughness (~0.72)
  aCtx.fillStyle = '#8F96A0';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#B8B8B8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle alternating tile variance (4x4 grid inside 512px)
  const tile = size / 4;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = Math.round(138 + (rand() - 0.5) * 18);
      aCtx.fillStyle = `rgb(${shade - 4}, ${shade}, ${shade + 6})`;
      aCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);

      const rShade = Math.round(166 + (rand() - 0.5) * 34);
      rCtx.fillStyle = `rgb(${rShade}, ${rShade}, ${rShade})`;
      rCtx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
    }
  }

  // Soft cloudy grime patches & damp scuffed streaks (tiled seamlessly via wrap stamps)
  for (let i = 0; i < 64; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 22 + rand() * 78;
    const isDampScuff = rand() < 0.28;
    const alpha = isDampScuff ? 0.14 + rand() * 0.12 : 0.12 + rand() * 0.2;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px + rad < 0 || px - rad > size || py + rad < 0 || py - rad > size) continue;

        const aGrad = aCtx.createRadialGradient(px, py, 2, px, py, rad);
        if (isDampScuff) {
          aGrad.addColorStop(0, `rgba(48, 56, 66, ${alpha.toFixed(3)})`);
          aGrad.addColorStop(1, 'rgba(48, 56, 66, 0)');
        } else {
          aGrad.addColorStop(0, `rgba(64, 60, 54, ${alpha.toFixed(3)})`);
          aGrad.addColorStop(1, 'rgba(64, 60, 54, 0)');
        }
        aCtx.fillStyle = aGrad;
        aCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

        const rGrad = rCtx.createRadialGradient(px, py, 2, px, py, rad);
        if (isDampScuff) {
          // Damp/scuffed terrazzo catches cooler specular glints (lower roughness ~0.35)
          rGrad.addColorStop(0, 'rgba(72, 72, 72, 0.55)');
          rGrad.addColorStop(1, 'rgba(72, 72, 72, 0)');
        } else {
          // Dusty dirt patches are very rough (~0.95)
          rGrad.addColorStop(0, 'rgba(244, 244, 244, 0.58)');
          rGrad.addColorStop(1, 'rgba(244, 244, 244, 0)');
        }
        rCtx.fillStyle = rGrad;
        rCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
    }
  }

  // Grout seams (dark grime-packed seams, very high roughness)
  aCtx.strokeStyle = 'rgba(28, 33, 41, 0.72)';
  aCtx.lineWidth = 3;
  rCtx.strokeStyle = '#F2F2F2';
  rCtx.lineWidth = 4;
  for (let g = 0; g <= 4; g++) {
    const pos = g * tile;
    aCtx.beginPath();
    aCtx.moveTo(pos, 0);
    aCtx.lineTo(pos, size);
    aCtx.moveTo(0, pos);
    aCtx.lineTo(size, pos);
    aCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();
  }

  // Hairline concrete cracks & aggregate grit speckles
  aCtx.strokeStyle = 'rgba(24, 27, 34, 0.5)';
  aCtx.lineWidth = 1.4;
  rCtx.strokeStyle = '#FAFAFA';
  rCtx.lineWidth = 2;
  for (let c = 0; c < 18; c++) {
    let x = rand() * size;
    let y = rand() * size;
    aCtx.beginPath();
    rCtx.beginPath();
    aCtx.moveTo(x, y);
    rCtx.moveTo(x, y);
    const steps = 4 + Math.floor(rand() * 5);
    for (let s = 0; s < steps; s++) {
      x += (rand() - 0.5) * 44;
      y += (rand() - 0.5) * 44;
      aCtx.lineTo(x, y);
      rCtx.lineTo(x, y);
    }
    aCtx.stroke();
    rCtx.stroke();
  }

  for (let d = 0; d < 1800; d++) {
    const dx = rand() * size;
    const dy = rand() * size;
    const ds = 1 + rand() * 2.2;
    const dark = rand() < 0.65;
    aCtx.fillStyle = dark ? 'rgba(26, 30, 36, 0.22)' : 'rgba(180, 186, 194, 0.14)';
    aCtx.fillRect(dx, dy, ds, ds);
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  // Roughness is linear data — leave default NoColorSpace!
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.anisotropy = 4;
  roughness.needsUpdate = true;

  _grimeFloorAlbedoTex = albedo;
  _grimeFloorRoughnessTex = roughness;
  return { albedo, roughness };
}

/**
 * Reusable 512x512 weathered concrete/plaster wall grime + vertical AO albedo & roughness pair.
 * Delivers water streaks, damp floor-base grime, and concrete roughness variation across all walls.
 */
export function getMallWallGrimeTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  if (_grimeWallAlbedoTex && _grimeWallRoughnessTex) {
    return { albedo: _grimeWallAlbedoTex, roughness: _grimeWallRoughnessTex };
  }

  const size = 512;
  const rand = createSeededRand(9182);

  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  // Vertical AO gradient: soiled ceiling cornice, mid-wall plaster, heavy damp floor-seam grime
  const vGrad = aCtx.createLinearGradient(0, 0, 0, size);
  vGrad.addColorStop(0.0, '#77818F');
  vGrad.addColorStop(0.14, '#B9C1CC');
  vGrad.addColorStop(0.48, '#D2D8E0');
  vGrad.addColorStop(0.78, '#AEB7C4');
  vGrad.addColorStop(0.92, '#79818C');
  vGrad.addColorStop(1.0, '#505660');
  aCtx.fillStyle = vGrad;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal concrete panel seams
  aCtx.strokeStyle = 'rgba(20, 25, 34, 0.28)';
  aCtx.lineWidth = 2;
  for (let py = 128; py < size; py += 128) {
    aCtx.beginPath();
    aCtx.moveTo(0, py);
    aCtx.lineTo(size, py);
    aCtx.stroke();
  }

  // Vertical rain/leak streaks dripping from ceiling cornice
  for (let i = 0; i < 48; i++) {
    const sx = rand() * size;
    const sw = 4 + rand() * 14;
    const sh = 90 + rand() * 320;
    const alpha = 0.08 + rand() * 0.16;
    const sGrad = aCtx.createLinearGradient(sx, 0, sx, sh);
    sGrad.addColorStop(0, `rgba(34, 38, 44, ${alpha.toFixed(3)})`);
    sGrad.addColorStop(0.7, `rgba(42, 46, 52, ${(alpha * 0.45).toFixed(3)})`);
    sGrad.addColorStop(1, 'rgba(42, 46, 52, 0)');
    aCtx.fillStyle = sGrad;
    aCtx.fillRect(sx - sw * 0.5, 0, sw, sh);

    // Water leak streaks slightly smoother on roughness map
    const rGrad = rCtx.createLinearGradient(sx, 0, sx, sh);
    rGrad.addColorStop(0, 'rgba(110, 110, 110, 0.42)');
    rGrad.addColorStop(1, 'rgba(110, 110, 110, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(sx - sw * 0.5, 0, sw, sh);
  }

  // Blotted plaster grime patches
  for (let i = 0; i < 42; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 24 + rand() * 72;
    const g = aCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    g.addColorStop(0, 'rgba(38, 40, 44, 0.22)');
    g.addColorStop(1, 'rgba(38, 40, 44, 0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    const rg = rCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    rg.addColorStop(0, 'rgba(242, 242, 242, 0.55)');
    rg.addColorStop(1, 'rgba(242, 242, 242, 0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Subtle corner edge AO
  const hLeft = aCtx.createLinearGradient(0, 0, size * 0.14, 0);
  hLeft.addColorStop(0, 'rgba(10, 14, 22, 0.28)');
  hLeft.addColorStop(1, 'rgba(10, 14, 22, 0)');
  aCtx.fillStyle = hLeft;
  aCtx.fillRect(0, 0, size * 0.14, size);

  const hRight = aCtx.createLinearGradient(size, 0, size * 0.86, 0);
  hRight.addColorStop(0, 'rgba(10, 14, 22, 0.28)');
  hRight.addColorStop(1, 'rgba(10, 14, 22, 0)');
  aCtx.fillStyle = hRight;
  aCtx.fillRect(size * 0.86, 0, size * 0.14, size);

  // Fine plaster grain
  for (let d = 0; d < 1400; d++) {
    const dx = rand() * size;
    const dy = rand() * size;
    aCtx.fillStyle = rand() < 0.6 ? 'rgba(20, 24, 30, 0.16)' : 'rgba(210, 218, 226, 0.1)';
    aCtx.fillRect(dx, dy, 2, 2);
  }

  const albedo = new THREE.CanvasTexture(aCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.ClampToEdgeWrapping;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(rCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.ClampToEdgeWrapping;
  roughness.anisotropy = 4;
  roughness.needsUpdate = true;

  _grimeWallAlbedoTex = albedo;
  _grimeWallRoughnessTex = roughness;
  return { albedo, roughness };
}

/**
 * Cached weathered PBR MeshStandardMaterial for mall walls with procedural 512x512 grime & roughness.
 */
export function getGrimeWallMat(color: string): THREE.MeshStandardMaterial {
  let mat = _grimeWallStdMatCache.get(color);
  if (!mat) {
    const { albedo, roughness } = getMallWallGrimeTextures();
    // Desaturate store wall tints slightly to match abandoned-mall horror aesthetic
    const c = new THREE.Color(color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s * 0.55, Math.min(0.62, hsl.l * 0.82));
    mat = new THREE.MeshStandardMaterial({
      color: c,
      map: albedo,
      roughnessMap: roughness,
      roughness: 1.0,
      metalness: 0.04,
    });
    _grimeWallStdMatCache.set(color, mat);
  }
  return mat;
}

/**
 * Cached weathered PBR MeshStandardMaterial for store interior floors using shared 512x512 grime/roughness.
 */
export function getGrimeStoreFloorMat(color: string): THREE.MeshStandardMaterial {
  let mat = _grimeStoreFloorStdMatCache.get(color);
  if (!mat) {
    const { albedo, roughness } = getMallFloorGrimeTextures();
    const c = new THREE.Color(color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s * 0.5, Math.min(0.58, hsl.l * 0.78));
    mat = new THREE.MeshStandardMaterial({
      color: c,
      map: albedo,
      roughnessMap: roughness,
      roughness: 0.96,
      metalness: 0.06,
    });
    _grimeStoreFloorStdMatCache.set(color, mat);
  }
  return mat;
}

/**
 * Soft radial additive glow texture for zero-overhead lightweight bloom halos
 * around EXIT signs, flickering storefronts, and emergency lights in NORMAL mode.
 */
export function getAdditiveGlowTexture(): THREE.CanvasTexture {
  if (_additiveGlowTex) return _additiveGlowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.52)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _additiveGlowTex = tex;
  return tex;
}

/**
 * Feathered gradient texture for lightweight angled volumetric skylight shafts.
 */
export function getSkylightShaftTexture(): THREE.CanvasTexture {
  if (_skylightShaftTex) return _skylightShaftTex;
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical fade: crisp at top skylight, diffusing softly toward atrium floor
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, 'rgba(203, 224, 245, 0.0)');
  vGrad.addColorStop(0.12, 'rgba(186, 214, 242, 0.72)');
  vGrad.addColorStop(0.58, 'rgba(155, 190, 224, 0.34)');
  vGrad.addColorStop(1.0, 'rgba(130, 165, 200, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Horizontal edge feathering using destination-in mask
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.9)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
  hGrad.addColorStop(0.72, 'rgba(255, 255, 255, 0.9)');
  hGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _skylightShaftTex = tex;
  return tex;
}

/**
 * Smooth axial fade texture for the [L] tactical flashlight translucent volumetric cone.
 */
export function getFlashlightConeTexture(): THREE.CanvasTexture {
  if (_flashlightConeTex) return _flashlightConeTex;
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Cone UV: v=1 is apex (top), v=0 is base (far end) -> canvas y=0 is apex, y=h is far end
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, 'rgba(255, 250, 236, 0.0)');
  vGrad.addColorStop(0.08, 'rgba(255, 248, 228, 0.78)');
  vGrad.addColorStop(0.45, 'rgba(235, 240, 250, 0.28)');
  vGrad.addColorStop(0.82, 'rgba(210, 225, 245, 0.07)');
  vGrad.addColorStop(1.0, 'rgba(210, 225, 245, 0.0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _flashlightConeTex = tex;
  return tex;
}

/**
 * Smooth feathered dark alpha radial gradient used for both static prop shadows
 * and dynamic character contact shadows.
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
  grad.addColorStop(0.0, 'rgba(2, 6, 16, 0.74)');
  grad.addColorStop(0.35, 'rgba(2, 6, 16, 0.54)');
  grad.addColorStop(0.66, 'rgba(2, 6, 16, 0.22)');
  grad.addColorStop(0.88, 'rgba(2, 6, 16, 0.05)');
  grad.addColorStop(1.0, 'rgba(2, 6, 16, 0.0)');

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
    opacity: 0.84,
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
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _staticPropShadowMat;
}

/**
 * Baked Atrium Floor Lightmap & AO Overlay:
 * - Deep perimeter ambient-occlusion along north/south storefront walls & east/west ends
 * - Cool overcast twilight skylight pools along the central atrium walkway bays
 * - Subtle warm amber/crimson storefront doorway spills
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

    // 1. Deep wall-edge ambient occlusion along north & south storefront edges
    const aoNorth = ctx.createLinearGradient(0, 0, 0, h * 0.28);
    aoNorth.addColorStop(0, 'rgba(4, 7, 14, 0.62)');
    aoNorth.addColorStop(0.45, 'rgba(6, 10, 18, 0.24)');
    aoNorth.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = aoNorth;
    ctx.fillRect(0, 0, w, h * 0.28);

    const aoSouth = ctx.createLinearGradient(0, h, 0, h * 0.72);
    aoSouth.addColorStop(0, 'rgba(4, 7, 14, 0.62)');
    aoSouth.addColorStop(0.45, 'rgba(6, 10, 18, 0.24)');
    aoSouth.addColorStop(1, 'rgba(6, 10, 18, 0)');
    ctx.fillStyle = aoSouth;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);

    // 2. East & West outer-wall AO gradients
    const aoWest = ctx.createLinearGradient(0, 0, w * 0.12, 0);
    aoWest.addColorStop(0, 'rgba(4, 7, 14, 0.6)');
    aoWest.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = aoWest;
    ctx.fillRect(0, 0, w * 0.12, h);

    const aoEast = ctx.createLinearGradient(w, 0, w * 0.88, 0);
    aoEast.addColorStop(0, 'rgba(4, 7, 14, 0.6)');
    aoEast.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = aoEast;
    ctx.fillRect(w * 0.88, 0, w * 0.12, h);

    // 3. Cool overcast twilight skylight pools along central atrium walkway
    const bayPositions = [-36, -24, -12, 0, 12, 24, 36];
    for (const bx of bayPositions) {
      const u = ((bx + 45) / 90) * w;
      const v = h * 0.5;
      const r = 64;
      const pool = ctx.createRadialGradient(u, v, 6, u, v, r);
      pool.addColorStop(0, 'rgba(182, 206, 234, 0.22)');
      pool.addColorStop(0.55, 'rgba(148, 174, 206, 0.08)');
      pool.addColorStop(1, 'rgba(148, 174, 206, 0)');
      ctx.fillStyle = pool;
      ctx.fillRect(u - r, v - r, r * 2, r * 2);
    }

    // 4. Subtle warm amber doorway spills outside all 10 store entrances
    const doorXs = [-36, -18, 0, 18, 36];
    for (const dx of doorXs) {
      const u = ((dx + 45) / 90) * w;
      for (const vy of [h * 0.08, h * 0.92]) {
        const spill = ctx.createRadialGradient(u, vy, 2, u, vy, 34);
        spill.addColorStop(0, 'rgba(217, 140, 62, 0.18)');
        spill.addColorStop(0.6, 'rgba(180, 95, 42, 0.06)');
        spill.addColorStop(1, 'rgba(180, 95, 42, 0)');
        ctx.fillStyle = spill;
        ctx.fillRect(u - 34, vy - 34, 68, 68);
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
 * - Deep corner and wall-perimeter ambient occlusion vignette
 * - Subtle dim overhead retail light pool in the center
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

    const band = size * 0.26;
    const topAo = ctx.createLinearGradient(0, 0, 0, band);
    topAo.addColorStop(0, 'rgba(4, 7, 14, 0.56)');
    topAo.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = topAo;
    ctx.fillRect(0, 0, size, band);

    const botAo = ctx.createLinearGradient(0, size, 0, size - band);
    botAo.addColorStop(0, 'rgba(4, 7, 14, 0.56)');
    botAo.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = botAo;
    ctx.fillRect(0, size - band, size, band);

    const leftAo = ctx.createLinearGradient(0, 0, band, 0);
    leftAo.addColorStop(0, 'rgba(4, 7, 14, 0.56)');
    leftAo.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = leftAo;
    ctx.fillRect(0, 0, band, size);

    const rightAo = ctx.createLinearGradient(size, 0, size - band, 0);
    rightAo.addColorStop(0, 'rgba(4, 7, 14, 0.56)');
    rightAo.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = rightAo;
    ctx.fillRect(size - band, 0, band, size);

    const center = size / 2;
    const pool = ctx.createRadialGradient(center, center, 8, center, center, size * 0.42);
    pool.addColorStop(0, 'rgba(218, 186, 138, 0.16)');
    pool.addColorStop(0.55, 'rgba(180, 152, 114, 0.05)');
    pool.addColorStop(1, 'rgba(180, 152, 114, 0)');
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
 * Lightweight Lambert wall AO fallback for POTATO preset.
 */
function getWallAoTexture(): THREE.CanvasTexture {
  if (_wallAoTex) return _wallAoTex;

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#7F8A99');
  vGrad.addColorStop(0.18, '#B8C1CE');
  vGrad.addColorStop(0.5, '#CFD6E0');
  vGrad.addColorStop(0.84, '#9AA4B2');
  vGrad.addColorStop(1.0, '#626B78');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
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
    const c = new THREE.Color(color);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s * 0.55, Math.min(0.62, hsl.l * 0.82));
    mat = new THREE.MeshLambertMaterial({
      color: c,
      map: getWallAoTexture(),
    });
    _bakedWallMatCache.set(color, mat);
  }
  return mat;
}
