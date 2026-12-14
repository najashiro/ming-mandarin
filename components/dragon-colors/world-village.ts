import * as THREE from "three";
import { type Art, group, house, lantern, palette, roof } from "./world-models";

import { loadingPorch, potterySpot } from "./world-artisans";
import { practiceSpot, writingSpot } from "./world-neighbors";

export const muralX = -4.5,
  marketX = 5.8;
export const teacherLocation = new THREE.Vector3(muralX - 3.31, 0, 0.53);
export const vendorLocation = new THREE.Vector3(marketX + 0.79, 0.04, -1.97);
export const spawn = { x: muralX, z: 1.8 };
const catPerch = { x: -1.63, z: 0.51, width: 1.1, depth: 0.85, height: 0.59 };
export const catLocation = new THREE.Vector3(catPerch.x, catPerch.height, catPerch.z);
export const dogLocation = new THREE.Vector3(4.35, 0, 3.55);
const wallZ = -0.93;
export const muralPosition = new THREE.Vector3(muralX, 2.05, wallZ + 0.29);
export const obstacles = [
  { x: muralX, z: -2.84, w: 7.25, d: 4.0 },
  { x: marketX, z: -2.5, w: 4.7, d: 2.6 },
  { x: -12.0, z: -4.2, w: 4.6, d: 4.35 },
  { x: 12.4, z: -3.5, w: 4.5, d: 4.1 },
  { x: teacherLocation.x, z: teacherLocation.z + 0.1, w: 0.8, d: 0.96 },
  { ...practiceSpot, w: 1.26, d: 0.65 },
  { x: writingSpot.x - 0.14, z: writingSpot.z + 0.25, w: 1.68, d: 1.63 },
  { x: catPerch.x, z: catPerch.z, w: catPerch.width, d: catPerch.depth },
  { x: dogLocation.x, z: dogLocation.z, w: 1.13, d: 0.86 },
  { x: -1.64, z: -6.25, w: 1.2, d: 1.2 },
  { x: loadingPorch.x, z: loadingPorch.z, w: loadingPorch.width, d: loadingPorch.depth },
  { x: potterySpot.x - 0.11, z: potterySpot.z + 0.47, w: 1.06, d: 1.42 },
  { x: potterySpot.x - 1.05, z: potterySpot.z - 0.64, w: 1.47, d: 0.74 },
  { x: potterySpot.x + 0.91, z: potterySpot.z - 0.14, w: 0.71, d: 0.71 },
];
function randomSource(initial: number) {
  let seed = initial;
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function pine(a: Art, parent: THREE.Object3D, x: number, y: number, z: number, size: number, seed: number) {
  const g = group(parent, x, y, z);
  g.scale.setScalar(size);
  const rnd = randomSource(seed);
  const color = ["#35594f", "#456959", "#557965", "#68856e"];
  a.bar(g, "#624c3b", [0, 0, 0], [0.16, 1.15, 0], 0.15, 0.113);
  a.bar(g, "#624c3b", [0.16, 1.1, 0], [-0.12, 2.08, 0.04], 0.12, 0.064);
  for (let j = 0; j < 7; j++) {
    const angle = j * 2.36 + 0.25,
      dist = 0.57 + 0.38 * rnd(),
      height = 1.1 + j * 0.168;
    const px = Math.cos(angle) * dist,
      pz = Math.sin(angle) * dist;
    a.bar(g, "#6a5741", [0.03, height - 0.39, 0.015], [px, height, pz], 0.066, 0.026);
    a.oval(
      g,
      color[j % 4],
      px,
      height + 0.13,
      pz,
      0.52 + rnd() * 0.23,
      0.18 + rnd() * 0.09,
      0.45 + rnd() * 0.21,
    );
  }
  a.oval(g, color[2], -0.15, 2.32, 0.08, 0.61, 0.25, 0.47);
}
function plum(a: Art, parent: THREE.Object3D, x: number, z: number, scale: number, seed: number) {
  const g = group(parent, x, 0, z);
  g.scale.setScalar(scale);
  const rnd = randomSource(seed);
  const bark = "#635047";
  a.bar(g, bark, [0, 0, 0], [-0.12, 0.98, 0.03], 0.14, 0.1);
  a.bar(g, bark, [-0.12, 0.96, 0.03], [0.16, 1.69, 0.03], 0.11, 0.07);
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.39,
      dist = 0.66 + 0.32 * rnd();
    const px = Math.cos(angle) * dist,
      pz = Math.sin(angle) * dist,
      py = 1.6 + i * 0.155;
    a.bar(g, bark, [0.12, 1.37, 0.04], [px * 0.48, py - 0.16, pz * 0.49], 0.067, 0.044);
    a.bar(g, bark, [px * 0.48, py - 0.16, pz * 0.49], [px, py + 0.16, pz], 0.047, 0.015);
    for (let j = 0; j < 8; j++) {
      const t = rnd() * 6.29,
        r = 0.35 * rnd();
      a.oval(
        g,
        ["#bc7a70", "#d5a295", "#c88b81", "#e0b7a3"][j % 4],
        px + Math.cos(t) * r,
        py + 0.2 + rnd() * 0.2,
        pz + Math.sin(t) * r,
        0.13 + rnd() * 0.12,
        0.1,
        0.15 + rnd() * 0.07,
      );
    }
  }
}
function market(a: Art, base: THREE.Object3D) {
  const g = group(base, marketX, 0, -2.4),
    posts = 2.08;
  for (const x of [-posts, posts])
    for (const z of [-0.98, 0.98]) {
      a.box(g, "#81745b", x, 0.15, z, 0.28, 0.3, 0.28);
      a.box(g, palette.beam, x, 1.47, z, 0.17, 2.86, 0.17);
    }
  roof(a, g, 2.8, 5.3, 3.16, 0.86);
  a.box(g, "#764b35", 0, 0.85, 0.96, 4.24, 0.2, 0.85);
  a.box(g, "#ad784f", 0, 0.41, 1.02, 4.05, 0.72, 0.55);
  for (const i of [-1.5, -0.5, 0.5, 1.5]) a.box(g, "#805437", i, 0.41, 1.31, 0.08, 0.75, 0.06);
  a.box(g, "#283f42", 0, 2.56, 1.14, 4, 0.12, 0.12);
  // Indigo shop curtain behind the merchant separates her silhouette from the houses.
  a.box(g, "#4a5e58", 0, 1.54, -0.84, 3.91, 1.78, 0.05);
  for (const side of [-1, 1]) {
    a.box(g, "#756d50", side * 1.79, 1.54, -0.8, 0.072, 1.74, 0.025);
  }
  const pigments = ["#bb493c", "#236d59", "#e2d5ab", "#303e43", "#cc9d48", "#67899d"];
  for (let i = 0; i < 6; i++) {
    const px = (i - 2.5) * 0.62;
    a.cone(g, "#7c5744", px, 1.03, 1.05, 0.22, 0.155, 0.2);
    a.cone(g, "#c49f71", px, 1.145, 1.05, 0.22, 0.22, 0.035);
    a.oval(g, pigments[i], px, 1.173, 1.05, 0.192, 0.076, 0.192);
    a.box(g, i % 2 ? "#d0ae70" : "#aa553f", px, 2.47, 1.26, 0.6, 0.2, 0.045);
  }
  for (const s of [-1, 1]) lantern(a, g, s * 2.03, 2.19, 1.32, 0.3);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 0.5 - 1.15,
      z = -0.48 + Math.floor(i / 2) * 0.52;
    a.cone(g, "#a6785c", x, 0.4, z, 0.215, 0.27, 0.58);
    a.cone(g, "#8e6950", x, 0.72, z, 0.17, 0.22, 0.12);
  }
}
function muralHouse(a: Art, base: THREE.Object3D) {
  const g = group(base, muralX, 0, wallZ - 1.93);
  a.box(g, "#ab9f86", 0, 0.19, 0, 7.05, 0.38, 3.92);
  a.box(g, "#d4c6a5", 0, 2.14, 0, 6.94, 3.9, 3.76);
  for (const s of [-1, 1]) {
    a.box(g, "#974b3a", s * 3.42, 2.08, 1.94, 0.28, 3.92, 0.29);
    a.box(g, "#d1ac72", s * 3.42, 0.26, 1.94, 0.38, 0.37, 0.38);
    a.box(g, palette.beam, s * 3.36, 3.84, 2.0, 0.54, 0.24, 0.4);
  }
  a.box(g, palette.beam, 0, 4.12, 1.93, 7.2, 0.24, 0.31);
  roof(a, g, 4.11, 7.95, 4.88, 1.1);
  for (const s of [-1, 1]) lantern(a, g, s * 3.57, 3.45, 2.28, 0.35);
  a.box(g, "#bfb39a", 0, 0.125, 2.1, 7.35, 0.25, 0.75);
  a.box(g, "#a69984", 0, 0.07, 2.57, 7.65, 0.14, 0.32);
  const chair = group(base, teacherLocation.x, 0, teacherLocation.z);
  chair.rotation.y = 0.2;
  a.box(chair, "#78583b", 0, 0.44, 0, 0.73, 0.11, 0.65);
  for (const dx of [-0.27, 0.27])
    for (const dz of [-0.24, 0.24]) {
      a.box(chair, palette.beam, dx, 0.22, dz, 0.086, 0.44, 0.086);
    }
  // Water pot and brushes within reach of the master's left hand.
  a.cone(chair, "#637863", -0.56, 0.19, 0.05, 0.14, 0.19, 0.34);
  a.bar(chair, "#8c6940", [-0.59, 0.25, 0.05], [-0.66, 0.71, 0.03], 0.021);
  a.bar(chair, "#8c6940", [-0.54, 0.25, 0.05], [-0.48, 0.65, 0.06], 0.023);
}
function courtyard(a: Art, base: THREE.Object3D) {
  const rnd = randomSource(2026);
  a.box(base, "#a99e86", 0, -0.23, 0, 180, 0.36, 140);
  const paving = ["#c8c1ae", "#c2bcac", "#b5b1a3", "#c9c3b0", "#bdbbaa"];
  for (let j = 0; j < 33; j++)
    for (let i = -11; i <= 11; i++) {
      const x = i * 1.4 + (j % 2) * 0.7,
        z = j * 0.86 - 10.5;
      a.box(base, paving[Math.floor(rnd() * paving.length)], x, -0.029, z, 1.381, 0.051, 0.842);
    }
  for (let i = -10; i <= 10; i++)
    for (const z of [0.21, 4.46]) {
      a.box(base, "#948c74", i * 1.51, 0.004, z, 1.49, 0.016, 0.085);
      a.box(base, "#d2c4a7", i * 1.51, 0.007, z + 0.095, 1.49, 0.015, 0.045);
    }
  muralHouse(a, base);
  const { x, z, width, depth, height } = catPerch;
  const stool = group(base, x, 0, z);
  a.box(stool, "#835938", 0, height - 0.085, 0, width, 0.13, depth);
  a.box(stool, "#ba8c5e", 0, height - 0.024, 0, width - 0.09, 0.048, depth - 0.09);
  for (const side of [-1, 1]) {
    a.box(stool, "#765136", side * 0.42, 0.2, 0, 0.064, 0.073, 0.62);
    for (const end of [-1, 1]) {
      a.box(stool, "#694932", side * 0.42, (height - 0.13) / 2, end * 0.31, 0.1, height - 0.13, 0.1);
    }
  }
  market(a, base);
  const porch = group(base, loadingPorch.x, 0, loadingPorch.z);
  a.box(porch, "#897c66", 0, loadingPorch.height / 2, 0, loadingPorch.width, loadingPorch.height, loadingPorch.depth);
  for (let i = -3; i < 4; i++) {
    a.box(porch, i % 2 ? "#ad9171" : "#b29778", i * 0.69, loadingPorch.height - 0.013, 0, 0.67, 0.04, loadingPorch.depth);
  }
  // Inlaid edging follows the passage under the lanterns to the pottery wheel.
  for (let i = 0; i < 7; i++) {
    const laneZ = -0.82 - i * 0.85;
    for (const side of [-1, 1]) {
      a.box(base, i % 2 ? "#a59277" : "#ac9e86", potterySpot.x + side * 0.91, 0.01, laneZ, 0.071, 0.013, 0.74);
    }
  }
  plum(a, base, -9.4, -2.85, 1.62, 420);
  plum(a, base, 8.93, -4.32, 1.5, 54);
  house(a, base, -12, -4.2, 4.5, 4, 3.2, 0.045);
  house(a, base, 12.4, -3.5, 4.4, 3.9, 3.06, -0.1);
  for (let i = -3; i < 4; i++) {
    const x = i * 5.6 + 0.25;
    house(a, base, x, -11.6 - rnd() * 1.5, 4.9 + rnd() * 0.4, 3.75, 2.8 + rnd() * 1.45, (rnd() - 0.5) * 0.16);
  }
  for (const x of [-16, 16.65]) house(a, base, x, 2.5, 4.4, 3.85, 2.9, x < 0 ? Math.PI / 2 : -Math.PI / 2);
  for (const [x, z, s] of [
    [-1.64, -6.25, 1.25],
    [-13.7, -7.8, 1.62],
    [9, -7.2, 1.12],
    [-8, -8, 1.18],
    [14.5, 4.4, 1.72],
    [-14.5, 4.6, 1.35],
  ]) {
    a.cone(base, "#acaa90", x, 0.26, z, 0.55, 0.65, 0.5, 8);
    pine(a, base, x, 0.45, z, s, Math.round(120 + x * 7));
  }
  // Lantern strings over the side passages, leaving the dragon unobstructed.
  for (const [start, end, z, height] of [
    [-0.42, 3.45, -2.7, 3.22],
    [-10.1, -8.4, -2.8, 3.35],
    [8, 11.1, -3.3, 3.13],
  ]) {
    for (let i = 0; i < 5; i++) {
      const x = start + ((end - start) * i) / 5,
        nx = start + ((end - start) * (i + 1)) / 5;
      const y = height - 0.44 * Math.sin((Math.PI * i) / 5),
        ny = height - 0.44 * Math.sin((Math.PI * (i + 1)) / 5);
      a.bar(base, palette.beam, [x, y, z], [nx, ny, z], 0.012);
      if (i > 0 && i % 2 === 1) lantern(a, base, x, y - 0.21, z, 0.18);
    }
  }
}

// Faceted, asymmetric karst peaks with individual stone faces and greener summits.
function peak(
  a: Art,
  parent: THREE.Object3D,
  x: number,
  z: number,
  rad: number,
  h: number,
  seed: number,
  layer: number,
) {
  const rnd = randomSource(seed),
    g = group(parent, x, -1.8, z);
  const ring = 10,
    bands = [0, 0.16, 0.37, 0.61, 0.79, 0.91, 0.985, 1],
    ratios = [1.35, 1.06, 0.9, 0.76, 0.63, 0.48, 0.29, 0.05];
  const points: THREE.Vector3[][] = [],
    offsets = Array.from({ length: ring }, () => 0.83 + rnd() * 0.31);
  for (let j = 0; j < bands.length; j++) {
    const f = bands[j];
    points[j] = [];
    for (let i = 0; i < ring; i++) {
      const t = (i / ring) * Math.PI * 2,
        radius = ratios[j] * rad * offsets[i] * (0.91 + rnd() * 0.18);
      points[j].push(
        new THREE.Vector3(
          Math.cos(t) * radius + 0.22 * rad * Math.sin(f * 5 + seed) * f,
          f * h + (j > 0 && j < 7 ? (rnd() - 0.5) * h * 0.085 : 0),
          Math.sin(t) * radius * 0.71 + rad * 0.22 * f,
        ),
      );
    }
  }
  const shades =
    layer === 0
      ? ["#839a8e", "#8ba196", "#94aa9a", "#78968a"]
      : layer === 1
        ? ["#66857b", "#779185", "#7b9887", "#608274"]
        : ["#476f64", "#5c7d6b", "#73917a", "#557c6a"];
  const faces = shades.map(() => [] as number[]);
  for (let j = 0; j < bands.length - 1; j++)
    for (let i = 0; i < ring; i++) {
      const k = (i + 1) % ring,
        b = points[j],
        t = points[j + 1];
      const arr = faces[(i + (j > 4 ? 2 : 0) + Math.floor(rnd() * 2)) % shades.length];
      for (const vertex of [b[i], t[i], b[k], b[k], t[i], t[k]]) arr.push(vertex.x, vertex.y, vertex.z);
    }
  for (let f = 0; f < shades.length; f++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(faces[f], 3));
    geo.computeVertexNormals();
    a.shape(g, geo, shades[f], [0, 0, 0], [1, 1, 1]);
  }
}
function distantPagoda(a: Art, base: THREE.Object3D, x: number, y: number, z: number) {
  const g = group(base, x, y, z);
  g.rotation.y = 0.16;
  a.cone(g, "#9c8a69", 0, 0.22, 0, 1.45, 1.64, 0.44, 8);
  for (let i = 0; i < 3; i++) {
    const w = 2.9 - i * 0.55,
      h = 0.9 - i * 0.09,
      fy = 0.45 + i * 1.15;
    a.box(g, "#ab7454", 0, fy + h / 2, 0, w * 0.68, h, w * 0.68);
    for (const s of [-1, 1])
      a.box(g, "#553f33", s * w * 0.22, fy + h * 0.55, w * 0.348, 0.12, h * 0.64, 0.055);
    roof(a, g, fy + h, w, w, 0.58 - i * 0.08);
  }
  a.cone(g, palette.edge, 0, 4.35, 0, 0.035, 0.18, 1.2, 8);
}
export function makeVillageTerrain(a: Art) {
  const city = new THREE.Group(),
    mountains = new THREE.Group(),
    rnd = randomSource(617);
  courtyard(a, city);
  for (let level = 0; level < 3; level++) {
    const count = [11, 13, 10][level],
      dist = [83, 57, 35][level],
      spacing = [15, 11, 10][level];
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * spacing + (rnd() - 0.5) * 3.5;
      // A low saddle behind the mural lets the temple roof read against the sky.
      const valley = 0.63 + 0.34 * Math.min(1, Math.abs(x + 5) / 20);
      peak(
        a,
        mountains,
        x,
        -dist - rnd() * 5,
        spacing * (0.7 + rnd() * 0.48),
        (13 + rnd() * 13) * valley * (1 - 0.13 * level),
        1000 + level * 90 + i,
        level,
      );
    }
  }
  peak(a, mountains, 12, -35, 4.0, 11.8, 1942, 2);
  distantPagoda(a, mountains, 12, -1.8 + 11.7, -35);
  pine(a, mountains, 11.2, 9.13, -34, 0.64, 67);
  pine(a, mountains, 13.35, 8.96, -35.2, 0.7, 79);
  for (let i = 0; i < 15; i++)
    pine(a, mountains, (i - 7) * 4.6, -0.15, -23 - rnd() * 4, 1.1 + rnd() * 0.85, i + 4);
  return { city: a.bake(city), mountains: a.bake(mountains) };
}
