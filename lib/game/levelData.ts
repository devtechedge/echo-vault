import {
  AABB,
  CoreSpec,
  EnemySpawnSpec,
  HologramDecoySpec,
  InteractableSpec,
  LaserGateSpec,
  LightFixtureSpec,
  OperationId,
  PickupSpec,
  SurfaceTag,
  WaterVolume,
  Waypoint,
  ZoneId,
} from './types';

let idCounter = 0;
function box(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  tag: SurfaceTag,
  zone: ZoneId,
  opts?: { vaultable?: boolean; solid?: boolean; blocksLos?: boolean; id?: string; doorId?: string }
): AABB {
  return {
    id: opts?.id ?? `b_${idCounter++}`,
    minX,
    minY,
    minZ,
    maxX,
    maxY,
    maxZ,
    solid: opts?.solid ?? true,
    vaultable: opts?.vaultable ?? false,
    tag,
    zone,
    blocksLos: opts?.blocksLos ?? (tag !== 'glass' && tag !== 'water_wall'),
    doorId: opts?.doorId,
  };
}

function addRamp(
  list: AABB[],
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  startY: number,
  endY: number,
  steps: number,
  zone: ZoneId,
  axis: 'x' | 'z',
  tag: SurfaceTag = 'grate'
) {
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    const h = startY + (endY - startY) * t;
    if (axis === 'z') {
      const sz = z1 + ((z2 - z1) * i) / steps;
      const ez = z1 + ((z2 - z1) * (i + 1)) / steps;
      list.push(box(x1, 0, Math.min(sz, ez), x2, h, Math.max(sz, ez), tag, zone, { blocksLos: false }));
    } else {
      const sx = x1 + ((x2 - x1) * i) / steps;
      const ex = x1 + ((x2 - x1) * (i + 1)) / steps;
      list.push(box(Math.min(sx, ex), 0, z1, Math.max(sx, ex), h, z2, tag, zone, { blocksLos: false }));
    }
  }
}

export interface LevelDefinition {
  operationId: OperationId;
  colliders: AABB[];
  waypoints: Waypoint[];
  waypointMap: Map<string, Waypoint>;
  cores: CoreSpec[];
  pickups: PickupSpec[];
  spawns: EnemySpawnSpec[];
  lights: LightFixtureSpec[];
  interactables: InteractableSpec[];
  waterVolumes: WaterVolume[];
  laserGates: LaserGateSpec[];
  holograms: HologramDecoySpec[];
  extraction: { x: number; y: number; z: number; radius: number };
  playerSpawn: { x: number; y: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  reactorCenter: { x: number; y: number; z: number };
  ceilingHeights: { zone1: number; zone2: number; zone3: number };
}

function makeWaypointMap(wpRaw: Waypoint[]): Map<string, Waypoint> {
  const m = new Map<string, Waypoint>();
  for (const w of wpRaw) m.set(w.id, w);
  return m;
}

// =========================================================================
// OP-01: DEAD CHANNEL (Upgraded Intake / Acoustic Archive / Reactor)
// =========================================================================
function buildOp1(): LevelDefinition {
  idCounter = 0;
  const c: AABB[] = [];

  // ZONE A — INTAKE (x: -18..18, z: 0..-36, ceiling: 11m)
  c.push(box(-19, 0, -1, 19, 11, 1, 'concrete', 'intake'));
  c.push(box(-19, 0, -37, -18, 11, 0, 'concrete', 'intake'));
  c.push(box(18, 0, -37, 19, 11, 0, 'concrete', 'intake'));
  c.push(box(-18, 0, -37, -15, 11, -36, 'concrete', 'intake'));
  c.push(box(-11, 0, -37, -4.5, 11, -36, 'concrete', 'intake'));
  c.push(box(-4.5, 4.4, -37, 4.5, 11, -36, 'steel', 'intake'));
  c.push(box(4.5, 0, -37, 18, 11, -36, 'concrete', 'intake'));
  c.push(box(-15, 3.3, -37, -11, 11, -36, 'steel', 'intake'));

  // Concealed security cache alcove on west Intake wall (opened by security terminal)
  c.push(box(-18, 0, -19.2, -14.2, 4.2, -18.5, 'steel', 'intake'));
  c.push(box(-18, 0, -14.5, -14.2, 4.2, -13.8, 'steel', 'intake'));
  c.push(
    box(-14.3, 0, -18.5, -13.7, 3.6, -14.5, 'door', 'intake', {
      id: 'door_op1_cache',
      doorId: 'door_op1_cache',
    })
  );

  for (const pz of [-9, -18, -27]) {
    c.push(box(-12.5, 0, pz - 0.9, -10.3, 11, pz + 0.9, 'pillar', 'intake'));
    c.push(box(10.3, 0, pz - 0.9, 12.5, 11, pz + 0.9, 'pillar', 'intake'));
  }

  c.push(box(-3.8, 0, -11.5, -0.9, 1.05, -10.5, 'vault', 'intake', { vaultable: true, blocksLos: false }));
  c.push(box(0.9, 0, -11.5, 3.8, 1.05, -10.5, 'vault', 'intake', { vaultable: true, blocksLos: false }));
  c.push(box(-16.2, 0, -13, -13.2, 2.2, -9.2, 'steel', 'intake'));
  c.push(box(-16.0, 0, -23.5, -12.8, 1.8, -20.5, 'copper', 'intake'));
  c.push(box(-8.5, 0, -20.0, -5.2, 1.12, -18.8, 'vault', 'intake', { vaultable: true, blocksLos: false }));
  c.push(box(4.6, 0, -21.5, 8.2, 1.12, -20.3, 'vault', 'intake', { vaultable: true, blocksLos: false }));
  c.push(box(-5.8, 0, -29.5, -3.4, 1.9, -27.2, 'console', 'intake'));
  c.push(box(3.4, 0, -29.5, 5.8, 1.9, -27.2, 'console', 'intake'));
  c.push(box(-1.6, 0, -26.2, 1.6, 1.08, -25.4, 'vault', 'intake', { vaultable: true, blocksLos: false }));

  c.push(box(13.2, 0, -29, 18.0, 2.2, -13, 'grate', 'intake'));
  addRamp(c, 13.5, -7, 17.6, -13, 0, 2.2, 6, 'intake', 'z');
  c.push(box(13.2, 2.2, -28.5, 13.5, 3.15, -13.5, 'steel', 'intake', { blocksLos: false, vaultable: true }));

  // Corridors A -> B
  c.push(box(-5.5, 0, -45, -4.5, 5.2, -36, 'concrete', 'intake'));
  c.push(box(4.5, 0, -45, 5.5, 5.2, -36, 'concrete', 'intake'));
  c.push(box(-5.5, 4.4, -45, 5.5, 5.2, -36, 'steel', 'intake'));
  c.push(box(-16.0, 0, -45, -15.0, 4.0, -36, 'baffle', 'intake'));
  c.push(box(-11.0, 0, -45, -10.0, 4.0, -36, 'baffle', 'intake'));
  c.push(box(-16.0, 3.3, -45, -10.0, 4.0, -36, 'steel', 'intake'));

  // ZONE B — ACOUSTIC ARCHIVE
  c.push(box(-25, 0, -87, -24, 10, -44, 'concrete', 'archive'));
  c.push(box(24, 0, -87, 25, 10, -44, 'concrete', 'archive'));
  c.push(box(-24, 0, -45, -15, 10, -44, 'concrete', 'archive'));
  c.push(box(-11, 0, -45, -4.5, 10, -44, 'concrete', 'archive'));
  c.push(box(4.5, 0, -45, 24, 10, -44, 'concrete', 'archive'));
  c.push(box(-24, 0, -87, -5.2, 10, -86, 'concrete', 'archive'));
  c.push(box(5.2, 0, -87, 24, 10, -86, 'concrete', 'archive'));
  c.push(box(-5.2, 4.8, -87, 5.2, 10, -86, 'steel', 'archive'));

  c.push(box(-9.0, 0, -56.5, -7.2, 10, -50.5, 'baffle', 'archive'));
  c.push(box(7.2, 0, -56.5, 9.0, 10, -50.5, 'baffle', 'archive'));
  c.push(box(-9.0, 0, -76.0, -7.2, 10, -70.0, 'baffle', 'archive'));
  c.push(box(7.2, 0, -76.0, 9.0, 10, -70.0, 'baffle', 'archive'));

  c.push(box(-24, 0, -60, -13.5, 4.6, -59.2, 'baffle', 'archive'));
  c.push(box(-24, 0, -75.8, -13.5, 4.6, -75.0, 'baffle', 'archive'));
  c.push(box(-11.2, 0, -65.2, -10.5, 3.2, -60.0, 'glass', 'archive', { blocksLos: false }));
  c.push(box(-11.2, 0, -74.5, -10.5, 3.2, -69.5, 'glass', 'archive', { blocksLos: false }));

  c.push(box(13.5, 0, -61.5, 19.0, 2.8, -59.8, 'baffle', 'archive'));
  c.push(box(13.5, 0, -73.0, 19.0, 2.8, -71.3, 'baffle', 'archive'));
  c.push(box(15.2, 0, -67.2, 18.2, 1.08, -65.6, 'vault', 'archive', { vaultable: true, blocksLos: false }));

  c.push(box(-3.8, 0, -69, 3.8, 2.3, -58, 'steel', 'archive'));
  addRamp(c, -2.5, -52.5, 2.5, -58, 0, 2.3, 6, 'archive', 'z');
  addRamp(c, -2.5, -74.5, 2.5, -69, 0, 2.3, 6, 'archive', 'z');

  c.push(box(-16.5, 0, -52.5, -12.5, 1.06, -51.5, 'vault', 'archive', { vaultable: true, blocksLos: false }));
  c.push(box(11.5, 0, -52.5, 15.5, 1.06, -51.5, 'vault', 'archive', { vaultable: true, blocksLos: false }));
  c.push(box(-4.2, 0, -81.0, -1.8, 1.45, -79.4, 'console', 'archive'));
  c.push(box(1.8, 0, -81.0, 4.2, 1.45, -79.4, 'console', 'archive'));

  // Corridor B -> C
  c.push(box(-6.2, 0, -95, -5.2, 5.6, -86, 'concrete', 'archive'));
  c.push(box(5.2, 0, -95, 6.2, 5.6, -86, 'concrete', 'archive'));
  c.push(box(-6.2, 4.8, -95, 6.2, 5.6, -86, 'copper', 'archive'));

  // ZONE C — RESONANCE REACTOR
  c.push(box(-27, 0, -141, -26, 18, -94, 'concrete', 'reactor'));
  c.push(box(26, 0, -141, 27, 18, -94, 'concrete', 'reactor'));
  c.push(box(-26, 0, -141, 26, 18, -140, 'concrete', 'reactor'));
  c.push(box(-26, 0, -95, -5.2, 18, -94, 'concrete', 'reactor'));
  c.push(box(5.2, 0, -95, 26, 18, -94, 'concrete', 'reactor'));
  c.push(box(-26, 0, -101, -20, 18, -95, 'concrete', 'reactor'));
  c.push(box(20, 0, -101, 26, 18, -95, 'concrete', 'reactor'));
  c.push(box(-26, 0, -140, -20, 18, -134, 'concrete', 'reactor'));
  c.push(box(20, 0, -140, 26, 18, -134, 'concrete', 'reactor'));
  c.push(box(-4.2, 0, -122.2, 4.2, 1.4, -113.8, 'copper', 'reactor'));
  c.push(box(-2.4, 1.4, -120.4, 2.4, 16.5, -115.6, 'steel', 'reactor'));

  for (const [px, pz] of [
    [-14, -105],
    [14, -105],
    [-14, -130],
    [14, -130],
    [-18, -118],
    [18, -118],
  ]) {
    c.push(box(px - 1.1, 0, pz - 1.1, px + 1.1, 18, pz + 1.1, 'pillar', 'reactor'));
  }

  c.push(box(-10.5, 0, -109, -7.2, 1.12, -108, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(7.2, 0, -109, 10.5, 1.12, -108, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(-10.5, 0, -127, -7.2, 1.12, -126, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(7.2, 0, -127, 10.5, 1.12, -126, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(-12.2, 0, -119.5, -11.2, 1.15, -116.5, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(11.2, 0, -119.5, 12.2, 1.15, -116.5, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(-3.6, 0, -102.5, -1.2, 1.35, -101.3, 'console', 'reactor'));
  c.push(box(1.2, 0, -102.5, 3.6, 1.35, -101.3, 'console', 'reactor'));
  c.push(box(-4.4, 0, -140, -3.2, 5.2, -135.8, 'extraction', 'reactor'));
  c.push(box(3.2, 0, -140, 4.4, 5.2, -135.8, 'extraction', 'reactor'));
  c.push(box(-4.4, 4.2, -140, 4.4, 5.4, -135.8, 'extraction', 'reactor'));

  const wpRaw: Waypoint[] = [
    { id: 'a1', x: -7, y: 0, z: -15, zone: 'intake', neighbors: ['a2', 'a3', 'a4'] },
    { id: 'a2', x: 7, y: 0, z: -15, zone: 'intake', neighbors: ['a1', 'a3', 'a5'] },
    { id: 'a3', x: 0, y: 0, z: -22, zone: 'intake', neighbors: ['a1', 'a2', 'a4', 'a5', 'a6'] },
    { id: 'a4', x: -10, y: 0, z: -27, zone: 'intake', neighbors: ['a1', 'a3', 'a6', 'a7'] },
    { id: 'a5', x: 8, y: 0, z: -27, zone: 'intake', neighbors: ['a2', 'a3', 'a6'] },
    { id: 'a6', x: 0, y: 0, z: -33, zone: 'intake', neighbors: ['a3', 'a4', 'a5', 'b1'] },
    { id: 'a7', x: -13, y: 0, z: -35, zone: 'intake', neighbors: ['a4', 'b2'] },
    { id: 'b1', x: 0, y: 0, z: -48, zone: 'archive', neighbors: ['a6', 'b2', 'b3', 'b4'] },
    { id: 'b2', x: -13, y: 0, z: -48, zone: 'archive', neighbors: ['a7', 'b1', 'b5'] },
    { id: 'b3', x: 13, y: 0, z: -48, zone: 'archive', neighbors: ['b1', 'b6'] },
    { id: 'b4', x: 0, y: 0, z: -55, zone: 'archive', neighbors: ['b1', 'b5', 'b6'] },
    { id: 'b5', x: -14, y: 0, z: -56, zone: 'archive', neighbors: ['b2', 'b4', 'b7'] },
    { id: 'b6', x: 14, y: 0, z: -56, zone: 'archive', neighbors: ['b3', 'b4', 'b8'] },
    { id: 'b7', x: -16, y: 0, z: -67, zone: 'archive', neighbors: ['b5', 'b9'] },
    { id: 'b8', x: 12, y: 0, z: -66, zone: 'archive', neighbors: ['b6', 'b10'] },
    { id: 'b9', x: -12, y: 0, z: -79, zone: 'archive', neighbors: ['b7', 'b11'] },
    { id: 'b10', x: 12, y: 0, z: -79, zone: 'archive', neighbors: ['b8', 'b11'] },
    { id: 'b11', x: 0, y: 0, z: -83, zone: 'archive', neighbors: ['b9', 'b10', 'c1'] },
    { id: 'c1', x: 0, y: 0, z: -98, zone: 'reactor', neighbors: ['b11', 'c2', 'c3'] },
    { id: 'c2', x: -10, y: 0, z: -104, zone: 'reactor', neighbors: ['c1', 'c4'] },
    { id: 'c3', x: 10, y: 0, z: -104, zone: 'reactor', neighbors: ['c1', 'c5'] },
    { id: 'c4', x: -14, y: 0, z: -118, zone: 'reactor', neighbors: ['c2', 'c6'] },
    { id: 'c5', x: 14, y: 0, z: -118, zone: 'reactor', neighbors: ['c3', 'c7'] },
    { id: 'c6', x: -10, y: 0, z: -130, zone: 'reactor', neighbors: ['c4', 'c8'] },
    { id: 'c7', x: 10, y: 0, z: -130, zone: 'reactor', neighbors: ['c5', 'c8'] },
    { id: 'c8', x: 0, y: 0, z: -133, zone: 'reactor', neighbors: ['c6', 'c7'] },
  ];

  const cores: CoreSpec[] = [
    { id: 'core_1', index: 1, label: 'Signal Core 01', x: 0, y: 0, z: -30.5, zone: 'intake' },
    { id: 'core_2', index: 2, label: 'Signal Core 02', x: -17.5, y: 0, z: -67.5, zone: 'archive' },
    { id: 'core_3', index: 3, label: 'Signal Core 03', x: 0, y: 0, z: -110.5, zone: 'reactor' },
  ];

  const interactables: InteractableSpec[] = [
    {
      id: 'int_op1_term',
      kind: 'terminal',
      label: 'Unlock Cache Door',
      x: -11.5,
      y: 0,
      z: -16.5,
      zone: 'intake',
      optional: true,
      targetDoorId: 'door_op1_cache',
      rewardSalvage: 20,
      rewardCredits: 15,
    },
    {
      id: 'int_op1_cache',
      kind: 'weapon_cache',
      label: 'Open Salvage Cache',
      x: -16.2,
      y: 0,
      z: -16.5,
      zone: 'intake',
      optional: true,
      rewardSalvage: 45,
      rewardCredits: 30,
    },
    {
      id: 'int_op1_power',
      kind: 'power_generator',
      label: 'Restore Archive Power',
      x: 16.5,
      y: 0,
      z: -66.5,
      zone: 'archive',
      optional: true,
      rewardSalvage: 25,
      rewardCredits: 20,
    },
    {
      id: 'int_op1_intel1',
      kind: 'intel_log',
      label: 'Read LOG-A1',
      x: 15.6,
      y: 2.2,
      z: -24.5,
      zone: 'intake',
      optional: true,
      intelId: 'intel_01',
      rewardCredits: 20,
    },
    {
      id: 'int_op1_intel2',
      kind: 'intel_log',
      label: 'Read LOG-A2',
      x: -20.5,
      y: 0,
      z: -63.0,
      zone: 'archive',
      optional: true,
      intelId: 'intel_02',
      rewardCredits: 20,
    },
  ];

  const pickups: PickupSpec[] = [
    { id: 'p_a1', kind: 'ammo', x: -8.5, y: 0, z: -15.5, zone: 'intake', amount: 42 },
    { id: 'p_a2', kind: 'armor', x: 8.5, y: 0, z: -15.5, zone: 'intake', amount: 25 },
    { id: 'p_a3', kind: 'health', x: 15.5, y: 2.2, z: -20.5, zone: 'intake', amount: 35 },
    { id: 'p_b1', kind: 'ammo', x: 0, y: 2.3, z: -63.5, zone: 'archive', amount: 56 },
    { id: 'p_b2', kind: 'decoy', x: -14.5, y: 0, z: -48.5, zone: 'archive', amount: 2 },
    { id: 'p_b3', kind: 'health', x: 18.0, y: 0, z: -66.5, zone: 'archive', amount: 40 },
    { id: 'p_b4', kind: 'armor', x: 9.0, y: 0, z: -80.5, zone: 'archive', amount: 30 },
    { id: 'p_c1', kind: 'health', x: -10.5, y: 0, z: -103.5, zone: 'reactor', amount: 45 },
    { id: 'p_c2', kind: 'ammo', x: 10.5, y: 0, z: -103.5, zone: 'reactor', amount: 56 },
    { id: 'p_c3', kind: 'armor', x: -13.5, y: 0, z: -124.5, zone: 'reactor', amount: 35 },
    { id: 'p_c4', kind: 'ammo', x: 13.5, y: 0, z: -124.5, zone: 'reactor', amount: 56 },
    { id: 'p_c5', kind: 'health', x: 0, y: 0, z: -128.5, zone: 'reactor', amount: 50 },
  ];

  const spawns: EnemySpawnSpec[] = [
    { id: 'e_a_sent1', type: 'sentinel', x: 5.5, y: 0, z: -22.5, yaw: 0.2, zone: 'intake', patrolIds: ['a2', 'a5', 'a3'], wave: 'initial' },
    { id: 'e_a_lurk1', type: 'lurker', x: -8.5, y: 0, z: -25.5, yaw: -0.5, zone: 'intake', patrolIds: ['a4', 'a1', 'a3'], wave: 'initial' },
    { id: 'e_b_sent1', type: 'sentinel', x: -13.5, y: 0, z: -55.0, yaw: 0.0, zone: 'archive', patrolIds: ['b2', 'b5', 'b4'], wave: 'initial' },
    { id: 'e_b_sent2', type: 'sentinel', x: 13.5, y: 0, z: -55.0, yaw: 0.0, zone: 'archive', patrolIds: ['b3', 'b6', 'b4'], wave: 'initial' },
    { id: 'e_b_lurk1', type: 'lurker', x: 14.5, y: 0, z: -69.5, yaw: 0.8, zone: 'archive', patrolIds: ['b6', 'b8', 'b10'], wave: 'initial' },
    { id: 'e_b_bulwark', type: 'bulwark', x: 0, y: 0, z: -79.5, yaw: Math.PI, zone: 'archive', patrolIds: ['b11', 'b9', 'b10'], wave: 'initial' },
    { id: 'e_c_sent0', type: 'sentinel', x: 9.0, y: 0, z: -116.0, yaw: Math.PI, zone: 'reactor', patrolIds: ['c3', 'c5', 'c7'], wave: 'initial' },
    { id: 'e_c_w_lurk1', type: 'lurker', x: -19.5, y: 0, z: -111.5, yaw: -1.1, zone: 'reactor', patrolIds: ['c2', 'c4', 'c6'], wave: 'final' },
    { id: 'e_c_w_lurk2', type: 'lurker', x: 19.5, y: 0, z: -124.5, yaw: 1.9, zone: 'reactor', patrolIds: ['c5', 'c7', 'c8'], wave: 'final' },
    { id: 'e_c_w_sent1', type: 'sentinel', x: -17.0, y: 0, z: -127.5, yaw: -2.0, zone: 'reactor', patrolIds: ['c6', 'c4', 'c8'], wave: 'final' },
    { id: 'e_c_w_bulwark', type: 'bulwark', x: 0, y: 0, z: -130.5, yaw: Math.PI, zone: 'reactor', patrolIds: ['c8', 'c6', 'c7'], wave: 'final' },
  ];

  const lights: LightFixtureSpec[] = [
    { x: 0, y: 9.2, z: -8, color: '#f59e0b', intensity: 1.15, zone: 'intake', kind: 'amber', range: 26, isPointLight: true, hasShaft: true },
    { x: 0, y: 9.2, z: -22, color: '#d9ecff', intensity: 1.0, zone: 'intake', kind: 'overhead', range: 28, hasShaft: true },
    { x: -14.5, y: 5.2, z: -16, color: '#f59e0b', intensity: 0.75, zone: 'intake', kind: 'amber' },
    { x: 14.5, y: 6.2, z: -21, color: '#22d3ee', intensity: 0.85, zone: 'intake', kind: 'cyan' },
    { x: 0, y: 5.0, z: -30.5, color: '#6ee7b7', intensity: 1.35, zone: 'intake', kind: 'mint', range: 18, isPointLight: true },
    { x: -13, y: 3.1, z: -40, color: '#f59e0b', intensity: 0.6, zone: 'intake', kind: 'amber' },
    { x: 0, y: 4.1, z: -40, color: '#22d3ee', intensity: 0.6, zone: 'intake', kind: 'cyan' },
    { x: 0, y: 8.8, z: -53, color: '#22d3ee', intensity: 1.2, zone: 'archive', kind: 'cyan', range: 30, isPointLight: true, hasShaft: true },
    { x: -17.5, y: 4.2, z: -67.5, color: '#6ee7b7', intensity: 1.3, zone: 'archive', kind: 'mint', range: 18, isPointLight: true },
    { x: 16.0, y: 7.5, z: -67.0, color: '#f59e0b', intensity: 0.9, zone: 'archive', kind: 'amber' },
    { x: 0, y: 7.8, z: -79.0, color: '#ef4444', intensity: 1.0, zone: 'archive', kind: 'red', hasShaft: true },
    { x: 0, y: 4.4, z: -90, color: '#f59e0b', intensity: 0.8, zone: 'archive', kind: 'amber' },
    { x: 0, y: 12.5, z: -118, color: '#22d3ee', intensity: 2.2, zone: 'reactor', kind: 'cyan', range: 42, isPointLight: true, hasShaft: true },
    { x: -14, y: 10.5, z: -110, color: '#f59e0b', intensity: 1.0, zone: 'reactor', kind: 'amber' },
    { x: 14, y: 10.5, z: -110, color: '#f59e0b', intensity: 1.0, zone: 'reactor', kind: 'amber' },
    { x: -14, y: 10.5, z: -127, color: '#ef4444', intensity: 0.9, zone: 'reactor', kind: 'red' },
    { x: 14, y: 10.5, z: -127, color: '#ef4444', intensity: 0.9, zone: 'reactor', kind: 'red' },
    { x: 0, y: 4.6, z: -136.5, color: '#6ee7b7', intensity: 1.6, zone: 'reactor', kind: 'mint', range: 20, isPointLight: true },
  ];

  return {
    operationId: 'op1',
    colliders: c,
    waypoints: wpRaw,
    waypointMap: makeWaypointMap(wpRaw),
    cores,
    pickups,
    spawns,
    lights,
    interactables,
    waterVolumes: [],
    laserGates: [],
    holograms: [],
    extraction: { x: 0, y: 0, z: -136.5, radius: 3.1 },
    playerSpawn: { x: 0, y: 0, z: -3.2, yaw: 0 },
    bounds: { minX: -27, maxX: 27, minZ: -141, maxZ: 1 },
    reactorCenter: { x: 0, y: 7.5, z: -118 },
    ceilingHeights: { zone1: 11, zone2: 10, zone3: 18 },
  };
}

// =========================================================================
// OP-02: FLOODLINE (Flooded Coolant Complex, Valves, Electric Water Trap)
// =========================================================================
function buildOp2(): LevelDefinition {
  idCounter = 0;
  const c: AABB[] = [];

  // ZONE 1 — SUMP ENTRY (x: -18..18, z: 0..-36, ceiling: 10m)
  c.push(box(-19, 0, -1, 19, 10, 1, 'water_wall', 'zone1'));
  c.push(box(-19, 0, -37, -18, 10, 0, 'water_wall', 'zone1'));
  c.push(box(18, 0, -37, 19, 10, 0, 'water_wall', 'zone1'));
  c.push(box(-18, 0, -37, -5, 10, -36, 'water_wall', 'zone1'));
  c.push(box(5, 0, -37, 18, 10, -36, 'water_wall', 'zone1'));
  c.push(box(-5, 4.6, -37, 5, 10, -36, 'steel', 'zone1'));

  // Elevated dry side catwalks
  c.push(box(-18, 0, -32, -13.2, 1.4, -6, 'grate', 'zone1'));
  addRamp(c, -17.5, -1.8, -13.5, -6, 0, 1.4, 5, 'zone1', 'z');
  c.push(box(13.2, 0, -32, 18, 1.4, -6, 'grate', 'zone1'));
  addRamp(c, 13.5, -1.8, 17.5, -6, 0, 1.4, 5, 'zone1', 'z');

  // Coolant pipe piers & vaultable barriers
  c.push(box(-6.5, 0, -15, -3.5, 1.1, -13.5, 'vault', 'zone1', { vaultable: true, blocksLos: false }));
  c.push(box(3.5, 0, -15, 6.5, 1.1, -13.5, 'vault', 'zone1', { vaultable: true, blocksLos: false }));
  c.push(box(-9, 0, -25, -7, 10, -23, 'pillar', 'zone1'));
  c.push(box(7, 0, -25, 9, 10, -23, 'pillar', 'zone1'));

  // Corridor 1 -> 2
  c.push(box(-6, 0, -45, -5, 5.2, -36, 'water_wall', 'zone1'));
  c.push(box(5, 0, -45, 6, 5.2, -36, 'water_wall', 'zone1'));
  c.push(box(-6, 4.6, -45, 6, 5.2, -36, 'steel', 'zone1'));

  // ZONE 2 — COOLANT TANKS (x: -22..22, z: -44..-86, ceiling: 12m)
  c.push(box(-23, 0, -87, -22, 12, -44, 'water_wall', 'zone2'));
  c.push(box(22, 0, -87, 23, 12, -44, 'water_wall', 'zone2'));
  c.push(box(-22, 0, -45, -5, 12, -44, 'water_wall', 'zone2'));
  c.push(box(5, 0, -45, 22, 12, -44, 'water_wall', 'zone2'));
  c.push(box(-22, 0, -87, -5.5, 12, -86, 'water_wall', 'zone2'));
  c.push(box(5.5, 0, -87, 22, 12, -86, 'water_wall', 'zone2'));
  c.push(box(-5.5, 4.8, -87, 5.5, 12, -86, 'steel', 'zone2'));

  // Giant twin cylindrical-feeling square coolant tanks
  c.push(box(-14, 0, -64, -8, 9.5, -58, 'steel', 'zone2'));
  c.push(box(8, 0, -64, 14, 9.5, -58, 'steel', 'zone2'));
  c.push(box(-14, 0, -78, -8, 9.5, -72, 'steel', 'zone2'));
  c.push(box(8, 0, -78, 14, 9.5, -72, 'steel', 'zone2'));

  // Center dry bridge island above the flooded basin
  c.push(box(-3.6, 0, -74, 3.6, 1.5, -56, 'grate', 'zone2'));
  addRamp(c, -2.5, -51, 2.5, -56, 0, 1.5, 5, 'zone2', 'z');
  addRamp(c, -2.5, -79, 2.5, -74, 0, 1.5, 5, 'zone2', 'z');

  c.push(box(-19.5, 0, -55, -16.5, 1.12, -53.8, 'vault', 'zone2', { vaultable: true, blocksLos: false }));
  c.push(box(16.5, 0, -55, 19.5, 1.12, -53.8, 'vault', 'zone2', { vaultable: true, blocksLos: false }));

  // Corridor 2 -> 3
  c.push(box(-6.5, 0, -95, -5.5, 5.6, -86, 'water_wall', 'zone2'));
  c.push(box(5.5, 0, -95, 6.5, 5.6, -86, 'water_wall', 'zone2'));
  c.push(box(-6.5, 4.8, -95, 6.5, 5.6, -86, 'copper', 'zone2'));

  // ZONE 3 — TURBINE HALL (x: -24..24, z: -94..-136, ceiling: 16m)
  c.push(box(-25, 0, -137, -24, 16, -94, 'water_wall', 'zone3'));
  c.push(box(24, 0, -137, 25, 16, -94, 'water_wall', 'zone3'));
  c.push(box(-24, 0, -137, 24, 16, -136, 'water_wall', 'zone3'));
  c.push(box(-24, 0, -95, -5.5, 16, -94, 'water_wall', 'zone3'));
  c.push(box(5.5, 0, -95, 24, 16, -94, 'water_wall', 'zone3'));

  // Central turbine pylon
  c.push(box(-3.8, 0, -118.8, 3.8, 1.3, -111.2, 'copper', 'zone3'));
  c.push(box(-2.2, 1.3, -117.2, 2.2, 15.5, -112.8, 'steel', 'zone3'));

  // Elevated perimeter service walkways
  c.push(box(-24, 0, -126, -18.5, 1.5, -104, 'grate', 'zone3'));
  addRamp(c, -23, -99, -19, -104, 0, 1.5, 5, 'zone3', 'z');
  c.push(box(18.5, 0, -126, 24, 1.5, -104, 'grate', 'zone3'));
  addRamp(c, 19, -99, 23, -104, 0, 1.5, 5, 'zone3', 'z');

  c.push(box(-11, 0, -107, -7.8, 1.15, -105.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(7.8, 0, -107, 11, 1.15, -105.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(-11, 0, -124, -7.8, 1.15, -122.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(7.8, 0, -124, 11, 1.15, -122.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));

  c.push(box(-4.4, 0, -136, -3.2, 5.2, -132, 'extraction', 'zone3'));
  c.push(box(3.2, 0, -136, 4.4, 5.2, -132, 'extraction', 'zone3'));
  c.push(box(-4.4, 4.2, -136, 4.4, 5.4, -132, 'extraction', 'zone3'));

  const waterVolumes: WaterVolume[] = [
    { id: 'w_op2_1', minX: -13.2, maxX: 13.2, minZ: -35.8, maxZ: -6, surfaceY: 0.48, depth: 0.48, drainable: true, electrifiable: true },
    { id: 'w_op2_2', minX: -22, maxX: 22, minZ: -86, maxZ: -45, surfaceY: 0.56, depth: 0.56, drainable: true, electrifiable: true },
    { id: 'w_op2_3', minX: -18.5, maxX: 18.5, minZ: -132, maxZ: -95, surfaceY: 0.52, depth: 0.52, drainable: true, electrifiable: true },
  ];

  const wpRaw: Waypoint[] = [
    { id: 'f1', x: -5, y: 0, z: -18, zone: 'zone1', neighbors: ['f2', 'f3'] },
    { id: 'f2', x: 5, y: 0, z: -18, zone: 'zone1', neighbors: ['f1', 'f3'] },
    { id: 'f3', x: 0, y: 0, z: -30, zone: 'zone1', neighbors: ['f1', 'f2', 'f4'] },
    { id: 'f4', x: 0, y: 0, z: -48, zone: 'zone2', neighbors: ['f3', 'f5', 'f6'] },
    { id: 'f5', x: -17, y: 0, z: -65, zone: 'zone2', neighbors: ['f4', 'f7'] },
    { id: 'f6', x: 17, y: 0, z: -65, zone: 'zone2', neighbors: ['f4', 'f7'] },
    { id: 'f7', x: 0, y: 0, z: -83, zone: 'zone2', neighbors: ['f5', 'f6', 'f8'] },
    { id: 'f8', x: 0, y: 0, z: -100, zone: 'zone3', neighbors: ['f7', 'f9', 'f10'] },
    { id: 'f9', x: -12, y: 0, z: -115, zone: 'zone3', neighbors: ['f8', 'f11'] },
    { id: 'f10', x: 12, y: 0, z: -115, zone: 'zone3', neighbors: ['f8', 'f11'] },
    { id: 'f11', x: 0, y: 0, z: -129, zone: 'zone3', neighbors: ['f9', 'f10'] },
  ];

  const cores: CoreSpec[] = [
    { id: 'core_1', index: 1, label: 'Coolant Core 01', x: 0, y: 0, z: -29, zone: 'zone1' },
    { id: 'core_2', index: 2, label: 'Coolant Core 02', x: -18, y: 0, z: -66, zone: 'zone2' },
    { id: 'core_3', index: 3, label: 'Turbine Core 03', x: 0, y: 0, z: -106, zone: 'zone3' },
  ];

  const interactables: InteractableSpec[] = [
    {
      id: 'int_op2_elec',
      kind: 'electric_hazard',
      label: 'Overload Coolant Grid',
      x: -15.5,
      y: 1.4,
      z: -19,
      zone: 'zone1',
      optional: true,
      rewardSalvage: 30,
      rewardCredits: 25,
    },
    {
      id: 'int_op2_valve',
      kind: 'water_valve',
      label: 'Drain Sump Pumps',
      x: 17.5,
      y: 0,
      z: -66,
      zone: 'zone2',
      optional: true,
      rewardSalvage: 35,
      rewardCredits: 25,
    },
    {
      id: 'int_op2_intel1',
      kind: 'intel_log',
      label: 'Read LOG-B1',
      x: 15.5,
      y: 1.4,
      z: -24,
      zone: 'zone1',
      optional: true,
      intelId: 'intel_03',
      rewardCredits: 20,
    },
    {
      id: 'int_op2_intel2',
      kind: 'intel_log',
      label: 'Read LOG-B2',
      x: -21,
      y: 1.5,
      z: -115,
      zone: 'zone3',
      optional: true,
      intelId: 'intel_04',
      rewardCredits: 25,
    },
  ];

  const pickups: PickupSpec[] = [
    { id: 'p_f1', kind: 'ammo', x: -15.5, y: 1.4, z: -11, zone: 'zone1', amount: 48 },
    { id: 'p_f2', kind: 'armor', x: 15.5, y: 1.4, z: -11, zone: 'zone1', amount: 30 },
    { id: 'p_f3', kind: 'health', x: 0, y: 1.5, z: -65, zone: 'zone2', amount: 45 },
    { id: 'p_f4', kind: 'ammo', x: 0, y: 1.5, z: -61, zone: 'zone2', amount: 56 },
    { id: 'p_f5', kind: 'armor', x: 21, y: 1.5, z: -115, zone: 'zone3', amount: 35 },
    { id: 'p_f6', kind: 'health', x: -11, y: 0, z: -128, zone: 'zone3', amount: 50 },
    { id: 'p_f7', kind: 'ammo', x: 11, y: 0, z: -128, zone: 'zone3', amount: 64 },
  ];

  const spawns: EnemySpawnSpec[] = [
    { id: 'e_f_1', type: 'sentinel', x: -4.5, y: 0, z: -21, yaw: 0, zone: 'zone1', patrolIds: ['f1', 'f3'], wave: 'initial' },
    { id: 'e_f_2', type: 'lurker', x: 6.5, y: 0, z: -24, yaw: -0.3, zone: 'zone1', patrolIds: ['f2', 'f3'], wave: 'initial' },
    { id: 'e_f_3', type: 'screamer', x: 0, y: 0, z: -53, yaw: 0, zone: 'zone2', patrolIds: ['f4', 'f5'], wave: 'initial' },
    { id: 'e_f_4', type: 'sentinel', x: -16, y: 0, z: -70, yaw: 0.4, zone: 'zone2', patrolIds: ['f5', 'f7'], wave: 'initial' },
    { id: 'e_f_5', type: 'bulwark', x: 0, y: 0, z: -82, yaw: Math.PI, zone: 'zone2', patrolIds: ['f7', 'f6'], wave: 'initial' },
    { id: 'e_f_6', type: 'overseer', x: 12, y: 0, z: -115, yaw: Math.PI, zone: 'zone3', patrolIds: ['f10', 'f8'], wave: 'initial' },
    { id: 'e_c_w_1', type: 'lurker', x: -14, y: 0, z: -122, yaw: 0.8, zone: 'zone3', patrolIds: ['f9', 'f11'], wave: 'final' },
    { id: 'e_c_w_2', type: 'wraith', x: 14, y: 0, z: -122, yaw: -0.8, zone: 'zone3', patrolIds: ['f10', 'f11'], wave: 'final' },
    { id: 'e_c_w_3', type: 'sentinel', x: -9, y: 0, z: -128, yaw: 0.2, zone: 'zone3', patrolIds: ['f9', 'f11'], wave: 'final' },
    { id: 'e_c_w_4', type: 'bulwark', x: 0, y: 0, z: -129, yaw: Math.PI, zone: 'zone3', patrolIds: ['f11', 'f10'], wave: 'final' },
  ];

  const lights: LightFixtureSpec[] = [
    { x: 0, y: 8.6, z: -10, color: '#38bdf8', intensity: 1.3, zone: 'zone1', kind: 'blue', range: 28, isPointLight: true, hasShaft: true },
    { x: 0, y: 8.6, z: -28, color: '#6ee7b7', intensity: 1.2, zone: 'zone1', kind: 'mint', range: 22, isPointLight: true },
    { x: -15, y: 5, z: -18, color: '#ef4444', intensity: 0.85, zone: 'zone1', kind: 'red' },
    { x: 0, y: 10.5, z: -65, color: '#38bdf8', intensity: 1.6, zone: 'zone2', kind: 'blue', range: 34, isPointLight: true, hasShaft: true },
    { x: -17, y: 5.5, z: -66, color: '#6ee7b7', intensity: 1.3, zone: 'zone2', kind: 'mint', range: 18, isPointLight: true },
    { x: 17, y: 6.5, z: -66, color: '#f59e0b', intensity: 1.1, zone: 'zone2', kind: 'amber' },
    { x: 0, y: 12.5, z: -115, color: '#38bdf8', intensity: 2.1, zone: 'zone3', kind: 'blue', range: 42, isPointLight: true, hasShaft: true },
    { x: -14, y: 9.5, z: -115, color: '#ef4444', intensity: 1.0, zone: 'zone3', kind: 'red' },
    { x: 14, y: 9.5, z: -115, color: '#ef4444', intensity: 1.0, zone: 'zone3', kind: 'red' },
    { x: 0, y: 4.6, z: -133, color: '#6ee7b7', intensity: 1.5, zone: 'zone3', kind: 'mint', range: 18, isPointLight: true },
  ];

  return {
    operationId: 'op2',
    colliders: c,
    waypoints: wpRaw,
    waypointMap: makeWaypointMap(wpRaw),
    cores,
    pickups,
    spawns,
    lights,
    interactables,
    waterVolumes,
    laserGates: [],
    holograms: [],
    extraction: { x: 0, y: 0, z: -133, radius: 3.1 },
    playerSpawn: { x: 0, y: 0, z: -3.2, yaw: 0 },
    bounds: { minX: -25, maxX: 25, minZ: -137, maxZ: 1 },
    reactorCenter: { x: 0, y: 6.5, z: -115 },
    ceilingHeights: { zone1: 10, zone2: 12, zone3: 16 },
  };
}

// =========================================================================
// OP-03: BLACK GLASS (Holograms, Lasers, Wraiths, Screamers, Boss WARDEN-09)
// =========================================================================
function buildOp3(): LevelDefinition {
  idCounter = 0;
  const c: AABB[] = [];

  // ZONE 1 — OPTICS LOBBY
  c.push(box(-19, 0, -1, 19, 10, 1, 'obsidian', 'zone1'));
  c.push(box(-19, 0, -35, -18, 10, 0, 'obsidian', 'zone1'));
  c.push(box(18, 0, -35, 19, 10, 0, 'obsidian', 'zone1'));
  c.push(box(-18, 0, -35, -5.5, 10, -34, 'obsidian', 'zone1'));
  c.push(box(5.5, 0, -35, 18, 10, -34, 'obsidian', 'zone1'));
  c.push(box(-5.5, 4.6, -35, 5.5, 10, -34, 'steel', 'zone1'));

  c.push(box(-8, 0, -14, -7.2, 4.2, -22, 'glass', 'zone1', { blocksLos: false }));
  c.push(box(7.2, 0, -14, 8, 4.2, -22, 'glass', 'zone1', { blocksLos: false }));
  c.push(box(-3.6, 0, -13, -0.8, 1.05, -12, 'vault', 'zone1', { vaultable: true, blocksLos: false }));
  c.push(box(0.8, 0, -13, 3.6, 1.05, -12, 'vault', 'zone1', { vaultable: true, blocksLos: false }));

  // Corridor 1 -> 2
  c.push(box(-6.5, 0, -43, -5.5, 5.0, -34, 'obsidian', 'zone1'));
  c.push(box(5.5, 0, -43, 6.5, 5.0, -34, 'obsidian', 'zone1'));
  c.push(box(-6.5, 4.6, -43, 6.5, 5.0, -34, 'steel', 'zone1'));

  // ZONE 2 — MIRROR GALLERY
  c.push(box(-23, 0, -83, -22, 11, -42, 'obsidian', 'zone2'));
  c.push(box(22, 0, -83, 23, 11, -42, 'obsidian', 'zone2'));
  c.push(box(-22, 0, -43, -5.5, 11, -42, 'obsidian', 'zone2'));
  c.push(box(5.5, 0, -43, 22, 11, -42, 'obsidian', 'zone2'));
  c.push(box(-22, 0, -83, -6, 11, -82, 'obsidian', 'zone2'));
  c.push(box(6, 0, -83, 22, 11, -82, 'obsidian', 'zone2'));
  c.push(box(-6, 4.8, -83, 6, 11, -82, 'steel', 'zone2'));

  // Reflective monolith glass labyrinth
  c.push(box(-12, 0, -56, -11.3, 6.5, -49, 'glass', 'zone2', { blocksLos: false }));
  c.push(box(11.3, 0, -56, 12, 6.5, -49, 'glass', 'zone2', { blocksLos: false }));
  c.push(box(-4, 0, -63, 4, 3.8, -62.2, 'obsidian', 'zone2'));
  c.push(box(-15, 0, -70, -8.5, 4.8, -69.2, 'obsidian', 'zone2'));
  c.push(box(8.5, 0, -70, 15, 4.8, -69.2, 'obsidian', 'zone2'));
  c.push(box(-3.2, 0, -75, 3.2, 1.1, -74, 'vault', 'zone2', { vaultable: true, blocksLos: false }));

  // Corridor 2 -> 3 (Laser Security Gate spans here!)
  c.push(box(-7, 0, -91, -6, 5.4, -82, 'obsidian', 'zone2'));
  c.push(box(6, 0, -91, 7, 5.4, -82, 'obsidian', 'zone2'));
  c.push(box(-7, 4.8, -91, 7, 5.4, -82, 'steel', 'zone2'));

  // ZONE 3 — COMMAND VAULT (Boss Arena for WARDEN-09)
  c.push(box(-26, 0, -135, -25, 16, -90, 'obsidian', 'zone3'));
  c.push(box(25, 0, -135, 26, 16, -90, 'obsidian', 'zone3'));
  c.push(box(-25, 0, -135, 25, 16, -134, 'obsidian', 'zone3'));
  c.push(box(-25, 0, -91, -6, 16, -90, 'obsidian', 'zone3'));
  c.push(box(6, 0, -91, 25, 16, -90, 'obsidian', 'zone3'));

  // Four symmetric tactical pillars framing the boss arena
  for (const [px, pz] of [
    [-12, -104],
    [12, -104],
    [-12, -120],
    [12, -120],
  ]) {
    c.push(box(px - 1.5, 0, pz - 1.5, px + 1.5, 16, pz + 1.5, 'pillar', 'zone3'));
  }
  c.push(box(-5, 0, -101, -2.5, 1.12, -100, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(2.5, 0, -101, 5, 1.12, -100, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(-16, 0, -113, -14.8, 1.15, -109, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(14.8, 0, -113, 16, 1.15, -109, 'vault', 'zone3', { vaultable: true, blocksLos: false }));

  c.push(box(-4.4, 0, -134, -3.2, 5.2, -130, 'extraction', 'zone3'));
  c.push(box(3.2, 0, -134, 4.4, 5.2, -130, 'extraction', 'zone3'));
  c.push(box(-4.4, 4.2, -134, 4.4, 5.4, -130, 'extraction', 'zone3'));

  const laserGates: LaserGateSpec[] = [
    { id: 'lg_op3_1', x1: -6, x2: 6, z: -85.5, yMin: 0.3, yMax: 2.6, switchId: 'int_op3_laser', active: true },
  ];

  const holograms: HologramDecoySpec[] = [
    { id: 'holo_1', x: -4.5, y: 0, z: -20, yaw: 0.2 },
    { id: 'holo_2', x: 10.5, y: 0, z: -58, yaw: -0.6 },
    { id: 'holo_3', x: -12.0, y: 0, z: -64, yaw: 0.8 },
  ];

  const wpRaw: Waypoint[] = [
    { id: 'g1', x: -5, y: 0, z: -18, zone: 'zone1', neighbors: ['g2', 'g3'] },
    { id: 'g2', x: 5, y: 0, z: -18, zone: 'zone1', neighbors: ['g1', 'g3'] },
    { id: 'g3', x: 0, y: 0, z: -29, zone: 'zone1', neighbors: ['g1', 'g2', 'g4'] },
    { id: 'g4', x: 0, y: 0, z: -48, zone: 'zone2', neighbors: ['g3', 'g5', 'g6'] },
    { id: 'g5', x: -15, y: 0, z: -59, zone: 'zone2', neighbors: ['g4', 'g7'] },
    { id: 'g6', x: 15, y: 0, z: -59, zone: 'zone2', neighbors: ['g4', 'g7'] },
    { id: 'g7', x: 0, y: 0, z: -78, zone: 'zone2', neighbors: ['g5', 'g6', 'g8'] },
    { id: 'g8', x: 0, y: 0, z: -98, zone: 'zone3', neighbors: ['g7', 'g9', 'g10'] },
    { id: 'g9', x: -10, y: 0, z: -112, zone: 'zone3', neighbors: ['g8', 'g11'] },
    { id: 'g10', x: 10, y: 0, z: -112, zone: 'zone3', neighbors: ['g8', 'g11'] },
    { id: 'g11', x: 0, y: 0, z: -125, zone: 'zone3', neighbors: ['g9', 'g10'] },
  ];

  const cores: CoreSpec[] = [
    { id: 'core_1', index: 1, label: 'Cipher Core 01', x: 0, y: 0, z: -27.5, zone: 'zone1' },
    { id: 'core_2', index: 2, label: 'Mirror Core 02', x: -16.5, y: 0, z: -61, zone: 'zone2' },
    { id: 'core_3', index: 3, label: 'Vault Core 03', x: 0, y: 0, z: -110, zone: 'zone3' },
  ];

  const interactables: InteractableSpec[] = [
    {
      id: 'int_op3_laser',
      kind: 'laser_switch',
      label: 'Disable Laser Gate',
      x: 16.5,
      y: 0,
      z: -77,
      zone: 'zone2',
      optional: false,
      rewardSalvage: 25,
      rewardCredits: 25,
    },
    {
      id: 'int_op3_intel1',
      kind: 'intel_log',
      label: 'Read LOG-C1',
      x: -14,
      y: 0,
      z: -51,
      zone: 'zone2',
      optional: true,
      intelId: 'intel_05',
      rewardCredits: 25,
    },
    {
      id: 'int_op3_intel2',
      kind: 'intel_log',
      label: 'Read LOG-C2',
      x: -20,
      y: 0,
      z: -102,
      zone: 'zone3',
      optional: true,
      intelId: 'intel_06',
      rewardCredits: 25,
    },
  ];

  const pickups: PickupSpec[] = [
    { id: 'p_g1', kind: 'ammo', x: -12, y: 0, z: -12, zone: 'zone1', amount: 48 },
    { id: 'p_g2', kind: 'armor', x: 12, y: 0, z: -12, zone: 'zone1', amount: 30 },
    { id: 'p_g3', kind: 'health', x: 0, y: 0, z: -55, zone: 'zone2', amount: 45 },
    { id: 'p_g4', kind: 'ammo', x: 16, y: 0, z: -60, zone: 'zone2', amount: 56 },
    { id: 'p_g5', kind: 'armor', x: -18, y: 0, z: -112, zone: 'zone3', amount: 45 },
    { id: 'p_g6', kind: 'health', x: 18, y: 0, z: -112, zone: 'zone3', amount: 50 },
    { id: 'p_g7', kind: 'ammo', x: -11, y: 0, z: -126, zone: 'zone3', amount: 64 },
    { id: 'p_g8', kind: 'ammo', x: 11, y: 0, z: -126, zone: 'zone3', amount: 64 },
  ];

  const spawns: EnemySpawnSpec[] = [
    { id: 'e_g_1', type: 'wraith', x: 6.0, y: 0, z: -22, yaw: -0.2, zone: 'zone1', patrolIds: ['g2', 'g3'], wave: 'initial' },
    { id: 'e_g_2', type: 'screamer', x: -9.5, y: 0, z: -26, yaw: 0.4, zone: 'zone1', patrolIds: ['g1', 'g3'], wave: 'initial' },
    { id: 'e_g_3', type: 'wraith', x: -15, y: 0, z: -56, yaw: 0.1, zone: 'zone2', patrolIds: ['g5', 'g7'], wave: 'initial' },
    { id: 'e_g_4', type: 'overseer', x: 14, y: 0, z: -64, yaw: -0.4, zone: 'zone2', patrolIds: ['g6', 'g7'], wave: 'initial' },
    { id: 'e_g_5', type: 'screamer', x: 0, y: 0, z: -76, yaw: Math.PI, zone: 'zone2', patrolIds: ['g7', 'g4'], wave: 'initial' },
    // Boss 1: WARDEN-09
    { id: 'e_boss_warden', type: 'warden', x: 0, y: 0, z: -118, yaw: Math.PI, zone: 'zone3', patrolIds: ['g11', 'g9', 'g10'], wave: 'initial' },
    // Reinforcements summoned by Overseer/Boss
    { id: 'e_rf_1', type: 'wraith', x: -18, y: 0, z: -102, yaw: 0.8, zone: 'zone3', patrolIds: ['g9', 'g11'], wave: 'reinforce' },
    { id: 'e_rf_2', type: 'lurker', x: 18, y: 0, z: -102, yaw: -0.8, zone: 'zone3', patrolIds: ['g10', 'g11'], wave: 'reinforce' },
  ];

  const lights: LightFixtureSpec[] = [
    { x: 0, y: 8.8, z: -12, color: '#a78bfa', intensity: 1.35, zone: 'zone1', kind: 'violet', range: 28, isPointLight: true, hasShaft: true },
    { x: 0, y: 8.8, z: -27, color: '#22d3ee', intensity: 1.2, zone: 'zone1', kind: 'cyan', range: 20, isPointLight: true },
    { x: 0, y: 9.8, z: -60, color: '#a78bfa', intensity: 1.5, zone: 'zone2', kind: 'violet', range: 32, isPointLight: true, hasShaft: true },
    { x: -16, y: 5.5, z: -61, color: '#6ee7b7', intensity: 1.25, zone: 'zone2', kind: 'mint', range: 16, isPointLight: true },
    { x: 16, y: 5.5, z: -76, color: '#ef4444', intensity: 1.0, zone: 'zone2', kind: 'red' },
    { x: 0, y: 13.5, z: -114, color: '#a78bfa', intensity: 2.3, zone: 'zone3', kind: 'violet', range: 44, isPointLight: true, hasShaft: true },
    { x: -12, y: 10, z: -112, color: '#22d3ee', intensity: 1.0, zone: 'zone3', kind: 'cyan' },
    { x: 12, y: 10, z: -112, color: '#22d3ee', intensity: 1.0, zone: 'zone3', kind: 'cyan' },
    { x: 0, y: 4.6, z: -131, color: '#6ee7b7', intensity: 1.5, zone: 'zone3', kind: 'mint', range: 18, isPointLight: true },
  ];

  return {
    operationId: 'op3',
    colliders: c,
    waypoints: wpRaw,
    waypointMap: makeWaypointMap(wpRaw),
    cores,
    pickups,
    spawns,
    lights,
    interactables,
    waterVolumes: [],
    laserGates,
    holograms,
    extraction: { x: 0, y: 0, z: -131, radius: 3.1 },
    playerSpawn: { x: 0, y: 0, z: -3.2, yaw: 0 },
    bounds: { minX: -26, maxX: 26, minZ: -135, maxZ: 1 },
    reactorCenter: { x: 0, y: 7.5, z: -116 },
    ceilingHeights: { zone1: 10, zone2: 11, zone3: 16 },
  };
}

// =========================================================================
// OP-04: THE CHOIR (Acoustic Cathedral, Overseers, Boss Guardian, Ending Choice)
// =========================================================================
function buildOp4(): LevelDefinition {
  idCounter = 0;
  const c: AABB[] = [];

  // ZONE 1 — CHOIR NAVE
  c.push(box(-20, 0, -1, 20, 14, 1, 'cathedral', 'zone1'));
  c.push(box(-20, 0, -35, -19, 14, 0, 'cathedral', 'zone1'));
  c.push(box(19, 0, -35, 20, 14, 0, 'cathedral', 'zone1'));
  c.push(box(-19, 0, -35, -6, 14, -34, 'cathedral', 'zone1'));
  c.push(box(6, 0, -35, 19, 14, -34, 'cathedral', 'zone1'));
  c.push(box(-6, 5.2, -35, 6, 14, -34, 'copper', 'zone1'));

  for (const pz of [-10, -20, -28]) {
    c.push(box(-11.5, 0, pz - 1.2, -9.2, 14, pz + 1.2, 'pillar', 'zone1'));
    c.push(box(9.2, 0, pz - 1.2, 11.5, 14, pz + 1.2, 'pillar', 'zone1'));
  }
  c.push(box(-4.2, 0, -15, -1.2, 1.1, -13.8, 'vault', 'zone1', { vaultable: true, blocksLos: false }));
  c.push(box(1.2, 0, -15, 4.2, 1.1, -13.8, 'vault', 'zone1', { vaultable: true, blocksLos: false }));

  // Corridor 1 -> 2
  c.push(box(-7, 0, -43, -6, 6, -34, 'cathedral', 'zone1'));
  c.push(box(6, 0, -43, 7, 6, -34, 'cathedral', 'zone1'));
  c.push(box(-7, 5.2, -43, 7, 6, -34, 'copper', 'zone1'));

  // ZONE 2 — RESONATOR BALCONY
  c.push(box(-24, 0, -83, -23, 15, -42, 'cathedral', 'zone2'));
  c.push(box(23, 0, -83, 24, 15, -42, 'cathedral', 'zone2'));
  c.push(box(-23, 0, -43, -6, 15, -42, 'cathedral', 'zone2'));
  c.push(box(6, 0, -43, 23, 15, -42, 'cathedral', 'zone2'));
  c.push(box(-23, 0, -83, -6.5, 15, -82, 'cathedral', 'zone2'));
  c.push(box(6.5, 0, -83, 23, 15, -82, 'cathedral', 'zone2'));
  c.push(box(-6.5, 5.6, -83, 6.5, 15, -82, 'copper', 'zone2'));

  // Elevated choir side balconies
  c.push(box(-23, 0, -76, -16, 2.2, -52, 'grate', 'zone2'));
  addRamp(c, -21.5, -46.5, -17.5, -52, 0, 2.2, 6, 'zone2', 'z');
  c.push(box(16, 0, -76, 23, 2.2, -52, 'grate', 'zone2'));
  addRamp(c, 17.5, -46.5, 21.5, -52, 0, 2.2, 6, 'zone2', 'z');

  // Nave altar & baffles
  c.push(box(-4, 0, -64, 4, 1.4, -61, 'copper', 'zone2'));
  c.push(box(-10, 0, -56, -7.8, 7.5, -53.8, 'baffle', 'zone2'));
  c.push(box(7.8, 0, -56, 10, 7.5, -53.8, 'baffle', 'zone2'));
  c.push(box(-10, 0, -73, -7.8, 7.5, -70.8, 'baffle', 'zone2'));
  c.push(box(7.8, 0, -73, 10, 7.5, -70.8, 'baffle', 'zone2'));

  // Corridor 2 -> 3
  c.push(box(-7.5, 0, -91, -6.5, 6.4, -82, 'cathedral', 'zone2'));
  c.push(box(6.5, 0, -91, 7.5, 6.4, -82, 'cathedral', 'zone2'));
  c.push(box(-7.5, 5.6, -91, 7.5, 6.4, -82, 'copper', 'zone2'));

  // ZONE 3 — CORE SANCTUM (Final Boss Arena for Resonance Guardian)
  c.push(box(-28, 0, -143, -27, 22, -90, 'cathedral', 'zone3'));
  c.push(box(27, 0, -143, 28, 22, -90, 'cathedral', 'zone3'));
  c.push(box(-27, 0, -143, 27, 22, -142, 'cathedral', 'zone3'));
  c.push(box(-27, 0, -91, -6.5, 22, -90, 'cathedral', 'zone3'));
  c.push(box(6.5, 0, -91, 27, 22, -90, 'cathedral', 'zone3'));

  // Monumental cathedral pillars encircling the spire
  for (const [px, pz] of [
    [-15, -104],
    [15, -104],
    [-18, -118],
    [18, -118],
    [-15, -132],
    [15, -132],
  ]) {
    c.push(box(px - 1.5, 0, pz - 1.5, px + 1.5, 22, pz + 1.5, 'pillar', 'zone3'));
  }

  // Central computational spire plinth
  c.push(box(-4.2, 0, -121.2, 4.2, 1.35, -112.8, 'copper', 'zone3'));
  c.push(box(-2.0, 1.35, -119.0, 2.0, 20.5, -115.0, 'obsidian', 'zone3'));

  c.push(box(-11, 0, -108, -7.2, 1.15, -106.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(7.2, 0, -108, 11, 1.15, -106.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(-11, 0, -126, -7.2, 1.15, -124.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));
  c.push(box(7.2, 0, -126, 11, 1.15, -124.8, 'vault', 'zone3', { vaultable: true, blocksLos: false }));

  c.push(box(-4.4, 0, -142, -3.2, 5.4, -137.8, 'extraction', 'zone3'));
  c.push(box(3.2, 0, -142, 4.4, 5.4, -137.8, 'extraction', 'zone3'));
  c.push(box(-4.4, 4.4, -142, 4.4, 5.6, -137.8, 'extraction', 'zone3'));

  const wpRaw: Waypoint[] = [
    { id: 'h1', x: -5.5, y: 0, z: -18, zone: 'zone1', neighbors: ['h2', 'h3'] },
    { id: 'h2', x: 5.5, y: 0, z: -18, zone: 'zone1', neighbors: ['h1', 'h3'] },
    { id: 'h3', x: 0, y: 0, z: -29, zone: 'zone1', neighbors: ['h1', 'h2', 'h4'] },
    { id: 'h4', x: 0, y: 0, z: -48, zone: 'zone2', neighbors: ['h3', 'h5', 'h6'] },
    { id: 'h5', x: -12, y: 0, z: -63, zone: 'zone2', neighbors: ['h4', 'h7'] },
    { id: 'h6', x: 12, y: 0, z: -63, zone: 'zone2', neighbors: ['h4', 'h7'] },
    { id: 'h7', x: 0, y: 0, z: -78, zone: 'zone2', neighbors: ['h5', 'h6', 'h8'] },
    { id: 'h8', x: 0, y: 0, z: -98, zone: 'zone3', neighbors: ['h7', 'h9', 'h10'] },
    { id: 'h9', x: -12, y: 0, z: -117, zone: 'zone3', neighbors: ['h8', 'h11'] },
    { id: 'h10', x: 12, y: 0, z: -117, zone: 'zone3', neighbors: ['h8', 'h11'] },
    { id: 'h11', x: 0, y: 0, z: -133, zone: 'zone3', neighbors: ['h9', 'h10'] },
  ];

  const cores: CoreSpec[] = [
    { id: 'core_1', index: 1, label: 'Harmonic Core 01', x: 0, y: 0, z: -27.5, zone: 'zone1' },
    { id: 'core_2', index: 2, label: 'Choir Core 02', x: 0, y: 1.4, z: -62.5, zone: 'zone2' },
    { id: 'core_3', index: 3, label: 'Sanctum Core 03', x: 0, y: 0, z: -109, zone: 'zone3' },
  ];

  const interactables: InteractableSpec[] = [
    {
      id: 'int_op4_purge',
      kind: 'choice_purge',
      label: 'PURGE CHOIR (Destroy)',
      x: -5.2,
      y: 0,
      z: -134.5,
      zone: 'zone3',
      optional: false,
    },
    {
      id: 'int_op4_contain',
      kind: 'choice_contain',
      label: 'CONTAIN CHOIR (Preserve)',
      x: 5.2,
      y: 0,
      z: -134.5,
      zone: 'zone3',
      optional: false,
    },
    {
      id: 'int_op4_intel1',
      kind: 'intel_log',
      label: 'Read LOG-D1',
      x: -19.5,
      y: 2.2,
      z: -62,
      zone: 'zone2',
      optional: true,
      intelId: 'intel_07',
      rewardCredits: 30,
    },
    {
      id: 'int_op4_intel2',
      kind: 'intel_log',
      label: 'Read LOG-D2',
      x: 19.5,
      y: 2.2,
      z: -62,
      zone: 'zone2',
      optional: true,
      intelId: 'intel_08',
      rewardCredits: 30,
    },
  ];

  const pickups: PickupSpec[] = [
    { id: 'p_h1', kind: 'ammo', x: -13, y: 0, z: -14, zone: 'zone1', amount: 56 },
    { id: 'p_h2', kind: 'armor', x: 13, y: 0, z: -14, zone: 'zone1', amount: 40 },
    { id: 'p_h3', kind: 'health', x: -19.5, y: 2.2, z: -69, zone: 'zone2', amount: 50 },
    { id: 'p_h4', kind: 'ammo', x: 19.5, y: 2.2, z: -69, zone: 'zone2', amount: 64 },
    { id: 'p_h5', kind: 'armor', x: -19, y: 0, z: -110, zone: 'zone3', amount: 50 },
    { id: 'p_h6', kind: 'health', x: 19, y: 0, z: -110, zone: 'zone3', amount: 55 },
    { id: 'p_h7', kind: 'ammo', x: -14, y: 0, z: -127, zone: 'zone3', amount: 72 },
    { id: 'p_h8', kind: 'ammo', x: 14, y: 0, z: -127, zone: 'zone3', amount: 72 },
    { id: 'p_h9', kind: 'health', x: 0, y: 0, z: -129, zone: 'zone3', amount: 50 },
  ];

  const spawns: EnemySpawnSpec[] = [
    { id: 'e_h_1', type: 'sentinel', x: -6, y: 0, z: -22, yaw: 0, zone: 'zone1', patrolIds: ['h1', 'h3'], wave: 'initial' },
    { id: 'e_h_2', type: 'wraith', x: 7, y: 0, z: -24, yaw: -0.2, zone: 'zone1', patrolIds: ['h2', 'h3'], wave: 'initial' },
    { id: 'e_h_3', type: 'overseer', x: 0, y: 0, z: -53, yaw: 0, zone: 'zone2', patrolIds: ['h4', 'h5'], wave: 'initial' },
    { id: 'e_h_4', type: 'screamer', x: -11, y: 0, z: -68, yaw: 0.4, zone: 'zone2', patrolIds: ['h5', 'h7'], wave: 'initial' },
    { id: 'e_h_5', type: 'bulwark', x: 11, y: 0, z: -68, yaw: -0.4, zone: 'zone2', patrolIds: ['h6', 'h7'], wave: 'initial' },
    // Final Boss: Resonance Guardian
    { id: 'e_boss_guardian', type: 'guardian', x: 0, y: 0, z: -123, yaw: Math.PI, zone: 'zone3', patrolIds: ['h11', 'h9', 'h10'], wave: 'initial' },
    { id: 'e_rf_h1', type: 'overseer', x: -19, y: 0, z: -102, yaw: 0.8, zone: 'zone3', patrolIds: ['h9', 'h11'], wave: 'reinforce' },
    { id: 'e_rf_h2', type: 'screamer', x: 19, y: 0, z: -102, yaw: -0.8, zone: 'zone3', patrolIds: ['h10', 'h11'], wave: 'reinforce' },
  ];

  const lights: LightFixtureSpec[] = [
    { x: 0, y: 12.2, z: -12, color: '#fbbf24', intensity: 1.5, zone: 'zone1', kind: 'amber', range: 32, isPointLight: true, hasShaft: true },
    { x: 0, y: 11.5, z: -28, color: '#6ee7b7', intensity: 1.2, zone: 'zone1', kind: 'mint', range: 22, isPointLight: true },
    { x: 0, y: 12.8, z: -62, color: '#fbbf24', intensity: 1.6, zone: 'zone2', kind: 'amber', range: 36, isPointLight: true, hasShaft: true },
    { x: -18, y: 7, z: -62, color: '#a78bfa', intensity: 1.0, zone: 'zone2', kind: 'violet' },
    { x: 18, y: 7, z: -62, color: '#a78bfa', intensity: 1.0, zone: 'zone2', kind: 'violet' },
    { x: 0, y: 16.5, z: -117, color: '#fbbf24', intensity: 2.5, zone: 'zone3', kind: 'amber', range: 48, isPointLight: true, hasShaft: true },
    { x: -15, y: 11, z: -118, color: '#ef4444', intensity: 1.0, zone: 'zone3', kind: 'red' },
    { x: 15, y: 11, z: -118, color: '#ef4444', intensity: 1.0, zone: 'zone3', kind: 'red' },
    { x: 0, y: 5.2, z: -138, color: '#6ee7b7', intensity: 1.6, zone: 'zone3', kind: 'mint', range: 22, isPointLight: true },
  ];

  return {
    operationId: 'op4',
    colliders: c,
    waypoints: wpRaw,
    waypointMap: makeWaypointMap(wpRaw),
    cores,
    pickups,
    spawns,
    lights,
    interactables,
    waterVolumes: [],
    laserGates: [],
    holograms: [],
    extraction: { x: 0, y: 0, z: -138.5, radius: 3.2 },
    playerSpawn: { x: 0, y: 0, z: -3.2, yaw: 0 },
    bounds: { minX: -28, maxX: 28, minZ: -143, maxZ: 1 },
    reactorCenter: { x: 0, y: 8.8, z: -117 },
    ceilingHeights: { zone1: 14, zone2: 15, zone3: 22 },
  };
}

export function buildLevelData(opId: OperationId = 'op1'): LevelDefinition {
  switch (opId) {
    case 'op2':
      return buildOp2();
    case 'op3':
      return buildOp3();
    case 'op4':
      return buildOp4();
    case 'op1':
    default:
      return buildOp1();
  }
}

export function getZoneAt(z: number, opId: OperationId = 'op1'): ZoneId {
  if (opId === 'op1') {
    if (z > -44) return 'intake';
    if (z > -94) return 'archive';
    return 'reactor';
  }
  if (z > -42) return 'zone1';
  if (z > -90) return 'zone2';
  return 'zone3';
}

export function getZoneLabel(zone: ZoneId, opId: OperationId = 'op1'): string {
  if (opId === 'op1') {
    switch (zone) {
      case 'intake':
      case 'zone1':
        return 'Zone A · Intake Atrium';
      case 'archive':
      case 'zone2':
        return 'Zone B · Acoustic Archive';
      case 'reactor':
      case 'zone3':
        return 'Zone C · Resonance Reactor';
    }
  }
  if (opId === 'op2') {
    if (zone === 'zone1' || zone === 'intake') return 'Sector 01 · Sump Entry';
    if (zone === 'zone2' || zone === 'archive') return 'Sector 02 · Coolant Tanks';
    return 'Sector 03 · Turbine Hall';
  }
  if (opId === 'op3') {
    if (zone === 'zone1' || zone === 'intake') return 'Wing 01 · Optics Lobby';
    if (zone === 'zone2' || zone === 'archive') return 'Wing 02 · Mirror Gallery';
    return 'Wing 03 · Command Vault';
  }
  if (zone === 'zone1' || zone === 'intake') return 'Hall 01 · Choir Nave';
  if (zone === 'zone2' || zone === 'archive') return 'Hall 02 · Resonator Balcony';
  return 'Hall 03 · Core Sanctum';
}
