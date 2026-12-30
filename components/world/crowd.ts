import { move, walkable, type Point } from './path';
import { neighbours, residents } from './places';
export const fixedPeople: Point[] = neighbours.map((key) => ({ x: residents[key][0], z: residents[key][1] }));
/** Move the active body out of an occupied footprint, sliding along people and walls. */
export function separate(body: Point, other: Point, radius: number, bias = 1) {
  const dx = body.x - other.x,
    dz = body.z - other.z;
  if (Math.abs(dx) > radius || Math.abs(dz) > radius) return;
  const dist = Math.hypot(dx, dz);
  if (dist >= radius) return;
  const angle = dist < 0.001 ? (bias * Math.PI) / 2 : Math.atan2(dx, dz);
  for (const offset of [0, 0.32, -0.32, 0.67, -0.67, 1, -1, 1.45, -1.45, Math.PI]) {
    const x = other.x + Math.sin(angle + offset * bias) * radius,
      z = other.z + Math.cos(angle + offset * bias) * radius;
    if (walkable(x, z)) {
      body.x = x;
      body.z = z;
      return;
    }
  }
}
export function moveAmongPeople(body: Point, dx: number, dz: number, others: readonly Point[]) {
  const startX = body.x,
    startZ = body.z;
  move(body, dx, dz);
  for (const person of fixedPeople) separate(body, person, 0.79);
  for (const person of others) separate(body, person, 0.72);
  return Math.hypot(body.x - startX, body.z - startZ);
}
export function trail(p: Point, sin: number, cos: number, distance: number) {
  let safe = 0;
  for (let n = 0.1; n <= distance; n += 0.1) {
    const x = p.x + sin * n,
      z = p.z + cos * n;
    if (
      !walkable(x, z) ||
      !walkable(x + 0.12 * cos, z - 0.12 * sin) ||
      !walkable(x - 0.12 * cos, z + 0.12 * sin)
    )
      break;
    safe = n;
  }
  return safe;
}

/** Frame nearby companions from a clear angle without moving anyone in the room. */
export function photoFrame(player: Point, others: readonly Point[], angle: number, aspect: number) {
  const near = others.filter(
    (person) =>
      Math.hypot(person.x - player.x, person.z - player.z) <= 4 &&
      [0.25, 0.5, 0.75].every((f) =>
        walkable(player.x + (person.x - player.x) * f, player.z + (person.z - player.z) * f),
      ),
  );
  const group = [player, ...near];
  const center = { x: 0, z: 0 };
  for (const p of group) {
    center.x += p.x / group.length;
    center.z += p.z / group.length;
  }
  if (!walkable(center.x, center.z)) Object.assign(center, player);
  let best = -Infinity,
    yaw = angle,
    distance = 0,
    fov = 0;
  for (const offset of [0, 0.64, -0.64, 1.28, -1.28, 1.91, -1.91, 2.52, -2.52, Math.PI]) {
    const a = angle + Math.PI + offset;
    const sin = Math.sin(a),
      cos = Math.cos(a);
    const d = trail(center, sin, cos, (aspect < 1 ? 4.6 : 3.4) + (near.length ? 1.8 : 0));
    if (d < 0.7) continue;
    const sides = group.map((p) => (p.x - center.x) * cos - (p.z - center.z) * sin);
    const depths = group.map((p) => d - (p.x - center.x) * sin - (p.z - center.z) * cos);
    if (depths[0] < 0.68) continue;
    let overlap = 0,
      aperture = 0;
    for (let i = 0; i < group.length; i++) {
      const depth = Math.max(0.1, depths[i]);
      aperture = Math.max(aperture, 1.54 / depth, (Math.abs(sides[i]) + 0.77) / (depth * aspect));
      for (let j = 0; j < i; j++) {
        if (Math.abs(sides[i] / depth - sides[j] / Math.max(0.1, depths[j])) < 0.65 / depth) overlap++;
      }
    }
    const lens = (2 * Math.atan(aperture) * 180) / Math.PI;
    const score = d * 0.45 - Math.abs(offset) * 0.28 - overlap * 3 - lens * 0.027 - Math.max(0, lens - 95);
    if (score > best) {
      best = score;
      yaw = a;
      distance = d;
      fov = Math.min(99, Math.max(near.length ? 42 : aspect < 1 ? 61 : 47, lens));
    }
  }
  if (!distance) return null;
  return { center, fov, x: center.x + Math.sin(yaw) * distance, z: center.z + Math.cos(yaw) * distance };
}
