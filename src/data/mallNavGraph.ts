import {
  ATRIUM_HALF_Z,
  COLLIDERS_BY_FLOOR,
  STORES_BY_FLOOR,
  type AABB,
  type FloorNumber,
  type StoreDef,
} from './mallLayout';

export type NavNodeKind = 'walkway' | 'landing' | 'atrium' | 'doorway' | 'interior';

export interface NavNode {
  id: number;
  key: string;
  floor: FloorNumber;
  x: number;
  z: number;
  kind: NavNodeKind;
  storeId?: string;
  neighbors: { id: number; cost: number }[];
}

export interface FloorNavGraph {
  floor: FloorNumber;
  nodes: NavNode[];
  byKey: Record<string, NavNode>;
  walkwayNodes: NavNode[];
  storeInteriorNode: Record<string, NavNode>;
  storeDoorwayNode: Record<string, NavNode>;
  storeWalkwayNode: Record<string, NavNode>;
}

export interface Waypoint2D {
  x: number;
  z: number;
  nodeId: number;
}

const COL_XS = [-36, -18, 0, 18, 36] as const;
const WALKWAY_NORTH_Z = -8.4;
const WALKWAY_SOUTH_Z = 8.4;
const LANDING_WEST_X = -41.0;
const LANDING_EAST_X = 41.0;

// Solid wall/railing/prop AABBs per floor used for fast 2D LOS checks
const OBSTACLES_BY_FLOOR: Record<FloorNumber, AABB[]> = {
  1: COLLIDERS_BY_FLOOR[1],
  2: COLLIDERS_BY_FLOOR[2],
  3: COLLIDERS_BY_FLOOR[3],
};

function buildFloorGraph(floor: FloorNumber): FloorNavGraph {
  const nodes: NavNode[] = [];
  const byKey: Record<string, NavNode> = {};
  const walkwayNodes: NavNode[] = [];
  const storeInteriorNode: Record<string, NavNode> = {};
  const storeDoorwayNode: Record<string, NavNode> = {};
  const storeWalkwayNode: Record<string, NavNode> = {};

  const addNode = (
    key: string,
    x: number,
    z: number,
    kind: NavNodeKind,
    storeId?: string
  ): NavNode => {
    const node: NavNode = {
      id: nodes.length,
      key,
      floor,
      x,
      z,
      kind,
      storeId,
      neighbors: [],
    };
    nodes.push(node);
    byKey[key] = node;
    if (kind === 'walkway' || kind === 'landing' || kind === 'atrium') {
      walkwayNodes.push(node);
    }
    return node;
  };

  const link = (a: NavNode, b: NavNode) => {
    const cost = Math.hypot(b.x - a.x, b.z - a.z);
    if (!a.neighbors.some((n) => n.id === b.id)) a.neighbors.push({ id: b.id, cost });
    if (!b.neighbors.some((n) => n.id === a.id)) b.neighbors.push({ id: a.id, cost });
  };

  // 1. North & South walkway spines + corner nodes at West/East landings
  const nwCorner = addNode('nw', LANDING_WEST_X, WALKWAY_NORTH_Z, 'landing');
  const neCorner = addNode('ne', LANDING_EAST_X, WALKWAY_NORTH_Z, 'landing');
  const swCorner = addNode('sw', LANDING_WEST_X, WALKWAY_SOUTH_Z, 'landing');
  const seCorner = addNode('se', LANDING_EAST_X, WALKWAY_SOUTH_Z, 'landing');

  const northRow: NavNode[] = [];
  const southRow: NavNode[] = [];
  for (let i = 0; i < COL_XS.length; i++) {
    const cx = COL_XS[i];
    northRow.push(addNode(`wn_${i}`, cx, WALKWAY_NORTH_Z, 'walkway'));
    southRow.push(addNode(`ws_${i}`, cx, WALKWAY_SOUTH_Z, 'walkway'));
  }

  // Chain North walkway
  link(nwCorner, northRow[0]);
  for (let i = 0; i < northRow.length - 1; i++) link(northRow[i], northRow[i + 1]);
  link(northRow[northRow.length - 1], neCorner);

  // Chain South walkway
  link(swCorner, southRow[0]);
  for (let i = 0; i < southRow.length - 1; i++) link(southRow[i], southRow[i + 1]);
  link(southRow[southRow.length - 1], seCorner);

  // 2. West & East Landing vertical connectors (aligned with escalator ramp lanes at z = -3.6, 0, +3.6)
  const wNorth = addNode('lw_n', LANDING_WEST_X, -3.6, 'landing');
  const wMid = addNode('lw_m', LANDING_WEST_X, 0, 'landing');
  const wSouth = addNode('lw_s', LANDING_WEST_X, 3.6, 'landing');
  link(nwCorner, wNorth);
  link(wNorth, wMid);
  link(wMid, wSouth);
  link(wSouth, swCorner);

  const eNorth = addNode('le_n', LANDING_EAST_X, -3.6, 'landing');
  const eMid = addNode('le_m', LANDING_EAST_X, 0, 'landing');
  const eSouth = addNode('le_s', LANDING_EAST_X, 3.6, 'landing');
  link(neCorner, eNorth);
  link(eNorth, eMid);
  link(eMid, eSouth);
  link(eSouth, seCorner);

  // 3. Floor 1 open-atrium crossover bridges (clear of planters at x = -12, 0, +12 and benches at x = ±18, z = ±4.5)
  if (floor === 1) {
    const aW = addNode('atr_w', -18, 0, 'atrium');
    const aL = addNode('atr_l', -6, 0, 'atrium');
    const aR = addNode('atr_r', 6, 0, 'atrium');
    const aE = addNode('atr_e', 18, 0, 'atrium');

    // Connect north/south walkways cleanly around benches (bench at x = ±18, z = ±4.5 is bypassed via ±15 / ±6)
    const aNW = addNode('atr_nw', -6, -4.4, 'atrium');
    const aNE = addNode('atr_ne', 6, -4.4, 'atrium');
    const aSW = addNode('atr_sw', -6, 4.4, 'atrium');
    const aSE = addNode('atr_se', 6, 4.4, 'atrium');

    link(aL, aNW);
    link(aNW, northRow[1]); // (-18, -8.4)
    link(aNW, northRow[2]); // (0, -8.4)

    link(aR, aNE);
    link(aNE, northRow[2]); // (0, -8.4)
    link(aNE, northRow[3]); // (18, -8.4)

    link(aL, aSW);
    link(aSW, southRow[1]);
    link(aSW, southRow[2]);

    link(aR, aSE);
    link(aSE, southRow[2]);
    link(aSE, southRow[3]);

    // Safe central-lane horizontal connectors away from planters (planters at x=-12,0,+12, z∈[-1.5,1.5])
    link(aNW, aNE);
    link(aSW, aSE);
    link(aW, aNW);
    link(aW, aSW);
    link(aE, aNE);
    link(aE, aSE);
  }

  // 4. Per-Store Doorway Threshold Nodes + Interior Open-Aisle Nodes
  const stores = STORES_BY_FLOOR[floor];
  for (let i = 0; i < stores.length; i++) {
    const store = stores[i];
    const colIdx = COL_XS.indexOf(store.centerX as (typeof COL_XS)[number]);
    const walkNode =
      colIdx >= 0
        ? store.side === 'north'
          ? northRow[colIdx]
          : southRow[colIdx]
        : store.side === 'north'
          ? northRow[2]
          : southRow[2];

    const isNorth = store.side === 'north';
    // Doorway threshold sits cleanly just inside the 6.4m doorway opening (wall at z = ±11.0)
    const threshZ = isNorth ? -ATRIUM_HALF_Z - 1.6 : ATRIUM_HALF_Z + 1.6;
    const doorNode = addNode(`door_${store.id}`, store.doorX, threshZ, 'doorway', store.id);
    // Interior aisle node sits in the 6m-wide central spine clear of left/right/back shelves
    const innerNode = addNode(`in_${store.id}`, store.centerX, store.centerZ, 'interior', store.id);

    link(walkNode, doorNode);
    link(doorNode, innerNode);

    storeWalkwayNode[store.id] = walkNode;
    storeDoorwayNode[store.id] = doorNode;
    storeInteriorNode[store.id] = innerNode;
  }

  return {
    floor,
    nodes,
    byKey,
    walkwayNodes,
    storeInteriorNode,
    storeDoorwayNode,
    storeWalkwayNode,
  };
}

export const NAV_GRAPHS: Record<FloorNumber, FloorNavGraph> = {
  1: buildFloorGraph(1),
  2: buildFloorGraph(2),
  3: buildFloorGraph(3),
};

/**
 * Returns the store containing (x, z) on the given floor, or null if in atrium/walkways.
 */
export function getStoreContainingPoint(
  x: number,
  z: number,
  floor: FloorNumber
): StoreDef | null {
  if (Math.abs(z) < ATRIUM_HALF_Z - 0.15) return null;
  const stores = STORES_BY_FLOOR[floor];
  for (let i = 0; i < stores.length; i++) {
    const st = stores[i];
    if (x >= st.minX && x <= st.maxX && z >= st.minZ && z <= st.maxZ) {
      return st;
    }
  }
  return null;
}

/**
 * Fast 2D segment-vs-AABB intersection check against all colliders on a floor (expanded by `pad`).
 * Returns true if the straight line between (x1, z1) and (x2, z2) is unobstructed.
 */
export function hasClearLine2D(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  floor: FloorNumber,
  pad = 0.42
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  if (dx * dx + dz * dz < 0.04) return true;

  const boxes = OBSTACLES_BY_FLOOR[floor];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const minX = b.minX - pad;
    const maxX = b.maxX + pad;
    const minZ = b.minZ - pad;
    const maxZ = b.maxZ + pad;

    let tmin = 0;
    let tmax = 1;

    if (Math.abs(dx) < 1e-6) {
      if (x1 < minX || x1 > maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - x1) * inv;
      let t2 = (maxX - x1) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (z1 < minZ || z1 > maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - z1) * inv;
      let t2 = (maxZ - z1) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmax >= 0 && tmin <= 1) {
      return false;
    }
  }
  return true;
}

/**
 * Picks the appropriate graph node for an arbitrary point (x, z) on a floor,
 * guaranteeing that points inside a store map to that store's interior/doorway node
 * (never snapping across a solid wall to an adjacent store or walkway!).
 */
export function findNearestNavNode(
  floor: FloorNumber,
  x: number,
  z: number,
  walkwayOnly = false
): NavNode {
  const graph = NAV_GRAPHS[floor];
  if (!walkwayOnly) {
    const insideStore = getStoreContainingPoint(x, z, floor);
    if (insideStore) {
      const door = graph.storeDoorwayNode[insideStore.id];
      const inner = graph.storeInteriorNode[insideStore.id];
      const dDoor = Math.hypot(door.x - x, door.z - z);
      const dInner = Math.hypot(inner.x - x, inner.z - z);
      return dDoor < dInner ? door : inner;
    }
  }

  // Outside stores: pick nearest walkway/landing/atrium node (preferring unobstructed LOS)
  const candidates = graph.walkwayNodes;
  let bestVisible: NavNode | null = null;
  let bestVisibleDist = Infinity;
  let bestAny = candidates[0];
  let bestAnyDist = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const n = candidates[i];
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestAnyDist) {
      bestAnyDist = d;
      bestAny = n;
    }
    if (d < bestVisibleDist && hasClearLine2D(x, z, n.x, n.z, floor, 0.36)) {
      bestVisibleDist = d;
      bestVisible = n;
    }
  }
  return bestVisible ?? bestAny;
}

// Reusable scratch buffers for zero-GC A* over ~44 nodes (<0.05ms per call)
const MAX_NODES = 64;
const _gScore = new Float32Array(MAX_NODES);
const _fScore = new Float32Array(MAX_NODES);
const _cameFrom = new Int16Array(MAX_NODES);
const _closed = new Uint8Array(MAX_NODES);
const _inOpen = new Uint8Array(MAX_NODES);
const _openList = new Int16Array(MAX_NODES);

/**
 * Runs A* between two node IDs on the same floor and returns the ordered node list (including start & end).
 */
export function runAStarNodeChain(
  floor: FloorNumber,
  startId: number,
  goalId: number
): NavNode[] {
  const graph = NAV_GRAPHS[floor];
  const nodes = graph.nodes;
  const count = nodes.length;
  if (startId === goalId) return [nodes[startId]];

  for (let i = 0; i < count; i++) {
    _gScore[i] = 1e9;
    _fScore[i] = 1e9;
    _cameFrom[i] = -1;
    _closed[i] = 0;
    _inOpen[i] = 0;
  }

  const goalNode = nodes[goalId];
  _gScore[startId] = 0;
  _fScore[startId] = Math.hypot(goalNode.x - nodes[startId].x, goalNode.z - nodes[startId].z);
  _openList[0] = startId;
  _inOpen[startId] = 1;
  let openLen = 1;

  while (openLen > 0) {
    // Pick lowest fScore node from tiny open list (<= 44 items)
    let bestIdx = 0;
    let bestF = _fScore[_openList[0]];
    for (let i = 1; i < openLen; i++) {
      const f = _fScore[_openList[i]];
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = _openList[bestIdx];
    openLen--;
    _openList[bestIdx] = _openList[openLen];
    _inOpen[current] = 0;

    if (current === goalId) {
      const rev: NavNode[] = [];
      let cur = goalId;
      while (cur !== -1) {
        rev.push(nodes[cur]);
        cur = _cameFrom[cur];
      }
      rev.reverse();
      return rev;
    }

    _closed[current] = 1;
    const neighbors = nodes[current].neighbors;
    const gCur = _gScore[current];

    for (let i = 0; i < neighbors.length; i++) {
      const nb = neighbors[i];
      if (_closed[nb.id]) continue;
      const tentativeG = gCur + nb.cost;
      if (tentativeG < _gScore[nb.id]) {
        _cameFrom[nb.id] = current;
        _gScore[nb.id] = tentativeG;
        const nNode = nodes[nb.id];
        _fScore[nb.id] = tentativeG + Math.hypot(goalNode.x - nNode.x, goalNode.z - nNode.z);
        if (!_inOpen[nb.id]) {
          _openList[openLen++] = nb.id;
          _inOpen[nb.id] = 1;
        }
      }
    }
  }

  return [nodes[goalId]];
}

/**
 * Computes a clean obstacle-free 2D waypoint chain on `floor` from (sx, sz) to (gx, gz).
 * Always routes store entrances/exits via Doorway Threshold -> Walkway Loop -> next Doorway.
 */
export function findPathOnFloor(
  floor: FloorNumber,
  sx: number,
  sz: number,
  gx: number,
  gz: number
): Waypoint2D[] {
  const startStore = getStoreContainingPoint(sx, sz, floor);
  const goalStore = getStoreContainingPoint(gx, gz, floor);

  // Fast path: same region (same store or both in open walkway) with unobstructed direct LOS
  if (
    startStore?.id === goalStore?.id &&
    hasClearLine2D(sx, sz, gx, gz, floor, 0.42)
  ) {
    return [{ x: gx, z: gz, nodeId: -1 }];
  }

  const startNode = findNearestNavNode(floor, sx, sz, false);
  const goalNode = findNearestNavNode(floor, gx, gz, false);
  const nodeChain = runAStarNodeChain(floor, startNode.id, goalNode.id);

  const waypoints: Waypoint2D[] = [];
  for (let i = 0; i < nodeChain.length; i++) {
    const n = nodeChain[i];
    // Skip redundant first node if agent is already very close or has clean direct LOS to the 2nd node
    if (i === 0 && nodeChain.length > 1) {
      const distToFirst = Math.hypot(n.x - sx, n.z - sz);
      const next = nodeChain[1];
      if (
        distToFirst < 1.35 ||
        (startStore?.id === (next.storeId ?? null) && hasClearLine2D(sx, sz, next.x, next.z, floor, 0.42))
      ) {
        continue;
      }
    }
    waypoints.push({ x: n.x, z: n.z, nodeId: n.id });
  }

  // Append exact final target if distinct from last graph node
  const last = waypoints[waypoints.length - 1];
  if (!last || Math.hypot(gx - last.x, gz - last.z) > 0.65) {
    waypoints.push({ x: gx, z: gz, nodeId: -1 });
  }

  return waypoints;
}

/**
 * Computes a smart flee waypoint chain for a Thief on `floor` that routes along connected
 * walkway/doorway nodes toward the node farthest from the player (never running face-first into a wall).
 */
export function findFleePathOnFloor(
  floor: FloorNumber,
  tx: number,
  tz: number,
  threatX: number,
  threatZ: number
): Waypoint2D[] {
  const graph = NAV_GRAPHS[floor];
  const startNode = findNearestNavNode(floor, tx, tz, false);

  // Score all walkway/landing nodes: prefer farthest from player AND avoid stepping directly through player
  let bestNode = graph.walkwayNodes[0];
  let bestScore = -Infinity;

  const toThreatX = threatX - tx;
  const toThreatZ = threatZ - tz;
  const toThreatLen = Math.max(0.01, Math.hypot(toThreatX, toThreatZ));

  for (let i = 0; i < graph.walkwayNodes.length; i++) {
    const cand = graph.walkwayNodes[i];
    if (cand.id === startNode.id) continue;
    const distFromThreat = Math.hypot(cand.x - threatX, cand.z - threatZ);
    const distFromThief = Math.hypot(cand.x - tx, cand.z - tz);
    if (distFromThief < 8) continue;

    // Slight bonus if candidate lies in opposite hemisphere from threat
    const dirX = (cand.x - tx) / Math.max(0.01, distFromThief);
    const dirZ = (cand.z - tz) / Math.max(0.01, distFromThief);
    const awayDot = -(dirX * (toThreatX / toThreatLen) + dirZ * (toThreatZ / toThreatLen));

    const score = distFromThreat + awayDot * 12;
    if (score > bestScore) {
      bestScore = score;
      bestNode = cand;
    }
  }

  // Verify the first step of the route doesn't run straight into the threat; if so, pick an alternate escape branch
  let chain = runAStarNodeChain(floor, startNode.id, bestNode.id);
  if (chain.length >= 2) {
    const step1 = chain[1];
    const stepDistToThreat = Math.hypot(step1.x - threatX, step1.z - threatZ);
    const curDistToThreat = Math.hypot(tx - threatX, tz - threatZ);
    if (stepDistToThreat < curDistToThreat - 1.5 && startNode.neighbors.length > 1) {
      // Pick neighbor of startNode that maximizes distance from threat, then route from there
      let altNb: NavNode | null = null;
      let altBestD = -Infinity;
      for (let i = 0; i < startNode.neighbors.length; i++) {
        const nbNode = graph.nodes[startNode.neighbors[i].id];
        if (nbNode.kind === 'interior') continue;
        const d = Math.hypot(nbNode.x - threatX, nbNode.z - threatZ);
        if (d > altBestD) {
          altBestD = d;
          altNb = nbNode;
        }
      }
      if (altNb) {
        const sub = runAStarNodeChain(floor, altNb.id, bestNode.id);
        chain = [startNode, ...sub];
      }
    }
  }

  const waypoints: Waypoint2D[] = [];
  for (let i = 0; i < chain.length; i++) {
    const n = chain[i];
    if (i === 0 && chain.length > 1 && Math.hypot(n.x - tx, n.z - tz) < 1.5) continue;
    waypoints.push({ x: n.x, z: n.z, nodeId: n.id });
  }
  return waypoints;
}

/**
 * Picks a clean walkway patrol node on `floor` at least `minDist` away from (x, z).
 */
export function pickPatrolWalkwayPoint(
  floor: FloorNumber,
  x: number,
  z: number,
  minDist = 10
): [number, number] {
  const nodes = NAV_GRAPHS[floor].walkwayNodes;
  const far: NavNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (Math.hypot(n.x - x, n.z - z) >= minDist) far.push(n);
  }
  const pool = far.length > 0 ? far : nodes;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return [picked.x, picked.z];
}
