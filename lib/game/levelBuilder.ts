import * as THREE from 'three';
import { LevelDefinition } from './levelData';
import { buildHologramMesh, buildInteractableMesh } from './models';
import { MaterialLibrary } from './textures';
import { QualityProfile } from './types';

export interface BuiltLevel {
  group: THREE.Group;
  reactorRings: THREE.Mesh[];
  reactorCore: THREE.Mesh;
  reactorCoreMat: THREE.MeshStandardMaterial;
  baseCoreEmissive: string;
  pointLights: Array<{ light: THREE.PointLight; baseIntensity: number }>;
  extractionDoorMat: THREE.MeshStandardMaterial;
  extractionLight: THREE.PointLight;
  dustPoints: THREE.Points;
  doorMeshes: Map<string, THREE.Mesh>;
  waterMeshes: Array<{ id: string; mesh: THREE.Mesh; baseY: number }>;
  laserMeshes: Array<{ id: string; group: THREE.Group }>;
  hologramMeshes: Array<{ id: string; group: THREE.Group }>;
  interactableMeshes: Map<string, THREE.Group>;
  dispose: () => void;
}

export function buildLevelGeometry(
  level: LevelDefinition,
  mats: MaterialLibrary,
  quality: QualityProfile,
  isSoftwareGl: boolean
): BuiltLevel {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(unitBox);

  const bnd = level.bounds;
  const worldW = bnd.maxX - bnd.minX + 6;
  const worldD = bnd.maxZ - bnd.minZ + 6;
  const centerX = (bnd.minX + bnd.maxX) / 2;
  const centerZ = (bnd.minZ + bnd.maxZ) / 2;

  // Continuous solid floor slab slightly below y=0
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(worldW, 0.5, worldD), mats.floor);
  floorMesh.position.set(centerX, -0.25, centerZ);
  floorMesh.receiveShadow = !isSoftwareGl;
  group.add(floorMesh);
  disposables.push(floorMesh.geometry);

  // Per-zone ceiling slabs matched to operation architecture
  const ceilMat =
    level.operationId === 'op3'
      ? mats.obsidian
      : level.operationId === 'op4'
        ? mats.cathedral
        : level.operationId === 'op2'
          ? mats.waterWall
          : mats.concreteDark;

  const ch = level.ceilingHeights;
  const ceil1 = new THREE.Mesh(new THREE.BoxGeometry(worldW, 0.8, 42), ceilMat);
  ceil1.position.set(centerX, ch.zone1 + 0.4, -20);
  group.add(ceil1);
  disposables.push(ceil1.geometry);

  const ceil2 = new THREE.Mesh(new THREE.BoxGeometry(worldW, 0.8, 48), ceilMat);
  ceil2.position.set(centerX, ch.zone2 + 0.4, -64);
  group.add(ceil2);
  disposables.push(ceil2.geometry);

  const ceil3 = new THREE.Mesh(new THREE.BoxGeometry(worldW, 1.0, 56), ceilMat);
  ceil3.position.set(centerX, ch.zone3 + 0.5, -116);
  group.add(ceil3);
  disposables.push(ceil3.geometry);

  // Build every physics collider box directly (visual & collision 100% synced)
  const doorMeshes = new Map<string, THREE.Mesh>();
  for (let i = 0; i < level.colliders.length; i++) {
    const b = level.colliders[i];
    const sx = b.maxX - b.minX;
    const sy = b.maxY - b.minY;
    const sz = b.maxZ - b.minZ;
    let mat: THREE.Material = mats.concrete;
    switch (b.tag) {
      case 'concrete':
        mat = mats.concrete;
        break;
      case 'water_wall':
        mat = mats.waterWall;
        break;
      case 'obsidian':
        mat = mats.obsidian;
        break;
      case 'cathedral':
        mat = mats.cathedral;
        break;
      case 'door':
        mat = mats.copper;
        break;
      case 'pillar':
        mat = mats.concreteDark;
        break;
      case 'steel':
        mat = mats.steel;
        break;
      case 'copper':
        mat = mats.copper;
        break;
      case 'baffle':
        mat = mats.baffle;
        break;
      case 'glass':
        mat = mats.glass;
        break;
      case 'vault':
        mat = mats.hazard;
        break;
      case 'grate':
        mat = mats.grate;
        break;
      case 'console':
        mat = mats.console;
        break;
      case 'extraction':
        mat = mats.extraction;
        break;
    }

    const mesh = new THREE.Mesh(unitBox, mat);
    mesh.position.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
    mesh.scale.set(sx, sy, sz);
    mesh.receiveShadow = !isSoftwareGl && b.tag !== 'glass';
    mesh.castShadow = !isSoftwareGl && b.tag !== 'glass' && sy > 0.9 && sx < 20;
    if (b.tag === 'glass') mesh.renderOrder = 4;
    group.add(mesh);

    if (b.doorId) {
      doorMeshes.set(b.doorId, mesh);
    }

    if (b.tag === 'console') {
      const strip = new THREE.Mesh(unitBox, mats.emissiveCyan);
      strip.position.set((b.minX + b.maxX) / 2, b.maxY - 0.12, (b.minZ + b.maxZ) / 2 + sz * 0.51);
      strip.scale.set(sx * 0.72, 0.08, 0.04);
      group.add(strip);
    } else if (b.tag === 'pillar') {
      const bandMat = level.operationId === 'op3' ? mats.emissiveViolet : level.operationId === 'op2' ? mats.emissiveBlue : mats.copper;
      const band = new THREE.Mesh(unitBox, bandMat);
      band.position.set((b.minX + b.maxX) / 2, 2.8, (b.minZ + b.maxZ) / 2);
      band.scale.set(sx + 0.16, 0.35, sz + 0.16);
      group.add(band);
    }
  }

  // Animated water planes for Floodline
  const waterMeshes: BuiltLevel['waterMeshes'] = [];
  for (const wv of level.waterVolumes) {
    const geo = new THREE.PlaneGeometry(wv.maxX - wv.minX, wv.maxZ - wv.minZ);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mats.waterSurface);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((wv.minX + wv.maxX) / 2, wv.surfaceY, (wv.minZ + wv.maxZ) / 2);
    mesh.renderOrder = 3;
    group.add(mesh);
    waterMeshes.push({ id: wv.id, mesh, baseY: wv.surfaceY });
  }

  // Laser security gates for Black Glass
  const laserMeshes: BuiltLevel['laserMeshes'] = [];
  for (const lg of level.laserGates) {
    const lgGroup = new THREE.Group();
    const len = lg.x2 - lg.x1;
    const beamGeo = new THREE.BoxGeometry(len, 0.055, 0.055);
    disposables.push(beamGeo);
    for (let y = lg.yMin; y <= lg.yMax + 0.01; y += 0.55) {
      const beam = new THREE.Mesh(beamGeo, mats.laser);
      beam.position.set((lg.x1 + lg.x2) / 2, y, lg.z);
      lgGroup.add(beam);
    }
    group.add(lgGroup);
    laserMeshes.push({ id: lg.id, group: lgGroup });
  }

  // Hologram decoys for Black Glass
  const hologramMeshes: BuiltLevel['hologramMeshes'] = [];
  for (const h of level.holograms) {
    const hg = buildHologramMesh(mats);
    hg.position.set(h.x, h.y, h.z);
    hg.rotation.y = h.yaw;
    group.add(hg);
    hologramMeshes.push({ id: h.id, group: hg });
  }

  // Interactable terminals / valves / intel logs / choice terminals
  const interactableMeshes = new Map<string, THREE.Group>();
  for (const inter of level.interactables) {
    const ig = buildInteractableMesh(inter.kind, mats);
    ig.position.set(inter.x, inter.y, inter.z);
    group.add(ig);
    interactableMeshes.set(inter.id, ig);
  }

  // Leading guide lines along center axis
  const guideMat =
    level.operationId === 'op2'
      ? mats.emissiveBlue
      : level.operationId === 'op3'
        ? mats.emissiveViolet
        : mats.emissiveAmber;
  const guideGeo = new THREE.BoxGeometry(0.18, 0.03, 1);
  disposables.push(guideGeo);
  const guideA = new THREE.Mesh(guideGeo, guideMat);
  guideA.position.set(0, 0.02, -16);
  guideA.scale.set(1, 1, 18);
  group.add(guideA);
  const guideB = new THREE.Mesh(guideGeo, mats.emissiveCyan);
  guideB.position.set(0, 0.02, -46);
  guideB.scale.set(1, 1, 14);
  group.add(guideB);
  const guideC = new THREE.Mesh(guideGeo, mats.emissiveMint);
  guideC.position.set(0, 0.02, -93);
  guideC.scale.set(1, 1, 16);
  group.add(guideC);

  // Centerpiece Landmark (Reactor / Turbine / Vault Spire / Choir Cathedral Spire)
  const rc = level.reactorCenter;
  const coreMat =
    level.operationId === 'op2'
      ? mats.emissiveBlue
      : level.operationId === 'op3'
        ? mats.emissiveViolet
        : level.operationId === 'op4'
          ? mats.emissiveAmber
          : mats.emissiveCyan;

  const reactorCoreMat = coreMat.clone();
  const baseCoreEmissive = `#${reactorCoreMat.emissive.getHexString()}`;
  disposables.push(reactorCoreMat);
  const reactorCoreGeo = new THREE.CylinderGeometry(1.15, 1.15, level.operationId === 'op4' ? 18 : 13.5, 16);
  disposables.push(reactorCoreGeo);
  const reactorCore = new THREE.Mesh(reactorCoreGeo, reactorCoreMat);
  reactorCore.position.set(rc.x, rc.y, rc.z);
  group.add(reactorCore);

  const reactorRings: THREE.Mesh[] = [];
  const ringConfigs = [
    { radius: 5.2, tube: 0.28, y: rc.y - 0.8, mat: mats.copper },
    { radius: 7.0, tube: 0.22, y: rc.y + 0.1, mat: mats.steelBrushed },
    { radius: 8.8, tube: 0.16, y: rc.y + 1.0, mat: reactorCoreMat },
  ];
  for (const cfg of ringConfigs) {
    const rGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 10, 48);
    disposables.push(rGeo);
    const mesh = new THREE.Mesh(rGeo, cfg.mat);
    mesh.position.set(rc.x, cfg.y, rc.z);
    group.add(mesh);
    reactorRings.push(mesh);
  }

  // Extraction Elevator illuminated door panel
  const extractionDoorMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b3b,
    emissive: new THREE.Color('#ef4444'),
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.4,
  });
  disposables.push(extractionDoorMat);
  const exDoorGeo = new THREE.BoxGeometry(6.3, 4.1, 0.25);
  disposables.push(exDoorGeo);
  const exDoor = new THREE.Mesh(exDoorGeo, extractionDoorMat);
  exDoor.position.set(level.extraction.x, 2.05, level.extraction.z - 2.6);
  group.add(exDoor);

  const extractionLight = new THREE.PointLight('#ef4444', 1.6, 18, 2);
  extractionLight.position.set(level.extraction.x, 3.8, level.extraction.z + 1.2);
  group.add(extractionLight);

  // Bounded Lighting Fixtures + light shafts
  const shaftGeo = new THREE.ConeGeometry(4.5, 9.5, 12, 1, true);
  disposables.push(shaftGeo);
  const fixtureGeo = new THREE.BoxGeometry(2.6, 0.24, 0.6);
  disposables.push(fixtureGeo);

  const pointLights: BuiltLevel['pointLights'] = [];
  let pointLightCount = 0;
  const maxPointLights = isSoftwareGl ? 4 : quality === 'high' ? 6 : 4;

  for (const fx of level.lights) {
    let eMat = mats.emissiveWhite;
    if (fx.kind === 'amber') eMat = mats.emissiveAmber;
    else if (fx.kind === 'cyan') eMat = mats.emissiveCyan;
    else if (fx.kind === 'blue') eMat = mats.emissiveBlue;
    else if (fx.kind === 'violet') eMat = mats.emissiveViolet;
    else if (fx.kind === 'red') eMat = mats.emissiveRed;
    else if (fx.kind === 'mint') eMat = mats.emissiveMint;

    const strip = new THREE.Mesh(fixtureGeo, eMat);
    strip.position.set(fx.x, fx.y, fx.z);
    group.add(strip);

    if (fx.isPointLight && pointLightCount < maxPointLights) {
      const baseIntensity = fx.intensity * 18;
      const pl = new THREE.PointLight(fx.color, baseIntensity, fx.range ?? 24, 2);
      pl.position.set(fx.x, fx.y - 0.6, fx.z);
      group.add(pl);
      pointLights.push({ light: pl, baseIntensity });
      pointLightCount++;
    }

    if (fx.hasShaft && quality !== 'low') {
      const shaftMat = new THREE.MeshBasicMaterial({
        color: fx.color,
        transparent: true,
        opacity: 0.022,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      disposables.push(shaftMat);
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(fx.x, fx.y - 4.7, fx.z);
      group.add(shaft);
    }
  }

  // Atmospheric dust particles
  const dustCount = quality === 'low' ? 90 : quality === 'medium' ? 180 : 280;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = centerX + (Math.random() - 0.5) * (worldW - 6);
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 12;
    dustPos[i * 3 + 2] = -2 - Math.random() * (worldD - 10);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  disposables.push(dustGeo);
  const dustMat = new THREE.PointsMaterial({
    color: level.operationId === 'op2' ? 0x93c5fd : level.operationId === 'op3' ? 0xc4b5fd : 0xaad4e8,
    size: 0.09,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  disposables.push(dustMat);
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  return {
    group,
    reactorRings,
    reactorCore,
    reactorCoreMat,
    baseCoreEmissive,
    pointLights,
    extractionDoorMat,
    extractionLight,
    dustPoints,
    doorMeshes,
    waterMeshes,
    laserMeshes,
    hologramMeshes,
    interactableMeshes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
