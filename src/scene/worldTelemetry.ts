import type { ArchetypeId } from '../data/archetypes';
import type { FloorNumber } from '../data/mallLayout';

export interface MinimapBotDot {
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  floor: FloorNumber;
  isCore: boolean;
  roleInitial: string;
  accentColor: string;
  downed: boolean;
}

export interface MinimapThreatDot {
  x: number;
  z: number;
  floor: FloorNumber;
  kind: 'guardian' | 'zombie' | 'rat' | 'hostile' | 'brute';
  alerted: boolean;
  tier: number;
}

export interface MinimapLureDot {
  x: number;
  z: number;
  floor: FloorNumber;
  remaining: number;
}

export interface OffscreenAllyMarker {
  id: string;
  name: string;
  floor: FloorNumber;
  distance: number;
  accentColor: string;
  downed: boolean;
  bleedoutTime: number;
  screenX: number; // percentage 0..100
  screenY: number; // percentage 0..100
  angleDeg: number; // arrow pointing direction in degrees (0 = right)
  isEdgeClamped: boolean;
}

export interface ProjectedEscalatorTag {
  id: string;
  label: string;
  distance: number;
  screenX: number; // percentage 0..100
  screenY: number; // percentage 0..100
}

export function getArchetypeInitial(archetypeId: ArchetypeId | null): string {
  switch (archetypeId) {
    case 'medic':
      return 'M';
    case 'heavy':
      return 'H';
    case 'runner':
      return 'R';
    case 'scavenger':
      return 'S';
    case 'marksman':
      return 'K';
    case 'quartermaster':
      return 'Q';
    case 'diplomat':
      return 'D';
    default:
      return '';
  }
}

/**
 * Shared mutable telemetry written directly in the 3D useFrame loop and sampled
 * at ~15–20 FPS by the 2D Tactical Radar & HUD overlays — zero nested React DOM inside <Canvas>.
 */
export interface MinimapFlarePing {
  x: number;
  z: number;
  floor: FloorNumber;
  remaining: number;
}

export const WORLD_TELEMETRY = {
  playerX: 0,
  playerY: 0,
  playerZ: 0,
  playerYaw: 0,
  playerFloor: 1 as FloorNumber,
  bots: [] as MinimapBotDot[],
  threats: [] as MinimapThreatDot[],
  activeLures: [] as MinimapLureDot[],
  activeFlare: null as MinimapFlarePing | null,
  offscreenAllies: [] as OffscreenAllyMarker[],
  escalatorTags: [] as ProjectedEscalatorTag[],
  floorAlerts: {
    1: false,
    2: false,
    3: false,
  } as Record<FloorNumber, boolean>,
  storeHasUnlooted: {} as Record<string, boolean>,
  drawCalls: 0,
  triangles: 0,
  activeDpr: 1.0,
};


