import * as THREE from "three";
import type { Art } from "./world-models";
import type { TeacherMood } from "./world-people";

type Curve = (u: number) => number;

// Lay a curved strip along the surface of the face. Its tapered ends are useful
// for eyelids, brows and lips, which would look blunt if drawn with cylinders.
function faceStrip(
  art: Art,
  face: THREE.Group,
  color: string,
  x1: number,
  x2: number,
  middle: Curve,
  halfHeight: Curve,
  depth: number,
) {
  const vertices: number[] = [];
  const surface = (x: number, y: number) => [x, y, depth - 1.25 * x * x];
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const u = i / steps;
    const v = (i + 1) / steps;
    const x = x1 + (x2 - x1) * u;
    const next = x1 + (x2 - x1) * v;
    const a = surface(x, middle(u) + halfHeight(u));
    const b = surface(x, middle(u) - halfHeight(u));
    const c = surface(next, middle(v) - halfHeight(v));
    const d = surface(next, middle(v) + halfHeight(v));
    if (x2 > x1) vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    else vertices.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  art.shape(face, geometry, color, [0, 0, 0], [1, 1, 1]);
  return geometry;
}

export function teacherExpression(art: Art, mood: TeacherMood) {
  const face = new THREE.Group();
  const pieces: THREE.BufferGeometry[] = [];
  const annoyed = mood === "annoyed";
  const pleased = mood === "pleased";
  const arch = (u: number) => Math.sin(Math.PI * u);
  for (const side of [-1, 1]) {
    const inner = side * 0.037;
    const outer = side * 0.151;
    const lid = (u: number) => {
      if (annoyed) return 0.221 + 0.023 * u + 0.002 * arch(u);
      if (pleased) return 0.228 + 0.023 * arch(u) - 0.009 * u;
      return 0.231 + 0.009 * arch(u) - 0.003 * u;
    };
    const aperture = annoyed ? 0.013 : pleased ? 0.01 : 0.021;
    pieces.push(
      faceStrip(art, face, "#443731", inner, outer, lid, (u) => (aperture + 0.006) * arch(u), 0.211),
    );
    pieces.push(
      faceStrip(
        art,
        face,
        "#eee1c3",
        inner,
        outer,
        (u) => lid(u) - 0.002,
        (u) => aperture * arch(u),
        0.213,
      ),
    );
    const gazeX = side * (annoyed ? 0.083 : 0.09);
    const gazeY = lid(0.45) - 0.001;
    art.oval(face, "#493c32", gazeX, gazeY, 0.207, 0.018, aperture * 1.06, 0.01);
    art.oval(face, "#272823", gazeX, gazeY, 0.215, 0.011, aperture * 0.83, 0.006);
    art.oval(face, "#f6ebd1", gazeX - 0.003, gazeY + aperture * 0.32, 0.222, 0.004, 0.004, 0.002);

    const brow = (u: number) => {
      if (annoyed) return 0.249 + 0.055 * u + 0.009 * arch(u);
      if (pleased) return 0.281 - 0.006 * u + 0.023 * arch(u);
      return 0.272 + 0.012 * u + 0.012 * arch(u);
    };
    const browWidth = (u: number) => (0.012 * (1 - u) + 0.013 * arch(u)) * Math.min(1, 0.40 + 15 * u);
    pieces.push(faceStrip(art, face, "#57564e", side * 0.035, side * 0.167, brow, browWidth, 0.216));
    pieces.push(
      faceStrip(
        art,
        face,
        "#b5b2a1",
        side * 0.043,
        side * 0.157,
        (u) => brow(u) + 0.009,
        (u) => 0.006 * arch(u),
        0.218,
      ),
    );

    if (annoyed) {
      art.bar(face, "#a27559", [side * 0.017, 0.279, 0.208], [side * 0.027, 0.313, 0.203], 0.005, 0.001);
    }
    if (pleased) {
      pieces.push(
        faceStrip(
          art,
          face,
          "#aa775c",
          side * 0.113,
          side * 0.173,
          (u) => 0.209 + 0.016 * u - 0.007 * arch(u),
          (u) => 0.003 * arch(u),
          0.208,
        ),
      );
    }
    // The moustache follows the corners of the mouth, leaving its shape legible.
    const whisker = art.oval(
      face,
      "#c6c4b5",
      side * 0.059,
      pleased ? 0.133 : 0.126,
      0.204,
      0.073,
      0.022,
      0.025,
    );
    whisker.rotation.z = side * (annoyed ? -0.29 : pleased ? 0.19 : -0.09);
  }

  const mouthWidth = pleased ? 0.088 : annoyed ? 0.075 : 0.064;
  const mouth = (u: number) => {
    const center = arch(u);
    if (pleased) return 0.109 - 0.039 * center;
    if (annoyed) return 0.065 + 0.035 * center;
    return 0.084 + 0.005 * center;
  };
  pieces.push(
    faceStrip(
      art,
      face,
      "#563831",
      -mouthWidth,
      mouthWidth,
      mouth,
      (u) => (pleased ? 0.02 : annoyed ? 0.008 : 0.0055) * arch(u),
      0.245,
    ),
  );
  if (pleased) {
    pieces.push(
      faceStrip(
        art,
        face,
        "#eadfc2",
        -0.07,
        0.07,
        (u) => 0.098 - 0.018 * arch(u),
        (u) => 0.0048 * arch(u),
        0.246,
      ),
    );
  }
  const expression = art.bake(face);
  expression.name = "master-expression-" + mood;
  for (const piece of pieces) piece.dispose();
  return expression;
}
