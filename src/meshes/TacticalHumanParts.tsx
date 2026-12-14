import * as THREE from 'three';
import type { ArchetypeId } from '../data/archetypes';
import { getBoxGeo, getCylGeo, getFlatStdMat, getIcoGeo, getLambertMat } from './sharedAssets';
import {
  getCachedMergedGeo,
  VERTEX_LAMBERT_MAT,
  VERTEX_PLAYER_STD_MAT,
  type ColoredGeoPart,
} from './geometryMerge';

/**
 * Shared Stylized Faceted Low-Poly Tactical Human anatomy, hair, gear, and
 * vertex-colored merged segment cache (Close Articulated Rig + 1-Draw-Call Far LOD).
 */

// ── Shared Faceted Anatomical Primitives ──
export const THIGH_GEO = getCylGeo(0.105, 0.082, 0.37, 8);
export const KNEE_JOINT_GEO = getIcoGeo(0.082, 0);
export const KNEE_PAD_GEO = getCylGeo(0.088, 0.082, 0.11, 6);
export const SHIN_GEO = getCylGeo(0.08, 0.058, 0.36, 6);
export const BOOT_CUFF_GEO = getCylGeo(0.068, 0.072, 0.11, 6);
export const BOOT_SOLE_GEO = getBoxGeo(0.135, 0.085, 0.24);

export const PELVIS_GEO = getCylGeo(0.18, 0.165, 0.16, 8);
export const BELT_GEO = getCylGeo(0.192, 0.188, 0.068, 8);
export const BELT_BUCKLE_GEO = getBoxGeo(0.085, 0.065, 0.055);
export const BELT_POUCH_GEO = getBoxGeo(0.075, 0.11, 0.085);
export const TORSO_UPPER_GEO = getCylGeo(0.245, 0.182, 0.44, 8);
export const CHEST_PLATE_GEO = getCylGeo(0.262, 0.212, 0.31, 8);
export const COLLAR_GEO = getCylGeo(0.115, 0.145, 0.08, 8);
export const NECK_GEO = getCylGeo(0.068, 0.078, 0.11, 6);

export const SHOULDER_CAP_GEO = getIcoGeo(0.095, 0);
export const UPPER_ARM_GEO = getCylGeo(0.078, 0.064, 0.28, 6);
export const ELBOW_JOINT_GEO = getIcoGeo(0.064, 0);
export const FOREARM_GEO = getCylGeo(0.064, 0.048, 0.27, 6);
export const GLOVE_HAND_GEO = getIcoGeo(0.058, 0);

export const HEAD_SCULPT_GEO = getIcoGeo(0.185, 1);
export const JAW_CHIN_GEO = getCylGeo(0.125, 0.088, 0.11, 6);
export const BROW_RIDGE_GEO = getBoxGeo(0.24, 0.045, 0.075);
export const EYE_SLIT_GEO = getBoxGeo(0.052, 0.032, 0.02);
export const HAIR_CROWN_GEO = getIcoGeo(0.195, 1);
export const HAIR_BACK_GEO = getCylGeo(0.175, 0.145, 0.18, 7);
export const HAIR_BANGS_GEO = getBoxGeo(0.26, 0.085, 0.11);
export const HAIR_PONY_GEO = getCylGeo(0.055, 0.032, 0.22, 6);
export const TAC_CAP_DOME_GEO = getCylGeo(0.17, 0.195, 0.12, 8);
export const TAC_CAP_BRIM_GEO = getBoxGeo(0.24, 0.028, 0.15);
export const HELMET_DOME_GEO = getIcoGeo(0.21, 1);
export const HELMET_RIM_GEO = getCylGeo(0.215, 0.22, 0.07, 8);
export const VISOR_GLASS_GEO = getBoxGeo(0.26, 0.08, 0.065);
export const MASK_BANDANA_GEO = getCylGeo(0.155, 0.132, 0.11, 7);

export const PACK_SLIM_GEO = getBoxGeo(0.28, 0.36, 0.13);
export const PACK_STD_GEO = getBoxGeo(0.32, 0.42, 0.17);
export const PACK_SCAV_GEO = getBoxGeo(0.42, 0.52, 0.25);
export const PACK_ROLL_GEO = getCylGeo(0.075, 0.075, 0.4, 7);
export const CHEST_POUCH_GEO = getBoxGeo(0.085, 0.12, 0.065);
export const HEAVY_PAULDRON_GEO = getCylGeo(0.11, 0.135, 0.16, 6);
export const HEAVY_COLLAR_GEO = getCylGeo(0.19, 0.22, 0.11, 8);
export const MEDIC_CROSS_H_GEO = getBoxGeo(0.14, 0.042, 0.03);
export const MEDIC_CROSS_V_GEO = getBoxGeo(0.042, 0.14, 0.03);
export const RADIO_UNIT_GEO = getBoxGeo(0.09, 0.16, 0.07);
export const ANTENNA_GEO = getCylGeo(0.008, 0.012, 0.42, 5);
export const MARKSMAN_HOOD_GEO = getCylGeo(0.185, 0.23, 0.18, 7);
export const STRAP_BAND_GEO = getBoxGeo(0.055, 0.42, 0.04);
export const SHOULDER_LAMP_GEO = getBoxGeo(0.068, 0.055, 0.065);

// ── Desaturated Tactical Color Palette (Hex values lifted ~25% for overcast clarity) ──
export const TACTICAL_HEX = {
  charcoal: '#434B57',
  charcoalDark: '#343B47',
  olive: '#697660',
  oliveDark: '#4E5A49',
  navy: '#3E526E',
  navyDark: '#2F3F57',
  leather: '#7C5E49',
  leatherDark: '#5C4435',
  coyote: '#948067',
  slatePants: '#46505E',
  olivePants: '#596454',
  navyPants: '#3A4B63',
  boot: '#30343C',
  kneePad: '#2B3038',
  glove: '#363C46',
  metalHardware: '#758090',
  skinLight: '#E2BEA2',
  skinMed: '#CFA587',
  skinDeep: '#9E755A',
  hairDark: '#3A3432',
  hairBrown: '#664E3D',
  hairAsh: '#7D7A74',
  eyeDark: '#141820',
  medicCross: '#DC2626',
  shoulderLampOff: '#3B4452',
} as const;

export const TACTICAL_MATS = {
  charcoal: getFlatStdMat(TACTICAL_HEX.charcoal, 0.78, 0.08),
  charcoalDark: getFlatStdMat(TACTICAL_HEX.charcoalDark, 0.8, 0.1),
  olive: getFlatStdMat(TACTICAL_HEX.olive, 0.78, 0.05),
  oliveDark: getFlatStdMat(TACTICAL_HEX.oliveDark, 0.8, 0.06),
  navy: getFlatStdMat(TACTICAL_HEX.navy, 0.78, 0.06),
  navyDark: getFlatStdMat(TACTICAL_HEX.navyDark, 0.8, 0.08),
  leather: getFlatStdMat(TACTICAL_HEX.leather, 0.76, 0.08),
  leatherDark: getFlatStdMat(TACTICAL_HEX.leatherDark, 0.78, 0.08),
  coyote: getFlatStdMat(TACTICAL_HEX.coyote, 0.8, 0.04),
  slatePants: getFlatStdMat(TACTICAL_HEX.slatePants, 0.82, 0.04),
  olivePants: getFlatStdMat(TACTICAL_HEX.olivePants, 0.82, 0.04),
  navyPants: getFlatStdMat(TACTICAL_HEX.navyPants, 0.82, 0.04),
  boot: getFlatStdMat(TACTICAL_HEX.boot, 0.74, 0.14),
  kneePad: getFlatStdMat(TACTICAL_HEX.kneePad, 0.68, 0.18),
  glove: getFlatStdMat(TACTICAL_HEX.glove, 0.76, 0.1),
  metalHardware: getFlatStdMat(TACTICAL_HEX.metalHardware, 0.52, 0.42),
  skinLight: getFlatStdMat(TACTICAL_HEX.skinLight, 0.78, 0.02),
  skinMed: getFlatStdMat(TACTICAL_HEX.skinMed, 0.78, 0.02),
  skinDeep: getFlatStdMat(TACTICAL_HEX.skinDeep, 0.78, 0.02),
  hairDark: getFlatStdMat(TACTICAL_HEX.hairDark, 0.82, 0.04),
  hairBrown: getFlatStdMat(TACTICAL_HEX.hairBrown, 0.82, 0.04),
  hairAsh: getFlatStdMat(TACTICAL_HEX.hairAsh, 0.82, 0.04),
  eyeDark: getFlatStdMat(TACTICAL_HEX.eyeDark, 0.4, 0.1),
  medicCross: getFlatStdMat(TACTICAL_HEX.medicCross, 0.65, 0.05, '#991B1B', 0.35),
  shoulderLampOn: getLambertMat('#FEF3C7', '#FFE8B6', 2.4),
  shoulderLampOff: getLambertMat(TACTICAL_HEX.shoulderLampOff),
  hitFlash: getFlatStdMat('#F1F5F9', 0.5, 0.0, '#FFFFFF', 0.9),
} as const;

export interface TacticalArchetypeHexLook {
  jacket: string;
  vest: string;
  pants: string;
  pack: string;
  accent: string;
  headgear: string;
  skin: string;
  hair: string;
  hairStyle: 'cropped' | 'swept' | 'ponytail';
  visor: string;
}

export interface TacticalArchetypeLook {
  hex: TacticalArchetypeHexLook;
  jacketMat: THREE.MeshStandardMaterial;
  vestMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  packMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  headgearMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  hairStyle: 'cropped' | 'swept' | 'ponytail';
  visorEmissiveMat: THREE.MeshStandardMaterial;
}

const ARCHETYPE_HEX_LOOKS: Record<ArchetypeId, TacticalArchetypeHexLook> = {
  runner: {
    jacket: '#526675',
    vest: '#394652',
    pants: TACTICAL_HEX.charcoal,
    pack: TACTICAL_HEX.charcoalDark,
    accent: '#3CA0B2',
    headgear: TACTICAL_HEX.charcoalDark,
    skin: TACTICAL_HEX.skinMed,
    hair: TACTICAL_HEX.hairDark,
    hairStyle: 'cropped',
    visor: '#2CC0CF',
  },
  heavy: {
    jacket: '#656C5B',
    vest: '#454C42',
    pants: TACTICAL_HEX.olivePants,
    pack: TACTICAL_HEX.leatherDark,
    accent: '#C8743E',
    headgear: '#434B43',
    skin: TACTICAL_HEX.skinLight,
    hair: TACTICAL_HEX.hairBrown,
    hairStyle: 'cropped',
    visor: '#DE7E3E',
  },
  medic: {
    jacket: '#455D6B',
    vest: '#55665F',
    pants: TACTICAL_HEX.navyPants,
    pack: '#7B786E',
    accent: '#3EA07B',
    headgear: TACTICAL_HEX.navyDark,
    skin: TACTICAL_HEX.skinDeep,
    hair: TACTICAL_HEX.hairDark,
    hairStyle: 'ponytail',
    visor: '#34C48F',
  },
  scavenger: {
    jacket: '#7A654F',
    vest: '#594C3F',
    pants: TACTICAL_HEX.slatePants,
    pack: '#8F7252',
    accent: '#C29A3F',
    headgear: TACTICAL_HEX.leather,
    skin: TACTICAL_HEX.skinMed,
    hair: TACTICAL_HEX.hairBrown,
    hairStyle: 'swept',
    visor: '#DFB13E',
  },
  marksman: {
    jacket: '#484F5E',
    vest: '#363C4A',
    pants: TACTICAL_HEX.charcoalDark,
    pack: TACTICAL_HEX.charcoal,
    accent: '#8169B0',
    headgear: '#434A57',
    skin: TACTICAL_HEX.skinLight,
    hair: TACTICAL_HEX.hairAsh,
    hairStyle: 'swept',
    visor: '#A185E6',
  },
  quartermaster: {
    jacket: '#636C5E',
    vest: '#6B5847',
    pants: TACTICAL_HEX.olivePants,
    pack: TACTICAL_HEX.coyote,
    accent: '#3EA098',
    headgear: TACTICAL_HEX.oliveDark,
    skin: TACTICAL_HEX.skinDeep,
    hair: TACTICAL_HEX.hairDark,
    hairStyle: 'cropped',
    visor: '#38C2B5',
  },
  diplomat: {
    jacket: '#435066',
    vest: '#59444B',
    pants: TACTICAL_HEX.navyPants,
    pack: TACTICAL_HEX.leather,
    accent: '#BD5365',
    headgear: TACTICAL_HEX.charcoal,
    skin: TACTICAL_HEX.skinLight,
    hair: TACTICAL_HEX.hairBrown,
    hairStyle: 'ponytail',
    visor: '#DE5D76',
  },
};

function buildArchetypeLook(h: TacticalArchetypeHexLook): TacticalArchetypeLook {
  return {
    hex: h,
    jacketMat: getFlatStdMat(h.jacket, 0.78, 0.05),
    vestMat: getFlatStdMat(h.vest, 0.78, 0.08),
    pantsMat: getFlatStdMat(h.pants, 0.82, 0.04),
    packMat: getFlatStdMat(h.pack, 0.78, 0.06),
    accentMat: getFlatStdMat(h.accent, 0.74, 0.1),
    headgearMat: getFlatStdMat(h.headgear, 0.78, 0.08),
    skinMat: getFlatStdMat(h.skin, 0.78, 0.02),
    hairMat: getFlatStdMat(h.hair, 0.82, 0.04),
    hairStyle: h.hairStyle,
    visorEmissiveMat: getFlatStdMat(h.visor, 0.4, 0.25, h.visor, 0.72),
  };
}

const ARCHETYPE_LOOKS: Record<ArchetypeId, TacticalArchetypeLook> = {
  runner: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.runner),
  heavy: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.heavy),
  medic: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.medic),
  scavenger: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.scavenger),
  marksman: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.marksman),
  quartermaster: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.quartermaster),
  diplomat: buildArchetypeLook(ARCHETYPE_HEX_LOOKS.diplomat),
};

export function getTacticalArchetypeLook(archetypeId: ArchetypeId | null): TacticalArchetypeLook {
  if (archetypeId && ARCHETYPE_LOOKS[archetypeId]) {
    return ARCHETYPE_LOOKS[archetypeId];
  }
  return ARCHETYPE_LOOKS.runner;
}

// ── Merged Articulated Limb Segment Caches (collapses 2–5 meshes into 1 draw call!) ──

export function getMergedThighGeo(pantsHex: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`thigh:${pantsHex}`, () => [
    { geo: THIGH_GEO, color: pantsHex, pos: [0, -0.185, 0] },
  ]);
}

export function getMergedShinBootGeo(pantsHex: string, withKneePad: boolean): THREE.BufferGeometry {
  return getCachedMergedGeo(`shin:${pantsHex}:${withKneePad ? 1 : 0}`, () => {
    const parts: ColoredGeoPart[] = [
      { geo: KNEE_JOINT_GEO, color: pantsHex, pos: [0, 0, 0] },
      { geo: SHIN_GEO, color: pantsHex, pos: [0, -0.18, 0] },
      { geo: BOOT_CUFF_GEO, color: TACTICAL_HEX.boot, pos: [0, -0.35, 0] },
      { geo: BOOT_SOLE_GEO, color: TACTICAL_HEX.boot, pos: [0, -0.415, -0.04] },
    ];
    if (withKneePad) {
      parts.push({ geo: KNEE_PAD_GEO, color: TACTICAL_HEX.kneePad, pos: [0, 0, -0.052] });
    }
    return parts;
  });
}

export function getMergedUpperArmGeo(sleeveHex: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`uarm:${sleeveHex}`, () => [
    { geo: SHOULDER_CAP_GEO, color: sleeveHex, pos: [0, 0, 0] },
    { geo: UPPER_ARM_GEO, color: sleeveHex, pos: [0, -0.14, 0] },
  ]);
}

export function getMergedForearmGeo(
  elbowHex: string,
  forearmHex: string,
  handHex: string
): THREE.BufferGeometry {
  return getCachedMergedGeo(`farm:${elbowHex}:${forearmHex}:${handHex}`, () => [
    { geo: ELBOW_JOINT_GEO, color: elbowHex, pos: [0, 0, 0] },
    { geo: FOREARM_GEO, color: forearmHex, pos: [0, -0.135, 0] },
    { geo: GLOVE_HAND_GEO, color: handHex, pos: [0, -0.275, 0] },
  ]);
}

export interface HeadGeoSpec {
  skinHex: string;
  hairHex: string;
  eyeHex?: string;
  hairStyle?: 'cropped' | 'swept' | 'ponytail' | 'none';
  headgear?: 'none' | 'cap' | 'helmet_visor' | 'hood';
  headgearHex?: string;
  visorHex?: string;
  bandanaHex?: string;
}

export function buildHeadParts(spec: HeadGeoSpec): ColoredGeoPart[] {
  const {
    skinHex,
    hairHex,
    eyeHex = TACTICAL_HEX.eyeDark,
    hairStyle = 'cropped',
    headgear = 'none',
    headgearHex = TACTICAL_HEX.charcoalDark,
    visorHex,
    bandanaHex,
  } = spec;

  const parts: ColoredGeoPart[] = [
    { geo: HEAD_SCULPT_GEO, color: skinHex, scale: [0.92, 1.06, 0.96] },
    { geo: JAW_CHIN_GEO, color: skinHex, pos: [0, -0.1, -0.025] },
    { geo: BROW_RIDGE_GEO, color: skinHex, pos: [0, 0.045, -0.145] },
    { geo: EYE_SLIT_GEO, color: eyeHex, pos: [-0.062, 0.015, -0.172] },
    { geo: EYE_SLIT_GEO, color: eyeHex, pos: [0.062, 0.015, -0.172] },
  ];

  if (hairStyle !== 'none' && headgear !== 'helmet_visor') {
    parts.push(
      { geo: HAIR_CROWN_GEO, color: hairHex, pos: [0, 0.055, 0.022], scale: [0.98, 0.86, 1.0] },
      { geo: HAIR_BACK_GEO, color: hairHex, pos: [0, 0.01, 0.065] }
    );
    if (hairStyle === 'swept') {
      parts.push({
        geo: HAIR_BANGS_GEO,
        color: hairHex,
        pos: [0.02, 0.11, -0.11],
        rot: [0.25, 0.12, -0.18],
      });
    } else if (hairStyle === 'ponytail') {
      parts.push({
        geo: HAIR_PONY_GEO,
        color: hairHex,
        pos: [0, -0.02, 0.2],
        rot: [0.45, 0, 0],
      });
    }
  }

  if (headgear === 'cap') {
    parts.push(
      { geo: TAC_CAP_DOME_GEO, color: headgearHex, pos: [0, 0.125, -0.005] },
      { geo: TAC_CAP_BRIM_GEO, color: headgearHex, pos: [0, 0.08, -0.155], rot: [0.1, 0, 0] }
    );
  } else if (headgear === 'helmet_visor') {
    parts.push(
      { geo: HELMET_DOME_GEO, color: headgearHex, pos: [0, 0.05, 0.01], scale: [1.02, 0.9, 1.04] },
      { geo: HELMET_RIM_GEO, color: headgearHex, pos: [0, 0.04, 0.01] }
    );
    if (visorHex) {
      parts.push({ geo: VISOR_GLASS_GEO, color: visorHex, pos: [0, 0.025, -0.168] });
    }
  } else if (headgear === 'hood') {
    parts.push({
      geo: MARKSMAN_HOOD_GEO,
      color: headgearHex,
      pos: [0, 0.04, 0.03],
      rot: [0.12, 0, 0],
    });
    if (visorHex) {
      parts.push({ geo: VISOR_GLASS_GEO, color: visorHex, pos: [0, 0.02, -0.145] });
    }
  }

  if (bandanaHex) {
    parts.push({ geo: MASK_BANDANA_GEO, color: bandanaHex, pos: [0, -0.075, -0.045] });
  }

  return parts;
}

export function getMergedHeadGeo(spec: HeadGeoSpec): THREE.BufferGeometry {
  const key = `head:${spec.skinHex}:${spec.hairHex}:${spec.eyeHex ?? ''}:${spec.hairStyle ?? 'cropped'}:${spec.headgear ?? 'none'}:${spec.headgearHex ?? ''}:${spec.visorHex ?? ''}:${spec.bandanaHex ?? ''}`;
  return getCachedMergedGeo(key, () => buildHeadParts(spec));
}

export interface TorsoGearSpec {
  archetypeId: ArchetypeId | null;
  jacketHex: string;
  vestHex: string;
  packHex: string;
  accentHex: string;
  showBackpack?: boolean;
}

export function buildTacticalTorsoParts(spec: TorsoGearSpec): ColoredGeoPart[] {
  const { archetypeId, jacketHex, vestHex, packHex, accentHex, showBackpack = true } = spec;
  const isHeavy = archetypeId === 'heavy';
  const isScav = archetypeId === 'scavenger';
  const isMedic = archetypeId === 'medic';
  const isMarksman = archetypeId === 'marksman';
  const isQM = archetypeId === 'quartermaster';
  const isDiplomat = archetypeId === 'diplomat';
  const isRunner = archetypeId === 'runner' || archetypeId === null;

  const parts: ColoredGeoPart[] = [
    { geo: PELVIS_GEO, color: vestHex, pos: [0, -0.06, 0], scale: [1.04, 1, 0.72] },
    { geo: BELT_GEO, color: TACTICAL_HEX.leatherDark, pos: [0, 0.02, 0], scale: [1.05, 1, 0.75] },
    { geo: BELT_BUCKLE_GEO, color: TACTICAL_HEX.metalHardware, pos: [0, 0.02, -0.145] },
    { geo: BELT_POUCH_GEO, color: TACTICAL_HEX.leather, pos: [-0.19, 0.01, -0.02] },
    { geo: BELT_POUCH_GEO, color: TACTICAL_HEX.leather, pos: [0.19, 0.01, -0.02] },
    {
      geo: TORSO_UPPER_GEO,
      color: jacketHex,
      pos: [0, 0.25, 0],
      scale: [isHeavy ? 1.18 : 1.04, 1, isHeavy ? 0.84 : 0.72],
    },
    {
      geo: CHEST_PLATE_GEO,
      color: vestHex,
      pos: [0, 0.27, 0],
      scale: [isHeavy ? 1.2 : 1.05, isRunner ? 0.85 : 1.0, isHeavy ? 0.88 : 0.76],
    },
    { geo: COLLAR_GEO, color: accentHex, pos: [0, 0.47, 0], scale: [1.04, 1, 0.86] },
    { geo: NECK_GEO, color: TACTICAL_HEX.charcoalDark, pos: [0, 0.54, 0] },
    { geo: CHEST_POUCH_GEO, color: packHex, pos: [-0.1, 0.21, -0.19] },
    { geo: CHEST_POUCH_GEO, color: packHex, pos: [0.0, 0.21, -0.195] },
    { geo: CHEST_POUCH_GEO, color: packHex, pos: [0.1, 0.21, -0.19] },
  ];

  if (isHeavy) {
    parts.push(
      { geo: HEAVY_COLLAR_GEO, color: vestHex, pos: [0, 0.45, 0.01] },
      { geo: HEAVY_PAULDRON_GEO, color: vestHex, pos: [-0.31, 0.41, 0], rot: [0, 0, 0.25] },
      { geo: HEAVY_PAULDRON_GEO, color: vestHex, pos: [0.31, 0.41, 0], rot: [0, 0, -0.25] }
    );
  }

  if (isQM) {
    parts.push(
      { geo: STRAP_BAND_GEO, color: TACTICAL_HEX.leather, pos: [0, 0.27, -0.195], rot: [0, 0, 0.55] },
      { geo: BELT_POUCH_GEO, color: TACTICAL_HEX.coyote, pos: [-0.21, 0.12, 0.06] },
      { geo: BELT_POUCH_GEO, color: TACTICAL_HEX.coyote, pos: [0.21, 0.12, 0.06] }
    );
  }

  if (isDiplomat || isMarksman) {
    const rx = isDiplomat ? -0.15 : 0.15;
    parts.push(
      { geo: RADIO_UNIT_GEO, color: TACTICAL_HEX.charcoalDark, pos: [rx, 0.34, 0.19] },
      { geo: ANTENNA_GEO, color: TACTICAL_HEX.metalHardware, pos: [rx, 0.6, 0.19], rot: [-0.12, 0, 0] }
    );
  }

  if (showBackpack) {
    const pz = isScav ? 0.27 : isRunner ? 0.21 : 0.24;
    parts.push(
      {
        geo: isScav ? PACK_SCAV_GEO : isRunner ? PACK_SLIM_GEO : PACK_STD_GEO,
        color: packHex,
        pos: [0, 0.27, pz],
      },
      {
        geo: BELT_BUCKLE_GEO,
        color: accentHex,
        pos: [0, 0.39, pz + (isScav ? 0.13 : isRunner ? 0.075 : 0.095)],
        scale: [1.8, 0.85, 0.5],
      }
    );
    if (isScav) {
      parts.push({
        geo: PACK_ROLL_GEO,
        color: TACTICAL_HEX.olive,
        pos: [0, 0.57, pz],
        rot: [0, 0, Math.PI / 2],
      });
    }
    if (isMedic) {
      parts.push(
        { geo: MEDIC_CROSS_H_GEO, color: TACTICAL_HEX.medicCross, pos: [0, 0.25, pz + 0.098] },
        { geo: MEDIC_CROSS_V_GEO, color: TACTICAL_HEX.medicCross, pos: [0, 0.25, pz + 0.098] }
      );
    }
  }

  return parts;
}

export function getMergedTorsoGearGeo(spec: TorsoGearSpec): THREE.BufferGeometry {
  const key = `torso:${spec.archetypeId ?? 'none'}:${spec.jacketHex}:${spec.vestHex}:${spec.packHex}:${spec.accentHex}:${spec.showBackpack === false ? 0 : 1}`;
  return getCachedMergedGeo(key, () => buildTacticalTorsoParts(spec));
}

/**
 * 1-Draw-Call Full-Body Far LOD Silhouette for Tactical Humans (used beyond 18m or off-floor balconies).
 * Preserves full archetype gear, helmet/cap, torso, bent legs, and arms in ONE single mesh!
 */
export function getMergedFarTacticalHumanGeo(
  torso: TorsoGearSpec,
  head: HeadGeoSpec,
  pantsHex: string
): THREE.BufferGeometry {
  const key = `far_tac:${torso.archetypeId ?? 'none'}:${torso.jacketHex}:${torso.vestHex}:${torso.accentHex}:${pantsHex}:${head.headgear ?? 'none'}:${head.skinHex}`;
  return getCachedMergedGeo(key, () => {
    const parts: ColoredGeoPart[] = [];
    // Offset torso & head into pelvis-grounded space (origin at feet y = 0)
    const torsoParts = buildTacticalTorsoParts(torso);
    for (const p of torsoParts) {
      parts.push({
        ...p,
        pos: [p.pos ? p.pos[0] : 0, (p.pos ? p.pos[1] : 0) + 0.86, p.pos ? p.pos[2] : 0],
      });
    }
    const headParts = buildHeadParts(head);
    for (const p of headParts) {
      parts.push({
        ...p,
        pos: [
          p.pos ? p.pos[0] : 0,
          (p.pos ? p.pos[1] : 0) + 1.58,
          (p.pos ? p.pos[2] : 0) - 0.01,
        ],
      });
    }
    // Simplified combat-stance legs & boots
    for (const sx of [-0.125, 0.125]) {
      parts.push(
        { geo: THIGH_GEO, color: pantsHex, pos: [sx, 0.6, 0] },
        { geo: SHIN_GEO, color: pantsHex, pos: [sx, 0.24, 0.02] },
        { geo: BOOT_SOLE_GEO, color: TACTICAL_HEX.boot, pos: [sx, 0.045, -0.02] }
      );
    }
    // Ready combat arms
    for (const sx of [-0.285, 0.285]) {
      parts.push(
        { geo: UPPER_ARM_GEO, color: torso.jacketHex, pos: [sx, 1.14, -0.02], rot: [0.35, 0, 0] },
        { geo: FOREARM_GEO, color: torso.jacketHex, pos: [sx, 0.96, -0.14], rot: [1.05, 0, 0] }
      );
    }
    return parts;
  });
}

export { VERTEX_LAMBERT_MAT, VERTEX_PLAYER_STD_MAT };
