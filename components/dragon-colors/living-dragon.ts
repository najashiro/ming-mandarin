import * as THREE from "three";
import { FINALE } from "./finale";
import { hatchlingFace, hatchlingLeg, hatchlingTailPlume } from "./hatchling-model";
import {
  DRAGON_TRAITS,
  paintLapisScale,
  paintedSpine,
  type MuralState,
  type DragonVariant,
  type DragonStage,
} from "./mural-art";
import { art, group, type Art } from "./world-models";
import { petTailGeometry } from "./world-pet-tail";

type Point = [number, number, number];
const floor = -2.05;
const landing = { x: 0.3, z: 1.95 };
const bands = 48,
  sides = 20;
const ivory = DRAGON_TRAITS.claws,
  dark = "#2b2525";
const smooth = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);
const blend = (a: string, b: string, t: number) =>
  "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

const poses: Record<DragonStage, Point[]> = {
  hatchling: [
    [-1.44, 1.00, -0.29],
    [-1.53, 1.07, -0.34],
    [-1.69, 1.01, -0.38],
    [-1.78, 0.81, -0.40],
    [-1.65, 0.53, -0.40],
    [-1.37, 0.415, -0.39],
    [-1.06, 0.42, -0.31],
    [-0.81, 0.46, -0.235],
    [-0.53, 0.429, -0.15],
    [-0.32, 0.462, -0.10],
    [-0.085, 0.645, -0.04],
    [0.047, 0.899, 0.05],
    [0.115, 1.13, 0.12],
    [0.23, 1.29, 0.16],
    [0.335, 1.342, 0.18],
  ],
  young: [
    [-1.78, 0.88, -0.38],
    [-1.95, 0.67, -0.38],
    [-1.85, 0.46, -0.34],
    [-1.51, 0.5, -0.32],
    [-1.16, 0.82, -0.36],
    [-0.87, 0.86, -0.33],
    [-0.55, 0.62, -0.19],
    [-0.26, 0.6, -0.07],
    [0.08, 0.81, 0.07],
    [0.34, 1.14, 0.19],
    [0.54, 1.27, 0.26],
  ],
  master: [
    [-2.56, 1.01, -0.38],
    [-2.66, 0.75, -0.39],
    [-2.49, 0.49, -0.41],
    [-2.12, 0.47, -0.45],
    [-1.82, 0.73, -0.49],
    [-1.56, 1.09, -0.54],
    [-1.26, 1.2, -0.49],
    [-0.97, 1.02, -0.37],
    [-0.69, 0.69, -0.19],
    [-0.37, 0.64, -0.05],
    [-0.03, 0.82, 0.1],
    [0.18, 1.14, 0.2],
    [0.42, 1.39, 0.29],
    [0.63, 1.47, 0.36],
  ],
};

// Staggered scallops and broad belly plates remain wrapped around the animal as it turns.
function scaleTexture(colors: string[], baby: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = colors[0];
  ctx.fillRect(0, 0, 1024, 256);
  const rows = baby ? 8 : 14,
    cols = baby ? 18 : 40,
    width = 1024 / cols,
    height = 256 / rows;
  for (let row = -1; row < rows; row++)
    for (let col = -1; col <= cols; col++) {
      const x = (col + (row & 1) * 0.5) * width,
        y = row * height;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + width * 0.5, y + height * 0.91, x + width, y);
      ctx.strokeStyle = "rgba(42,31,30,.47)";
      ctx.lineWidth = baby ? 3.5 : 2.5;
      ctx.stroke();
      ctx.translate(0, -1.7);
      ctx.strokeStyle = "rgba(252,224,169,.53)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.translate(0, 1.7);
    }
  const top = 83,
    bottom = 176;
  // Lapis scales have a dark outer edge and a glazed crescent. The player's
  // first pigment remains visible in the gaps and along the spine.
  const plateCount = baby ? 15 : 29;
  const pitch = canvas.width / plateCount;
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const y = side === 1 ? 21 + row * 22 : canvas.height - 21 - row * 22;
      for (let col = -1; col <= plateCount; col++) {
        const x = (col + (row % 2) * 0.5) * pitch;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, side);
        paintLapisScale(ctx, pitch * 0.48, 13.8, (row + col) % 3 === 0);
        ctx.restore();
      }
    }
  }
  // The fourth order paints a band around the rear third of the flank.
  const bandStart = Math.round(canvas.width * 0.32);
  const bandEnd = Math.round(canvas.width * 0.43);
  ctx.fillStyle = colors[3];
  ctx.fillRect(bandStart, 0, bandEnd - bandStart, canvas.height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(bandStart, 0, bandEnd - bandStart, canvas.height);
  ctx.clip();
  ctx.strokeStyle = "rgba(78,54,31,.42)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 12; row++) {
    for (let col = -1; col < 4; col++) {
      const x = bandStart + (col + 0.5 * (row % 2)) * 38;
      const y = row * 23;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 19, y + 21, x + 38, y);
      ctx.stroke();
    }
  }
  ctx.restore();
  for (const x of [bandStart, bandEnd]) {
    ctx.fillStyle = "#735d40";
    ctx.fillRect(x - 3, 0, 7, canvas.height);
    ctx.fillStyle = "#edc980";
    ctx.fillRect(x - 1, 0, 3, canvas.height);
  }
  ctx.fillStyle = colors[1];
  ctx.fillRect(0, top, 1024, bottom - top);
  ctx.strokeStyle = "rgba(56,41,34,.52)";
  ctx.lineWidth = 2;
  for (let i = -1; i <= cols; i++) {
    const x = i * width;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x - width * 0.42, 128, x, bottom);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(213,176,117,.84)";
  ctx.fillRect(0, top - 1, 1024, 3);
  ctx.fillRect(0, bottom - 1, 1024, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  return tex;
}

function tendril(
  a: Art,
  parent: THREE.Object3D,
  color: string,
  points: Point[],
  width: number,
  softEnd = 0.06,
) {
  const tint = new THREE.Color(color);
  const geometry = petTailGeometry({
    points,
    rings: Math.max(8, points.length * 3),
    sides: 7,
    radiusAt: (t) => width * (1 - (1 - softEnd) * t),
    colorAt: () => tint,
    capped: true,
  });
  a.shape(parent, geometry, "#ffffff", [0, 0, 0], [1, 1, 1]);
  return geometry;
}

// A fin has two folded faces and real thickness along its central ridge.
function finGeometry(variant: DragonVariant) {
  const tips =
    variant === "mountain"
      ? [
          [0.53, 0],
          [0.06, 0.63],
          [-0.04, 0.44],
          [-0.66, 1.3],
          [-0.45, 0.32],
          [-0.65, 0],
        ]
      : variant === "river"
        ? [
            [0.57, 0],
            [0.4, 0.39],
            [-0.05, 0.71],
            [-0.75, 1.01],
            [-0.45, 0.51],
            [-0.61, 0],
          ]
        : [
            [0.52, 0],
            [0.38, 0.43],
            [0.14, 0.66],
            [-0.17, 0.56],
            [-0.27, 0.85],
            [-0.57, 1.01],
            [-0.48, 0.48],
            [-0.64, 0],
          ];
  const positions: number[] = [];
  for (const side of [-1, 1])
    for (let j = 0; j < tips.length; j++) {
      const p = tips[j],
        q = tips[(j + 1) % tips.length];
      if (side > 0) positions.push(p[0], p[1], 0, q[0], q[1], 0, -0.08, 0.25, 0.19);
      else positions.push(q[0], q[1], 0, p[0], p[1], 0, -0.08, 0.25, -0.19);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function olderDragonFace(
  a: Art,
  stage: Exclude<DragonStage, "hatchling">,
  variant: DragonVariant,
  colors: string[],
  fin: THREE.BufferGeometry,
) {
  const skull = new THREE.Group(),
    elder = stage === "master";
  const [, , , , mane, face] = colors,
    muzzle = elder ? 0.65 : 0.54;
  const cream = blend(face, ivory, 0.36),
    maneTip = blend(mane, "#d9b574", 0.24);
  const temporary: THREE.BufferGeometry[] = [];
  a.oval(skull, face, 0.07, 0.105, 0, 0.37, 0.28, 0.29);
  a.oval(skull, face, 0.15, -0.013, 0, 0.3, 0.22, 0.26);
  a.oval(skull, dark, muzzle - 0.03, -0.06, 0, 0.3, 0.089, 0.179);
  a.oval(skull, cream, muzzle - 0.043, -0.119, 0, 0.279, 0.082, 0.176);
  a.oval(
    skull,
    face,
    muzzle - 0.071,
    0.033,
    0,
    0.39,
    0.127,
    0.198,
  );
  // A raised nasal ridge carries the brow into the muzzle; the nostrils sit in softer cheeks.
  a.oval(skull, face, muzzle * 0.55, 0.19, 0, 0.25, 0.089, 0.159).rotation.z =
    -0.27;
  const snout = muzzle + 0.185;
  for (const s of [-1, 1]) {
    a.oval(skull, face, snout, 0.092, s * 0.094, 0.121, 0.094, 0.114);
    a.oval(skull, dark, snout + 0.077, 0.136, s * 0.128, 0.046, 0.018, 0.032).rotation.z = -0.24;
    const cheek = blend(face, ivory, 0.3);
    for (let i = 0; i < 3; i++) {
      const bx = 0.077 + 0.052 * i,
        by = -0.028 - 0.016 * i,
        bz = s * (0.25 - 0.012 * i);
      temporary.push(
        tendril(
          a,
          skull,
          cheek,
          [
            [bx, by + 0.036, bz],
            [bx + 0.025, by + 0.008, bz + s * 0.011],
            [bx + 0.055, by + 0.012, bz],
          ],
          0.01,
        ),
      );
    }
    a.cone(skull, ivory, muzzle + 0.015, -0.068, s * 0.149, 0.038, 0.005, 0.104, 9);
    if (elder) a.cone(skull, ivory, muzzle - 0.137, -0.073, s * 0.147, 0.029, 0.003, 0.083, 9);
    const eye = group(skull, 0.218, 0.162, s * 0.217);
    eye.rotation.y = s * 0.37;
    const r = 0.092;
    a.oval(eye, "#473c35", 0, 0, 0, r * 1.12, r, 0.06);
    a.oval(eye, "#fff1d1", 0.005, 0.003, s * 0.031, r, r * 0.88, 0.048);
    a.oval(eye, "#d8a64e", 0.039, 0.003, s * 0.064, r * 0.63, r * 0.7, 0.031);
    a.oval(eye, "#252b29", 0.046, 0.004, s * 0.082, r * 0.28, r * 0.59, 0.019);
    a.oval(eye, "#fff8de", 0.059, 0.039, s * 0.097, r * 0.16, r * 0.18, 0.012);
    temporary.push(
      tendril(
        a,
        skull,
        mane,
        [
          [0.301, 0.239, s * 0.202],
          [0.193, 0.307, s * 0.231],
          [0.055, 0.29, s * 0.257],
          [-0.029, 0.308, s * 0.254],
        ],
        0.052,
      ),
    );
    const ear = group(skull, -0.15, 0.23, s * 0.233);
    ear.rotation.set(s * 0.76, 0, 0.32);
    a.shape(ear, fin, face, [0, 0, 0], [0.28, 0.23, 0.24]);
    for (let j = 0; j < 5; j++) {
      const angle = -0.75 + j * 0.39,
        size = 0.48 * (1 - 0.055 * j);
      const leaf = group(
        skull,
        -0.174 + 0.023 * j,
        0.095 + Math.sin(angle) * 0.24,
        s * (0.135 + Math.cos(angle) * 0.12),
      );
      leaf.rotation.set(s * (1.42 - angle), 0, 0.88);
      a.shape(leaf, fin, j % 2 ? mane : maneTip, [0, 0, 0], [size * 0.9, size, size * 0.72]);
    }
    const root: Point = [-0.087, 0.283, s * 0.153];
    const path: Point[] = elder
      ? [
          root,
          [-0.17, 0.49, s * 0.2],
          [-0.3, 0.59, s * 0.32],
          [-0.4, 0.72, s * 0.43],
          [-0.39, variant === "mountain" ? 0.93 : 0.82, s * 0.47],
        ]
      : [root, [-0.15, 0.43, s * 0.18], [-0.24, 0.56, s * 0.23], [-0.25, 0.64, s * 0.3]];
    temporary.push(tendril(a, skull, "#d6ab67", path, elder ? 0.07 : 0.056));
    if (elder) {
      temporary.push(
        tendril(a, skull, "#d5a968", [path[2], [-0.22, 0.72, s * 0.35], [-0.19, 0.81, s * 0.36]], 0.043),
      );
      temporary.push(
        tendril(a, skull, ivory, [path[3], [-0.55, 0.75, s * 0.47], [-0.63, 0.85, s * 0.5]], 0.03),
      );
    }
    const w = elder ? 1.09 : 0.83;
    const whisker: Point[] = [
      [snout, 0.035, s * 0.145],
      [snout + 0.12 * w, 0.009, s * 0.34],
      [snout + (variant === "river" ? 0.06 : 0.18) * w, -0.095, s * (0.34 + 0.17 * w)],
      [snout - 0.17 * w, -0.14, s * (0.31 + 0.37 * w)],
      [snout - 0.3 * w, -0.015, s * (0.33 + 0.43 * w)],
      [snout - 0.25 * w, 0.065, s * (0.31 + 0.41 * w)],
    ];
    temporary.push(tendril(a, skull, "#dcb66d", whisker, 0.023));
    temporary.push(
      tendril(
        a,
        skull,
        mane,
        [
          [-0.04, -0.094, s * 0.125],
          [-0.095, -0.298, s * 0.143],
          [-0.23, -(elder ? 0.48 : 0.36), s * 0.165],
          [-0.34, -(elder ? 0.47 : 0.33), s * 0.195],
        ],
        elder ? 0.076 : 0.056,
      ),
    );
  }
  const mesh = a.bake(skull);
  temporary.forEach((g) => g.dispose());
  return mesh;
}

function olderDragonLeg(a: Art, height: number, front: boolean, side: number) {
  const root = new THREE.Group(),
    flesh = new THREE.Group(),
    legs = DRAGON_TRAITS.legs;
  root.name = "dragon-leg-" + (front ? "front" : "hind") + "-" + (side === 1 ? "near" : "far");
  const hip: Point = [front ? 0 : -0.055, -0.085, side * 0.14];
  const knee: Point = [front ? -0.23 : 0.19, -height * 0.45, side * 0.39];
  const hock: Point = [front ? 0.05 : -0.19, -height * 0.77, side * 0.55];
  const wrist: Point = [front ? 0.23 : -0.13, -height + 0.095, side * 0.55];
  const upper = tendril(
    a,
    flesh,
    legs,
    [hip, [THREE.MathUtils.lerp(hip[0], knee[0], 0.4), -height * 0.23, side * 0.28], knee],
    front ? 0.12 : 0.154,
    0.7,
  );
  const lower = tendril(
    a,
    flesh,
    legs,
    [
      knee,
      [THREE.MathUtils.lerp(knee[0], hock[0], 0.55), -height * 0.63, side * 0.49],
      hock,
      wrist,
    ],
    0.099,
    0.53,
  );
  a.oval(flesh, legs, ...hip, front ? 0.143 : 0.185, front ? 0.135 : 0.156, 0.12);
  a.oval(flesh, legs, ...knee, 0.088, 0.08, 0.084);
  a.oval(flesh, legs, ...hock, 0.074, 0.061, 0.067);
  root.add(a.bake(flesh));
  upper.dispose();
  lower.dispose();
  const paw = group(root, ...wrist),
    toes = new THREE.Group();
  paw.name = "dragon-paw-" + (front ? "front" : "hind") + "-" + (side === 1 ? "near" : "far");
  a.oval(toes, legs, 0.063, -0.032, 0, 0.136, 0.059, 0.107);
  const claws: THREE.BufferGeometry[] = [];
  for (const spread of [-1, 0, 1]) {
    const knuckle: Point = [0.163 - 0.017 * Math.abs(spread), -0.033, spread * 0.096];
    const clawRoot: Point = [0.224 - 0.02 * Math.abs(spread), -0.05, spread * 0.146];
    claws.push(tendril(a, toes, legs, [[0.055, -0.027, spread * 0.06], knuckle, clawRoot], 0.043, 0.51));
    claws.push(
      tendril(
        a,
        toes,
        ivory,
        [
          clawRoot,
          [clawRoot[0] + 0.026, -0.045, spread * 0.152],
          [clawRoot[0] + 0.061, -0.08, spread * 0.159],
        ],
        0.028,
      ),
    );
  }
  paw.add(a.bake(toes));
  claws.forEach((g) => g.dispose());
  return root;
}

export function createLivingDragon(state: MuralState) {
  const stage = state.stage ?? "master",
    baby = stage === "hatchling",
    elder = stage === "master";
  const colors = ["#adb1a4", "#d5cdb6", "#7a8278", "#b5b5a3", "#8a9289", "#c1c3ad"].map(
    (fallback, i) => state.paints[i] || fallback,
  );
  const figure = new THREE.Group();
  figure.name = "awakened-dragon";
  figure.userData.stage = stage;
  figure.userData.variant = state.variant;
  figure.userData.paints = [...colors];
  const a = art(),
    fin = finGeometry(state.variant);
  const painted = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.045,
    side: THREE.DoubleSide,
  });
  const texture = scaleTexture(colors, baby);
  const skin = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.68, metalness: 0.045 });
  const enamel = new THREE.MeshStandardMaterial({
    color: colors[2],
    roughness: 0.59,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const resting = new THREE.CatmullRomCurve3(
    poses[stage].map(
      ([x, y, z]) =>
        new THREE.Vector3(
          x,
          y + (state.variant === "mountain" ? 0.045 : 0),
          z * (state.variant === "river" ? 1.28 : 1),
        ),
    ),
  );
  const wall = paintedSpine(state, bands + 1).map(
    (p) => new THREE.Vector3(p.x - landing.x, p.y - floor, 0.04 - landing.z),
  );
  const rest = Array.from({ length: bands + 1 }, (_, i) => resting.getPointAt(i / bands)),
    centers = rest.map((p) => p.clone());
  const radii = centers.map((_, i) => {
    const u = i / bands;
    if (baby) return 0.018 + 0.151 * smooth(u, 0, 0.53) + 0.174 * Math.exp(-((u - 0.727) ** 2) / 0.019);
    const swell = 0.067 * Math.sin(Math.PI * u) ** 2;
    return 0.014 + 0.16 * Math.sin((Math.min(1, u * 1.8) * Math.PI) / 2) + swell;
  });
  const positions = new THREE.BufferAttribute(new Float32Array((bands + 1) * (sides + 1) * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  const normals = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  const uv: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= bands; i++)
    for (let j = 0; j <= sides; j++) {
      uv.push(i / bands, j / sides);
      if (i < bands && j < sides) {
        const v = i * (sides + 1) + j;
        indices.push(v, v + 1, v + sides + 1, v + 1, v + sides + 2, v + sides + 1);
      }
    }
  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setIndex(indices);
  bodyGeo.setAttribute("position", positions);
  bodyGeo.setAttribute("normal", normals);
  bodyGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const body = new THREE.Mesh(bodyGeo, skin);
  body.name = "dragon-scaled-body";
  body.frustumCulled = false;
  figure.add(body);
  const finSlots: number[] = [];
  for (let i = 3; i < bands - 2; i += baby ? 4 : elder ? 2 : 3) finSlots.push(i);
  const crest = new THREE.InstancedMesh(fin, enamel, finSlots.length + (baby ? 0 : 3));
  crest.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crest.frustumCulled = false;
  figure.add(crest);
  const plume = baby ? hatchlingTailPlume(a, colors[2]) : null;
  if (plume) figure.add(plume);
  const head = group(figure);
  head.name = "dragon-head";
  head.add(baby ? hatchlingFace(a, colors, state.variant) : olderDragonFace(a, stage, state.variant, colors, fin));
  const bubbleAnchor = group(head, 0.11, baby ? 0.77 : elder ? 1.0 : 0.79, 0);
  const focus = group(figure);
  const limbs: { limb: THREE.Group; slot: number; side: number; front: boolean }[] = [];
  for (const front of [false, true])
    for (const side of [-1, 1]) {
      const slot = front ? 38 : baby ? 32 : 25;
      const limb = baby ? hatchlingLeg(a, rest[slot].y, front, side) : olderDragonLeg(a, rest[slot].y, front, side);
      figure.add(limb);
      limbs.push({ limb, slot, side, front });
    }
  figure.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== body && obj !== crest) obj.material = painted;
  });
  a.dispose();
  const shadowMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { alpha: { value: 0 } },
    vertexShader:
      "varying vec2 vGround;void main(){vGround=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 vGround;uniform float alpha;void main(){vec2 p=2.*vGround-1.;float f=1.-smoothstep(.18,1.,dot(p,p));gl_FragColor=vec4(.16,.13,.095,alpha*f);}",
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.name = "dragon-ground-shadow";
  const tangent = new THREE.Vector3(),
    forward = new THREE.Vector3(),
    up = new THREE.Vector3(),
    point = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const basis = new THREE.Matrix4(),
    decoration = new THREE.Object3D(),
    lateral = new THREE.Vector3(0, 0, 1);
  const unit = Array.from({ length: sides + 1 }, (_, j) => [
    Math.cos((j * 2 * Math.PI) / sides),
    Math.sin((j * 2 * Math.PI) / sides),
  ]);
  function frame(i: number) {
    tangent.subVectors(centers[Math.min(bands, i + 1)], centers[Math.max(0, i - 1)]).normalize();
    forward.copy(lateral).addScaledVector(tangent, -tangent.z).normalize();
    up.crossVectors(forward, tangent).normalize();
  }
  const surfaces = [painted, skin, enamel];
  let previousTime = -1,
    previousReduced = false;
  function pose(elapsed: number, reduced: boolean) {
    const s = THREE.MathUtils.clamp(elapsed, 0, FINALE.end);
    if (previousTime === s && previousReduced === reduced) return;
    previousTime = s;
    previousReduced = reduced;
    const land = smooth(s, 0.15, FINALE.landed);
    const bow = smooth(s, 3.34, 4.35) * (1 - smooth(s, 4.78, 5.72));
    const wave = smooth(s, 3.42, 4.22) * (1 - smooth(s, 5.04, 5.82));
    const lift = smooth(s, FINALE.takeoff, FINALE.takeoff + 0.7);
    const air = THREE.MathUtils.clamp((s - FINALE.takeoff) / (FINALE.end - FINALE.takeoff), 0, 1);
    const crouch = smooth(s, 6.2, FINALE.takeoff) * (1 - lift);
    const depth = 0.055 + 0.945 * smooth(s, 0.12, 1.3);
    const alpha = baby ? smooth(s, 0.18, 0.5) : smooth(s, 0.075, 0.79);
    figure.visible = alpha > 0;
    shadow.visible = s > 0.5 && air < 0.85;
    figure.userData.phase =
      s < 1.16
        ? "emerging"
        : s < FINALE.landed
          ? "landing"
          : s < 3.34
            ? "grounded"
            : s < 5.72
              ? "greeting"
              : s < FINALE.takeoff
                ? "grounded"
                : "flying";
    const translucent = !baby && alpha < 1;
    const stippled = baby && alpha < 1;
    for (const m of surfaces) {
      if (m.transparent !== translucent || m.alphaHash !== stippled) {
        m.transparent = translucent;
        m.depthWrite = !translucent;
        m.alphaHash = stippled;
        m.needsUpdate = true;
      }
      m.opacity = alpha;
    }
    figure.position.set(
      landing.x + air * (1.8 + 4.1 * air),
      floor + air * (3.7 + 4.0 * air),
      landing.z + 0.32 * Math.sin(Math.PI * air) - 4.8 * air * air,
    );
    figure.scale.setScalar(1 - 0.29 * air);
    figure.rotation.set(0, 0.42 * air, 0.29 * Math.sin(Math.PI * air) + 0.16 * air);
    shadow.position.set(landing.x + (baby ? -0.35 : -0.67) + air * 1.1, floor + 0.032, landing.z - 0.13);
    shadow.scale.set((baby ? 2.62 : elder ? 3.95 : 3.11) * (1 - air * 0.45), 1.36 * (1 - air * 0.5), 1);
    shadowMaterial.uniforms.alpha.value = 0.29 * land * (1 - smooth(air, 0, 0.68));
    const breath = reduced ? 0 : 0.018 * Math.sin(s * 2.35) * land * (1 - lift);
    for (let i = 0; i <= bands; i++) {
      const u = i / bands,
        progress = smooth(s, (baby ? 0.23 : 0.09) + 0.45 * (1 - u), FINALE.landed - 0.44 * u);
      const neck = smooth(u, 0.66, 1);
      centers[i].lerpVectors(wall[i], rest[i], progress);
      centers[i].y += (-0.3 * bow - 0.13 * crouch) * neck + breath * neck;
      centers[i].z += progress * (neck * 0.13 * bow);
      if (baby && !reduced) {
        // The end of the curled tail follows its rump a beat later at lift-off.
        const tip = (1 - smooth(u, 0, 0.37)) * progress;
        centers[i].y += tip * (0.064 * Math.sin(s * 2.5) + lift * 0.16);
        centers[i].x -= tip * lift * 0.19;
      }
      if (!reduced) {
        centers[i].y +=
          progress * (0.036 + 0.17 * lift) * Math.sin(s * (lift ? 3.3 : 1.7) - u * 9) * (1 - u) ** 1.2;
        centers[i].z += progress * (0.075 + 0.17 * lift) * Math.sin(s * 1.65 - u * 7) * (1 - u);
      }
      centers[i].y += lift * (0.21 * u - 0.07);
    }
    for (let i = 0; i <= bands; i++) {
      frame(i);
      const r = radii[i], width = (baby ? 0.92 : 1.015) * r;
      for (let j = 0; j <= sides; j++) {
        const [c, h] = unit[j],
          v = i * (sides + 1) + j;
        point
          .copy(up)
          .multiplyScalar(c * r)
          .addScaledVector(forward, h * width);
        point.z *= depth;
        point.add(centers[i]);
        positions.setXYZ(v, point.x, point.y, point.z);
        normal
          .copy(up)
          .multiplyScalar(c / r)
          .addScaledVector(forward, h / width);
        normal.z /= depth;
        normal.normalize();
        normals.setXYZ(v, normal.x, normal.y, normal.z);
      }
    }
    positions.needsUpdate = true;
    normals.needsUpdate = true;
    for (let k = 0; k < finSlots.length; k++) {
      const i = finSlots[k];
      frame(i);
      const r = radii[i];
      decoration.position.copy(centers[i]).addScaledVector(up, r * 0.9);
      basis.makeBasis(tangent, up, forward);
      decoration.quaternion.setFromRotationMatrix(basis);
      decoration.scale.set(
        r * (baby ? 0.93 : 0.82),
        r * (state.variant === "mountain" ? 1.22 : baby ? 0.78 : 0.97),
        r * 0.85 * depth,
      );
      decoration.updateMatrix();
      crest.setMatrixAt(k, decoration.matrix);
    }
    // Three vanes open around the tapered tail like the plume in the ink drawing.
    frame(0);
    if (plume) {
      plume.position.copy(centers[0]);
      basis.makeBasis(tangent, up, forward);
      plume.quaternion.setFromRotationMatrix(basis);
      plume.scale.z = depth;
    }
    for (let k = 0; !plume && k < 3; k++) {
      decoration.position.copy(centers[0]).addScaledVector(tangent, -0.035);
      basis.makeBasis(tangent, up, forward);
      decoration.quaternion.setFromRotationMatrix(basis);
      decoration.rotateX((k - 1) * 1.16);
      decoration.scale.set(0.35, baby ? 0.19 : 0.3, 0.22 * depth);
      decoration.updateMatrix();
      crest.setMatrixAt(finSlots.length + k, decoration.matrix);
    }
    crest.instanceMatrix.needsUpdate = true;
    head.position.copy(centers[bands]);
    const turn = smooth(s, 0.16, 1.95);
    head.rotation.order = "YXZ";
    if (baby) head.rotation.set(0, -0.12 - 0.29 * turn - 0.075 * bow + 0.34 * air, -0.285 * bow + 0.12 * lift);
    else head.rotation.set(0, -0.13 - 0.77 * turn - 0.27 * bow + 0.72 * air, -0.51 * bow + 0.14 * lift);
    const headSize = (baby ? 1.05 : elder ? 1.13 : 0.98) * (0.84 + 0.16 * turn);
    head.scale.set(headSize, headSize, headSize * depth);
    for (const { limb, slot, side, front } of limbs) {
      limb.position.copy(centers[slot]);
      // Plant both pairs at floor height throughout the bow. One forepaw lifts in greeting.
      limb.position.y = THREE.MathUtils.lerp(limb.position.y, rest[slot].y, land * (1 - lift));
      limb.rotation.set(side * (1 - land) * 0.35, 0, (front ? -0.3 : 0.32) * lift);
      if (front && side === 1) {
        limb.rotation.x -= (baby ? 0.26 : 0.78) * wave;
        limb.rotation.z += (baby ? 0.50 : 0.24) * wave;
      }
      limb.scale.set(1, 0.61 + 0.39 * land, depth);
    }
    focus.position.lerpVectors(centers[elder ? 29 : 28], centers[bands], baby ? 0.57 : 0.43);
    focus.position.y += 0.12;
  }
  function dispose() {
    const geos = new Set<THREE.BufferGeometry>();
    figure.traverse((obj) => {
      if (obj instanceof THREE.Mesh) geos.add(obj.geometry);
    });
    geos.forEach((g) => g.dispose());
    crest.dispose();
    texture.dispose();
    painted.dispose();
    skin.dispose();
    enamel.dispose();
    shadow.geometry.dispose();
    shadowMaterial.dispose();
    figure.removeFromParent();
    shadow.removeFromParent();
    figure.clear();
  }
  pose(0, true);
  return { figure, shadow, pose, focus, bubbleAnchor, dispose };
}
