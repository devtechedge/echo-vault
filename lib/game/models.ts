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
