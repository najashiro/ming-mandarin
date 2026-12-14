import * as THREE from "three";

type TailProfile = {
  points: [number, number, number][];
  rings: number;
  sides: number;
  radiusAt: (t: number) => number;
  colorAt: (t: number) => THREE.Color;
  capped?: boolean;
  diagonal?: "forward" | "backward";
};

// Sweep circular sections along the curve, keeping each animal's taper and coat.
export function petTailGeometry({ points, rings, sides, radiusAt, colorAt, capped = false, diagonal = "backward" }: TailProfile) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(rings, false);
  const positions: number[] = [], colors: number[] = [], faces: number[] = [];
  const point = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, center = curve.getPointAt(t);
    const radius = radiusAt(t), color = colorAt(t);
    for (let j = 0; j < sides; j++) {
      const angle = j * 2 * Math.PI / sides;
      point.copy(center).addScaledVector(frames.normals[i], Math.cos(angle) * radius)
        .addScaledVector(frames.binormals[i], Math.sin(angle) * radius);
      positions.push(point.x, point.y, point.z);
      colors.push(color.r, color.g, color.b);
      if (i < rings) {
        const near = i * sides + j, next = i * sides + (j + 1) % sides;
        // Preserve the original diagonals, which also determine vertex normals.
        if (diagonal === "forward")
          faces.push(near, next, next + sides, near, next + sides, near + sides);
        else
          faces.push(near, next, near + sides, next, next + sides, near + sides);
      }
    }
  }
  if (capped) {
    for (let j = 1; j < sides - 1; j++) {
      const end = rings * sides;
      faces.push(0, j + 1, j, end, end + j, end + j + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(faces);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
