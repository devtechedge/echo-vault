import { AABB, Vec3 } from './types';

export interface RayHit {
  t: number;
  point: Vec3;
  normal: Vec3;
  collider: AABB;
}

export interface MoveResult {
  x: number;
  y: number;
  z: number;
  vy: number;
  grounded: boolean;
  hitWall: boolean;
}

export function rayIntersectsAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: AABB,
  maxDist: number
): { t: number; nx: number; ny: number; nz: number } | null {
  let tmin = -Infinity;
  let tmax = maxDist;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = sign;
      ny = 0;
      nz = 0;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (oy < box.minY || oy > box.maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0;
      ny = sign;
      nz = 0;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0;
      ny = 0;
      nz = sign;
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin < 0 || tmin > maxDist) return null;
  return { t: tmin, nx, ny, nz };
}

export function raycastWorld(
  origin: Vec3,
  dir: Vec3,
  colliders: AABB[],
  maxDist: number,
  losOnly = false
): RayHit | null {
  let closestT = maxDist;
  let bestHit: RayHit | null = null;

  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (!box.solid) continue;
    if (losOnly && box.blocksLos === false) continue;

    const hit = rayIntersectsAABB(
      origin.x,
      origin.y,
      origin.z,
      dir.x,
      dir.y,
      dir.z,
      box,
      closestT
    );
    if (hit && hit.t < closestT) {
      closestT = hit.t;
      bestHit = {
        t: hit.t,
        point: {
          x: origin.x + dir.x * hit.t,
          y: origin.y + dir.y * hit.t,
          z: origin.z + dir.z * hit.t,
        },
        normal: { x: hit.nx, y: hit.ny, z: hit.nz },
        collider: box,
      };
    }
  }
  return bestHit;
}

export function hasLineOfSight(
  from: Vec3,
  to: Vec3,
  colliders: AABB[]
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.05) return true;
  const inv = 1 / dist;
  const hit = raycastWorld(
    from,
    { x: dx * inv, y: dy * inv, z: dz * inv },
    colliders,
    dist - 0.12,
    true
  );
  return hit === null;
}

export function rayIntersectsSphere(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  maxDist: number
): number | null {
  const lx = cx - ox;
  const ly = cy - oy;
  const lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return null;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  const r2 = radius * radius;
  if (d2 > r2) return null;
  const thc = Math.sqrt(r2 - d2);
  const t0 = tca - thc;
  const t = t0 >= 0 ? t0 : tca + thc;
  if (t < 0 || t > maxDist) return null;
  return t;
}

export function rayIntersectsCylinder(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  cx: number,
  baseY: number,
  cz: number,
  radius: number,
  height: number,
  maxDist: number
): number | null {
  const rx = ox - cx;
  const rz = oz - cz;
  const a = dx * dx + dz * dz;
  const b = 2 * (rx * dx + rz * dz);
  const c = rx * rx + rz * rz - radius * radius;

  if (a < 1e-8) {
    if (c <= 0 && oy >= baseY && oy <= baseY + height) return 0;
    return null;
  }

  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtDisc = Math.sqrt(disc);
  const t0 = (-b - sqrtDisc) / (2 * a);
  const t1 = (-b + sqrtDisc) / (2 * a);

  const checkT = (t: number) => {
    if (t < 0 || t > maxDist) return false;
    const y = oy + dy * t;
    return y >= baseY && y <= baseY + height;
  };

  if (checkT(t0)) return t0;
  if (checkT(t1)) return t1;
  return null;
}

export function resolveHorizontalCircleVsAABB(
  x: number,
  z: number,
  y: number,
  radius: number,
  height: number,
  box: AABB,
  stepHeight: number
): { x: number; z: number; hit: boolean; stepped: boolean } {
  if (!box.solid) return { x, z, hit: false, stepped: false };
  // Vertical overlap check
  if (y + height <= box.minY + 0.02 || y >= box.maxY - 0.02) {
    return { x, z, hit: false, stepped: false };
  }

  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, hit: false, stepped: false };
  }

  // Allow stepping onto low ledges smoothly
  const climb = box.maxY - y;
  if (climb > 0 && climb <= stepHeight) {
    return { x, z, hit: false, stepped: true };
  }

  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      z: z + (dz / dist) * push,
      hit: true,
      stepped: false,
    };
  }

  // Center inside box: push out along minimum penetration axis
  const left = Math.abs(x - box.minX);
  const right = Math.abs(box.maxX - x);
  const front = Math.abs(z - box.minZ);
  const back = Math.abs(box.maxZ - z);
  const minPen = Math.min(left, right, front, back);
  if (minPen === left) return { x: box.minX - radius, z, hit: true, stepped: false };
  if (minPen === right) return { x: box.maxX + radius, z, hit: true, stepped: false };
  if (minPen === front) return { x, z: box.minZ - radius, hit: true, stepped: false };
  return { x, z: box.maxZ + radius, hit: true, stepped: false };
}

export function getGroundHeightAt(
  x: number,
  z: number,
  currentY: number,
  radius: number,
  colliders: AABB[],
  stepHeight: number
): number {
  let highest = 0;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (!b.solid) continue;
    if (
      x + radius * 0.72 > b.minX &&
      x - radius * 0.72 < b.maxX &&
      z + radius * 0.72 > b.minZ &&
      z - radius * 0.72 < b.maxZ
    ) {
      if (b.maxY <= currentY + stepHeight + 0.05 && b.maxY > highest) {
        highest = b.maxY;
      }
    }
  }
  return highest;
}

export function moveActorWithCollisions(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  radius: number,
  height: number,
  dt: number,
  gravity: number,
  stepHeight: number,
  colliders: AABB[]
): MoveResult {
  let nx = x + vx * dt;
  let nz = z + vz * dt;
  let hitWall = false;

  // Two relaxation passes prevent corner snagging
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const res = resolveHorizontalCircleVsAABB(nx, nz, y, radius, height, colliders[i], stepHeight);
      if (res.hit) {
        nx = res.x;
        nz = res.z;
        hitWall = true;
      }
    }
  }

  let nextVy = vy - gravity * dt;
  let ny = y + nextVy * dt;
  let grounded = false;

  // Ceiling collision when rising
  if (nextVy > 0) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (!b.solid) continue;
      if (
        nx + radius * 0.65 > b.minX &&
        nx - radius * 0.65 < b.maxX &&
        nz + radius * 0.65 > b.minZ &&
        nz - radius * 0.65 < b.maxZ
      ) {
        if (y + height <= b.minY + 0.1 && ny + height > b.minY) {
          ny = b.minY - height;
          nextVy = 0;
        }
      }
    }
  }

  const floorY = getGroundHeightAt(nx, nz, y, radius, colliders, stepHeight);
  if (ny <= floorY && nextVy <= 0.1) {
    ny = floorY;
    nextVy = 0;
    grounded = true;
  } else if (Math.abs(ny - floorY) < 0.04 && nextVy <= 0) {
    ny = floorY;
    nextVy = 0;
    grounded = true;
  }

  return { x: nx, y: ny, z: nz, vy: nextVy, grounded, hitWall };
}

export function findVaultTarget(
  px: number,
  py: number,
  pz: number,
  forwardX: number,
  forwardZ: number,
  colliders: AABB[]
): { targetX: number; targetY: number; targetZ: number; obstacle: AABB } | null {
  const probeDist = 1.65;
  let best: { targetX: number; targetY: number; targetZ: number; obstacle: AABB; dist: number } | null = null;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (!b.solid || !b.vaultable) continue;
    const h = b.maxY - py;
    if (h < 0.45 || h > 1.48) continue;

    // Check closest point on obstacle XZ
    const cx = Math.max(b.minX, Math.min(px, b.maxX));
    const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
    const dx = cx - px;
    const dz = cz - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > probeDist || dist < 0.05) continue;

    const dot = (dx / dist) * forwardX + (dz / dist) * forwardZ;
    if (dot < 0.42) continue;

    // Land past the obstacle
    const depth = Math.abs(forwardX) > Math.abs(forwardZ) ? b.maxX - b.minX : b.maxZ - b.minZ;
    const landDist = Math.min(3.1, dist + depth + 0.85);
    const tx = px + forwardX * landDist;
    const tz = pz + forwardZ * landDist;

    if (!best || dist < best.dist) {
      best = { targetX: tx, targetY: Math.max(py, b.minY), targetZ: tz, obstacle: b, dist };
    }
  }
  if (!best) return null;
  return {
    targetX: best.targetX,
    targetY: best.targetY,
    targetZ: best.targetZ,
    obstacle: best.obstacle,
  };
}

export function canStandUpAt(
  px: number,
  py: number,
  pz: number,
  radius: number,
  standHeight: number,
  colliders: AABB[]
): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (!b.solid) continue;
    if (
      px + radius * 0.65 > b.minX &&
      px - radius * 0.65 < b.maxX &&
      pz + radius * 0.65 > b.minZ &&
      pz - radius * 0.65 < b.maxZ
    ) {
      if (b.minY > py + 0.2 && b.minY < py + standHeight) {
        return false;
      }
    }
  }
  return true;
}
