import * as THREE from 'three';
import { EnemyType, InteractableKind, WeaponId } from './types';
import { MaterialLibrary } from './textures';

export interface WeaponRig {
  group: THREE.Group;
  bolt: THREE.Object3D;
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  chargeStrip: THREE.MeshStandardMaterial;
  suppressorMesh: THREE.Mesh;
}

export interface EnemyRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Object3D;
  opticMat: THREE.MeshStandardMaterial;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  weaponArm: THREE.Object3D;
  shieldMesh?: THREE.Mesh;
  shieldMat?: THREE.MeshStandardMaterial;
  weakPointMat?: THREE.MeshStandardMaterial;
  scanRing: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  baseEmissive: THREE.Color[];
  baseOpacity: number[];
}

function makeMuzzleFlash(colorHex: string): { group: THREE.Group; light: THREE.PointLight } {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 6), mat);
  core.rotation.x = -Math.PI / 2;
  core.position.z = -0.09;
  group.add(core);

  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.045), mat);
    fin.rotation.z = (i * Math.PI) / 3;
    fin.rotation.y = Math.PI / 2;
    group.add(fin);
  }

  const light = new THREE.PointLight(colorHex, 0, 8, 2);
  group.add(light);
  group.visible = false;
  return { group, light };
}

export function buildWeaponRig(id: WeaponId, mats: MaterialLibrary): WeaponRig {
  const group = new THREE.Group();
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x26303a, roughness: 0.42, metalness: 0.82 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x161b21, roughness: 0.78, metalness: 0.16 });
  const trimSteel = new THREE.MeshStandardMaterial({ color: 0x7b8b9c, roughness: 0.26, metalness: 0.92 });

  const accentHex =
    id === 'kestrel'
      ? '#22d3ee'
      : id === 'arc9'
        ? '#f59e0b'
        : id === 'morrow12'
          ? '#fb923c'
          : id === 'vesper'
            ? '#a5f3fc'
            : id === 'hush'
              ? '#6ee7b7'
              : '#38bdf8';

  const chargeStrip = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.1,
  });

  const suppressorMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.18, 10), polymer);
  suppressorMesh.rotation.x = Math.PI / 2;
  suppressorMesh.visible = false;

  const bolt = new THREE.Group();

  if (id === 'kestrel') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.44), gunmetal);
    receiver.position.set(0, 0, -0.14);
    group.add(receiver);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.31), polymer);
    lower.position.set(0, -0.062, -0.06);
    group.add(lower);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.15, 0.062), polymer);
    grip.position.set(0, -0.125, 0.06);
    grip.rotation.x = 0.26;
    group.add(grip);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.14, 0.065), gunmetal);
    mag.position.set(0, -0.12, -0.14);
    mag.rotation.x = -0.16;
    group.add(mag);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.28), polymer);
    shroud.position.set(0, 0.008, -0.44);
    group.add(shroud);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.36, 10), trimSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.014, -0.5);
    group.add(barrel);
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), mats.copper);
    conduit.rotation.x = Math.PI / 2;
    conduit.position.set(0.038, -0.012, -0.34);
    group.add(conduit);
    for (const sx of [-0.036, 0.036]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.2), chargeStrip);
      strip.position.set(sx, 0.025, -0.26);
      group.add(strip);
    }
    const boltBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.07), trimSteel);
    boltBody.position.set(0, 0.026, -0.14);
    bolt.add(boltBody);
    group.add(bolt);
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.085), trimSteel);
    opticBase.position.set(0, 0.058, -0.09);
    group.add(opticBase);
    for (const sx of [-0.021, 0.021]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.048, 0.032), gunmetal);
      post.position.set(sx, 0.086, -0.09);
      group.add(post);
    }
    const opticTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.032), gunmetal);
    opticTop.position.set(0, 0.11, -0.09);
    group.add(opticTop);
    const opticDot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), new THREE.MeshBasicMaterial({ color: '#6ee7b7' }));
    opticDot.position.set(0, 0.086, -0.09);
    group.add(opticDot);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.088, 0.22), polymer);
    stock.position.set(0, -0.015, 0.16);
    group.add(stock);
    suppressorMesh.position.set(0, 0.014, -0.74);
    group.add(suppressorMesh);
    const flash = makeMuzzleFlash(accentHex);
    flash.group.position.set(0, 0.016, -0.71);
    group.add(flash.group);
    return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip, suppressorMesh };
  }

  if (id === 'morrow12') {
    // Heavy Breach Shotgun
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.115, 0.42), gunmetal);
    rec.position.set(0, 0, -0.14);
    group.add(rec);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.48, 10), trimSteel);
    b1.rotation.x = Math.PI / 2;
    b1.position.set(0, 0.026, -0.44);
    group.add(b1);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.44, 10), mats.copper);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.022, -0.42);
    group.add(tube);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.068, 0.18), polymer);
    pump.position.set(0, -0.024, -0.36);
    bolt.add(pump);
    group.add(bolt);
    const heatStrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.24), chargeStrip);
    heatStrip.position.set(0, 0.06, -0.28);
    group.add(heatStrip);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.105, 0.28), polymer);
    stock.position.set(0, -0.028, 0.18);
    group.add(stock);
    suppressorMesh.position.set(0, 0.026, -0.75);
    suppressorMesh.scale.set(1.25, 1.0, 1.25);
    group.add(suppressorMesh);
    const flash = makeMuzzleFlash(accentHex);
    flash.group.scale.setScalar(1.45);
    flash.group.position.set(0, 0.026, -0.7);
    group.add(flash.group);
    return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip, suppressorMesh };
  }

  if (id === 'vesper') {
    // Precision Rail DMR
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.082, 0.56), gunmetal);
    rec.position.set(0, 0, -0.18);
    group.add(rec);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.62), trimSteel);
    barrel.position.set(0, 0.015, -0.58);
    group.add(barrel);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.54), chargeStrip);
    railL.position.set(-0.02, 0.015, -0.55);
    group.add(railL);
    const railR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, 0.54), chargeStrip);
    railR.position.set(0.02, 0.015, -0.55);
    group.add(railR);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.28, 12), polymer);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.082, -0.12);
    group.add(scopeTube);
    const boltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.055), trimSteel);
    boltHandle.position.set(0, 0.02, -0.05);
    bolt.add(boltHandle);
    group.add(bolt);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.26), polymer);
    stock.position.set(0, -0.018, 0.19);
    group.add(stock);
    suppressorMesh.position.set(0, 0.015, -0.96);
    group.add(suppressorMesh);
    const flash = makeMuzzleFlash(accentHex);
    flash.group.position.set(0, 0.015, -0.92);
    group.add(flash.group);
    return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip, suppressorMesh };
  }

  if (id === 'hush') {
    // Compact Stealth SMG
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.086, 0.3), polymer);
    body.position.set(0, 0, -0.1);
    group.add(body);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.28), trimSteel);
    topRail.position.set(0, 0.05, -0.1);
    group.add(topRail);
    const extMag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.048), gunmetal);
    extMag.position.set(0, -0.12, -0.05);
    group.add(extMag);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 10), gunmetal);
    can.rotation.x = Math.PI / 2;
    can.position.set(0, 0.012, -0.34);
    group.add(can);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.01, 0.16), chargeStrip);
    strip.position.set(0, 0.022, -0.12);
    group.add(strip);
    const bSlide = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.02, 0.06), trimSteel);
    bSlide.position.set(0, 0.032, -0.08);
    bolt.add(bSlide);
    group.add(bolt);
    suppressorMesh.position.set(0, 0.012, -0.49);
    group.add(suppressorMesh);
    const flash = makeMuzzleFlash(accentHex);
    flash.group.scale.setScalar(0.65);
    flash.group.position.set(0, 0.012, -0.46);
    group.add(flash.group);
    return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip, suppressorMesh };
  }

  if (id === 'bastion') {
    // Heavy EMP Arc Launcher
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.135, 0.52), gunmetal);
    chassis.position.set(0, -0.01, -0.18);
    group.add(chassis);
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 16), chargeStrip);
      coil.position.set(0, 0.005, -0.26 - i * 0.12);
      group.add(coil);
    }
    const coreRod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.54, 10), trimSteel);
    coreRod.rotation.x = Math.PI / 2;
    coreRod.position.set(0, 0.005, -0.36);
    group.add(coreRod);
    const piston = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.04, 0.12), mats.copper);
    piston.position.set(0, 0.055, -0.12);
    bolt.add(piston);
    group.add(bolt);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.12, 0.24), polymer);
    stock.position.set(0, -0.02, 0.18);
    group.add(stock);
    suppressorMesh.position.set(0, 0.005, -0.7);
    group.add(suppressorMesh);
    const flash = makeMuzzleFlash(accentHex);
    flash.group.scale.setScalar(1.35);
    flash.group.position.set(0, 0.005, -0.66);
    group.add(flash.group);
    return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip, suppressorMesh };
  }

  // Arc-9 Sidearm
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.25), polymer);
  frame.position.set(0, -0.02, -0.1);
  group.add(frame);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.135, 0.054), polymer);
  grip.position.set(0, -0.085, 0.0);
  grip.rotation.x = 0.24;
  group.add(grip);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.24), gunmetal);
  slide.position.set(0, 0.025, -0.11);
  bolt.add(slide);
  const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.012, 0.022), trimSteel);
  rearSight.position.set(0, 0.053, -0.015);
  bolt.add(rearSight);
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.016), chargeStrip);
  frontSight.position.set(0, 0.054, -0.215);
  bolt.add(frontSight);
  group.add(bolt);
  const arcRail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.12), trimSteel);
  arcRail.position.set(0, -0.038, -0.16);
  group.add(arcRail);
  const arcStrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.08), chargeStrip);
  arcStrip.position.set(0, -0.035, -0.16);
  group.add(arcStrip);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.07, 8), trimSteel);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.022, -0.25);
  group.add(muzzle);
  suppressorMesh.position.set(0, 0.022, -0.34);
  group.add(suppressorMesh);
  const flash = makeMuzzleFlash(accentHex);
  flash.group.position.set(0, 0.024, -0.32);
  group.add(flash.group);
  return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip, suppressorMesh };
}

export function buildEnemyRig(type: EnemyType, mats: MaterialLibrary): EnemyRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const shadowRad =
    type === 'guardian' ? 1.8 : type === 'warden' ? 1.45 : type === 'bulwark' ? 1.1 : type === 'lurker' ? 0.72 : 0.78;
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(shadowRad, 18), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  const scanRing = new THREE.Mesh(
    new THREE.RingGeometry(shadowRad * 0.78, shadowRad * 1.04, 24),
    new THREE.MeshBasicMaterial({
      color: '#6ee7b7',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
      depthWrite: false,
    })
  );
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.position.y = 0.05;
  scanRing.renderOrder = 20;
  scanRing.visible = false;
  group.add(scanRing);

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const track = (m: THREE.MeshStandardMaterial) => {
    flashMaterials.push(m);
    return m;
  };

  const isCamo = type === 'wraith';
  const darkHex =
    type === 'lurker'
      ? 0x2a242c
      : type === 'bulwark'
        ? 0x222c36
        : type === 'wraith'
          ? 0x1d2638
          : type === 'screamer'
            ? 0x2d2438
            : type === 'overseer'
              ? 0x1e2c3a
              : type === 'warden'
                ? 0x1d202b
                : type === 'guardian'
                  ? 0x1f191d
                  : 0x2b3642;
  const accentHex =
    type === 'lurker'
      ? 0xa33f2e
      : type === 'bulwark'
        ? 0x8c5a3c
        : type === 'wraith'
          ? 0x6d28d9
          : type === 'screamer'
            ? 0x0284c7
            : type === 'overseer'
              ? 0x0f766e
              : type === 'warden'
                ? 0x7c3aed
                : type === 'guardian'
                  ? 0xd97706
                  : 0x5c6b7a;
  const opticHex =
    type === 'lurker' || type === 'warden'
      ? '#ef4444'
      : type === 'wraith'
        ? '#a78bfa'
        : type === 'screamer'
          ? '#38bdf8'
          : type === 'overseer'
            ? '#6ee7b7'
            : type === 'guardian'
              ? '#fbbf24'
              : '#f59e0b';

  const armorDark = track(
    new THREE.MeshStandardMaterial({
      color: darkHex,
      roughness: 0.48,
      metalness: 0.68,
      transparent: isCamo,
      opacity: isCamo ? 0.25 : 1,
    })
  );
  const armorAccent = track(
    new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.34,
      metalness: 0.78,
      transparent: isCamo,
      opacity: isCamo ? 0.25 : 1,
    })
  );
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x151a20,
      roughness: 0.75,
      metalness: 0.35,
      transparent: isCamo,
      opacity: isCamo ? 0.25 : 1,
    })
  );
  const opticMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(opticHex),
      emissive: new THREE.Color(opticHex),
      emissiveIntensity: 2.6,
      roughness: 0.18,
      metalness: 0.1,
      transparent: isCamo,
      opacity: isCamo ? 0.55 : 1,
    })
  );

  let head: THREE.Object3D = new THREE.Group();
  let leftLeg: THREE.Object3D = new THREE.Group();
  let rightLeg: THREE.Object3D = new THREE.Group();
  let weaponArm: THREE.Object3D = new THREE.Group();
  let shieldMesh: THREE.Mesh | undefined;
  let shieldMat: THREE.MeshStandardMaterial | undefined;
  let weakPointMat: THREE.MeshStandardMaterial | undefined;

  if (type === 'sentinel' || type === 'wraith' || type === 'overseer') {
    const scale = type === 'overseer' ? 1.18 : type === 'wraith' ? 0.96 : 1.0;
    body.scale.setScalar(scale);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.3), frameMat);
    pelvis.position.y = 0.88;
    body.add(pelvis);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.62, 0.38), armorDark);
    torso.position.y = 1.28;
    body.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.12), armorAccent);
    chestPlate.position.set(0, 1.32, 0.22);
    body.add(chestPlate);

    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), armorAccent);
      pauldron.position.set(side * 0.44, 1.48, 0);
      pauldron.rotation.z = side * -0.18;
      body.add(pauldron);
    }

    head = new THREE.Group();
    head.position.set(0, 1.72, 0.04);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.3), armorDark);
    head.add(skull);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.06), opticMat);
    visor.position.set(0, 0.02, 0.145);
    head.add(visor);

    if (type === 'overseer') {
      // Tactical comms halo + sensor mast
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 8), frameMat);
      mast.position.set(-0.18, 0.35, -0.05);
      head.add(mast);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 8, 20), opticMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 0.26, 0);
      head.add(halo);
    }
    body.add(head);

    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18, 0.82, 0);
    const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), armorDark);
    llMesh.position.y = -0.39;
    leftLeg.add(llMesh);
    body.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.18, 0.82, 0);
    const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), armorDark);
    rlMesh.position.y = -0.39;
    rightLeg.add(rlMesh);
    body.add(rightLeg);

    weaponArm = new THREE.Group();
    weaponArm.position.set(0.42, 1.24, 0.1);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.62), frameMat);
    gun.position.set(0, 0, 0.25);
    weaponArm.add(gun);
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), opticMat);
    emitter.position.set(0, 0, 0.56);
    weaponArm.add(emitter);
    body.add(weaponArm);
  } else if (type === 'screamer') {
    // Bipedal acoustic disruptor with glowing megaphone dish head
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.36), armorDark);
    torso.position.y = 1.12;
    body.add(torso);
    head = new THREE.Group();
    head.position.set(0, 1.62, 0.06);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.34, 10, 1, true), armorAccent);
    dish.rotation.x = -Math.PI / 2;
    dish.position.z = 0.12;
    head.add(dish);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), opticMat);
    core.position.z = 0.14;
    head.add(core);
    body.add(head);
    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18, 0.76, 0);
    const ll = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.16), frameMat);
    ll.position.y = -0.38;
    leftLeg.add(ll);
    body.add(leftLeg);
    rightLeg = new THREE.Group();
    rightLeg.position.set(0.18, 0.76, 0);
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.16), frameMat);
    rl.position.y = -0.38;
    rightLeg.add(rl);
    body.add(rightLeg);
    weaponArm = new THREE.Group();
    weaponArm.position.set(0, 1.2, 0.25);
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 18), opticMat);
    weaponArm.add(horn);
    body.add(weaponArm);
  } else if (type === 'lurker') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.76), armorDark);
    hull.position.set(0, 0.74, 0);
    body.add(hull);
    const carapace = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.56, 6), armorAccent);
    carapace.rotation.x = Math.PI / 2;
    carapace.position.set(0, 0.86, -0.05);
    body.add(carapace);
    head = new THREE.Group();
    head.position.set(0, 0.82, 0.4);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.22), frameMat));
    for (const sx of [-0.09, 0.09]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), opticMat);
      eye.position.set(sx, 0.02, 0.11);
      head.add(eye);
    }
    body.add(head);
    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.32, 0.66, 0);
    const lStalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.14), armorAccent);
    lStalk.position.set(-0.08, -0.32, 0);
    lStalk.rotation.z = -0.22;
    leftLeg.add(lStalk);
    body.add(leftLeg);
    rightLeg = new THREE.Group();
    rightLeg.position.set(0.32, 0.66, 0);
    const rStalk = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 0.14), armorAccent);
    rStalk.position.set(0.08, -0.32, 0);
    rStalk.rotation.z = 0.22;
    rightLeg.add(rStalk);
    body.add(rightLeg);
    weaponArm = new THREE.Group();
    weaponArm.position.set(0, 0.98, 0.1);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.42), armorAccent);
    fin.rotation.x = 0.4;
    weaponArm.add(fin);
    body.add(weaponArm);
  } else {
    // Bulwark, Boss WARDEN-09, and Boss Resonance Guardian
    const isBoss = type === 'warden' || type === 'guardian';
    const scale = type === 'guardian' ? 1.52 : type === 'warden' ? 1.24 : 1.0;
    body.scale.setScalar(scale);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.56), frameMat);
    pelvis.position.y = 1.0;
    body.add(pelvis);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.95, 0.72), armorDark);
    torso.position.y = 1.62;
    body.add(torso);
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.62), armorAccent);
      sh.position.set(side * 0.72, 1.88, 0);
      body.add(sh);
    }

    head = new THREE.Group();
    head.position.set(0, 2.24, 0.08);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.4), armorDark));
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.06), opticMat);
    slit.position.set(0, 0.02, 0.19);
    head.add(slit);
    if (isBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(type === 'guardian' ? 0.68 : 0.48, 0.045, 8, 24),
        opticMat
      );
      crown.position.set(0, 0.25, 0);
      crown.rotation.x = Math.PI / 2;
      head.add(crown);
    }
    body.add(head);

    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.34, 0.92, 0);
    const ll = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.32), armorDark);
    ll.position.y = -0.46;
    leftLeg.add(ll);
    body.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.34, 0.92, 0);
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.32), armorDark);
    rl.position.y = -0.46;
    rightLeg.add(rl);
    body.add(rightLeg);

    weaponArm = new THREE.Group();
    weaponArm.position.set(0.76, 1.48, 0.25);
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.98, 10), frameMat);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.z = 0.36;
    weaponArm.add(cannon);
    body.add(weaponArm);

    if (isBoss) {
      // Twin left cannon for boss silhouette
      const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.92, 10), frameMat);
      cannonL.rotation.x = Math.PI / 2;
      cannonL.position.set(-0.76, 1.48, 0.56);
      body.add(cannonL);
    }

    shieldMat = new THREE.MeshStandardMaterial({
      color: type === 'guardian' ? 0xfbbf24 : type === 'warden' ? 0xa78bfa : 0x67e8f9,
      emissive: new THREE.Color(type === 'guardian' ? '#d97706' : type === 'warden' ? '#7c3aed' : '#0891b2'),
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.42,
      roughness: 0.1,
      metalness: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    shieldMesh = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.88, 0.08), shieldMat);
    shieldMesh.position.set(0, 1.15, 0.72);
    body.add(shieldMesh);

    weakPointMat = new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      emissive: new THREE.Color('#6ee7b7'),
      emissiveIntensity: 2.8,
      roughness: 0.15,
      metalness: 0.1,
    });
    const weakHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.62, 12), frameMat);
    weakHousing.position.set(0, 1.56, -0.44);
    body.add(weakHousing);
    const weakCore = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.78, 12), weakPointMat);
    weakCore.position.set(0, 1.56, -0.46);
    body.add(weakCore);
  }

  return {
    group,
    body,
    head,
    opticMat,
    leftLeg,
    rightLeg,
    weaponArm,
    shieldMesh,
    shieldMat,
    weakPointMat,
    scanRing,
    flashMaterials,
    baseColors: flashMaterials.map((m) => m.color.clone()),
    baseEmissive: flashMaterials.map((m) => m.emissive.clone()),
    baseOpacity: flashMaterials.map((m) => m.opacity),
  };
}

export function buildCorePedestal(mats: MaterialLibrary): {
  group: THREE.Group;
  coreVisual: THREE.Group;
  rings: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.12, 0.72, 8), mats.steel);
  plinth.position.y = 0.36;
  group.add(plinth);
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.1, 8), mats.copper);
  trim.position.y = 0.72;
  group.add(trim);
  const beaconRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.4, 24), mats.emissiveMint);
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.03;
  group.add(beaconRing);
  const coreVisual = new THREE.Group();
  coreVisual.position.y = 1.65;
  coreVisual.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.emissiveMint));
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 8, 24), mats.steelBrushed);
  coreVisual.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.024, 8, 24), mats.emissiveCyan);
  coreVisual.add(ringB);
  group.add(coreVisual);
  return { group, coreVisual, rings: [ringA, ringB] };
}

export function buildInteractableMesh(kind: InteractableKind, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const accentMat =
    kind === 'choice_purge'
      ? mats.emissiveRed
      : kind === 'choice_contain'
        ? mats.emissiveMint
        : kind === 'electric_hazard'
          ? mats.emissiveBlue
          : kind === 'laser_switch'
            ? mats.emissiveViolet
            : kind === 'intel_log'
              ? mats.emissiveCyan
              : mats.emissiveAmber;

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.12, 0.52), mats.console);
  base.position.y = 0.56;
  g.add(base);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.08), accentMat);
  screen.position.set(0, 1.18, 0.06);
  screen.rotation.x = -0.35;
  g.add(screen);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.82, 18), accentMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  return g;
}

export function buildHologramMesh(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const holoMat = new THREE.MeshBasicMaterial({
    color: '#a78bfa',
    transparent: true,
    opacity: 0.34,
    wireframe: true,
    depthWrite: false,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.38), holoMat);
  torso.position.y = 1.25;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), holoMat);
  head.position.y = 1.78;
  g.add(head);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.14, 10), mats.emissiveViolet);
  base.position.y = 0.07;
  g.add(base);
  return g;
}

export function buildPickupMesh(kind: 'ammo' | 'health' | 'armor' | 'decoy', mats: MaterialLibrary): THREE.Group {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 14), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  if (kind === 'ammo') {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.38), mats.steel);
    crate.position.y = 0.34;
    group.add(crate);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.4), mats.emissiveAmber);
    band.position.y = 0.34;
    group.add(band);
  } else if (kind === 'armor') {
    const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.emissiveBlue);
    plate.scale.set(1.1, 1.0, 0.55);
    plate.position.y = 0.42;
    group.add(plate);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 16), mats.steelBrushed);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    group.add(ring);
  } else if (kind === 'health') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.28), mats.steelBrushed);
    box.position.y = 0.36;
    group.add(box);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.31), mats.emissiveMint);
    crossH.position.y = 0.36;
    group.add(crossH);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.31), mats.emissiveMint);
    crossV.position.y = 0.36;
    group.add(crossV);
  } else {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 12), mats.steel);
    base.position.y = 0.28;
    group.add(base);
    const emit = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.03, 8, 18), mats.emissiveCyan);
    emit.rotation.x = Math.PI / 2;
    emit.position.y = 0.4;
    group.add(emit);
  }
  return group;
}

export function buildDecoyMesh(mats: MaterialLibrary, color: 'cyan' | 'blue' | 'violet' | 'amber' = 'cyan'): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12), mats.steelBrushed);
  g.add(body);
  const ringMat =
    color === 'blue'
      ? mats.emissiveBlue
      : color === 'violet'
        ? mats.emissiveViolet
        : color === 'amber'
          ? mats.emissiveAmber
          : mats.emissiveCyan;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  return g;
}
