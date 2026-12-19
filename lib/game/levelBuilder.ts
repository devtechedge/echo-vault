import * as THREE from 'three';
import { LevelDefinition } from './levelData';
import { MaterialLibrary } from './textures';
import { QualityProfile } from './types';

export interface BuiltLevel {
  group: THREE.Group;
  reactorRings: THREE.Mesh[];
  reactorCore: THREE.Mesh;
  extractionDoorMat: THREE.MeshStandardMaterial;
  extractionLight: THREE.PointLight;
  dustPoints: THREE.Points;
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

  // Shared unit box geometry for static blocks where appropriate
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(unitBox);

  // Main continuous floor slabs offset slightly below y=0 to guarantee zero Z-fighting
  const floorMat = mats.floor;
  const floorA = new THREE.Mesh(new THREE.BoxGeometry(38, 0.5, 40), floorMat);
  floorA.position.set(0, -0.25, -19);
  floorA.receiveShadow = !isSoftwareGl;
  group.add(floorA);
  disposables.push(floorA.geometry);

  const floorB = new THREE.Mesh(new THREE.BoxGeometry(50, 0.5, 46), floorMat);
  floorB.position.set(0, -0.25, -65);
  floorB.receiveShadow = !isSoftwareGl;
  group.add(floorB);
  disposables.push(floorB.geometry);

  const floorC = new THREE.Mesh(new THREE.BoxGeometry(54, 0.5, 48), floorMat);
  floorC.position.set(0, -0.25, -117);
  floorC.receiveShadow = !isSoftwareGl;
  group.add(floorC);
  disposables.push(floorC.geometry);

  // Ceilings for enclosed brutalist underground atmosphere
  const ceilA = new THREE.Mesh(new THREE.BoxGeometry(38, 0.8, 39), mats.concreteDark);
  ceilA.position.set(0, 11.4, -18.5);
  group.add(ceilA);
  disposables.push(ceilA.geometry);

  const ceilB = new THREE.Mesh(new THREE.BoxGeometry(50, 0.8, 45), mats.concreteDark);
  ceilB.position.set(0, 10.4, -65);
  group.add(ceilB);
  disposables.push(ceilB.geometry);

  const ceilC = new THREE.Mesh(new THREE.BoxGeometry(54, 1.0, 48), mats.concreteDark);
  ceilC.position.set(0, 18.5, -117);
  group.add(ceilC);
  disposables.push(ceilC.geometry);

  // Build every physics collider box directly so visual & collision are 100% synced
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

    // Architectural trim accents on consoles & pillars
    if (b.tag === 'console') {
      const strip = new THREE.Mesh(unitBox, mats.emissiveCyan);
      strip.position.set((b.minX + b.maxX) / 2, b.maxY - 0.12, (b.minZ + b.maxZ) / 2 + sz * 0.51);
      strip.scale.set(sx * 0.72, 0.08, 0.04);
      group.add(strip);
    } else if (b.tag === 'pillar') {
      const band = new THREE.Mesh(unitBox, mats.copper);
      band.position.set((b.minX + b.maxX) / 2, 2.8, (b.minZ + b.maxZ) / 2);
      band.scale.set(sx + 0.16, 0.35, sz + 0.16);
      group.add(band);
    }
  }

  // Instanced overhead industrial gantry ribs down Zone A & B for cinematic depth
  const ribGeo = new THREE.BoxGeometry(1, 0.75, 0.85);
  disposables.push(ribGeo);
  const ribPositions: Array<{ x: number; y: number; z: number; sx: number }> = [
    { x: 0, y: 10.6, z: -6, sx: 36 },
    { x: 0, y: 10.6, z: -13.5, sx: 36 },
    { x: 0, y: 10.6, z: -22.5, sx: 36 },
    { x: 0, y: 10.6, z: -31.5, sx: 36 },
    { x: 0, y: 9.6, z: -50, sx: 48 },
    { x: 0, y: 9.6, z: -62, sx: 48 },
    { x: 0, y: 9.6, z: -74, sx: 48 },
    { x: 0, y: 9.6, z: -83, sx: 48 },
  ];
  const ribs = new THREE.InstancedMesh(ribGeo, mats.steel, ribPositions.length);
  const dummy = new THREE.Object3D();
  ribPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(p.sx, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    ribs.setMatrixAt(idx, dummy.matrix);
  });
  ribs.instanceMatrix.needsUpdate = true;
  ribs.computeBoundingSphere();
  group.add(ribs);

  // Subtle illuminated leading lines down the atrium floor toward Zone B & C
  const guideGeo = new THREE.BoxGeometry(0.18, 0.03, 1);
  disposables.push(guideGeo);
  const guideA = new THREE.Mesh(guideGeo, mats.emissiveAmber);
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

  // ============================================================
  // ZONE C — SUSPENDED RESONANCE REACTOR APPARATUS (Climax Landmark)
  // ============================================================
  const rc = level.reactorCenter;
  const reactorCoreGeo = new THREE.CylinderGeometry(1.15, 1.15, 13.5, 16);
  disposables.push(reactorCoreGeo);
  const reactorCore = new THREE.Mesh(reactorCoreGeo, mats.emissiveCyan);
  reactorCore.position.set(rc.x, 8.2, rc.z);
  group.add(reactorCore);

  const reactorRings: THREE.Mesh[] = [];
  const ringConfigs = [
    { radius: 5.2, tube: 0.28, y: 7.5, mat: mats.copper },
    { radius: 7.0, tube: 0.22, y: 8.2, mat: mats.steelBrushed },
    { radius: 8.8, tube: 0.16, y: 9.0, mat: mats.emissiveAmber },
  ];
  for (const cfg of ringConfigs) {
    const rGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 10, 48);
    disposables.push(rGeo);
    const mesh = new THREE.Mesh(rGeo, cfg.mat);
    mesh.position.set(rc.x, cfg.y, rc.z);
    group.add(mesh);
    reactorRings.push(mesh);
  }

  // Reactor floor energy ring
  const floorRingGeo = new THREE.RingGeometry(4.6, 5.4, 36);
  disposables.push(floorRingGeo);
  const floorRing = new THREE.Mesh(floorRingGeo, mats.emissiveCyan);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.set(rc.x, 0.03, rc.z);
  group.add(floorRing);

  // Extraction Elevator illuminated door panel
  const extractionDoorMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b3b,
    emissive: new THREE.Color('#ef4444'), // Red/locked until Core 3 + wave cleared, then turns Mint!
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

  // ============================================================
  // LIGHTING FIXTURES + VOLUMETRIC-STYLE LIGHT SHAFTS
  // ============================================================
  const shaftGeo = new THREE.ConeGeometry(4.5, 9.5, 12, 1, true);
  disposables.push(shaftGeo);
  const fixtureGeo = new THREE.BoxGeometry(2.6, 0.24, 0.6);
  disposables.push(fixtureGeo);

  let pointLightCount = 0;
  const maxPointLights = isSoftwareGl ? 4 : quality === 'high' ? 6 : 4;

  for (const fx of level.lights) {
    let eMat = mats.emissiveWhite;
    if (fx.kind === 'amber') eMat = mats.emissiveAmber;
    else if (fx.kind === 'cyan') eMat = mats.emissiveCyan;
    else if (fx.kind === 'red') eMat = mats.emissiveRed;
    else if (fx.kind === 'mint') eMat = mats.emissiveMint;

    const strip = new THREE.Mesh(fixtureGeo, eMat);
    strip.position.set(fx.x, fx.y, fx.z);
    group.add(strip);

    if (fx.isPointLight && pointLightCount < maxPointLights) {
      const pl = new THREE.PointLight(fx.color, fx.intensity * 18, fx.range ?? 24, 2);
      pl.position.set(fx.x, fx.y - 0.6, fx.z);
      group.add(pl);
      pointLightCount++;
    }

    if (fx.hasShaft && quality !== 'low') {
      const shaftMat = new THREE.MeshBasicMaterial({
        color: fx.color,
        transparent: true,
        opacity: 0.045,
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

  // Floating atmospheric dust particles (pooled static geometry animated slowly)
  const dustCount = quality === 'low' ? 90 : quality === 'medium' ? 180 : 280;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 44;
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 11;
    dustPos[i * 3 + 2] = -2 - Math.random() * 134;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  disposables.push(dustGeo);
  const dustMat = new THREE.PointsMaterial({
    color: 0xaad4e8,
    size: 0.09,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  disposables.push(dustMat);
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  return {
    group,
    reactorRings,
    reactorCore,
    extractionDoorMat,
    extractionLight,
    dustPoints,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
