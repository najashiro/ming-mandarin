import * as THREE from "three";
import { group, type Art } from "./world-models";
import { band, sleeve } from "./world-people";

export const loadingPorch = { x: 11.84, z: -0.53, width: 4.9, depth: 1.39, height: 0.19 };
export const potterySpot = { x: 1.72, z: -7.67 };
const skin = "#ca9873", reed = "#b99456", darkReed = "#816143";

export function neighborHead(a: Art, parent: THREE.Object3D, hair: string, tilt: number) {
  const face = group(parent);
  face.rotation.x = tilt;
  a.oval(face, skin, 0, 0.192, 0.015, 0.195, 0.244, 0.17);
  a.oval(face, skin, 0, 0.184, 0.175, 0.041, 0.051, 0.055);
  a.oval(face, hair, 0, 0.318, -0.02, 0.207, 0.156, 0.179);
  a.oval(face, hair, 0, 0.465, -0.102, 0.123, 0.121, 0.111);
  for (const side of [-1, 1]) {
    a.oval(face, skin, side * 0.182, 0.196, 0.018, 0.036, 0.05, 0.04);
    const lid = a.oval(face, "#4b4039", side * 0.084, 0.222, 0.174, 0.043, 0.014, 0.011);
    lid.rotation.z = side * 0.09;
    a.oval(face, hair, side * 0.088, 0.266, 0.154, 0.051, 0.014, 0.017);
  }
  a.oval(face, "#9f6351", 0, 0.099, 0.168, 0.046, 0.011, 0.014);
  return face;
}

function basket(a: Art, side: number) {
  const source = new THREE.Group(), bottom = -0.67;
  const basket = a.cone(source, reed, 0, bottom + 0.125, 0, 0.205, 0.139, 0.25, 12);
  basket.scale.z = 0.86;
  for (const [h, radius] of [[0.016, 0.149], [0.104, 0.173], [0.194, 0.198], [0.251, 0.212]]) {
    a.cone(source, darkReed, 0, bottom + h, 0, radius, radius, 0.022, 12).scale.z = 0.86;
  }
  for (const x of [-0.165, 0.165]) {
    a.bar(source, "#8a714d", [0, 0.016, 0], [x, bottom + 0.25, 0], 0.012);
  }
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const x = Math.sin(angle) * (i === 6 ? 0.018 : 0.115);
    const z = Math.cos(angle) * (i === 6 ? 0.018 : 0.089);
    a.oval(source, i % 3 === 0 ? "#ce6538" : "#e49747", x, bottom + 0.267 + (i === 6 ? 0.047 : 0), z, 0.064, 0.063, 0.056);
    if (i % 2 === 0) a.oval(source, "#657548", x + 0.028, bottom + 0.315, z, 0.044, 0.013, 0.019).rotation.z = side * 0.22;
  }
  return a.bake(source);
}

export function porter(a: Art) {
  const figure = new THREE.Group(), upper = group(figure, 0, 0.64, 0), coat = new THREE.Group();
  const dark = "#405766", robe = "#537383", edge = "#b6b1a1";
  a.cone(coat, robe, 0, 0.302, 0, 0.253, 0.311, 0.593).scale.z = 0.77;
  a.oval(coat, robe, 0, 0.55, -0.01, 0.326, 0.158, 0.194);
  a.cone(coat, "#905a3f", 0, 0.188, 0.004, 0.306, 0.309, 0.098).scale.z = 0.77;
  band(a, coat, edge, [-0.143, 0.697, 0.123], [0.045, 0.505, 0.186], 0.054);
  band(a, coat, "#d5bc86", [0.14, 0.695, 0.125], [-0.119, 0.323, 0.211], 0.059);
  upper.add(a.bake(coat));
  const neck = group(upper, 0, 0.686, 0.005), face = new THREE.Group();
  neighborHead(a, face, "#3e3934", 0);
  a.cone(face, "#b38a57", 0, 0.36, 0, 0.38, 0.392, 0.034, 24);
  a.cone(face, "#d0ae70", 0, 0.478, 0, 0.038, 0.391, 0.22, 24);
  a.cone(face, "#9c7549", 0, 0.543, 0, 0.109, 0.122, 0.013, 20);
  for (const side of [-1, 1]) a.bar(face, darkReed, [side * 0.191, 0.317, 0.075], [side * 0.072, -0.009, 0.123], 0.009);
  neck.add(a.bake(face));
  const holding = sleeve(a, upper, [0.255, 0.52, 0], [0.134, -0.16, 0.16], [-0.017, 0.094, 0.227], robe, edge, skin);
  const freeArm = sleeve(a, upper, [-0.261, 0.52, 0], [-0.057, -0.222, 0.023], [-0.092, -0.445, 0.087], robe, edge, skin);
  const pole = group(upper, 0.195, 0.651, 0), wood = new THREE.Group();
  for (const side of [-1, 1]) {
    a.bar(wood, "#c8a167", [0, 0, 0], [0, 0.047, side * 0.46], 0.035, 0.032);
    a.bar(wood, reed, [0, 0.047, side * 0.46], [0, -0.021, side * 0.9], 0.033, 0.022);
    a.bar(wood, darkReed, [0, -0.011, side * 0.842], [0, -0.022, side * 0.886], 0.03);
  }
  pole.add(a.bake(wood));
  const loads = [-1, 1].map((side) => {
    const pivot = group(pole, 0, -0.02, side * 0.854);
    pivot.add(basket(a, side));
    return pivot;
  });
  const legs = [-1, 1].map((side) => {
    const pivot = group(figure, side * 0.134, 0.663, 0), limb = new THREE.Group();
    a.bar(limb, dark, [0, 0, 0], [side * 0.016, -0.31, 0.031], 0.134, 0.11);
    a.bar(limb, "#444d4b", [side * 0.016, -0.292, 0.031], [side * 0.027, -0.557, 0], 0.109, 0.079);
    a.oval(limb, "#413c32", side * 0.028, -0.571, 0.038, 0.099, 0.074, 0.169);
    a.oval(limb, "#9d8a66", side * 0.028, -0.623, 0.052, 0.099, 0.03, 0.167);
    pivot.add(a.bake(limb));return pivot;
  });
  figure.position.set(loadingPorch.x, loadingPorch.height, loadingPorch.z);
  figure.scale.setScalar(1.045);
  let routeTime = 0, lastTime: number | null = null, walking = 0;
  function update(time: number, reduced: boolean, x: number, z: number) {
    const delta = lastTime === null ? 0 : Math.min(0.15, Math.max(0, time - lastTime));
    lastTime = time;
    const distance = Math.hypot(x - figure.position.x, z - figure.position.z);
    if (reduced) { routeTime = 0; walking = 0; }
    else {
      walking = THREE.MathUtils.damp(walking, distance < 1.84 ? 0 : 1, 8, delta);
      routeTime += delta * walking;
    }
    // Slow around each end to set the baskets down gently on the return swing.
    const route = routeTime * 0.82, step = routeTime * 5.05, travel = Math.cos(route);
    const turn = Math.tanh(4 * travel), stride = Math.sin(step) * Math.abs(travel) * walking;
    figure.position.x = loadingPorch.x + 1.13 * Math.sin(route);
    figure.rotation.y = reduced ? 0.77 : 1.36 * turn;
    figure.position.y = loadingPorch.height + 0.036 * Math.abs(stride);
    legs[0].rotation.x = 0.52 * stride; legs[1].rotation.x = -0.52 * stride;
    upper.rotation.z = 0.042 * stride;
    neck.rotation.y = distance < 1.84 && !reduced ? -0.59 * turn : -0.13;
    freeArm.pivot.rotation.x = -0.44 * stride;
    holding.pivot.rotation.x = -0.06 - 0.045 * stride;
    pole.rotation.x = 0.055 * stride;
    loads.forEach((load, i) => {
      load.rotation.x = (i === 0 ? -1 : 1) * 0.12 * Math.sin(step - 0.35) * walking;
    });
  }
  update(0, true, Infinity, Infinity);
  return { figure, update };
}

function vessel(a: Art, parent: THREE.Object3D, x: number, y: number, z: number, size: number, color: string) {
  const pot = group(parent, x, y, z);
  pot.scale.setScalar(size);
  a.cone(pot, color, 0, 0.161, 0, 0.283, 0.164, 0.322, 20);
  a.cone(pot, color, 0, 0.399, 0, 0.153, 0.283, 0.156, 20);
  a.cone(pot, color, 0, 0.503, 0, 0.151, 0.149, 0.057, 20);
  a.cone(pot, "#b48058", 0, 0.547, 0, 0.177, 0.169, 0.036, 20);
  a.oval(pot, "#60483a", 0, 0.565, 0, 0.126, 0.009, 0.124);
  return pot;
}

export function potter(a: Art) {
  const figure = new THREE.Group(), base = new THREE.Group();
  const robe = "#8a674b", apron = "#586d66", clay = "#b97553";
  a.box(base, "#796552", 0, 0.453, -0.16, 0.65, 0.132, 0.59);
  for (const x of [-0.255, 0.255]) for (const z of [-0.362, 0.048]) {
    a.box(base, "#725340", x, 0.224, z, 0.079, 0.447, 0.08);
  }
  for (const side of [-1, 1]) {
    a.bar(base, "#475954", [side * 0.131, 0.514, -0.146], [side * 0.302, 0.48, 0.177], 0.13, 0.116);
    a.bar(base, "#4e5a54", [side * 0.302, 0.48, 0.177], [side * 0.329, 0.126, 0.115], 0.121, 0.078);
    a.oval(base, "#463f32", side * 0.329, 0.088, 0.175, 0.104, 0.075, 0.161);
  }
  // Finished jars sit on a low trestle at the back of the open workshop.
  a.box(base, "#805c44", -0.98, 0.238, -0.57, 1.36, 0.092, 0.48);
  for (const x of [-1.5, -0.46]) a.box(base, "#70533f", x, 0.124, -0.57, 0.094, 0.247, 0.4);
  vessel(a, base, -1.29, 0.285, -0.55, 1.29, "#995c47");
  vessel(a, base, -0.74, 0.285, -0.54, 0.64, "#74887a");
  vessel(a, base, 0.76, 0.013, -0.35, 1.22, "#c28c66");

  a.cone(base, "#8c765c", 0.055, 0.105, 0.62, 0.268, 0.335, 0.209, 16);
  a.cone(base, "#645549", 0.055, 0.354, 0.62, 0.104, 0.114, 0.413, 12);
  const turntable = group(figure, 0.055, 0.564, 0.62), wheel = new THREE.Group();
  a.cone(wheel, "#7e624b", 0, 0, 0, 0.413, 0.37, 0.081, 24);
  for (let i = 0; i < 6; i++) {
    const spoke = group(wheel);spoke.rotation.y = i * Math.PI / 3;
    a.box(spoke, "#b89972", 0.292, 0.042, 0, 0.148, 0.012, 0.028);
  }
  turntable.add(a.bake(wheel));
  const work = group(turntable, 0, 0.044, 0), pottery = new THREE.Group();
  vessel(a, pottery, 0, 0, 0, 0.92, clay);
  // A fresh slip mark makes the rotation visible even from the street camera.
  a.oval(pottery, "#d9a380", 0.201, 0.245, 0.137, 0.046, 0.022, 0.047);
  work.add(a.bake(pottery));
  figure.add(a.bake(base));

  const torso = group(figure, 0, 0.488, -0.16), smock = new THREE.Group();
  a.cone(smock, robe, 0, 0.285, 0, 0.24, 0.301, 0.561).scale.z = 0.8;
  a.oval(smock, robe, 0, 0.499, 0, 0.305, 0.147, 0.19);
  a.box(smock, apron, 0, 0.299, 0.192, 0.37, 0.455, 0.058);
  for (const side of [-1, 1]) band(a, smock, apron, [side * 0.15, 0.617, 0.117], [side * 0.15, 0.451, 0.215], 0.046);
  const neck = group(smock, 0, 0.614, 0.048);
  neighborHead(a, neck, "#524e42", 0.23);
  a.cone(neck, "#526d6a", 0, 0.344, -0.003, 0.211, 0.201, 0.095, 16);
  a.cone(neck, "#607b74", 0, 0.441, -0.006, 0.131, 0.21, 0.11, 16);
  torso.add(a.bake(smock));
  const hands = [-1, 1].map((side) => sleeve(a, torso,
    [side * 0.246, 0.458, 0.031], [side * 0.153, -0.142, 0.324],
    [side * -0.052, -0.035, 0.604], robe, "#c2b394", skin).pivot);
  figure.position.set(potterySpot.x, 0, potterySpot.z);
  figure.scale.setScalar(1.13);
  figure.rotation.y = -0.27;
  function animate(time: number) {
    const shape = 0.5 + 0.5 * Math.sin(time * 1.44);
    turntable.rotation.y = time * 2.1;
    work.scale.set(1.08 - 0.11 * shape, 0.86 + 0.22 * shape, 1.08 - 0.11 * shape);
    torso.rotation.x = 0.12 + 0.064 * (1 - shape);
    for (let i = 0; i < hands.length; i++) {
      const side = i === 0 ? -1 : 1;
      hands[i].rotation.set(-0.27 * shape, -side * (0.038 + 0.105 * shape), 0.045 * side * (1 - shape));
    }
  }
  animate(0.8);
  return { figure, animate };
}
