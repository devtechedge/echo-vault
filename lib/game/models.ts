import * as THREE from 'three';
import { EnemyType, WeaponId } from './types';
import { MaterialLibrary } from './textures';

export interface WeaponRig {
  group: THREE.Group;
  bolt: THREE.Object3D;
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  chargeStrip: THREE.MeshStandardMaterial;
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
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x26303a,
    roughness: 0.42,
    metalness: 0.82,
  });
  const polymer = new THREE.MeshStandardMaterial({
    color: 0x161b21,
    roughness: 0.78,
    metalness: 0.16,
  });
  const trimSteel = new THREE.MeshStandardMaterial({
    color: 0x7b8b9c,
    roughness: 0.26,
    metalness: 0.92,
  });
  const chargeStrip = new THREE.MeshStandardMaterial({
    color: id === 'kestrel' ? 0xa5f3fc : 0xfde68a,
    emissive: new THREE.Color(id === 'kestrel' ? '#22d3ee' : '#f59e0b'),
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.1,
  });

  if (id === 'kestrel') {
    // 1. Primary receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.44), gunmetal);
    receiver.position.set(0, 0, -0.14);
    group.add(receiver);

    // 2. Angular lower chassis / grip
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.31), polymer);
    lower.position.set(0, -0.062, -0.06);
    group.add(lower);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.15, 0.062), polymer);
    grip.position.set(0, -0.125, 0.06);
    grip.rotation.x = 0.26;
    group.add(grip);

    // 3. Magazine (angled forward)
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.14, 0.065), gunmetal);
    mag.position.set(0, -0.12, -0.14);
    mag.rotation.x = -0.16;
    group.add(mag);

    // 4. Shrouded barrel + compensator
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.28), polymer);
    shroud.position.set(0, 0.008, -0.44);
    group.add(shroud);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.36, 10), trimSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.014, -0.5);
    group.add(barrel);

    // 5. Oxidized copper side acoustic conduit
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), mats.copper);
    conduit.rotation.x = Math.PI / 2;
    conduit.position.set(0.038, -0.012, -0.34);
    group.add(conduit);

    // 6. Top charging indicator strips
    const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.2), chargeStrip);
    stripL.position.set(-0.036, 0.025, -0.26);
    group.add(stripL);
    const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.01, 0.2), chargeStrip);
    stripR.position.set(0.036, 0.025, -0.26);
    group.add(stripR);

    // 7. Reciprocating bolt assembly
    const bolt = new THREE.Group();
    const boltBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.07), trimSteel);
    boltBody.position.set(0, 0.026, -0.14);
    bolt.add(boltBody);
    group.add(bolt);

    // 8. Holographic reflex optic frame
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.085), trimSteel);
    opticBase.position.set(0, 0.058, -0.09);
    group.add(opticBase);
    const opticL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.048, 0.032), gunmetal);
    opticL.position.set(-0.021, 0.086, -0.09);
    group.add(opticL);
    const opticR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.048, 0.032), gunmetal);
    opticR.position.set(0.021, 0.086, -0.09);
    group.add(opticR);
    const opticTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.006, 0.032), gunmetal);
    opticTop.position.set(0, 0.11, -0.09);
    group.add(opticTop);
    const opticDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.0045, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#6ee7b7' })
    );
    opticDot.position.set(0, 0.086, -0.09);
    group.add(opticDot);

    // 9. Stock cheek rest
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.088, 0.22), polymer);
    stock.position.set(0, -0.015, 0.16);
    group.add(stock);

    const flash = makeMuzzleFlash('#22d3ee');
    flash.group.position.set(0, 0.016, -0.71);
    group.add(flash.group);

    return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip };
  }

  // Arc-9 Sidearm
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.25), polymer);
  frame.position.set(0, -0.02, -0.1);
  group.add(frame);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.135, 0.054), polymer);
  grip.position.set(0, -0.085, 0.0);
  grip.rotation.x = 0.24;
  group.add(grip);

  const bolt = new THREE.Group();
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

  // Under-barrel arc capacitor module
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

  const flash = makeMuzzleFlash('#f59e0b');
  flash.group.position.set(0, 0.024, -0.32);
  group.add(flash.group);

  return { group, bolt, muzzleFlash: flash.group, muzzleLight: flash.light, chargeStrip };
}

export function buildEnemyRig(type: EnemyType, mats: MaterialLibrary): EnemyRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // Contact shadow disc grounded flush beneath actor
  const shadowRad = type === 'bulwark' ? 1.1 : type === 'lurker' ? 0.72 : 0.78;
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(shadowRad, 18), mats.contactShadow);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  // Echo Scanner reveal ground ring (hidden until scanned)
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

  const armorDark = track(
    new THREE.MeshStandardMaterial({
      color: type === 'lurker' ? 0x2a242c : type === 'bulwark' ? 0x222c36 : 0x2b3642,
      roughness: 0.52,
      metalness: 0.68,
    })
  );
  const armorAccent = track(
    new THREE.MeshStandardMaterial({
      color: type === 'lurker' ? 0xa33f2e : type === 'bulwark' ? 0x8c5a3c : 0x5c6b7a,
      roughness: 0.34,
      metalness: 0.78,
    })
  );
  const frameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x151a20,
      roughness: 0.75,
      metalness: 0.35,
    })
  );
  const opticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd08a,
      emissive: new THREE.Color(type === 'lurker' ? '#ef4444' : '#f59e0b'),
      emissiveIntensity: 2.6,
      roughness: 0.18,
      metalness: 0.1,
    })
  );

  let head: THREE.Object3D = new THREE.Group();
  let leftLeg: THREE.Object3D = new THREE.Group();
  let rightLeg: THREE.Object3D = new THREE.Group();
  let weaponArm: THREE.Object3D = new THREE.Group();
  let shieldMesh: THREE.Mesh | undefined;
  let shieldMat: THREE.MeshStandardMaterial | undefined;
  let weakPointMat: THREE.MeshStandardMaterial | undefined;

  if (type === 'sentinel') {
    // Pelvis + Torso
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.3), frameMat);
    pelvis.position.y = 0.88;
    body.add(pelvis);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.4), armorDark);
    torso.position.y = 1.28;
    body.add(torso);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.12), armorAccent);
    chestPlate.position.set(0, 1.32, 0.22);
    body.add(chestPlate);

    // Shoulder pauldrons
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), armorAccent);
      pauldron.position.set(side * 0.44, 1.48, 0);
      pauldron.rotation.z = side * -0.18;
      body.add(pauldron);
    }

    // Head + Glowing visor optic
    head = new THREE.Group();
    head.position.set(0, 1.72, 0.04);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.3), armorDark);
    head.add(skull);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.06), opticMat);
    visor.position.set(0, 0.02, 0.145);
    head.add(visor);
    body.add(head);

    // Twin legs
    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18, 0.82, 0);
    const llMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), armorDark);
    llMesh.position.y = -0.39;
    leftLeg.add(llMesh);
    const lFoot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.3), frameMat);
    lFoot.position.set(0, -0.77, 0.05);
    leftLeg.add(lFoot);
    body.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.18, 0.82, 0);
    const rlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), armorDark);
    rlMesh.position.y = -0.39;
    rightLeg.add(rlMesh);
    const rFoot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.3), frameMat);
    rFoot.position.set(0, -0.77, 0.05);
    rightLeg.add(rFoot);
    body.add(rightLeg);

    // Weapon arm
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.42, 1.24, 0.1);
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.62), frameMat);
    gun.position.set(0, 0, 0.25);
    weaponArm.add(gun);
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), opticMat);
    emitter.position.set(0, 0, 0.56);
    weaponArm.add(emitter);
    body.add(weaponArm);
  } else if (type === 'lurker') {
    // Low-slung fast hunter chassis
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.76), armorDark);
    hull.position.set(0, 0.74, 0);
    body.add(hull);

    const carapace = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.56, 6), armorAccent);
    carapace.rotation.x = Math.PI / 2;
    carapace.position.set(0, 0.86, -0.05);
    body.add(carapace);

    // Head with twin sharp red optics
    head = new THREE.Group();
    head.position.set(0, 0.82, 0.4);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.22), frameMat);
    head.add(snout);
    for (const sx of [-0.09, 0.09]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), opticMat);
      eye.position.set(sx, 0.02, 0.11);
      head.add(eye);
    }
    body.add(head);

    // Splayed predator legs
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

    // Forward dorsal pulse spines
    weaponArm = new THREE.Group();
    weaponArm.position.set(0, 0.98, 0.1);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.42), armorAccent);
    fin.rotation.x = 0.4;
    weaponArm.add(fin);
    body.add(weaponArm);
  } else {
    // Bulwark — towering armored juggernaut with frontal shield + glowing rear capacitor!
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.56), frameMat);
    pelvis.position.y = 1.0;
    body.add(pelvis);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.95, 0.72), armorDark);
    torso.position.y = 1.62;
    body.add(torso);

    // Heavy oxidized-copper shoulder armor
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.62), armorAccent);
      sh.position.set(side * 0.72, 1.88, 0);
      body.add(sh);
    }

    // Small armored crest head
    head = new THREE.Group();
    head.position.set(0, 2.24, 0.08);
    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.38), armorDark);
    head.add(helm);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.06), opticMat);
    slit.position.set(0, 0.02, 0.18);
    head.add(slit);
    body.add(head);

    // Thick legs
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

    // Right rotary cannon arm
    weaponArm = new THREE.Group();
    weaponArm.position.set(0.76, 1.48, 0.25);
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 10), frameMat);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.z = 0.35;
    weaponArm.add(cannon);
    body.add(weaponArm);

    // FRONTAL ENERGY SHIELD (clearly telegraphs front deflection!)
    shieldMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: new THREE.Color('#0891b2'),
      emissiveIntensity: 1.4,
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

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.12), armorAccent);
    frameTop.position.set(0, 2.09, 0.72);
    body.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.12), armorAccent);
    frameBot.position.set(0, 0.24, 0.72);
    body.add(frameBot);

    // EXPOSED REAR CAPACITOR WEAK POINT (bright mint/amber glow on back!)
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
    const weakCore = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.76, 12), weakPointMat);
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

  const innerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.emissiveMint);
  coreVisual.add(innerCrystal);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 8, 24), mats.steelBrushed);
  coreVisual.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.024, 8, 24), mats.emissiveCyan);
  coreVisual.add(ringB);

  group.add(coreVisual);

  return { group, coreVisual, rings: [ringA, ringB] };
}

export function buildPickupMesh(kind: 'ammo' | 'health' | 'decoy', mats: MaterialLibrary): THREE.Group {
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

export function buildDecoyMesh(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12), mats.steelBrushed);
  g.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 16), mats.emissiveCyan);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  return g;
}
