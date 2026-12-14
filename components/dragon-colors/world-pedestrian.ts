import * as THREE from "three";
import { group, type Art } from "./world-models";
import { band, sleeve } from "./world-people";
import { neighborHead } from "./world-artisans";

const fabric = "#b45d3d", clothEdge = "#e3b881", trousers = "#3c595c", skin = "#ca9873";

function scrolls(a: Art, parent: THREE.Group) {
  const bundle = group(parent, 0.212, 0.303, 0.167);
  bundle.rotation.set(-0.43, 0, -0.22);
  for (const [x, z, radius, length] of [
    [0, 0.074, 0.078, 0.67], [0.083, -0.032, 0.071, 0.76], [-0.066, -0.034, 0.065, 0.57],
  ]) {
    const y = length * 0.5;
    a.cone(bundle, "#ead5a1", x, 0.056, z, radius, radius, length, 14);
    a.cone(bundle, "#f9e9bd", x, y + 0.057, z, radius, radius, 0.012, 14);
    a.cone(bundle, "#90754e", x, y + 0.065, z, radius * 0.38, radius * 0.38, 0.008, 12);
    a.cone(bundle, "#a25b42", x, 0.007, z, radius * 1.03, radius * 1.03, 0.035, 14);
  }
}

function walkingLeg(a: Art, parent: THREE.Group, side: number) {
  const thigh = group(parent, side * 0.115), upper = new THREE.Group();
  const upperLength = 0.346, lowerLength = 0.319;
  a.bar(upper, trousers, [0, 0.012, 0], [0, -upperLength, 0], 0.127, 0.096);
  thigh.add(a.bake(upper));
  const knee = group(thigh, 0, -upperLength, 0), shin = new THREE.Group();
  a.oval(shin, trousers, 0, 0.008, 0, 0.099, 0.086, 0.096);
  a.bar(shin, trousers, [0, 0, 0], [0, -0.195, 0], 0.099, 0.081);
  a.bar(shin, "#938d79", [0, -0.19, 0], [0, -lowerLength, 0], 0.082, 0.067);
  knee.add(a.bake(shin));
  const ankle = group(knee, 0, -lowerLength, 0), shoe = new THREE.Group();
  a.oval(shoe, "#483d33", 0, -0.009, 0.051, 0.088, 0.063, 0.149);
  a.oval(shoe, "#baa27b", 0, -0.054, 0.055, 0.089, 0.024, 0.15);
  ankle.add(a.bake(shoe));
  return (phase: number, hipHeight: number, walking: number) => {
    const swing = Math.max(0, -Math.sin(phase));
    const footZ = side * 0.024 + 0.19 * Math.cos(phase) * walking;
    const footY = 0.078 + 0.108 * swing * swing * walking;
    const drop = hipHeight - footY, reach = Math.hypot(drop, footZ);
    const thighPitch = Math.atan2(footZ, drop) + Math.acos(THREE.MathUtils.clamp(
      (upperLength ** 2 + reach ** 2 - lowerLength ** 2) / (2 * upperLength * reach), -1, 1));
    thigh.position.y = hipHeight;
    thigh.rotation.x = -thighPitch;
    knee.rotation.x = Math.acos(THREE.MathUtils.clamp(
      (reach ** 2 - upperLength ** 2 - lowerLength ** 2) / (2 * upperLength * lowerLength), -1, 1));
    ankle.rotation.x = -thigh.rotation.x - knee.rotation.x + walking * 0.18 * swing * Math.cos(phase);
  };
}

function streetZ(x: number) {
  // The western end curves behind the master's chair; the eastern end stops short of the cat's bench.
  return 0.035 - 0.63 * THREE.MathUtils.smoothstep(-x, 7.06, 7.72);
}

export function paperCourier(a: Art) {
  const figure = new THREE.Group(), upper = group(figure, 0, 0.687, 0), coat = new THREE.Group();
  a.cone(coat, fabric, 0, 0.269, 0, 0.226, 0.293, 0.571, 16).scale.z = 0.76;
  a.oval(coat, fabric, 0, 0.486, 0, 0.275, 0.153, 0.18);
  a.cone(coat, "#507776", 0, 0.173, 0, 0.276, 0.283, 0.093, 14).scale.z = 0.77;
  band(a, coat, clothEdge, [-0.117, 0.638, 0.122], [0.03, 0.464, 0.186], 0.059);
  band(a, coat, "#f1d9ab", [0.12, 0.64, 0.128], [-0.13, 0.298, 0.194], 0.055);
  band(a, coat, "#724b38", [-0.175, 0.558, 0.13], [0.18, 0.174, 0.189], 0.047);
  a.box(coat, "#a57c51", 0.226, 0.103, 0.077, 0.181, 0.205, 0.124).rotation.z = -0.17;
  scrolls(a, coat);
  upper.add(a.bake(coat));
  const neck = group(upper, 0, 0.605, -0.012), head = new THREE.Group();
  neighborHead(a, head, "#383637", 0);
  a.oval(head, "#326c68", 0, 0.416, -0.099, 0.15, 0.057, 0.108);
  a.bar(head, "#aa7a46", [-0.174, 0.458, -0.104], [0.185, 0.52, -0.067], 0.015);
  a.oval(head, "#d4aa6f", 0.186, 0.52, -0.067, 0.034, 0.027, 0.029);
  neck.add(a.bake(head));
  const held = sleeve(a, upper, [0.197, 0.472, 0.012], [0.106, -0.239, 0.062],
    [-0.022, -0.174, 0.245], fabric, clothEdge, skin);
  const free = sleeve(a, upper, [-0.216, 0.472, -0.002], [-0.052, -0.244, 0.023],
    [-0.059, -0.402, 0.106], fabric, clothEdge, skin);
  const legs = [-1, 1].map((side) => walkingLeg(a, figure, side));
  const shadow = new THREE.Group();
  a.oval(shadow, "#a99e84", 0, 0.013, 0, 0.197, 0.007, 0.146);
  const footShadow = a.bake(shadow);
  figure.add(footShadow);
  // Begin in mid-stride, in the gap between the seated master and the apprentice.
  let routeAngle = -0.342, gait = 0.92, lastTime: number | undefined, effort = 1;
  let watchingFromTemple = false;
  const center = -5.83, radius = 3.21;
  figure.scale.setScalar(1.025);
  figure.position.x = center + radius * Math.sin(routeAngle);
  figure.position.z = streetZ(figure.position.x);
  figure.rotation.y = Math.PI / 2;
  function update(time: number, reduced: boolean, x: number, z: number) {
    const dt = lastTime === undefined ? 0 : Math.min(0.15, Math.max(0, time - lastTime));
    lastTime = time;
    const nextAngle = routeAngle + dt * 0.211;
    // On the hatchling's last errand she walks to the temple steps to watch.
    // This clears the painted silhouette while the apprentice is still at work.
    const templeStep = -7.62;
    const toStep = templeStep - figure.position.x;
    const nextX = watchingFromTemple
      ? figure.position.x + Math.sign(toStep) * Math.min(Math.abs(toStep), dt * 1.12)
      : center + radius * Math.sin(nextAngle);
    const nextZ = streetZ(nextX);
    const nowDistance = Math.hypot(figure.position.x - x, figure.position.z - z);
    const nextDistance = Math.hypot(nextX - x, nextZ - z);
    const canWalk = !reduced && (nextDistance >= 0.89 || nextDistance > nowDistance);
    let travel = 0;
    if (canWalk) {
      travel = Math.hypot(nextX - figure.position.x, nextZ - figure.position.z);
      // The return at the west wall crosses the temple's two low stone steps.
      const lowerStep = 0.14 * THREE.MathUtils.smoothstep(-nextZ, 0.11, 0.18)
        * THREE.MathUtils.smoothstep(nextX, -8.38, -8.27);
      const upperStep = 0.11 * THREE.MathUtils.smoothstep(-nextZ, 0.35, 0.43)
        * THREE.MathUtils.smoothstep(nextX, -8.2, -8.12);
      figure.position.set(nextX, lowerStep + upperStep, nextZ);
      routeAngle = nextAngle;
      gait += travel * 7.7;
      const sign = Math.cos(routeAngle), east = Math.tanh(sign * 7);
      const bend = (streetZ(nextX + 0.025) - streetZ(nextX - 0.025)) / 0.05;
      const direction = Math.atan2(east, Math.abs(east) * bend * Math.sign(sign) + 1 - Math.abs(east));
      if (watchingFromTemple) {
        const look = Math.abs(toStep) < 0.08 ? 1.13 : Math.sign(toStep) * Math.PI / 2;
        const turn = look - figure.rotation.y;
        figure.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7);
      } else figure.rotation.y = direction;
    }
    // Keep the current safe ground position when the player pauses the village.
    if (reduced) effort = 0;
    else if (dt > 0) effort = THREE.MathUtils.damp(effort, Math.min(1, travel / dt / 0.48), 12, dt);
    const swing = Math.sin(gait), hipHeight = 0.687 + 0.029 * Math.cos(2 * gait) * effort;
    legs[0](gait, hipHeight, effort); legs[1](gait + Math.PI, hipHeight, effort);
    const watchingBreath = watchingFromTemple && !reduced ? (1 - effort) * Math.sin(time * 1.6) * 0.01 : 0;
    upper.position.set(swing * 0.017 * effort, hipHeight + watchingBreath, 0);
    upper.rotation.set(0.052, -0.10 * Math.cos(gait) * effort, -0.036 * swing * effort);
    neck.rotation.y = -0.19 * Math.sin(figure.rotation.y);
    neck.rotation.z = 0.022 * swing * effort;
    free.pivot.rotation.x = -0.51 * Math.cos(gait) * effort;
    held.pivot.rotation.x = 0.034 * swing * effort;
  }
  update(0, false, Infinity, Infinity);
  return { figure, update, watchFromTemple() { watchingFromTemple = true; } };
}
