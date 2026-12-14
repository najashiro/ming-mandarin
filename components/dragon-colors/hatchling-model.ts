import * as THREE from "three";
import { DRAGON_TRAITS, type DragonVariant } from "./mural-art";
import { group, type Art } from "./world-models";
import { petTailGeometry } from "./world-pet-tail";

type Point = [number, number, number];
// x, bottom, top and half-width of a transverse section through the face.
type Section = [number, number, number, number];
const mix = (a: string, b: string, weight: number) =>
  "#" + new THREE.Color(a).lerp(new THREE.Color(b), weight).getHexString();

function faceSurface(sections: Section[]) {
  const curve = new THREE.CatmullRomCurve3(
    sections.map(([x, low, high]) => new THREE.Vector3(x, low, high)), false, "catmullrom", 0.4,
  );
  const widths = new THREE.CatmullRomCurve3(
    sections.map(([x, , , halfWidth]) => new THREE.Vector3(x, halfWidth, 0)), false, "catmullrom", 0.4,
  );
  const positions: number[] = [], faces: number[] = [];
  const sides = 32, rings = (sections.length - 1) * 3;
  for (let i = 0; i <= rings; i++) {
    const { x, y: low, z: high } = curve.getPoint(i / rings);
    const width = Math.max(0.003, widths.getPoint(i / rings).y);
    for (let j = 0; j < sides; j++) {
      const angle = j * 2 * Math.PI / sides;
      positions.push(x, (high + low + (high - low) * Math.cos(angle)) / 2, Math.sin(angle) * width);
      if (i === rings) continue;
      const p = i * sides + j, q = i * sides + (j + 1) % sides;
      faces.push(p, q, p + sides, q, q + sides, p + sides);
    }
  }
  const end = rings * sides;
  for (let j = 1; j < sides - 1; j++) faces.push(0, j + 1, j, end, end + j, end + j + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function strand(a: Art, parent: THREE.Object3D, points: Point[], base: string, tip: string,
  radiusAt: (t: number) => number) {
  const start = new THREE.Color(base), end = new THREE.Color(tip);
  const geometry = petTailGeometry({
    points, rings: Math.max(13, points.length * 4), sides: 10, capped: true, radiusAt,
    colorAt: t => start.clone().lerp(end, t * t),
  });
  a.shape(parent, geometry, "#ffffff", [0, 0, 0], [1, 1, 1]);
  return geometry;
}

// A tuft is a curved leaf of hair, thick at its root with a raised midrib.
// Its cross sections follow the sweep instead of projecting a flat fin.
function lock(a: Art, parent: THREE.Object3D, points: Point[], width: number, thickness: number,
  tint: string, light: string, outward: Point) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const positions: number[] = [], colors: number[] = [], triangles: number[] = [];
  const start = new THREE.Color(tint), end = new THREE.Color(light);
  const rings = 15, sides = 10, face = new THREE.Vector3(...outward).normalize();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, center = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    const across = new THREE.Vector3().crossVectors(tangent, face).normalize();
    const outer = new THREE.Vector3().crossVectors(across, tangent).normalize();
    const swell = 0.012 + Math.pow(Math.sin(Math.PI * (0.14 + t * 0.86)), 0.83) * (1 - t * 0.52);
    for (let j = 0; j < sides; j++) {
      const angle = 2 * Math.PI * j / sides, ridge = Math.cos(angle);
      const p = center.clone().addScaledVector(across, Math.sin(angle) * width * swell)
        .addScaledVector(outer, ridge * thickness * swell);
      positions.push(p.x, p.y, p.z);
      const color = start.clone().lerp(end, 0.13 + 0.36 * t + Math.max(0, ridge) ** 5 * 0.38);
      colors.push(color.r, color.g, color.b);
      if (i === rings) continue;
      const p0 = i * sides + j, p1 = i * sides + (j + 1) % sides;
      triangles.push(p0, p1, p0 + sides, p1, p1 + sides, p0 + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  a.shape(parent, geometry, "#ffffff", [0, 0, 0], [1, 1, 1]);
  return geometry;
}

function hatchlingEye(a: Art, parent: THREE.Object3D, side: number) {
  const eye = group(parent, 0.144, 0.16, side * 0.283);
  eye.rotation.y = side * 0.36;
  const iris = new THREE.Color("#a87938"), pupil = new THREE.Color("#211f22");
  const sclera = new THREE.Color("#fff0d1"), rim = new THREE.Color("#493634");
  const positions: number[] = [], colors: number[] = [], faces: number[] = [];
  const sides = 40;
  // Iris and pupil lie in the eye surface. The inner iris follows the gaze toward the artist.
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < sides; i++) {
      const theta = 2 * Math.PI * i / sides, c = Math.cos(theta), s = Math.sin(theta);
      const almondX = 0.151 * c;
      const almondY = 0.102 * s * (0.6 + 0.4 * Math.abs(s)) - 0.018 * c;
      const ix = 0.014 + 0.065 * c, iy = 0.004 + 0.082 * s;
      const inset = 1 - row * 0.056;
      const x = row < 3 ? almondX * inset : row < 5 ? ix : 0.018 + 0.038 * c * (row === 6 ? 0.01 : 1);
      const y = row < 3 ? almondY * inset : row < 5 ? iy : 0.006 + 0.061 * s * (row === 6 ? 0.01 : 1);
      positions.push(x, y, side * (0.01 + row * 0.003 - 0.037 * (x / 0.15) ** 2));
      const shade = row < 2 ? rim : row === 2 || row === 3 ? sclera : row === 4 ? iris : pupil;
      colors.push(shade.r, shade.g, shade.b);
      if (row === 6) continue;
      const p = row * sides + i, q = row * sides + (i + 1) % sides;
      if (side > 0) faces.push(p, q, p + sides, q, q + sides, p + sides);
      else faces.push(p + sides, q, p, p + sides, q + sides, q);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  a.shape(eye, geometry, "#ffffff", [0, 0, 0], [1, 1, 1]);
  a.oval(eye, "#fff8e5", 0.038, 0.041, side * 0.035, 0.019, 0.019, 0.005);
  a.oval(eye, "#ecd49c", -0.006, -0.042, side * 0.034, 0.008, 0.008, 0.004);
  return geometry;
}

export function hatchlingFace(a: Art, colors: string[], variant: DragonVariant) {
  const skull = new THREE.Group(), geometries: THREE.BufferGeometry[] = [];
  const mane = colors[4], face = colors[5];
  const warmSkin = mix(face, "#f0c78a", 0.21), chin = mix(face, "#eedfbd", 0.54);
  const maneShade = mix(mane, "#483342", 0.23), sheen = mix(mane, "#edc984", 0.39);
  // One continuous cranium: domed cheek, sloping nasal bridge and upswept muzzle.
  const upper = faceSurface([
    [-0.35, 0.06, 0.13, 0.04], [-0.26, -0.13, 0.29, 0.23], [-0.09, -0.22, 0.36, 0.30],
    [0.11, -0.22, 0.34, 0.305], [0.28, -0.155, 0.25, 0.25], [0.40, -0.084, 0.14, 0.166],
    [0.51, -0.064, 0.125, 0.163], [0.59, -0.047, 0.157, 0.179], [0.66, -0.014, 0.163, 0.142],
    [0.705, 0.055, 0.12, 0.058], [0.712, 0.086, 0.095, 0.006],
  ]);
  a.shape(skull, upper, face, [0, 0, 0], [1, 1, 1]);
  const jaw = faceSurface([
    [0.10, -0.18, -0.045, 0.13], [0.25, -0.191, -0.037, 0.217], [0.40, -0.151, -0.04, 0.164],
    [0.52, -0.12, -0.026, 0.149], [0.61, -0.078, 0.012, 0.134], [0.662, -0.025, 0.044, 0.077],
    [0.68, 0.013, 0.021, 0.006],
  ]);
  a.shape(skull, jaw, chin, [0, 0, 0], [1, 1, 1]);
  geometries.push(upper, jaw);
  for (const s of [-1, 1]) {
    geometries.push(hatchlingEye(a, skull, s));
    const side: Point = [0, 0.23, s];
    geometries.push(lock(a, skull, [[0.101, -0.034, s * 0.282], [0.071, -0.046, s * 0.282],
      [0.043, -0.044, s * 0.284], [0.013, -0.023, s * 0.290]], 0.018, 0.006,
      DRAGON_TRAITS.scaleShadow, DRAGON_TRAITS.scaleEdge, side));
    // Swept eyebrows and three separate cheek locks describe the lion's mane.
    geometries.push(lock(a, skull, [[0.316, 0.244, s * 0.199], [0.23, 0.301, s * 0.237],
      [0.11, 0.299, s * 0.253], [0.008, 0.273, s * 0.276], [-0.10, 0.302, s * 0.294]],
      0.041, 0.030, maneShade, sheen, side));
    const reach = variant === "cloud" ? 0.075 : variant === "river" ? 0.04 : 0;
    const tufts: Point[][] = [
      [[-0.09, 0.195, s * 0.254], [-0.245, 0.19, s * 0.294], [-0.395, 0.23, s * 0.317], [-0.49, 0.305, s * 0.305]],
      [[-0.09, 0.072, s * 0.277], [-0.267, 0.056, s * 0.319], [-0.437, 0.073, s * 0.338], [-0.54 - reach, 0.123, s * 0.319]],
      [[-0.058, -0.05, s * 0.27], [-0.205, -0.102, s * 0.315], [-0.361, -0.108, s * 0.322], [-0.49, -0.057, s * 0.30]],
      [[-0.09, -0.122, s * 0.22], [-0.21, -0.197, s * 0.283], [-0.345, -0.235, s * 0.276], [-0.421, -0.20, s * 0.258]],
    ];
    for (const [j, points] of tufts.entries()) {
      geometries.push(lock(a, skull, points, j === 1 ? 0.135 : 0.107, 0.072, j % 2 ? mane : maneShade, sheen, side));
    }
    // Small leaf-shaped ear lies just above the mane between the horn and sideburns.
    geometries.push(lock(a, skull, [[-0.16, 0.24, s * 0.15], [-0.237, 0.297, s * 0.24],
      [-0.298, 0.35, s * 0.32], [-0.365, 0.373, s * 0.38]], 0.09, 0.044, face, warmSkin, side));
    geometries.push(strand(a, skull, [[-0.093, 0.281, s * 0.159], [-0.148, 0.403, s * 0.185],
      [-0.229, 0.503, s * 0.228], [-0.295, 0.594, s * 0.25], [-0.299, 0.649, s * 0.246]],
      "#b8874e", "#edd19a", t => 0.006 + 0.073 * (1 - t) ** 0.73));
    geometries.push(strand(a, skull, [[-0.214, 0.479, s * 0.218], [-0.16, 0.527, s * 0.238],
      [-0.139, 0.583, s * 0.245]], "#c99f68", "#eed4a1", t => 0.004 + 0.039 * (1 - t)));
    // Small slanted nostril in the upper plane of the nose. The lifted lip carries a fine smile.
    const nostril = a.oval(skull, "#433738", 0.611, 0.124, s * 0.127, 0.043, 0.011, 0.021);
    nostril.rotation.set(s * 0.33, s * 0.16, 0.12);
    geometries.push(strand(a, skull, [[0.284, -0.093, s * 0.205], [0.36, -0.105, s * 0.151],
      [0.472, -0.082, s * 0.123], [0.584, -0.046, s * 0.128], [0.642, -0.013, s * 0.116]],
      "#644a3e", "#79594c", t => 0.002 + 0.007 * Math.sin(Math.PI * t)));
    // Broad sinuous whiskers grow from the muzzle and sweep outside the cheek in silhouette.
    const whisker: Point[] = s > 0
      ? [[0.54, 0.037, 0.148], [0.65, 0.026, 0.259], [0.711, -0.043, 0.381],
        [0.65, -0.151, 0.461], [0.47, -0.191, 0.536], [0.258, -0.153, 0.581], [0.108, -0.061, 0.593]]
      : [[0.54, 0.037, -0.148], [0.669, 0.028, -0.235], [0.793, -0.043, -0.35],
        [0.915, -0.064, -0.41], [1.023, -0.005, -0.451], [1.035, 0.077, -0.459], [0.983, 0.117, -0.47]];
    geometries.push(strand(a, skull, whisker, "#b4874e", "#f2d397", t => 0.0035 + 0.016 * (1 - t)));
    geometries.push(lock(a, skull, [[0.045, -0.13, s * 0.133], [0.013, -0.237, s * 0.151],
      [-0.102, -0.311, s * 0.168], [-0.185, -0.285, s * 0.167]], 0.063, 0.036, maneShade, sheen, side));
  }
  const baked = a.bake(skull);
  geometries.forEach(g => g.dispose());
  return baked;
}

export function hatchlingTailPlume(a: Art, pigment: string) {
  const tuft = new THREE.Group();
  const light = mix(pigment, "#e6be76", 0.35);
  const center = lock(a, tuft, [[0.029, 0, 0], [-0.07, 0.021, 0], [-0.174, -0.014, 0.01],
    [-0.244, -0.085, 0.015]], 0.061, 0.025, pigment, light, [0, 0, 1]);
  const upper = lock(a, tuft, [[0.01, 0.002, -0.015], [-0.061, 0.072, -0.02],
    [-0.159, 0.093, -0.011], [-0.211, 0.073, -0.008]], 0.046, 0.022, pigment, light, [0, 0, 1]);
  const lower = lock(a, tuft, [[0.017, 0.01, 0.005], [-0.048, -0.039, 0.016],
    [-0.095, -0.097, 0.025], [-0.152, -0.113, 0.013]], 0.041, 0.02, pigment, light, [0, 0, 1]);
  const baked = a.bake(tuft);
  for (const geometry of [center, upper, lower]) geometry.dispose();
  return baked;
}

export function hatchlingLeg(a: Art, height: number, front: boolean, side: number) {
  const root = new THREE.Group(), flesh = new THREE.Group(), tips: THREE.BufferGeometry[] = [];
  const green = DRAGON_TRAITS.legs;
  const label = (front ? "front" : "hind") + "-" + (side > 0 ? "near" : "far");
  root.name = "dragon-leg-" + label;
  const hip: Point = [0, 0.02, side * (front ? 0.098 : 0.13)];
  const planted = !front || side === 1;
  const wrist: Point = front
    ? [side === 1 ? 0.23 : 0.125, planted ? -height + 0.093 : -height * 0.46, side * 0.282]
    : [-0.147 - (side === 1 ? 0.07 : 0), -height + 0.094, side * 0.315];
  const path: Point[] = front
    ? [hip, [0.008, -0.10, side * 0.171], [-0.045, wrist[1] * 0.52, side * 0.218],
      [wrist[0] * 0.58, wrist[1] * 0.86, side * 0.261], wrist]
    : [hip, [0.092, -height * 0.27, side * 0.222], [0.082, -height * 0.52, side * 0.267],
      [-0.125, -height * 0.70, side * 0.306], wrist];
  tips.push(strand(a, flesh, path, green, green, t =>
    front ? 0.052 + 0.05 * (1 - t) : 0.066 + 0.117 * (1 - t) ** 1.15 + 0.03 * Math.sin(t * Math.PI * 1.5) ** 2));
  root.add(a.bake(flesh));
  const paw = group(root, ...wrist), toes = new THREE.Group();
  paw.name = "dragon-paw-" + label;
  if (!planted) paw.rotation.z = -0.57;
  a.oval(toes, green, 0.045, -0.025, 0, front ? 0.077 : 0.132, front ? 0.048 : 0.068, front ? 0.069 : 0.11);
  for (const toe of [-1, 0, 1]) {
    const spread = toe * (front ? 0.048 : 0.076);
    const length = front ? 0.147 : 0.205;
    tips.push(strand(a, toes, [[0.055, -0.026, spread * 0.56], [0.097, -0.033, spread],
      [length, -0.048, spread * 1.22]], green, green, t => (front ? 0.03 : 0.044) * (1 - 0.43 * t)));
    tips.push(strand(a, toes, [[length - 0.01, -0.046, spread * 1.22],
      [length + 0.018, -0.044, spread * 1.27], [length + 0.046, -0.069, spread * 1.32]],
      DRAGON_TRAITS.claws, "#d6b77a", t => 0.003 + 0.021 * (1 - t)));
  }
  paw.add(a.bake(toes));
  tips.forEach(g => g.dispose());
  return root;
}
