import * as THREE from "three";
import { group, type Art } from "./world-models";
import { teacherExpression } from "./world-teacher-expression";

export type TeacherMood = "stern" | "annoyed" | "pleased";
type Position = [number, number, number];

const colors = {
  indigo: "#2f4853",
  robeShadow: "#243a47",
  linen: "#e6d7b9",
  bronze: "#b29461",
  slate: "#607578",
  skin: "#c89470",
  hair: "#302c2d",
  ash: "#adb0a4",
  madder: "#943e3d",
  rose: "#bd6255",
  celadon: "#78a390",
  jade: "#466f68",
};

// A wrap collar lies flat on the chest. A ribbon of cloth stays flush where
// a cylinder would read as a necklace at the scale of the street camera.
export function band(a: Art, parent: THREE.Object3D, color: string, start: Position, end: Position, width: number) {
  const dx = end[0] - start[0],
    dy = end[1] - start[1];
  const stripe = a.box(
    parent,
    color,
    (start[0] + end[0]) / 2,
    (start[1] + end[1]) / 2,
    (start[2] + end[2]) / 2,
    width,
    Math.hypot(dx, dy),
    0.026,
  );
  stripe.rotation.z = -Math.atan2(dx, dy);
}

export function sleeve(
  a: Art,
  parent: THREE.Object3D,
  shoulder: Position,
  elbow: Position,
  wrist: Position,
  fabric: string,
  trim: string,
  skin: string,
  openHand = false,
) {
  const pivot = group(parent, ...shoulder),
    cloth = new THREE.Group();
  const upper: Position = [elbow[0] * 0.94, elbow[1] * 0.94, elbow[2] * 0.94];
  const cuff: Position = [
    elbow[0] + 0.84 * (wrist[0] - elbow[0]),
    elbow[1] + 0.84 * (wrist[1] - elbow[1]),
    elbow[2] + 0.84 * (wrist[2] - elbow[2]),
  ];
  a.bar(cloth, fabric, [0, 0, 0], elbow, 0.14, 0.115);
  a.bar(cloth, fabric, upper, cuff, 0.119, 0.147);
  a.bar(cloth, trim, cuff, wrist, 0.148, 0.144);
  const hand: Position = [wrist[0], wrist[1], wrist[2] + 0.068];
  a.oval(cloth, skin, ...hand, 0.08, openHand ? 0.044 : 0.065, 0.093);
  if (openHand) {
    for (let i = 0; i < 4; i++) {
      const spread = (i - 1.5) / 1.5;
      const reach = 0.123 - 0.023 * Math.abs(spread);
      const finger = a.oval(cloth, skin, hand[0] + spread * 0.059, hand[1] + 0.012,
        hand[2] + reach, 0.021, 0.023, 0.067 - 0.014 * Math.abs(spread));
      finger.rotation.y = spread * 0.17;
    }
  }
  a.oval(
    cloth,
    skin,
    hand[0] + (shoulder[0] > 0 ? -0.068 : 0.068),
    hand[1] + 0.024,
    hand[2] + 0.009,
    0.036,
    0.035,
    0.065,
  );
  pivot.add(a.bake(cloth));
  return { pivot, hand };
}

function features(a: Art, head: THREE.Object3D, skin: string, elder: boolean) {
  const face = new THREE.Group();
  const hair = elder ? "#535754" : colors.hair;
  a.oval(face, skin, 0, 0.211, 0.022, 0.213, 0.261, 0.183);
  a.oval(face, skin, 0, 0.108, 0.057, 0.171, 0.16, 0.149);
  a.oval(face, skin, 0, 0.204, 0.184, 0.043, 0.062, 0.055);
  a.oval(face, skin, 0, 0.178, 0.21, 0.049, 0.028, 0.038);
  a.oval(face, hair, 0, 0.351, -0.008, 0.22, 0.153, 0.197);
  for (const side of [-1, 1]) {
    a.oval(face, skin, side * 0.204, 0.195, 0.028, 0.046, 0.068, 0.041);
    a.oval(face, hair, side * 0.192, 0.263, 0.055, 0.037, 0.084, 0.067);
    if (elder) {
      a.bar(face, "#97745f", [side * 0.142, 0.214, 0.162], [side * 0.17, 0.206, 0.138], 0.008);
      a.oval(face, "#c6c4b5", side * 0.148, 0.026, 0.086, 0.058, 0.08, 0.069);
    } else {
      a.oval(face, "#58473e", side * 0.096, 0.236, 0.19, 0.056, 0.019, 0.017);
      a.oval(face, "#352e2d", side * 0.092, 0.232, 0.199, 0.022, 0.019, 0.013);
      a.oval(face, "#b98b59", side * 0.207, 0.154, 0.043, 0.023, 0.031, 0.025);
      a.oval(face, colors.celadon, side * 0.207, 0.115, 0.044, 0.022, 0.035, 0.024);
    }
  }
  if (elder) {
    a.oval(face, colors.ash, 0, 0.031, 0.151, 0.123, 0.126, 0.085);
    a.cone(face, "#c5c6b8", 0, -0.05, 0.142, 0.101, 0.027, 0.183);

  } else {
    a.bar(face, "#934e48", [-0.063, 0.124, 0.184], [0, 0.113, 0.201], 0.011);
    a.bar(face, "#934e48", [0, 0.113, 0.201], [0.063, 0.125, 0.184], 0.011);
  }
  head.add(a.bake(face));
}

export function master(a: Art) {
  const figure = new THREE.Group(),
    seated = new THREE.Group();
  const sash = "#886543",
    robe = colors.indigo,
    cuff = colors.slate;
  // The master's robe drapes over bent knees; the stool is part of the village.
  for (const side of [-1, 1]) {
    a.bar(seated, colors.robeShadow, [side * 0.158, 0.49, 0.0], [side * 0.247, 0.45, 0.37], 0.159, 0.151);
    a.bar(seated, robe, [side * 0.247, 0.45, 0.37], [side * 0.256, 0.102, 0.3], 0.157, 0.109);
    a.oval(seated, "#2c3232", side * 0.258, 0.088, 0.363, 0.123, 0.081, 0.204);
    a.oval(seated, "#776d58", side * 0.258, 0.028, 0.365, 0.124, 0.027, 0.205);
  }
  a.oval(seated, robe, 0, 0.503, 0.2, 0.39, 0.148, 0.314);
  a.bar(seated, cuff, [-0.32, 0.46, 0.37], [0.32, 0.46, 0.37], 0.035);
  figure.add(a.bake(seated));

  const upper = group(figure, 0, 0.49, -0.025),
    coat = new THREE.Group();
  const torso = a.cone(coat, robe, 0, 0.26, 0, 0.285, 0.333, 0.56, 16);
  torso.scale.z = 0.73;
  a.oval(coat, robe, 0, 0.506, 0.0, 0.338, 0.175, 0.209);
  const belt = a.cone(coat, sash, 0, 0.144, 0, 0.328, 0.333, 0.103, 16);
  belt.scale.z = 0.75;
  a.box(coat, colors.bronze, 0, 0.143, 0.246, 0.12, 0.086, 0.028);
  band(a, coat, colors.linen, [-0.142, 0.655, 0.139], [0.027, 0.483, 0.202], 0.072);
  band(a, coat, cuff, [0.14, 0.665, 0.137], [-0.142, 0.272, 0.219], 0.085);
  band(a, coat, colors.bronze, [0.17, 0.645, 0.154], [-0.115, 0.257, 0.233], 0.019);
  a.oval(coat, colors.skin, 0, 0.631, 0, 0.115, 0.131, 0.107);
  upper.add(a.bake(coat));
  const head = group(upper, 0, 0.655, 0.008);
  features(a, head, colors.skin, true);
  const cap = new THREE.Group();
  const capBase = a.cone(cap, "#273036", 0, 0.427, -0.012, 0.219, 0.226, 0.093, 16);
  capBase.scale.z = 0.87;
  const capCrown = a.cone(cap, "#354048", 0, 0.529, -0.014, 0.154, 0.211, 0.149, 14);
  capCrown.scale.z = 0.8;
  a.box(cap, colors.bronze, 0, 0.424, 0.19, 0.058, 0.051, 0.018);
  a.bar(cap, colors.bronze, [-0.247, 0.51, -0.011], [0.248, 0.551, -0.043], 0.015);
  head.add(a.bake(cap));
  const faces = {
    stern: teacherExpression(a, "stern"),
    annoyed: teacherExpression(a, "annoyed"),
    pleased: teacherExpression(a, "pleased"),
  };
  head.add(faces.stern, faces.annoyed, faces.pleased);
  faces.annoyed.visible = false;
  faces.pleased.visible = false;
  const left = sleeve(
    a,
    upper,
    [-0.269, 0.485, 0],
    [-0.075, -0.27, 0.095],
    [0.067, -0.323, 0.26],
    robe,
    cuff,
    colors.skin,
    true,
  );
  const right = sleeve(
    a,
    upper,
    [0.269, 0.485, 0],
    [0.135, -0.263, 0.076],
    [0.074, -0.283, 0.299],
    robe,
    cuff,
    colors.skin,
  );
  const brush = new THREE.Group(),
    [hx, hy, hz] = right.hand;
  a.bar(brush, "#6a4132", [hx - 0.033, hy - 0.122, hz], [hx + 0.088, hy + 0.292, hz + 0.032], 0.022);
  a.bar(brush, colors.bronze, [hx + 0.088, hy + 0.292, hz + 0.032], [hx + 0.1, hy + 0.335, hz + 0.035], 0.03);
  a.bar(
    brush,
    "#e6dac1",
    [hx + 0.1, hy + 0.335, hz + 0.035],
    [hx + 0.113, hy + 0.386, hz + 0.041],
    0.03,
    0.007,
  );
  right.pivot.add(a.bake(brush));
  const anchor = group(head, 0, 0.668, 0.04);
  let mood: TeacherMood = "stern",
    changedAt = 0;
  function setMood(next: TeacherMood, now: number) {
    faces[mood].visible = false;
    faces[next].visible = true;
    mood = next;
    changedAt = now;
  }
  function update(now: number, reducedMotion: boolean) {
    const elapsed = Math.max(0, now - changedAt);
    const annoyed = mood === "annoyed";
    const pleased = mood === "pleased";
    const calm = mood === "stern";
    const breath = reducedMotion ? 0 : Math.sin(now * 1.65);
    const glance = reducedMotion ? 0 : Math.sin(now * 0.63 + 0.35);
    const ramp = THREE.MathUtils.smoothstep;
    // Two small shakes or a deliberate nod, with time to read the held pose.
    const pulse = reducedMotion ? 0 : ramp(elapsed, 0, 0.15) * (1 - ramp(elapsed, 1.32, 1.92));
    const shake = annoyed ? Math.sin(elapsed * 8.2) * pulse : 0;
    const nod = pleased ? (1 - Math.cos(elapsed * 6.4)) * 0.5 * pulse : 0;
    const instruction = reducedMotion || !calm ? 0
      : ramp(elapsed, 0.15, 0.8) * (1 - ramp(elapsed, 2.15, 3.15));
    upper.scale.y = 1 + 0.009 * breath;
    upper.rotation.x = (annoyed ? 0.15 : pleased ? -0.075 : 0.025) + 0.012 * breath + 0.025 * instruction;
    upper.rotation.y = calm ? 0.045 * glance - 0.035 * instruction : annoyed ? 0.085 : -0.055;
    head.rotation.y = annoyed ? 0.14 + 0.32 * shake : pleased ? 0.095 : 0.035 + 0.13 * glance - 0.1 * instruction;
    head.rotation.x = (annoyed ? 0.095 : pleased ? -0.055 + 0.32 * nod : 0.055) + 0.018 * breath;
    head.rotation.z = annoyed ? 0.045 : pleased ? -0.065 : 0;

    // A vertical brush checks the stroke. On praise the brush moves aside and
    // the empty palm extends towards the learner, keeping the face unobstructed.
    right.pivot.rotation.x = (annoyed ? -1.35 : pleased ? -0.65 : -0.32) + 0.035 * breath - 0.54 * instruction;
    right.pivot.rotation.y = annoyed ? -0.24 : pleased ? 0.42 : 0.065 * glance - 0.24 * instruction;
    right.pivot.rotation.z = (annoyed ? -0.15 + 0.18 * shake : pleased ? 0.56 : 0.07) - 0.16 * instruction;
    left.pivot.rotation.x = (pleased ? -0.95 - 0.13 * nod : annoyed ? -0.12 : 0) + 0.025 * breath;
    left.pivot.rotation.y = pleased ? -0.58 : annoyed ? 0.22 : 0;
    left.pivot.rotation.z = pleased ? -0.48 : annoyed ? 0.09 : 0;
  }
  update(0, true);
  return { figure, anchor, setMood, update };
}

export function vendor(a: Art) {
  const figure = new THREE.Group(),
    walking = group(figure),
    body = group(walking),
    clothes = new THREE.Group();
  const wrap = a.cone(clothes, colors.jade, 0, 0.43, 0, 0.213, 0.315, 0.82, 16);
  wrap.scale.z = 0.72;
  const hem = a.cone(clothes, "#537e73", 0, 0.065, 0, 0.306, 0.315, 0.048, 16);
  hem.scale.z = 0.73;
  const feet = [-1, 1].map((side) => {
    const foot = group(walking, side * 0.119, 0.15, 0.033),
      shoe = new THREE.Group();
    a.oval(shoe, "#383837", 0, -0.087, 0, 0.088, 0.056, 0.146);
    foot.add(a.bake(shoe));
    return foot;
  });
  for (const side of [-1, 1]) {
    a.bar(clothes, "#6f9282", [side * 0.105, 0.795, 0.123], [side * 0.207, 0.105, 0.156], 0.015);
  }
  const waist = a.cone(clothes, colors.madder, 0, 1.041, 0, 0.241, 0.248, 0.462, 16);
  waist.scale.z = 0.72;
  a.oval(clothes, colors.madder, 0, 1.21, -0.013, 0.284, 0.157, 0.185);
  const sash = a.cone(clothes, colors.rose, 0, 0.857, 0, 0.246, 0.254, 0.095, 16);
  sash.scale.z = 0.75;
  band(a, clothes, colors.linen, [-0.132, 1.362, 0.126], [0.012, 1.204, 0.177], 0.062);
  band(a, clothes, "#e0bf92", [0.127, 1.364, 0.129], [-0.11, 0.958, 0.185], 0.065);
  band(a, clothes, colors.rose, [0.148, 1.345, 0.135], [-0.084, 0.944, 0.192], 0.02);
  a.oval(clothes, "#d4a17e", 0, 1.33, 0, 0.094, 0.12, 0.09);
  body.add(a.bake(clothes));

  const head = group(body, 0, 1.363, 0);
  features(a, head, "#d4a17e", false);
  const hair = new THREE.Group();
  for (const side of [-1, 1]) {
    const brow = a.oval(hair, "#52403c", side * 0.095, 0.269, 0.184, 0.06, 0.013, 0.012);
    brow.rotation.z = side * -0.12;
    const part = a.oval(hair, colors.hair, side * 0.106, 0.352, 0.107, 0.124, 0.061, 0.091);
    part.rotation.z = side * -0.37;
  }
  a.oval(hair, "#302d2d", 0, 0.483, -0.053, 0.147, 0.146, 0.138);
  a.oval(hair, "#5c413a", 0, 0.487, -0.112, 0.112, 0.134, 0.092);
  a.bar(hair, colors.bronze, [-0.21, 0.48, -0.067], [0.212, 0.54, -0.052], 0.016);
  a.oval(hair, colors.celadon, 0.215, 0.541, -0.052, 0.041, 0.034, 0.03);
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4;
    a.oval(
      hair,
      colors.rose,
      -0.132 + Math.cos(angle) * 0.031,
      0.448 + Math.sin(angle) * 0.031,
      0.062,
      0.027,
      0.028,
      0.021,
    );
  }
  a.oval(hair, colors.bronze, -0.132, 0.448, 0.083, 0.02, 0.02, 0.011);
  head.add(a.bake(hair));
  head.rotation.z = -0.05;
  const left = sleeve(
    a,
    body,
    [-0.222, 1.197, 0],
    [-0.075, -0.237, 0.032],
    [0.004, -0.124, 0.271],
    colors.madder,
    colors.linen,
    "#d4a17e",
  );
  const right = sleeve(
    a,
    body,
    [0.222, 1.197, 0],
    [0.114, -0.224, 0.041],
    [0.257, -0.114, 0.264],
    colors.madder,
    colors.linen,
    "#d4a17e",
  );
  const sample = new THREE.Group(),
    [x, y, z] = left.hand;
  const sampleGrip = group(left.pivot, x, y, z);
  a.cone(sample, "#74523e", 0, 0.049, 0, 0.115, 0.065, 0.083, 16);
  a.cone(sample, "#cba77b", 0, 0.092, 0, 0.116, 0.115, 0.022, 16);
  a.oval(sample, "#be513b", 0, 0.108, 0, 0.095, 0.026, 0.095);
  sampleGrip.add(a.bake(sample));
  right.pivot.rotation.z = 0.13;
  const anchor = group(head, 0, 0.666, 0.05);
  let previousTime = 0, patrolTime = 0, stepTime = 0, pace = 0,
    arrivedAt = -Infinity, wasNearby = false;
  function update(time: number, reducedMotion = false, customerNearby = false) {
    const delta = Math.max(0, Math.min(0.1, time - previousTime));
    previousTime = time;
    if (customerNearby && !wasNearby) arrivedAt = time;
    wasNearby = customerNearby;
    const attending = customerNearby && time - arrivedAt < 2.1;
    pace = reducedMotion ? 0 : THREE.MathUtils.damp(pace, attending ? 0 : 1, 9, delta);
    patrolTime = reducedMotion ? 0 : patrolTime + delta * pace;
    const patrol = patrolTime % 12.8;
    let offset = 0, movement = 0, direction = 0;
    function walk(from: number, to: number, start: number, end: number) {
      const progress = THREE.MathUtils.clamp((patrol - start) / (end - start), 0, 1);
      offset = THREE.MathUtils.lerp(from, to, THREE.MathUtils.smoothstep(progress, 0, 1));
      movement = Math.sin(progress * Math.PI) * pace;
      direction = Math.sign(to - from);
    }
    // A short aisle beside the bowls leaves the storage jars and both posts clear.
    if (patrol < 3) walk(0, -0.92, 0.8, 3);
    else if (patrol < 4.1) offset = -0.92;
    else if (patrol < 7.5) walk(-0.92, 0.55, 4.1, 7.5);
    else if (patrol < 8.7) offset = 0.55;
    else if (patrol < 10.2) walk(0.55, 0, 8.7, 10.2);
    // Translate along the counter, independently of the figure's facing direction.
    walking.position.set(offset * Math.cos(figure.rotation.y), 0, offset * Math.sin(figure.rotation.y));
    walking.rotation.y = direction * 0.38 * movement;
    stepTime = reducedMotion ? 0 : stepTime + delta * 5.8 * movement;
    const step = Math.sin(stepTime);
    body.position.y = 0.017 * Math.abs(step) * movement;
    body.rotation.z = -0.022 * step * movement;
    feet.forEach((foot, i) => {
      const side = i === 0 ? -1 : 1, stride = side * step;
      foot.position.x = side * 0.119 + direction * 0.13 * stride * movement;
      foot.position.y = 0.15 + 0.045 * Math.max(0, stride) * movement;
      foot.rotation.z = -direction * 0.13 * stride * movement;
    });
    const breath = reducedMotion ? 0 : Math.sin(time * 1.63);
    const glance = reducedMotion ? 0 : Math.sin(time * 0.58 + 0.4);
    const cycle = time % 9.2;
    // First present the sample steadily; the free hand greets the next passerby.
    const offer = reducedMotion ? 0 : THREE.MathUtils.smoothstep(cycle, 0.15, 1.1)
      * (1 - THREE.MathUtils.smoothstep(cycle, 3.2, 4.1)) * (1 - movement);
    const greeting = reducedMotion ? 0 : THREE.MathUtils.smoothstep(cycle, 4.4, 5.05)
      * (1 - THREE.MathUtils.smoothstep(cycle, 6.7, 7.4)) * (1 - movement);
    head.rotation.y = 0.06 + 0.12 * glance + 0.08 * offer - 0.09 * greeting - walking.rotation.y * 0.75;
    head.rotation.x = 0.02 * breath - 0.055 * offer;
    head.rotation.z = -0.05 + 0.035 * glance;
    left.pivot.rotation.x = -0.12 + 0.025 * breath - 0.44 * offer;
    left.pivot.rotation.y = 0.12 * offer;
    left.pivot.rotation.z = -0.07 * offer;
    // The wrist keeps the pigment level while the arm lifts the bowl.
    sampleGrip.quaternion.copy(body.quaternion).multiply(left.pivot.quaternion).invert();
    right.pivot.rotation.x = -0.08 + 0.045 * breath - 1.08 * greeting + 0.14 * step * movement;
    right.pivot.rotation.z = 0.13 + greeting * (-0.16 + 0.18 * Math.sin(time * 6.2));
  }
  update(0, true);
  return { figure, anchor, update };
}
