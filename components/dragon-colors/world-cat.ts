import * as THREE from "three";
import { group, type Art } from "./world-models";
import { petTailGeometry } from "./world-pet-tail";

const fur = "#303739", lightFur = "#404848", white = "#eeeadd";
type Point = [number, number, number];

function triangularPatch(a: Art, parent: THREE.Group, color: string, corners: Point[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corners.flat(), 3));
  geometry.computeVertexNormals();
  a.shape(parent, geometry, color, [0, 0, 0], [1, 1, 1]);
  return geometry;
}

// Each ear has a shallow shell, a dark outer rim and a recessed warm inner face.
function ear(a: Art, head: THREE.Group, side: number) {
  const pivot = group(head, side * 0.083, 0.079, -0.003);
  const source = new THREE.Group();
  const outer: Point = [side * 0.073, -0.017, 0.011],
    inner: Point = [-side * 0.064, -0.013, 0.038],
    tip: Point = [side * 0.045, 0.143, -0.011],
    back: Point = [side * 0.002, 0.006, -0.062];
  const shell = triangularPatch(a, source, fur, [outer, tip, back, tip, inner, back, outer, back, inner]);
  const rim = triangularPatch(a, source, lightFur, [inner, tip, outer]);
  const lining = triangularPatch(a, source, "#bb8683", [
    [-side * 0.036, 0.001, 0.037],
    [side * 0.04, 0.11, 0.003],
    [side * 0.055, -0.003, 0.016],
  ]);
  pivot.add(a.bake(source));
  shell.dispose();
  rim.dispose();
  lining.dispose();
  return pivot;
}

function curledTail(a: Art, parent: THREE.Group) {
  const tail = group(parent, 0.051, 0.149, -0.177);
  const points: Point[] = [
    [0, 0, 0], [0.077, -0.061, -0.05], [0.181, -0.085, -0.046], [0.254, -0.052, -0.008],
    [0.285, 0.035, 0.04], [0.269, 0.111, 0.071], [0.222, 0.137, 0.083], [0.197, 0.127, 0.082],
  ];
  const coat = new THREE.Color(fur), tuft = new THREE.Color(white);
  const geometry = petTailGeometry({
    points, rings: 32, sides: 8,
    radiusAt: (t) => (0.05 - 0.017 * t) * Math.min(1, 15 * (1 - t) + 0.015),
    colorAt: (t) => t >= 0.865 ? tuft : coat,
  });
  const source = new THREE.Group();
  a.shape(source, geometry, "#ffffff", [0, 0, 0], [1, 1, 1]);
  tail.add(a.bake(source));
  geometry.dispose();
  return tail;
}

export function createVillageCat(a: Art) {
  const cat = new THREE.Group(), body = new THREE.Group();
  const chest = group(cat, 0, 0.127, -0.012), upper = new THREE.Group();
  // Tucked haunches carry the weight; the narrower pale forelegs stand in front.
  a.oval(body, fur, 0, 0.171, -0.088, 0.162, 0.174, 0.191);
  for (const side of [-1, 1]) {
    const haunch = a.oval(body, lightFur, side * 0.114, 0.137, -0.078, 0.095, 0.135, 0.139);
    haunch.rotation.x = -0.32;
    a.oval(body, white, side * 0.143, 0.039, -0.008, 0.064, 0.038, 0.096);
    a.oval(body, lightFur, side * 0.073, 0.175, 0.098, 0.048, 0.141, 0.051).rotation.x = -0.08;
    a.oval(body, white, side * 0.073, 0.082, 0.108, 0.045, 0.071, 0.049);
    a.oval(body, white, side * 0.077, 0.034, 0.137 + side * 0.012, 0.051, 0.033, 0.075);
  }
  cat.add(a.bake(body));
  a.oval(upper, fur, 0, 0.15, 0.003, 0.137, 0.201, 0.133).rotation.x = 0.35;
  a.oval(upper, white, 0, 0.171, 0.089, 0.097, 0.154, 0.069).rotation.x = 0.15;
  chest.add(a.bake(upper));

  const head = group(chest, 0, 0.351, 0.097), face = new THREE.Group();
  a.oval(face, lightFur, 0, 0.002, -0.015, 0.148, 0.129, 0.124);
  const patches: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    a.oval(face, lightFur, side * 0.077, -0.022, 0.02, 0.073, 0.079, 0.089);
    a.oval(face, white, side * 0.035, -0.036, 0.096, 0.05, 0.04, 0.044);
    const eye = group(face, side * 0.059, 0.021, 0.097);
    eye.rotation.y = side * 0.24;
    eye.rotation.z = side * 0.11;
    a.oval(eye, "#252b2b", 0, 0, 0, 0.038, 0.027, 0.012);
    a.oval(eye, "#bbcc87", 0, 0.001, 0.007, 0.029, 0.021, 0.009);
    a.oval(eye, "#262c2b", -side * 0.001, 0.001, 0.014, 0.008, 0.019, 0.005);
    a.oval(eye, "#fff0ce", -0.008, 0.011, 0.017, 0.006, 0.005, 0.003);
    a.bar(face, "#dbd8c8", [side * 0.051, -0.038, 0.135], [side * 0.164, -0.019, 0.153], 0.0027, 0.0014);
    a.bar(face, "#dbd8c8", [side * 0.057, -0.047, 0.132], [side * 0.164, -0.054, 0.153], 0.0027, 0.0014);
    a.bar(face, "#795c59", [0, -0.038, 0.140], [side * 0.017, -0.052, 0.137], 0.004, 0.002);
  }
  // A slim white blaze joins the muzzle to the black mask above the eyes.
  patches.push(triangularPatch(a, face, white, [
    [0.005, 0.066, 0.095], [-0.026, -0.022, 0.127], [0.021, -0.022, 0.127],
  ]));
  a.oval(face, white, 0, -0.061, 0.086, 0.044, 0.029, 0.039);
  patches.push(triangularPatch(a, face, "#d48e89", [
    [-0.021, -0.017, 0.14], [0, -0.038, 0.147], [0.021, -0.017, 0.14],
  ]));
  head.add(a.bake(face));
  patches.forEach((p) => p.dispose());
  const leftEar = ear(a, head, -1), rightEar = ear(a, head, 1), tail = curledTail(a, cat);

  function update(time: number) {
    const breath = Math.sin(time * 1.85);
    chest.scale.y = 1 + 0.012 * breath;
    head.rotation.y = 0.11 + 0.20 * Math.sin(time * 0.48);
    head.rotation.x = -0.025 + 0.032 * Math.sin(time * 0.68);
    tail.rotation.y = 0.09 + 0.14 * Math.sin(time * 0.92);
    tail.rotation.z = 0.05 * Math.sin(time * 0.92 + 0.6);
    const twitch = (time + 1.8) % 7.8;
    rightEar.rotation.z = twitch < 0.53 ? -0.23 * Math.sin(twitch / 0.53 * Math.PI) ** 2 : 0;
    leftEar.rotation.y = -0.035 * Math.sin(time * 0.49);
  }
  update(0);
  return { group: cat, update };
}
