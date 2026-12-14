import * as THREE from "three";
import ren from "../../public/hanzi-data/人.json";
import { group, type Art } from "./world-models";
import { band, sleeve } from "./world-people";
import { neighborHead as head, porter, potter } from "./world-artisans";
import { paperCourier } from "./world-pedestrian";
import type { NeighborId } from "./neighbor-audio";

export const practiceSpot = { x: -0.1, z: -1.56 };
export const writingSpot = { x: 2.04, z: 3.95 };

const linen = "#ece1c6",
  indigo = "#454f66",
  ink = "#2f3936",
  skin = "#ca9873";

function taichi(a: Art) {
  const figure = new THREE.Group(),
    trousers = new THREE.Group(),
    torso = group(figure, 0, 0.79, -0.02),
    tunic = new THREE.Group();
  const robe = "#a4bec0", border = "#55777a", pants = "#435760";
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  function legSegment(highRadius: number, lowRadius: number) {
    const shape = new THREE.Group();
    a.cone(shape, pants, 0, 0, 0, highRadius, lowRadius, 1);
    const section = a.bake(shape);
    figure.add(section);
    return section;
  }
  function stretch(section: THREE.Mesh, low: THREE.Vector3, high: THREE.Vector3) {
    direction.subVectors(high, low);
    section.position.copy(low).addScaledVector(direction, 0.5);
    section.scale.y = direction.length();
    section.quaternion.setFromUnitVectors(up, direction.normalize());
  }
  const legs = [-1, 1].map((side) => {
    const kneeZ = side < 0 ? 0.18 : -0.015;
    const hip = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3(side * 0.46, 0.112, 0.036);
    const thigh = legSegment(0.155, 0.125), shin = legSegment(0.131, 0.083);
    const jointShape = new THREE.Group();
    a.oval(jointShape, pants, 0, 0, 0, 0.132, 0.131, 0.131);
    const joint = a.bake(jointShape); figure.add(joint);
    a.oval(trousers, "#50483f", side * 0.47, 0.087, 0.09, 0.108, 0.079, 0.187).rotation.y = side * 0.35;
    a.oval(trousers, "#9d967f", side * 0.47, 0.035, 0.09, 0.112, 0.032, 0.19).rotation.y = side * 0.35;
    return (shift: number, height: number) => {
      hip.set(side * 0.143 + shift * 0.127, height, 0);
      knee.set(side * 0.345 + shift * 0.078, 0.425 + side * 0.038 * shift, kneeZ + 0.047 * (1 + side * shift));
      stretch(thigh, knee, hip); stretch(shin, ankle, knee); joint.position.copy(knee);
    };
  });
  figure.add(a.bake(trousers));
  const coat = a.cone(tunic, robe, 0, 0.18, 0, 0.231, 0.328, 0.72, 14);
  coat.scale.z = 0.73;
  a.oval(tunic, robe, 0, 0.411, -0.008, 0.3, 0.168, 0.181);
  a.cone(tunic, border, 0, 0.535, 0, 0.115, 0.133, 0.081);
  band(a, tunic, border, [0, 0.534, 0.147], [-0.153, 0.244, 0.167], 0.032);
  for (const h of [0.39, 0.251]) {
    a.box(tunic, linen, -0.105, h, 0.17, 0.089, 0.017, 0.023);
    a.oval(tunic, border, -0.053, h, 0.175, 0.021, 0.015, 0.011);
  }
  const neck = group(tunic, 0, 0.56, -0.004);
  const face = head(a, neck, "#65665b", 0.02);
  a.bar(face, "#94694b", [-0.157, 0.45, -0.112], [0.164, 0.506, -0.088], 0.019);
  torso.add(a.bake(tunic));

  const arms = [-1, 1].map((side) => {
    const raised = side < 0;
    const arm = sleeve(a, torso, [side * 0.243, 0.406, 0], [side * 0.216, -0.139, 0.09],
      [side * 0.43, raised ? 0.022 : -0.198, 0.193], robe, border, skin);
    const palm = new THREE.Group();
    const [x, y, z] = arm.hand;
    const hand = a.oval(palm, skin, x + side * 0.034, y + 0.056, z + 0.018, 0.068, 0.115, 0.039);
    hand.rotation.z = side * -0.36;
    arm.pivot.add(a.bake(palm));
    return arm.pivot;
  });
  figure.position.set(practiceSpot.x, 0, practiceSpot.z);
  figure.scale.setScalar(1.13);
  figure.rotation.y = 0.22;
  function animate(time: number) {
    const phase = time * 0.84, shift = Math.sin(phase), circle = Math.cos(phase);
    const height = 0.754 + 0.038 * circle * circle;
    for (const leg of legs) leg(shift, height);
    torso.position.x = shift * 0.127;
    torso.position.y = height;
    torso.rotation.y = 0.46 * shift;
    torso.rotation.z = -0.081 * shift;
    arms[0].rotation.set(-0.37 + 0.44 * circle, -0.13 - 0.59 * circle, -0.28 - 0.64 * shift);
    arms[1].rotation.set(-0.35 - 0.44 * circle, 0.19 + 0.59 * circle, 0.18 - 0.68 * shift);
  }
  animate(0.65);
  return { figure, animate };
}

function writingDesk(a: Art, scene: THREE.Object3D) {
  const wood = "#724e3e", rim = "#a47950", paper = "#f0dfb2";
  a.box(scene, wood, 0, 0.637, 0.56, 1.38, 0.092, 0.84);
  a.box(scene, rim, 0, 0.695, 0.56, 1.43, 0.052, 0.88);
  for (const x of [-0.565, 0.565]) {
    for (const z of [0.235, 0.888]) {
      a.box(scene, wood, x, 0.306, z, 0.094, 0.603, 0.096);
    }
    a.box(scene, wood, x, 0.526, 0.56, 0.079, 0.09, 0.65);
  }
  a.box(scene, wood, 0, 0.534, 0.887, 1.11, 0.092, 0.057);
  a.box(scene, wood, 0, 0.346, -0.185, 0.61, 0.093, 0.47);
  for (const x of [-0.245, 0.245]) {
    for (const z of [-0.345, -0.032]) a.box(scene, wood, x, 0.171, z, 0.067, 0.346, 0.067);
  }

  // The completed model hangs over the desk; the sheet above faces the seated writer.
  a.box(scene, paper, 0.022, 0.727, 0.685, 0.66, 0.013, 0.635);
  a.box(scene, paper, 0.022, 0.537, 1.004, 0.66, 0.388, 0.013);
  a.bar(scene, rim, [-0.344, 0.349, 1.006], [0.39, 0.349, 1.006], 0.022);
  const example = group(scene, 0.018, 0.544, 1.013),
    practice = group(scene, 0.055, 0.74, 0.604);
  example.scale.setScalar(0.000446);
  practice.scale.setScalar(0.000358);
  practice.rotation.set(-Math.PI / 2, 0, Math.PI);
  const pressure = [[27, 42, 44, 36, 29, 25, 23, 17, 3], [11, 14, 19, 24, 34, 42, 38, 3]];
  ren.medians.forEach((stroke, index) => {
    // A varying-width ribbon follows the same two stroke paths used in the lessons.
    const shape = new THREE.Shape();
    const outline = stroke.map(([x, y], i) => {
      const next = stroke[Math.min(stroke.length - 1, i + 1)],
        prev = stroke[Math.max(0, i - 1)],
        angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      const nx = -Math.sin(angle) * pressure[index][i],
        ny = Math.cos(angle) * pressure[index][i];
      return [new THREE.Vector2(x - 515 + nx, y - 435 + ny), new THREE.Vector2(x - 515 - nx, y - 435 - ny)];
    });
    const edge = [...outline.map(([left]) => left), ...outline.reverse().map(([, right]) => right)];
    shape.setFromPoints(edge);
    const strokeGeometry = new THREE.ShapeGeometry(shape);
    a.shape(example, strokeGeometry, ink, [0, 0, 0], [1, 1, 1]);
    if (index === 0) a.shape(practice, strokeGeometry, ink, [0, 0, 0], [1, 1, 1]);
  });
  a.box(scene, "#984936", 0.245, 0.391, 1.015, 0.045, 0.045, 0.011);
  a.oval(scene, "#55584d", -0.491, 0.748, 0.49, 0.112, 0.036, 0.149);
  a.oval(scene, "#262e2c", -0.495, 0.776, 0.513, 0.075, 0.016, 0.101);
  a.bar(scene, "#b39567", [0.402, 0.744, 0.514], [0.574, 0.745, 0.903], 0.017);
}

function calligrapher(a: Art) {
  const figure = new THREE.Group(), body = new THREE.Group();
  writingDesk(a, body);
  const clothes = group(body, 0, 0.389, -0.19),
    coat = "#806278", cuff = "#bb9d9c";
  for (const side of [-1, 1]) {
    a.bar(clothes, indigo, [side * 0.11, 0.031, 0], [side * 0.197, 0.047, 0.263], 0.123, 0.115);
    a.bar(clothes, indigo, [side * 0.197, 0.047, 0.263], [side * 0.212, -0.286, 0.233], 0.114, 0.076);
    a.oval(clothes, "#393c36", side * 0.212, -0.314, 0.273, 0.092, 0.07, 0.14);
  }
  const jacket = a.cone(clothes, coat, 0, 0.243, 0.002, 0.222, 0.292, 0.57);
  jacket.scale.z = 0.72;
  jacket.rotation.x = 0.11;
  a.oval(clothes, coat, 0, 0.461, 0.026, 0.274, 0.157, 0.177);
  band(a, clothes, linen, [-0.102, 0.575, 0.153], [0.035, 0.414, 0.198], 0.051);
  band(a, clothes, cuff, [0.12, 0.58, 0.145], [-0.093, 0.267, 0.17], 0.064);
  const neck = group(figure, 0, 0.954, -0.134), features = new THREE.Group();
  const face = head(a, features, "#39343a", 0.22);
  a.bar(face, "#b89c69", [-0.189, 0.465, -0.113], [0.201, 0.496, -0.1], 0.018);
  a.oval(face, "#9da99a", 0.198, 0.496, -0.1, 0.036, 0.029, 0.028);
  neck.add(a.bake(features));
  // The free hand holds the top corner of the paper against the table.
  a.bar(clothes, coat, [-0.216, 0.48, 0.03], [-0.278, 0.325, 0.273], 0.113, 0.094);
  a.bar(clothes, coat, [-0.278, 0.325, 0.273], [-0.232, 0.36, 0.534], 0.099, 0.108);
  a.oval(clothes, cuff, -0.23, 0.362, 0.526, 0.104, 0.089, 0.045);
  a.oval(clothes, skin, -0.219, 0.361, 0.597, 0.067, 0.04, 0.099);
  figure.add(a.bake(body));
  const hand = group(figure, 0.22, 0.908, -0.11), drawing = new THREE.Group();
  a.bar(drawing, coat, [0, 0, 0], [0.093, -0.118, 0.228], 0.112, 0.098);
  a.bar(drawing, coat, [0.093, -0.118, 0.228], [-0.031, 0.045, 0.464], 0.101, 0.107);
  a.oval(drawing, cuff, -0.035, 0.045, 0.464, 0.102, 0.093, 0.055);
  a.oval(drawing, skin, -0.06, 0.076, 0.527, 0.068, 0.061, 0.083);
  a.bar(drawing, "#704e31", [-0.083, -0.107, 0.594], [-0.026, 0.398, 0.453], 0.024, 0.018);
  a.bar(drawing, "#bc9b63", [-0.087, -0.137, 0.601], [-0.08, -0.091, 0.588], 0.033, 0.03);
  a.bar(drawing, ink, [-0.094, -0.175, 0.613], [-0.087, -0.136, 0.6], 0.006, 0.033);
  hand.add(a.bake(drawing));
  figure.position.set(writingSpot.x, 0, writingSpot.z);
  figure.rotation.y = -0.57;
  figure.scale.setScalar(1.09);
  function animate(time: number) {
    // Lower the tip, sweep across the character, then lift it clear to start a new line.
    const cycle = (time % 4.8) / 4.8;
    const along = 0.5 - 0.5 * Math.cos(cycle * Math.PI * 2);
    const lifted = Math.sin(Math.max(0, (cycle - 0.5) * 2) * Math.PI);
    hand.rotation.y = -0.31 + 0.59 * along;
    hand.rotation.x = -0.018 - 0.39 * lifted;
    hand.rotation.z = 0.045 * (1 - 2 * along) - 0.065 * lifted;
    neck.rotation.x = 0.14 - 0.16 * lifted;
    neck.rotation.y = 0.13 - 0.22 * along;
  }
  animate(0.7);
  return { figure, animate };
}

export function villageNeighbors(a: Art, scene: THREE.Scene) {
  const practice = taichi(a), writing = calligrapher(a), carrier = porter(a), artisan = potter(a);
  const courier = paperCourier(a);
  const people: ReadonlyArray<readonly [NeighborId, THREE.Group]> = [
    ["taichi", practice.figure], ["calligrapher", writing.figure], ["porter", carrier.figure], ["potter", artisan.figure],
    ["pedestrian", courier.figure],
  ];
  for (const [id, figure] of people) {
    figure.name = id;
    scene.add(figure);
  }
  let current: NeighborId | null = null;
  let lastReduced: boolean | null = null;
  function nearest(x: number, z: number): NeighborId | null {
    let closest: NeighborId | null = null, range = 1.68;
    for (const [id, figure] of people) {
      const distance = Math.hypot(x - figure.position.x, z - figure.position.z);
      if (id === current && distance < 2.02) return current;
      if (distance < range) { closest = id; range = distance; }
    }
    current = closest;
    return current;
  }
  function blocks(x: number, z: number) {
    return people.some(([, figure]) =>
      (x - figure.position.x) ** 2 + (z - figure.position.z) ** 2 < 0.49 ** 2);
  }
  function update(time: number, reduced: boolean, x: number, z: number) {
    if (reduced && lastReduced === true) return;
    lastReduced = reduced;
    const poseTime = reduced ? 0.8 : time;
    practice.animate(poseTime); writing.animate(poseTime); artisan.animate(poseTime);
    carrier.update(time, reduced, x, z);
    courier.update(time, reduced, x, z);
  }
  return { update, nearest, blocks, watchFromTemple: courier.watchFromTemple };
}
