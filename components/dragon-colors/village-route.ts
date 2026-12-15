type Point = { x: number; z: number };
type Obstacle = Point & { w: number; d: number };
type ClearPath = (from: Point, to: Point) => boolean;
export const villageBounds = { left: -14, right: 14, front: 5.25, back: -9.1 };

export function clearVillageSegment(from: Point, to: Point, obstacles: Obstacle[], residents: Point[]) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const halfX = Math.abs(dx) / 2, halfZ = Math.abs(dz) / 2;
  const middleX = from.x + dx / 2, middleZ = from.z + dz / 2;
  for (const obstacle of obstacles) {
    // Leave a numerical tolerance when a route runs flush with a padded wall.
    const padding = 0.23 - 1e-8;
    const width = obstacle.w / 2 + padding, depth = obstacle.d / 2 + padding;
    const x = middleX - obstacle.x, z = middleZ - obstacle.z;
    // A building and a segment can separate on X, Z, or the segment normal.
    if (Math.abs(x) < width + halfX && Math.abs(z) < depth + halfZ &&
        Math.abs(x * dz - z * dx) <= width * Math.abs(dz) + depth * Math.abs(dx)) return false;
  }
  const lengthSquared = dx * dx + dz * dz;
  for (const person of residents) {
    const x = person.x - from.x, z = person.z - from.z;
    const nearest = lengthSquared ? Math.max(0, Math.min(1, (x * dx + z * dz) / lengthSquared)) : 0;
    if ((x - nearest * dx) ** 2 + (z - nearest * dz) ** 2 < 0.49 ** 2) return false;
  }
  return true;
}

export function villageRoute(start: Point, goal: Point, clear: ClearPath): Point[] {
  if (!clear(goal, goal)) return [];
  if (clear(start, goal)) return [goal];

  // Search outwards from the actual player position so they can leave a narrow alley.
  const cell = 0.4;
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  type Node = Point & { col: number; row: number; parent?: Node };
  const queue: Node[] = [{ x: start.x, z: start.z, col: 0, row: 0 }];
  const visited = new Set(['0,0']);
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i];
    if (Math.hypot(node.x - goal.x, node.z - goal.z) <= cell && clear(node, goal)) {
      // Keep just the corners the player needs to turn around.
      const reverse = [goal];
      for (let waypoint = node; waypoint.parent; waypoint = waypoint.parent) {
        if (!clear(waypoint.parent, reverse[reverse.length - 1])) {
          reverse.push({ x: waypoint.x, z: waypoint.z });
        }
      }
      return reverse.reverse();
    }
    for (const [dc, dr] of directions) {
      const col = node.col + dc, row = node.row + dr;
      const key = `${col},${row}`;
      if (visited.has(key)) continue;
      const x = start.x + col * cell, z = start.z + row * cell;
      if (x < villageBounds.left || x > villageBounds.right || z < villageBounds.back || z > villageBounds.front) continue;
      if (!clear(node, { x, z })) continue;
      visited.add(key);
      queue.push({ x, z, col, row, parent: node });
    }
  }
  return [];
}
