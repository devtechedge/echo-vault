import * as THREE from 'three';

export interface MaterialLibrary {
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  grate: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelBrushed: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  baffle: THREE.MeshStandardMaterial;
  waterWall: THREE.MeshStandardMaterial;
  obsidian: THREE.MeshStandardMaterial;
  cathedral: THREE.MeshStandardMaterial;
  waterSurface: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  console: THREE.MeshStandardMaterial;
  extraction: THREE.MeshStandardMaterial;
  emissiveAmber: THREE.MeshStandardMaterial;
  emissiveCyan: THREE.MeshStandardMaterial;
  emissiveBlue: THREE.MeshStandardMaterial;
  emissiveViolet: THREE.MeshStandardMaterial;
  emissiveRed: THREE.MeshStandardMaterial;
  emissiveMint: THREE.MeshStandardMaterial;
  emissiveWhite: THREE.MeshStandardMaterial;
  laser: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createConcreteTextures(maxAniso: number) {
  const size = 256;
  const rand = seededRand(1042);
  const [cColor, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);

  ctxC.fillStyle = '#39434d';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  // Subtle cast concrete speckles & grime
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3.5;
    const v = rand();
    ctxC.fillStyle = v > 0.5 ? `rgba(210,224,238,${rand() * 0.06})` : `rgba(12,18,24,${rand() * 0.14})`;
    ctxC.fillRect(x, y, w, w);
    const bv = Math.round(105 + v * 50);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x, y, w, w);
  }

  // Brutalist formwork panel seams & tie holes
  ctxC.strokeStyle = 'rgba(14,19,24,0.65)';
  ctxC.lineWidth = 3;
  ctxB.strokeStyle = '#252525';
  ctxB.lineWidth = 4;
  for (let y = 0; y < size; y += 128) {
    ctxC.beginPath();
    ctxC.moveTo(0, y);
    ctxC.lineTo(size, y);
    ctxC.stroke();
    ctxB.beginPath();
    ctxB.moveTo(0, y);
    ctxB.lineTo(size, y);
    ctxB.stroke();
  }
  for (let x = 0; x < size; x += 128) {
    ctxC.beginPath();
    ctxC.moveTo(x, 0);
    ctxC.lineTo(x, size);
    ctxC.stroke();
    ctxB.beginPath();
    ctxB.moveTo(x, 0);
    ctxB.lineTo(x, size);
    ctxB.stroke();
  }
  // Subtle form-tie circles
  for (const hx of [24, 104, 152, 232]) {
    for (const hy of [24, 104, 152, 232]) {
      ctxC.fillStyle = '#1b2229';
      ctxC.beginPath();
      ctxC.arc(hx, hy, 3.2, 0, Math.PI * 2);
      ctxC.fill();
      ctxB.fillStyle = '#181818';
      ctxB.beginPath();
      ctxB.arc(hx, hy, 3.6, 0, Math.PI * 2);
      ctxB.fill();
    }
  }
  // Subtle top-to-bottom drip wear
  const grad = ctxC.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(12,16,22,0.22)');
  grad.addColorStop(0.25, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(12,16,22,0.18)');
  ctxC.fillStyle = grad;
  ctxC.fillRect(0, 0, size, size);

  return {
    map: finalizeTexture(cColor, true, maxAniso, 1, 1),
    bumpMap: finalizeTexture(cBump, false, maxAniso, 1, 1),
  };
}

function createFloorTextures(maxAniso: number) {
  const size = 256;
  const rand = seededRand(2088);
  const [cColor, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);

  ctxC.fillStyle = '#242c34';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#7a7a7a';
  ctxB.fillRect(0, 0, size, size);

  // Heavy square concrete-steel tiles
  const step = 64;
  for (let ty = 0; ty < size; ty += step) {
    for (let tx = 0; tx < size; tx += step) {
      const shade = 34 + Math.floor(rand() * 14);
      ctxC.fillStyle = `rgb(${shade},${shade + 7},${shade + 14})`;
      ctxC.fillRect(tx + 2, ty + 2, step - 4, step - 4);
      ctxC.strokeStyle = 'rgba(10,14,18,0.8)';
      ctxC.lineWidth = 2;
      ctxC.strokeRect(tx + 1, ty + 1, step - 2, step - 2);

      // Corner rivets
      ctxC.fillStyle = '#4e5d6b';
      ctxB.fillStyle = '#d4d4d4';
      for (const [rx, ry] of [
        [tx + 8, ty + 8],
        [tx + step - 8, ty + 8],
        [tx + 8, ty + step - 8],
        [tx + step - 8, ty + step - 8],
      ]) {
        ctxC.fillRect(rx - 1.5, ry - 1.5, 3, 3);
        ctxB.fillRect(rx - 1.5, ry - 1.5, 3, 3);
      }
    }
  }
  // Micro scuffs
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctxC.fillStyle = rand() > 0.5 ? `rgba(180,200,220,${rand() * 0.04})` : `rgba(8,12,16,${rand() * 0.08})`;
    ctxC.fillRect(x, y, 2, 1);
  }
  // Subtle directional guide stripe every tile block
  ctxC.fillStyle = 'rgba(245,158,11,0.08)';
  ctxC.fillRect(0, 124, size, 8);

  return {
    map: finalizeTexture(cColor, true, maxAniso, 14, 34),
    bumpMap: finalizeTexture(cBump, false, maxAniso, 14, 34),
  };
}

function createBaffleTextures(maxAniso: number) {
  const size = 256;
  const [cColor, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  ctxC.fillStyle = '#1f2c36';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#202020';
  ctxB.fillRect(0, 0, size, size);

  // Acoustic anechoic wedge ridges
  for (let x = 0; x < size; x += 16) {
    const gC = ctxC.createLinearGradient(x, 0, x + 16, 0);
    gC.addColorStop(0, '#162028');
    gC.addColorStop(0.5, '#334857');
    gC.addColorStop(1, '#162028');
    ctxC.fillStyle = gC;
    ctxC.fillRect(x, 0, 16, size);

    const gB = ctxB.createLinearGradient(x, 0, x + 16, 0);
    gB.addColorStop(0, '#222222');
    gB.addColorStop(0.5, '#eeeeee');
    gB.addColorStop(1, '#222222');
    ctxB.fillStyle = gB;
    ctxB.fillRect(x, 0, 16, size);
  }
  // Horizontal brace bar
  ctxC.fillStyle = '#141a20';
  ctxC.fillRect(0, 120, size, 12);
  ctxC.fillStyle = '#22d3ee';
  ctxC.fillRect(0, 125, size, 2);

  return {
    map: finalizeTexture(cColor, true, maxAniso, 1, 1),
    bumpMap: finalizeTexture(cBump, false, maxAniso, 1, 1),
  };
}

function createHazardTexture(maxAniso: number) {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#27313a';
  ctx.fillRect(0, 0, size, size);

  // Industrial amber-black chevron strip along top edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size, 58);
  ctx.clip();
  ctx.fillStyle = '#d98a12';
  ctx.fillRect(0, 0, size, 58);
  ctx.fillStyle = '#15191d';
  for (let x = -size; x < size * 2; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x - 14, 58);
    ctx.lineTo(x - 36, 58);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Steel panel lower body
  ctx.fillStyle = '#1d252d';
  ctx.fillRect(0, 58, size, 8);
  ctx.fillStyle = '#33404b';
  ctx.fillRect(8, 76, size - 16, size - 88);
  ctx.strokeStyle = '#171d23';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 76, size - 16, size - 88);

  return finalizeTexture(c, true, maxAniso, 1, 1);
}

function createBrushedMetalTexture(maxAniso: number, baseHex: string, streakAlpha: number) {
  const size = 256;
  const rand = seededRand(4411);
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const light = rand() > 0.5;
    ctx.fillStyle = light
      ? `rgba(255,255,255,${rand() * streakAlpha})`
      : `rgba(0,0,0,${rand() * streakAlpha * 1.4})`;
    ctx.fillRect(0, y, size, 1);
  }
  return finalizeTexture(c, true, maxAniso, 1, 1);
}
