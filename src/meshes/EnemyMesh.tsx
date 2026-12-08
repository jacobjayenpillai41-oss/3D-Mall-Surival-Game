import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getBasicMat,
  getBoxGeo,
  getCircleGeo,
  getLambertMat,
  getRingGeo,
  HP_BG_MAT,
  SHADOW_DISC_GEO,
  SHADOW_DISC_MAT,
  UNIT_BOX_GEO,
  UNIT_PLANE_GEO,
} from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';

export interface EnemyMeshProps {
  scale: number;
  tier: 1 | 2 | 3 | 4;
  accentColor: string;
  hpRatio: number; // 0..1
  isMoving: boolean;
  hitFlash: boolean;
  attackProgress: number; // 0..1 melee swipe
  aoeProgress: number; // 0..1 during 1.5s glowing red ground AoE slam telegraph
  aoeRadius: number;
  showMarksmanTag?: boolean;
  guardianName?: string;
  hp?: number;
  maxHp?: number;
  threat?: number;
  sleeping?: boolean;
  useSoftShadow?: boolean;
}

const LEG_GEO = getBoxGeo(0.34, 0.72, 0.38);
const HEAD_GEO = getBoxGeo(0.54, 0.5, 0.52);
const EYE_GEO = getBoxGeo(0.11, 0.08, 0.03);
const JAW_GEO = getBoxGeo(0.3, 0.09, 0.03);
const HORN_GEO = getBoxGeo(0.11, 0.28, 0.11);
const ARM_GEO = getBoxGeo(0.32, 0.78, 0.34);
const GAUNTLET_GEO = getBoxGeo(0.38, 0.26, 0.4);
const PAULDRON_GEO = getBoxGeo(0.42, 0.36, 0.56);
const CORE_GEO = getBoxGeo(0.26, 0.26, 0.06);

/**
 * Pure Three.js billboarded sprite for Marksman recon HP & threat tags.
 * Strictly caches its last rendered key string and ONLY redraws its 2D canvas +
 * uploads to GPU (`texture.needsUpdate = true`) when the displayed string actually changes.
 */
const MarksmanReconSprite = memo(function MarksmanReconSprite({
  yOffset,
  guardianName,
  hp,
  maxHp,
  tier,
  threat,
}: {
  yOffset: number;
  guardianName: string;
  hp: number;
  maxHp: number;
  tier: number;
  threat: number;
}) {
  const hpDisplay = Math.ceil(hp);
  // Quantize aggro to 10-point increments so smooth per-frame threat decay never spams canvas uploads
  const aggroQuant = threat > 10 ? Math.max(10, Math.round(threat / 10) * 10) : 0;
  const isAggro = aggroQuant > 0;
  const aggroDisplay = isAggro ? `AGGRO ${aggroQuant}` : `T${tier} IDLE`;
  const renderKey = `${guardianName}|${hpDisplay}/${maxHp}|${aggroDisplay}`;

  const lastRenderedKeyRef = useRef('');

  const canvasAndTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 84;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return { canvas, texture };
  }, []);

  useEffect(() => {
    if (lastRenderedKeyRef.current === renderKey) return;
    lastRenderedKeyRef.current = renderKey;

    const { canvas, texture } = canvasAndTexture;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const x = 10;
    const y = 10;
    const w = canvas.width - 20;
    const h = canvas.height - 20;
    const r = 14;

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.8)';
    ctx.stroke();

    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textBaseline = 'middle';

    const sep = ' · ';
    const hpText = `${hpDisplay}/${maxHp}`;
    const nameText = guardianName.length > 16 ? `${guardianName.slice(0, 15)}…` : guardianName;

    const wName = ctx.measureText(nameText).width;
    const wSep = ctx.measureText(sep).width;
    const wHp = ctx.measureText(hpText).width;
    const wAggro = ctx.measureText(aggroDisplay).width;
    const totalW = wName + wSep + wHp + wSep + wAggro;

    let cursorX = (canvas.width - totalW) / 2;
    const centerY = canvas.height / 2 + 1;

    ctx.fillStyle = '#C4B5FD';
    ctx.fillText(nameText, cursorX, centerY);
    cursorX += wName;

    ctx.fillStyle = '#64748B';
    ctx.fillText(sep, cursorX, centerY);
    cursorX += wSep;

    ctx.fillStyle = '#FCA5A5';
    ctx.fillText(hpText, cursorX, centerY);
    cursorX += wHp;

    ctx.fillStyle = '#64748B';
    ctx.fillText(sep, cursorX, centerY);
    cursorX += wSep;

    ctx.fillStyle = isAggro ? '#FCD34D' : '#CBD5E1';
    ctx.fillText(aggroDisplay, cursorX, centerY);

    texture.needsUpdate = true;
  }, [canvasAndTexture, renderKey, guardianName, hpDisplay, maxHp, aggroDisplay, isAggro]);

  useEffect(() => {
    return () => {
      canvasAndTexture.texture.dispose();
    };
  }, [canvasAndTexture]);

  return (
    <sprite position={[0, yOffset, 0]} scale={[3.4, 0.56, 1]}>
      <spriteMaterial
        map={canvasAndTexture.texture}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </sprite>
  );
});

/**
 * Modular procedural Store Guardian rig using shared geometries & MeshLambertMaterial.
 * Skips useFrame limb animation automatically when `sleeping` is true (distant idle guardian).
 */
export const EnemyMesh = memo(function EnemyMesh({
  scale,
  tier,
  accentColor,
  hpRatio,
  isMoving,
  hitFlash,
  attackProgress,
  aoeProgress,
  aoeRadius,
  showMarksmanTag = false,
  guardianName = 'Guardian',
  hp = 0,
  maxHp = 100,
  threat = 0,
  sleeping = false,
  useSoftShadow = true,
}: EnemyMeshProps) {
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const phase = useRef(Math.random() * Math.PI * 2);

  useFrame((_, rawDelta) => {
    if (sleeping) return;
    const dt = Math.min(rawDelta, 0.05);
    phase.current += dt * (isMoving ? 5.6 : 1.8);
    const s = Math.sin(phase.current);
    const stride = isMoving ? 0.55 : 0;

    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = s * stride;
      rightLegRef.current.rotation.x = -s * stride;
    }

    let armL = -s * stride * 0.7;
    let armR = s * stride * 0.7;

    if (aoeProgress > 0) {
      if (aoeProgress < 0.88) {
        const up = THREE.MathUtils.clamp(aoeProgress / 0.5, 0, 1);
        armL = THREE.MathUtils.lerp(0, -2.55, up);
        armR = THREE.MathUtils.lerp(0, -2.55, up);
      } else {
        armL = 0.7;
        armR = 0.7;
      }
    } else if (attackProgress > 0) {
      armR = Math.sin(attackProgress * Math.PI) * -1.85;
      armL = Math.sin(attackProgress * Math.PI) * -0.6;
    }

    if (leftArmRef.current && rightArmRef.current) {
      const k = 1 - Math.exp(-14 * dt);
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, armL, k);
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, armR, k);
    }

    if (bodyRef.current) {
      const bob = isMoving ? Math.abs(Math.cos(phase.current)) * 0.06 : 0;
      bodyRef.current.position.y = 1.05 + bob;
    }
  });

  const baseColor = hitFlash
    ? '#FFFFFF'
    : tier === 4
      ? '#1E1B2E'
      : tier === 3
        ? '#2D2638'
        : tier === 2
          ? '#334155'
          : '#475569';

  const armorColor = hitFlash ? '#FFFFFF' : accentColor;
  const eyeColor = hitFlash ? '#FFFFFF' : tier >= 3 ? '#FF2E43' : '#FACC15';
  const shoulderWidth = tier >= 4 ? 1.15 : tier === 3 ? 0.96 : 0.78;
  const torsoDepth = tier >= 3 ? 0.56 : 0.44;

  const baseMat = getLambertMat(baseColor);
  const armorMat = getLambertMat(armorColor);
  const eyeMat = getLambertMat(eyeColor, eyeColor, 1.8);
  const jawMat = getLambertMat('#0F172A');
  const coreMat = getLambertMat('#FF4D6D', '#EF4444', 2.0);
  const torsoGeo = getBoxGeo(shoulderWidth, 0.82, torsoDepth);
  const chestGeo = getBoxGeo(shoulderWidth * 0.78, 0.52, 0.1);

  const hpBarFullW = Math.max(0.96, 0.86 * scale);

  return (
    <group>
      {/* 1.5s Glowing Red Ground AoE Slam Telegraph */}
      {aoeProgress > 0 && (
        <group position={[0, 0.05, 0]}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={getRingGeo(aoeRadius - 0.22, aoeRadius, 24)}
            material={getBasicMat('#EF4444', 0.92, true)}
          />
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.01, 0]}
            scale={[Math.max(0.15, aoeRadius * aoeProgress), Math.max(0.15, aoeRadius * aoeProgress), 1]}
            geometry={getCircleGeo(1, 20)}
            material={getBasicMat('#DC2626', 0.45, false, false)}
          />
        </group>
      )}

      {/* Floating Health Bar above guardian */}
      {(hpRatio < 1 || showMarksmanTag) && (
        <group position={[0, 2.3 * scale + 0.45, 0]}>
          <mesh
            geometry={UNIT_BOX_GEO}
            material={HP_BG_MAT}
            scale={[Math.max(1.0, 0.9 * scale), 0.14, 0.04]}
          />
          <mesh
            position={[-(1 - hpRatio) * Math.max(0.48, 0.43 * scale), 0, 0.025]}
            geometry={UNIT_BOX_GEO}
            material={getBasicMat(hpRatio > 0.4 ? '#EF4444' : '#F97316')}
            scale={[hpBarFullW * Math.max(0.01, hpRatio), 0.09, 0.02]}
          />
        </group>
      )}

      {/* Marksman Recon: Pure Three.js Cached Billboard Sprite (Hidden > 28m) */}
      {showMarksmanTag && (
        <MarksmanReconSprite
          yOffset={2.3 * scale + 0.92}
          guardianName={guardianName}
          hp={hp}
          maxHp={maxHp}
          tier={tier}
          threat={threat}
        />
      )}

      {/* Scaled Monster Rig */}
      <group scale={[scale, scale, scale]}>
        {/* Contact Shadow (Soft Radial Decal in BALANCED/NORMAL, Flat Disc in POTATO) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.018, 0]}
          scale={useSoftShadow ? [1.75, 1.75, 1] : [0.72, 0.72, 1]}
          geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
          material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
        />

        {/* Legs */}
        <group ref={leftLegRef} position={[-0.24, 0.72, 0]}>
          <mesh position={[0, -0.36, 0]} geometry={LEG_GEO} material={baseMat} />
        </group>
        <group ref={rightLegRef} position={[0.24, 0.72, 0]}>
          <mesh position={[0, -0.36, 0]} geometry={LEG_GEO} material={baseMat} />
        </group>

        {/* Torso & Armor */}
        <group ref={bodyRef} position={[0, 1.05, 0]}>
          <mesh geometry={torsoGeo} material={baseMat} />
          <mesh
            position={[0, 0.05, -0.24 - (tier >= 3 ? 0.06 : 0)]}
            geometry={chestGeo}
            material={armorMat}
          />

          {tier >= 4 && (
            <mesh position={[0, 0.06, -0.35]} geometry={CORE_GEO} material={coreMat} />
          )}

          {tier >= 3 && (
            <>
              <mesh
                position={[-(shoulderWidth / 2 + 0.16), 0.32, 0]}
                geometry={PAULDRON_GEO}
                material={armorMat}
              />
              <mesh
                position={[shoulderWidth / 2 + 0.16, 0.32, 0]}
                geometry={PAULDRON_GEO}
                material={armorMat}
              />
            </>
          )}

          {/* Head */}
          <group position={[0, 0.64, -0.04]}>
            <mesh geometry={HEAD_GEO} material={baseMat} />
            <mesh position={[-0.13, 0.06, -0.27]} geometry={EYE_GEO} material={eyeMat} />
            <mesh position={[0.13, 0.06, -0.27]} geometry={EYE_GEO} material={eyeMat} />
            <mesh position={[0, -0.14, -0.27]} geometry={JAW_GEO} material={jawMat} />
            {tier >= 2 && (
              <>
                <mesh
                  position={[-0.24, 0.32, 0]}
                  rotation={[0, 0, 0.32]}
                  geometry={HORN_GEO}
                  material={armorMat}
                />
                <mesh
                  position={[0.24, 0.32, 0]}
                  rotation={[0, 0, -0.32]}
                  geometry={HORN_GEO}
                  material={armorMat}
                />
              </>
            )}
          </group>

          {/* Arms */}
          <group ref={leftArmRef} position={[-(shoulderWidth / 2 + 0.18), 0.24, 0]}>
            <mesh position={[0, -0.32, 0]} geometry={ARM_GEO} material={baseMat} />
            <mesh position={[0, -0.66, -0.03]} geometry={GAUNTLET_GEO} material={armorMat} />
          </group>
          <group ref={rightArmRef} position={[shoulderWidth / 2 + 0.18, 0.24, 0]}>
            <mesh position={[0, -0.32, 0]} geometry={ARM_GEO} material={baseMat} />
            <mesh position={[0, -0.66, -0.03]} geometry={GAUNTLET_GEO} material={armorMat} />
          </group>
        </group>
      </group>
    </group>
  );
});
