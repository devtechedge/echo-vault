import {
  AABB,
  CoreSpec,
  EnemySpawnSpec,
  LightFixtureSpec,
  PickupSpec,
  SurfaceTag,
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
  opts?: { vaultable?: boolean; solid?: boolean; blocksLos?: boolean; id?: string }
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
    blocksLos: opts?.blocksLos ?? tag !== 'glass',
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
  axis: 'x' | 'z'
) {
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / steps;
    const h = startY + (endY - startY) * t;
    if (axis === 'z') {
      const sz = z1 + ((z2 - z1) * i) / steps;
      const ez = z1 + ((z2 - z1) * (i + 1)) / steps;
      list.push(box(x1, 0, Math.min(sz, ez), x2, h, Math.max(sz, ez), 'grate', zone, { blocksLos: false }));
    } else {
      const sx = x1 + ((x2 - x1) * i) / steps;
      const ex = x1 + ((x2 - x1) * (i + 1)) / steps;
      list.push(box(Math.min(sx, ex), 0, z1, Math.max(sx, ex), h, z2, 'grate', zone, { blocksLos: false }));
    }
  }
}

export interface LevelDefinition {
  colliders: AABB[];
  waypoints: Waypoint[];
  waypointMap: Map<string, Waypoint>;
  cores: CoreSpec[];
  pickups: PickupSpec[];
  spawns: EnemySpawnSpec[];
  lights: LightFixtureSpec[];
  extraction: { x: number; y: number; z: number; radius: number };
  playerSpawn: { x: number; y: number; z: number; yaw: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  reactorCenter: { x: number; y: number; z: number };
}

export function buildLevelData(): LevelDefinition {
  idCounter = 0;
  const c: AABB[] = [];

  // ============================================================
  // ZONE A — INTAKE (x: -18..18, z: 0..-36, ceiling: 11m)
  // Monumental underground loading atrium with gantries, freight lift,
  // vaultable checkpoint barriers, and raised east catwalk.
  // ============================================================
  // Outer walls
  c.push(box(-19, 0, -1, 19, 11, 1, 'concrete', 'intake')); // South back wall
  c.push(box(-19, 0, -37, -18, 11, 0, 'concrete', 'intake')); // West wall
  c.push(box(18, 0, -37, 19, 11, 0, 'concrete', 'intake')); // East wall
  // North partition wall with wide center blast doorway (-4.5..4.5) and west stealth duct (-15..-11)
  c.push(box(-18, 0, -37, -15, 11, -36, 'concrete', 'intake'));
  c.push(box(-11, 0, -37, -4.5, 11, -36, 'concrete', 'intake'));
  c.push(box(-4.5, 4.4, -37, 4.5, 11, -36, 'steel', 'intake')); // Center doorway header
  c.push(box(4.5, 0, -37, 18, 11, -36, 'concrete', 'intake'));
  c.push(box(-15, 3.3, -37, -11, 11, -36, 'steel', 'intake')); // West duct header

  // Structural concrete piers framing the sightline down the atrium
  for (const pz of [-9, -18, -27]) {
    c.push(box(-12.5, 0, pz - 0.9, -10.3, 11, pz + 0.9, 'pillar', 'intake'));
    c.push(box(10.3, 0, pz - 0.9, 12.5, 11, pz + 0.9, 'pillar', 'intake'));
  }

  // Vaultable security checkpoint barriers right along the atrium approach
  c.push(box(-3.8, 0, -11.5, -0.9, 1.05, -10.5, 'vault', 'intake', { vaultable: true, blocksLos: false }));
  c.push(box(0.9, 0, -11.5, 3.8, 1.05, -10.5, 'vault', 'intake', { vaultable: true, blocksLos: false }));

  // Freight lift cargo crates on west side (cover + silhouette variety)
  c.push(box(-16.2, 0, -13, -13.2, 2.2, -9.2, 'steel', 'intake'));
  c.push(box(-16.0, 0, -23.5, -12.8, 1.8, -20.5, 'copper', 'intake'));
  c.push(box(-8.5, 0, -20.0, -5.2, 1.12, -18.8, 'vault', 'intake', { vaultable: true, blocksLos: false }));
  c.push(box(4.6, 0, -21.5, 8.2, 1.12, -20.3, 'vault', 'intake', { vaultable: true, blocksLos: false }));

  // Damaged machinery console plinth near Core 1
  c.push(box(-5.8, 0, -29.5, -3.4, 1.9, -27.2, 'console', 'intake'));
  c.push(box(3.4, 0, -29.5, 5.8, 1.9, -27.2, 'console', 'intake'));
  c.push(box(-1.6, 0, -26.2, 1.6, 1.08, -25.4, 'vault', 'intake', { vaultable: true, blocksLos: false }));

  // East raised observation catwalk (y=2.2) with stair ramp from south
  c.push(box(13.2, 0, -29, 18.0, 2.2, -13, 'grate', 'intake'));
  addRamp(c, 13.5, -7, 17.6, -13, 0, 2.2, 6, 'intake', 'z');
  // Low protective railing along catwalk edge (blocks movement so you don't slip blindly, vaultable)
  c.push(box(13.2, 2.2, -28.5, 13.5, 3.15, -13.5, 'steel', 'intake', { blocksLos: false, vaultable: true }));

  // Corridor A -> B (Center wide blast passage, x: -4.5..4.5, z: -36..-44)
  c.push(box(-5.5, 0, -45, -4.5, 5.2, -36, 'concrete', 'intake'));
  c.push(box(4.5, 0, -45, 5.5, 5.2, -36, 'concrete', 'intake'));
  c.push(box(-5.5, 4.4, -45, 5.5, 5.2, -36, 'steel', 'intake'));

  // Corridor A -> B (West stealth maintenance tunnel, x: -15..-11, z: -36..-44)
  c.push(box(-16.0, 0, -45, -15.0, 4.0, -36, 'baffle', 'intake'));
  c.push(box(-11.0, 0, -45, -10.0, 4.0, -36, 'baffle', 'intake'));
  c.push(box(-16.0, 3.3, -45, -10.0, 4.0, -36, 'steel', 'intake'));

  // ============================================================
  // ZONE B — ACOUSTIC ARCHIVE (x: -24..24, z: -44..-86, ceiling: 10m)
  // Research chambers, acoustic baffle columns, suspended center walkway,
  // west Core 2 vault bay, and east flanking route around the Bulwark.
  // ============================================================
  // Outer walls
  c.push(box(-25, 0, -87, -24, 10, -44, 'concrete', 'archive')); // West wall
  c.push(box(24, 0, -87, 25, 10, -44, 'concrete', 'archive')); // East wall
  // South boundary wall with matching openings for center & west tunnels
  c.push(box(-24, 0, -45, -15, 10, -44, 'concrete', 'archive'));
  c.push(box(-11, 0, -45, -4.5, 10, -44, 'concrete', 'archive'));
  c.push(box(4.5, 0, -45, 24, 10, -44, 'concrete', 'archive'));
  // North boundary wall into Zone C (opening x: -5.2..5.2)
  c.push(box(-24, 0, -87, -5.2, 10, -86, 'concrete', 'archive'));
  c.push(box(5.2, 0, -87, 24, 10, -86, 'concrete', 'archive'));
  c.push(box(-5.2, 4.8, -87, 5.2, 10, -86, 'steel', 'archive'));

  // Acoustic baffle monoliths creating rich sightlines and flanking loops
  c.push(box(-9.0, 0, -56.5, -7.2, 10, -50.5, 'baffle', 'archive'));
  c.push(box(7.2, 0, -56.5, 9.0, 10, -50.5, 'baffle', 'archive'));
  c.push(box(-9.0, 0, -76.0, -7.2, 10, -70.0, 'baffle', 'archive'));
  c.push(box(7.2, 0, -76.0, 9.0, 10, -70.0, 'baffle', 'archive'));

  // Sound-insulated West Archive Bay housing Signal Core 2 (x: -24..-10, z: -60..-75)
  c.push(box(-24, 0, -60, -13.5, 4.6, -59.2, 'baffle', 'archive'));
  c.push(box(-24, 0, -75.8, -13.5, 4.6, -75.0, 'baffle', 'archive'));
  c.push(box(-11.2, 0, -65.2, -10.5, 3.2, -60.0, 'glass', 'archive', { blocksLos: false })); // Protective viewing glass
  c.push(box(-11.2, 0, -74.5, -10.5, 3.2, -69.5, 'glass', 'archive', { blocksLos: false }));

  // East Acoustic Test Chamber cover blocks (flanking loop around Bulwark)
  c.push(box(13.5, 0, -61.5, 19.0, 2.8, -59.8, 'baffle', 'archive'));
  c.push(box(13.5, 0, -73.0, 19.0, 2.8, -71.3, 'baffle', 'archive'));
  c.push(box(15.2, 0, -67.2, 18.2, 1.08, -65.6, 'vault', 'archive', { vaultable: true, blocksLos: false }));

  // Central elevated research deck / bridge (y=2.3, x: -4..4, z: -69..-58)
  c.push(box(-3.8, 0, -69, 3.8, 2.3, -58, 'steel', 'archive'));
  addRamp(c, -2.5, -52.5, 2.5, -58, 0, 2.3, 6, 'archive', 'z');
  addRamp(c, -2.5, -74.5, 2.5, -69, 0, 2.3, 6, 'archive', 'z');

  // Vaultable lab consoles & cover boxes in Archive
  c.push(box(-16.5, 0, -52.5, -12.5, 1.06, -51.5, 'vault', 'archive', { vaultable: true, blocksLos: false }));
  c.push(box(11.5, 0, -52.5, 15.5, 1.06, -51.5, 'vault', 'archive', { vaultable: true, blocksLos: false }));
  c.push(box(-4.2, 0, -81.0, -1.8, 1.45, -79.4, 'console', 'archive'));
  c.push(box(1.8, 0, -81.0, 4.2, 1.45, -79.4, 'console', 'archive'));

  // Corridor B -> C (x: -5.2..5.2, z: -86..-94)
  c.push(box(-6.2, 0, -95, -5.2, 5.6, -86, 'concrete', 'archive'));
  c.push(box(5.2, 0, -95, 6.2, 5.6, -86, 'concrete', 'archive'));
  c.push(box(-6.2, 4.8, -95, 6.2, 5.6, -86, 'copper', 'archive'));

  // ============================================================
  // ZONE C — RESONANCE REACTOR (x: -26..26, z: -94..-140, ceiling: 18m)
  // Spectacular central reactor chamber with suspended acoustic rings,
  // flanking cover platforms, Core 3 control bridge, and north Extraction Elevator.
  // ============================================================
  c.push(box(-27, 0, -141, -26, 18, -94, 'concrete', 'reactor')); // West wall
  c.push(box(26, 0, -141, 27, 18, -94, 'concrete', 'reactor')); // East wall
  c.push(box(-26, 0, -141, 26, 18, -140, 'concrete', 'reactor')); // North back wall
  // South wall with wide entry from Zone B
  c.push(box(-26, 0, -95, -5.2, 18, -94, 'concrete', 'reactor'));
  c.push(box(5.2, 0, -95, 26, 18, -94, 'concrete', 'reactor'));

  // Diagonal brutalist corner chamfer blocks for octagonal chamber silhouette
  c.push(box(-26, 0, -101, -20, 18, -95, 'concrete', 'reactor'));
  c.push(box(20, 0, -101, 26, 18, -95, 'concrete', 'reactor'));
  c.push(box(-26, 0, -140, -20, 18, -134, 'concrete', 'reactor'));
  c.push(box(20, 0, -140, 26, 18, -134, 'concrete', 'reactor'));

  // Central Reactor Plinth & containment base (center at 0, -118; radius ~4.2m box footprint)
  c.push(box(-4.2, 0, -122.2, 4.2, 1.4, -113.8, 'copper', 'reactor'));
  // Reactor core column (visual centerpiece with solid center obstruction)
  c.push(box(-2.4, 1.4, -120.4, 2.4, 16.5, -115.6, 'steel', 'reactor'));

  // Perimeter structural pillars around reactor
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

  // Tactical cover barriers forming a combat ring around the reactor
  c.push(box(-10.5, 0, -109, -7.2, 1.12, -108, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(7.2, 0, -109, 10.5, 1.12, -108, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(-10.5, 0, -127, -7.2, 1.12, -126, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(7.2, 0, -127, 10.5, 1.12, -126, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(-12.2, 0, -119.5, -11.2, 1.15, -116.5, 'vault', 'reactor', { vaultable: true, blocksLos: false }));
  c.push(box(11.2, 0, -119.5, 12.2, 1.15, -116.5, 'vault', 'reactor', { vaultable: true, blocksLos: false }));

  // South-side cover overlooking reactor entry
  c.push(box(-3.6, 0, -102.5, -1.2, 1.35, -101.3, 'console', 'reactor'));
  c.push(box(1.2, 0, -102.5, 3.6, 1.35, -101.3, 'console', 'reactor'));

  // Extraction Elevator frame jambs on north wall (x: -3.2..3.2, z: -137..-140)
  c.push(box(-4.4, 0, -140, -3.2, 5.2, -135.8, 'extraction', 'reactor'));
  c.push(box(3.2, 0, -140, 4.4, 5.2, -135.8, 'extraction', 'reactor'));
  c.push(box(-4.4, 4.2, -140, 4.4, 5.4, -135.8, 'extraction', 'reactor'));

  // ============================================================
  // WAYPOINT GRAPH (for enemy patrols, investigation & flanking)
  // ============================================================
  const wpRaw: Array<Omit<Waypoint, 'neighbors'> & { neighbors: string[] }> = [
    // Zone A
    { id: 'a1', x: -7, y: 0, z: -15, zone: 'intake', neighbors: ['a2', 'a3', 'a4'] },
    { id: 'a2', x: 7, y: 0, z: -15, zone: 'intake', neighbors: ['a1', 'a3', 'a5'] },
    { id: 'a3', x: 0, y: 0, z: -22, zone: 'intake', neighbors: ['a1', 'a2', 'a4', 'a5', 'a6'] },
    { id: 'a4', x: -10, y: 0, z: -27, zone: 'intake', neighbors: ['a1', 'a3', 'a6', 'a7'] },
    { id: 'a5', x: 8, y: 0, z: -27, zone: 'intake', neighbors: ['a2', 'a3', 'a6'] },
    { id: 'a6', x: 0, y: 0, z: -33, zone: 'intake', neighbors: ['a3', 'a4', 'a5', 'b1'] },
    { id: 'a7', x: -13, y: 0, z: -35, zone: 'intake', neighbors: ['a4', 'b2'] },

    // Zone B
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

    // Zone C
    { id: 'c1', x: 0, y: 0, z: -98, zone: 'reactor', neighbors: ['b11', 'c2', 'c3'] },
    { id: 'c2', x: -10, y: 0, z: -104, zone: 'reactor', neighbors: ['c1', 'c4'] },
    { id: 'c3', x: 10, y: 0, z: -104, zone: 'reactor', neighbors: ['c1', 'c5'] },
    { id: 'c4', x: -14, y: 0, z: -118, zone: 'reactor', neighbors: ['c2', 'c6'] },
    { id: 'c5', x: 14, y: 0, z: -118, zone: 'reactor', neighbors: ['c3', 'c7'] },
    { id: 'c6', x: -10, y: 0, z: -130, zone: 'reactor', neighbors: ['c4', 'c8'] },
    { id: 'c7', x: 10, y: 0, z: -130, zone: 'reactor', neighbors: ['c5', 'c8'] },
    { id: 'c8', x: 0, y: 0, z: -133, zone: 'reactor', neighbors: ['c6', 'c7'] },
  ];
  const waypointMap = new Map<string, Waypoint>();
  for (const w of wpRaw) waypointMap.set(w.id, w);

  // ============================================================
  // SIGNAL CORES (3 encrypted cores to recover)
  // ============================================================
  const cores: CoreSpec[] = [
    { id: 'core_1', index: 1, label: 'Signal Core 01', x: 0, y: 0, z: -30.5, zone: 'intake' },
    { id: 'core_2', index: 2, label: 'Signal Core 02', x: -17.5, y: 0, z: -67.5, zone: 'archive' },
    { id: 'core_3', index: 3, label: 'Signal Core 03', x: 0, y: 0, z: -110.5, zone: 'reactor' },
  ];

  // ============================================================
  // PICKUPS (Ammo, Medkits, Acoustic Decoys)
  // ============================================================
  const pickups: PickupSpec[] = [
    { id: 'p_a1', kind: 'ammo', x: -8.5, y: 0, z: -15.5, zone: 'intake', amount: 42 },
    { id: 'p_a2', kind: 'decoy', x: 8.5, y: 0, z: -15.5, zone: 'intake', amount: 1 },
    { id: 'p_a3', kind: 'health', x: 15.5, y: 2.2, z: -20.5, zone: 'intake', amount: 35 },
    { id: 'p_b1', kind: 'ammo', x: 0, y: 2.3, z: -63.5, zone: 'archive', amount: 56 },
    { id: 'p_b2', kind: 'decoy', x: -14.5, y: 0, z: -48.5, zone: 'archive', amount: 2 },
    { id: 'p_b3', kind: 'health', x: 18.0, y: 0, z: -66.5, zone: 'archive', amount: 40 },
    { id: 'p_b4', kind: 'ammo', x: 9.0, y: 0, z: -80.5, zone: 'archive', amount: 56 },
    { id: 'p_c1', kind: 'health', x: -10.5, y: 0, z: -103.5, zone: 'reactor', amount: 45 },
    { id: 'p_c2', kind: 'ammo', x: 10.5, y: 0, z: -103.5, zone: 'reactor', amount: 56 },
    { id: 'p_c3', kind: 'decoy', x: -13.5, y: 0, z: -124.5, zone: 'reactor', amount: 2 },
    { id: 'p_c4', kind: 'ammo', x: 13.5, y: 0, z: -124.5, zone: 'reactor', amount: 56 },
    { id: 'p_c5', kind: 'health', x: 0, y: 0, z: -128.5, zone: 'reactor', amount: 50 },
  ];

  // ============================================================
  // ENEMY SPAWNS (Initial garrison + Final Reactor Wave)
  // ============================================================
  const spawns: EnemySpawnSpec[] = [
    // Zone A — Initial Security Encounter (2 enemies clearly ahead, safe opening seconds)
    { id: 'e_a_sent1', type: 'sentinel', x: 5.5, y: 0, z: -22.5, yaw: 0.2, zone: 'intake', patrolIds: ['a2', 'a5', 'a3'], wave: 'initial' },
    { id: 'e_a_lurk1', type: 'lurker', x: -8.5, y: 0, z: -25.5, yaw: -0.5, zone: 'intake', patrolIds: ['a4', 'a1', 'a3'], wave: 'initial' },

    // Zone B — Acoustic Archive (investigation + decoy + Bulwark guardian)
    { id: 'e_b_sent1', type: 'sentinel', x: -13.5, y: 0, z: -55.0, yaw: 0.0, zone: 'archive', patrolIds: ['b2', 'b5', 'b4'], wave: 'initial' },
    { id: 'e_b_sent2', type: 'sentinel', x: 13.5, y: 0, z: -55.0, yaw: 0.0, zone: 'archive', patrolIds: ['b3', 'b6', 'b4'], wave: 'initial' },
    { id: 'e_b_lurk1', type: 'lurker', x: 14.5, y: 0, z: -69.5, yaw: 0.8, zone: 'archive', patrolIds: ['b6', 'b8', 'b10'], wave: 'initial' },
    { id: 'e_b_bulwark', type: 'bulwark', x: 0, y: 0, z: -79.5, yaw: Math.PI, zone: 'archive', patrolIds: ['b11', 'b9', 'b10'], wave: 'initial' },

    // Zone C — Reactor initial sentry
    { id: 'e_c_sent0', type: 'sentinel', x: 9.0, y: 0, z: -116.0, yaw: Math.PI, zone: 'reactor', patrolIds: ['c3', 'c5', 'c7'], wave: 'initial' },

    // Zone C — Final Wave (triggered on Core 3 pickup)
    { id: 'e_c_w_lurk1', type: 'lurker', x: -19.5, y: 0, z: -111.5, yaw: -1.1, zone: 'reactor', patrolIds: ['c2', 'c4', 'c6'], wave: 'final' },
    { id: 'e_c_w_lurk2', type: 'lurker', x: 19.5, y: 0, z: -124.5, yaw: 1.9, zone: 'reactor', patrolIds: ['c5', 'c7', 'c8'], wave: 'final' },
    { id: 'e_c_w_sent1', type: 'sentinel', x: -17.0, y: 0, z: -127.5, yaw: -2.0, zone: 'reactor', patrolIds: ['c6', 'c4', 'c8'], wave: 'final' },
    { id: 'e_c_w_bulwark', type: 'bulwark', x: 0, y: 0, z: -130.5, yaw: Math.PI, zone: 'reactor', patrolIds: ['c8', 'c6', 'c7'], wave: 'final' },
  ];

  // ============================================================
  // LIGHTING FIXTURES (Bounded PointLights for mobile/software-GL speed)
  // ============================================================
  const lights: LightFixtureSpec[] = [
    // Zone A
    { x: 0, y: 9.2, z: -8, color: '#f59e0b', intensity: 1.1, zone: 'intake', kind: 'amber', range: 26, isPointLight: true, hasShaft: true },
    { x: 0, y: 9.2, z: -22, color: '#d9ecff', intensity: 1.0, zone: 'intake', kind: 'overhead', range: 28, hasShaft: true },
    { x: -14.5, y: 5.2, z: -16, color: '#f59e0b', intensity: 0.7, zone: 'intake', kind: 'amber' },
    { x: 14.5, y: 6.2, z: -21, color: '#22d3ee', intensity: 0.8, zone: 'intake', kind: 'cyan' },
    { x: 0, y: 5.0, z: -30.5, color: '#6ee7b7', intensity: 1.3, zone: 'intake', kind: 'mint', range: 18, isPointLight: true },
    { x: -13, y: 3.1, z: -40, color: '#f59e0b', intensity: 0.6, zone: 'intake', kind: 'amber' },
    { x: 0, y: 4.1, z: -40, color: '#22d3ee', intensity: 0.6, zone: 'intake', kind: 'cyan' },

    // Zone B
    { x: 0, y: 8.8, z: -53, color: '#22d3ee', intensity: 1.2, zone: 'archive', kind: 'cyan', range: 30, isPointLight: true, hasShaft: true },
    { x: -17.5, y: 4.2, z: -67.5, color: '#6ee7b7', intensity: 1.3, zone: 'archive', kind: 'mint', range: 18, isPointLight: true },
    { x: 16.0, y: 7.5, z: -67.0, color: '#f59e0b', intensity: 0.9, zone: 'archive', kind: 'amber' },
    { x: 0, y: 7.8, z: -79.0, color: '#ef4444', intensity: 1.0, zone: 'archive', kind: 'red', hasShaft: true },
    { x: 0, y: 4.4, z: -90, color: '#f59e0b', intensity: 0.8, zone: 'archive', kind: 'amber' },

    // Zone C
    { x: 0, y: 12.5, z: -118, color: '#22d3ee', intensity: 2.2, zone: 'reactor', kind: 'cyan', range: 42, isPointLight: true, hasShaft: true },
    { x: -14, y: 10.5, z: -110, color: '#f59e0b', intensity: 1.0, zone: 'reactor', kind: 'amber' },
    { x: 14, y: 10.5, z: -110, color: '#f59e0b', intensity: 1.0, zone: 'reactor', kind: 'amber' },
    { x: -14, y: 10.5, z: -127, color: '#ef4444', intensity: 0.9, zone: 'reactor', kind: 'red' },
    { x: 14, y: 10.5, z: -127, color: '#ef4444', intensity: 0.9, zone: 'reactor', kind: 'red' },
    { x: 0, y: 4.6, z: -136.5, color: '#6ee7b7', intensity: 1.6, zone: 'reactor', kind: 'mint', range: 20, isPointLight: true },
  ];

  return {
    colliders: c,
    waypoints: wpRaw,
    waypointMap,
    cores,
    pickups,
    spawns,
    lights,
    extraction: { x: 0, y: 0, z: -136.5, radius: 3.1 },
    playerSpawn: { x: 0, y: 0, z: -3.2, yaw: 0 },
    bounds: { minX: -27, maxX: 27, minZ: -141, maxZ: 1 },
    reactorCenter: { x: 0, y: 7.5, z: -118 },
  };
}

export function getZoneAt(z: number): ZoneId {
  if (z > -44) return 'intake';
  if (z > -94) return 'archive';
  return 'reactor';
}

export function getZoneLabel(zone: ZoneId): string {
  switch (zone) {
    case 'intake':
      return 'Zone A · Intake Atrium';
    case 'archive':
      return 'Zone B · Acoustic Archive';
    case 'reactor':
      return 'Zone C · Resonance Reactor';
  }
}
