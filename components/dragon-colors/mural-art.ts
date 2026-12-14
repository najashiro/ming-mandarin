import { SplineCurve, Vector2 } from "three";

export type DragonVariant = "river" | "cloud" | "mountain";
export type DragonStage = "hatchling" | "young" | "master";
export type MuralState = {
  stage?: DragonStage;
  variant: DragonVariant;
  paints: (string | null)[];
  active: number;
  awakened: boolean;
};

type Point = { x: number; y: number };
type Pair = [number, number];
type Context = CanvasRenderingContext2D;
type Sample = { p: Vector2; t: Vector2; n: Vector2; width: number };

const W = 900;
const H = 480;
export const DRAGON_TRAITS = {
  legs: "#398665",
  scales: "#3275a7",
  scaleShadow: "#2c618f",
  scaleEdge: "#8fc0cd",
  claws: "#f0deac",
} as const;

const ink = "#332d29";
const bone = DRAGON_TRAITS.claws;
const headScale = 1.09;
const gold = "#bc8c4e";
const resting = ["#adb1a4", "#d5cdb6", "#7a8278", "#b5b5a3", "#8a9289", "#c1c3ad"];

const designs: Record<DragonVariant, { knots: Pair[]; angle: number; sky: string; land: string; sun: string }> = {
  river: {
    knots: [[83, 213], [108, 268], [171, 282], [238, 230], [285, 159], [362, 143], [423, 191], [458, 273], [520, 324], [592, 312], [637, 249], [652, 189], [679, 164]],
    angle: -0.09, sky: "#dfd9bd", land: "#7a9790", sun: "#cd8c6c",
  },
  cloud: {
    knots: [[111, 315], [87, 263], [113, 222], [178, 223], [234, 272], [305, 293], [368, 257], [402, 185], [459, 146], [530, 167], [558, 230], [591, 260], [637, 235], [666, 184]],
    angle: -0.20, sky: "#e2d4c2", land: "#8b8895", sun: "#d89b7c",
  },
  mountain: {
    knots: [[71, 270], [111, 250], [147, 184], [214, 157], [280, 184], [315, 254], [355, 304], [418, 323], [480, 290], [509, 220], [543, 169], [605, 151], [677, 185]],
    angle: 0.08, sky: "#e0d4ac", land: "#8e9478", sun: "#ca9770",
  },
};

function makeSamples(variant: DragonVariant): Sample[] {
  const curve = new SplineCurve(designs[variant].knots.map(([x, y]) => new Vector2(x, y)));
  return Array.from({ length: 101 }, (_, index) => {
    const u = index / 100;
    const t = curve.getTangentAt(u);
    return { p: curve.getPointAt(u), t, n: new Vector2(t.y, -t.x), width: 3 + 35 * Math.pow(u, 0.64) };
  });
}

const curves = { river: makeSamples("river"), cloud: makeSamples("cloud"), mountain: makeSamples("mountain") };
function at(s: Sample, offset: number, ahead = 0): Point {
  return { x: s.p.x + s.n.x * offset + s.t.x * ahead, y: s.p.y + s.n.y * offset + s.t.y * ahead };
}
function headPoint(variant: DragonVariant, x: number, y: number): Point {
  const head = curves[variant][100].p, angle = designs[variant].angle;
  return { x: head.x + headScale * (x * Math.cos(angle) - y * Math.sin(angle)), y: head.y + headScale * (x * Math.sin(angle) + y * Math.cos(angle)) };
}
function leg(s: Sample, front: boolean, distant = false): Point[] {
  const sign = front ? 1 : -1;
  const root = at(s, -s.width * 0.23);
  const span = distant ? 0.81 : 1;
  return [root, { x: root.x + sign * 25 * span, y: root.y + 28 * span }, { x: root.x + sign * 6 * span, y: root.y + 64 * span }, { x: root.x + sign * 15 * span, y: root.y + 76 * span }];
}
function targets(variant: DragonVariant): Point[] {
  const s = curves[variant];
  return [at(s[53], s[53].width * 0.28), at(s[73], -s[73].width * 0.73), at(s[65], s[65].width * 1.13, -4),
    at(s[38], s[38].width * 0.12), headPoint(variant, -46, 4), headPoint(variant, 44, 3), headPoint(variant, 36, -8)]
    .map(({ x, y }) => ({ x: x / W, y: y / H }));
}
export const MURAL_TARGETS: Record<DragonVariant, readonly Point[]> = {
  river: targets("river"), cloud: targets("cloud"), mountain: targets("mountain"),
};

// Coordinates describe the same six paint regions and pupil for every pose.
const hatchlingTargets: Pair[] = [[-40, 28], [5, 65], [-80, 8], [-111, 53], [-10, -24], [98, -13], [73, -48]];
const hatchlingScale = 1.24;
const youngFrame = { x: 95, y: 40, w: 0.80, h: 0.83 };
function hatchlingAngle(variant: DragonVariant) { return designs[variant].angle * 0.56; }

export function muralTarget(state: MuralState): Point | undefined {
  const { variant, active, stage } = state;
  const target = MURAL_TARGETS[variant][active];
  if (!target || state.awakened) return;
  if (stage === "hatchling") {
    const [x, y] = hatchlingTargets[active], angle = hatchlingAngle(variant);
    return { x: (450 + hatchlingScale * (x * Math.cos(angle) - y * Math.sin(angle))) / W,
      y: (234 + hatchlingScale * (x * Math.sin(angle) + y * Math.cos(angle))) / H };
  }
  if (stage === "young") {
    return { x: youngFrame.x / W + target.x * youngFrame.w, y: youngFrame.y / H + target.y * youngFrame.h };
  }
  return target;
}

// Wall-space centerline of the painted animal, in the same frame as the 3D mural.
export function paintedSpine(state: MuralState, count: number): Vector2[] {
  const toWall = (x: number, y: number) => new Vector2(6 * (x / W - 0.5), 3.2 * (0.5 - y / H));
  if (state.stage === "hatchling") {
    // The last point is the hinge of the cheek, just below and behind the painted eye.
    const spine = new SplineCurve([[-130, -4], [-151, 2], [-151, 26], [-125, 49], [-81, 57],
      [-47, 57], [-20, 44], [4, 24], [24, 3], [40, -17], [55, -30]].map(([x, y]) => new Vector2(x, y)));
    const angle = hatchlingAngle(state.variant), c = Math.cos(angle), s = Math.sin(angle);
    return Array.from({ length: count }, (_, i) => {
      const p = spine.getPointAt(i / (count - 1));
      return toWall(450 + hatchlingScale * (p.x * c - p.y * s), 234 + hatchlingScale * (p.x * s + p.y * c));
    });
  }
  const curve = curves[state.variant];
  return Array.from({ length: count }, (_, i) => {
    const u = i * 100 / (count - 1), j = Math.floor(u);
    const p = curve[j].p.clone().lerp(curve[Math.min(j + 1, 100)].p, u - j);
    return state.stage === "young" ? toWall(youngFrame.x + p.x * youngFrame.w, youngFrame.y + p.y * youngFrame.h) : toWall(p.x, p.y);
  });
}

function shape(ctx: Context, d: string, fill: string, stroke = ink, width = 2.3) {
  const path = new Path2D(d);
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
}
function poly(ctx: Context, points: Point[], fill: string, stroke = ink, width = 2) {
  const path = new Path2D();
  points.forEach(({ x, y }, i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
  path.closePath(); ctx.fillStyle = fill; ctx.fill(path);
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(path); }
}
function circle(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
}
function curl(ctx: Context, x: number, y: number, scale: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  shape(ctx, "M-60 10 Q-43 5 -32 7 C-30 -4 -18 -10 -8 -5 C-7 -25 20 -29 26 -10 C40 -15 50 -3 44 6 Q60 4 77 8 Q51 8 28 14 L-56 14 M-16 7 C-5 10 5 5 5 -3 C5 -13 21 -14 23 -4 C24 4 17 8 12 3", "", color, 1.5);
  ctx.restore();
}

export function paintBackdrop(canvas: HTMLCanvasElement, variant: DragonVariant) {
  const ctx = context(canvas), d = designs[variant];
  const gradient = ctx.createLinearGradient(0, 18, W, H);
  gradient.addColorStop(0, "#f5e9cd"); gradient.addColorStop(0.62, d.sky); gradient.addColorStop(1, "#d5be95");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.rect(21, 21, W - 42, H - 42); ctx.clip();
  ctx.globalAlpha = 0.44; circle(ctx, variant === "mountain" ? 195 : 325, 111, 48, d.sun);
  ctx.globalAlpha = 0.19;
  for (let band = 0; band < 3; band++) {
    const base = 343 + band * 41, wave = 0.8 + band * 0.17, phase = variant === "river" ? 2 : variant === "cloud" ? 4 : 6;
    const points = Array.from({ length: 99 }, (_, i) => {
      const x = i * 10 - 20;
      const hill = Math.abs(Math.sin(x * 0.011 + phase) + 0.37 * Math.sin(x * 0.047 + band)) * 45 * wave;
      return { x, y: base - hill - Math.sin(x * 0.024 + band * 3) * 14 };
    });
    poly(ctx, [...points, { x: 970, y: H }, { x: -20, y: H }], d.land, "");
  }
  ctx.globalAlpha = 0.5;
  for (const [x, y, size] of [[133, 90, 0.95], [462, 80, 0.7], [775, 345, 0.95], [222, 377, 0.74]]) curl(ctx, x, y, size, d.land);
  ctx.restore();

  // Fine fibres and flecks give the plaster a legible surface without external textures.
  let seed = 98111;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = "rgba(100,63,24,.105)";
  for (let i = 0; i < 4600; i++) ctx.fillRect(random() * W, random() * H, 0.4 + random() * 1.6, 0.35 + random() * 0.7);
  ctx.strokeStyle = "#9e7849"; ctx.lineWidth = 2; ctx.strokeRect(11, 11, W - 22, H - 22);
  ctx.lineWidth = 0.8; ctx.strokeRect(17, 17, W - 34, H - 34);
  for (const [x, y, sx, sy] of [[22, 22, 1, 1], [W - 22, 22, -1, 1], [22, H - 22, 1, -1], [W - 22, H - 22, -1, -1]]) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
    shape(ctx, "M0 64 V0 H90 M7 48 V7 H56 V17 H39 V10 M13 36 V15 H30 V26 H22 V20 M0 53 H12", "", "#98794f", 2.7); ctx.restore();
  }
  ctx.save(); ctx.translate(815, 397); ctx.rotate(-0.04);
  ctx.fillStyle = "#a84f3a"; ctx.fillRect(0, 0, 30, 32);
  ctx.strokeStyle = "#efcdae"; ctx.strokeRect(3, 3, 24, 26);
  ctx.font = 'bold 21px "Songti SC", "Noto Serif CJK SC", serif'; ctx.textAlign = "center";
  ctx.fillStyle = "#efcdae"; ctx.fillText("明", 15, 23); ctx.restore();
}

function drawLimb(ctx: Context, s: Sample, front: boolean, color: string, distant = false) {
  const [root, elbow, wrist, toes] = leg(s, front, distant);
  const sign = front ? 1 : -1;
  const flesh = new Path2D();
  flesh.moveTo(root.x - sign * 8, root.y - 2);
  flesh.quadraticCurveTo(root.x - sign * 9, root.y + 17, elbow.x - sign * 8, elbow.y + 2);
  flesh.bezierCurveTo(elbow.x - sign * 7, elbow.y + 12, wrist.x - sign * 6, wrist.y - 3, wrist.x - sign * 4, wrist.y + 3);
  flesh.lineTo(toes.x - sign * 6, toes.y + 1);
  flesh.quadraticCurveTo(toes.x, toes.y + 5, toes.x + sign * 6, toes.y - 2);
  flesh.lineTo(wrist.x + sign * 5, wrist.y);
  flesh.quadraticCurveTo(wrist.x + sign * 7, wrist.y - 12, elbow.x + sign * 8, elbow.y + 6);
  flesh.quadraticCurveTo(elbow.x + sign * 13, elbow.y - 5, root.x + sign * 10, root.y - 8);
  flesh.closePath();
  ctx.fillStyle = color; ctx.fill(flesh); ctx.lineWidth = 2.25; ctx.strokeStyle = ink; ctx.stroke(flesh);
  if (distant) { ctx.fillStyle = "rgba(48,34,28,.2)"; ctx.fill(flesh); }
  for (const [dx, dy] of [[4, 14], [8, 20], [9, 25]]) {
    ctx.save(); ctx.translate(root.x + sign * dx, root.y + dy); ctx.scale(sign, 1);
    shape(ctx, "M0 0 Q3 4 8 1", "", "rgba(239,216,163,.7)", 1.45); ctx.restore();
  }
  for (const i of [-1, 0, 1]) {
    ctx.save(); ctx.translate(toes.x + sign * (i * 3), toes.y - i); ctx.scale(sign, 1); ctx.rotate(-1 + i * 0.54);
    shape(ctx, "M-2 -3 Q5 -1 7 6 L13 11 Q15 16 12 21 Q12 15 7 12 L1 9 Q-3 8 -4 3Z", color, ink, 1.55);
    shape(ctx, "M8 9 Q16 9 16 18 L12 23 Q14 16 8 13Z", bone, ink, 1.05);
    ctx.restore();
  }
}
export function paintLapisScale(ctx: Context, width: number, height: number, shade: boolean) {
  ctx.save(); ctx.scale(width, height);
  ctx.beginPath(); ctx.moveTo(-1, 0.05); ctx.quadraticCurveTo(-0.88, 0.57, -0.27, 0.72);
  ctx.quadraticCurveTo(0.53, 0.88, 1.02, 0.35); ctx.quadraticCurveTo(0.79, -0.35, 0.07, -0.65);
  ctx.quadraticCurveTo(-0.53, -0.48, -1, 0.05); ctx.closePath();
  ctx.fillStyle = shade ? DRAGON_TRAITS.scaleShadow : DRAGON_TRAITS.scales; ctx.fill();
  ctx.strokeStyle = "#244c63"; ctx.lineWidth = 0.13; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-0.78, 0.24); ctx.quadraticCurveTo(-0.06, 0.82, 0.65, 0.47);
  ctx.strokeStyle = DRAGON_TRAITS.scaleEdge; ctx.lineWidth = 0.15; ctx.stroke(); ctx.restore();
}

function body(ctx: Context, variant: DragonVariant, fills: string[], young: boolean) {
  const samples = curves[variant];
  drawLimb(ctx, samples[28], false, DRAGON_TRAITS.legs, true); drawLimb(ctx, samples[83], true, DRAGON_TRAITS.legs, true);

  // The dorsal spikes follow the spine tangent even where the dragon doubles back.
  for (let i = young ? 5 : 3; i < 99; i += young ? 4 : 2) {
    const s = samples[i], height = young ? 5 + s.width * 0.32 : 6 + s.width * (variant === "mountain" ? 0.63 : 0.38);
    const tip = at(s, s.width + height, -6 - s.width * 0.28);
    if (variant === "cloud") {
      const base = at(s, s.width * 0.81);
      ctx.fillStyle = fills[2]; ctx.strokeStyle = ink; ctx.lineWidth = 1.8; ctx.beginPath();
      ctx.moveTo(base.x, base.y); ctx.quadraticCurveTo(tip.x - 6, tip.y - 4, tip.x, tip.y);
      const end = at(samples[i + 1], samples[i + 1].width); ctx.quadraticCurveTo(end.x + 2, end.y - 7, end.x, end.y + 2); ctx.fill(); ctx.stroke();
    } else {
      poly(ctx, [at(samples[i - 1], s.width * 0.77), tip, at(s, s.width + 3, 2), at(samples[i + 1], s.width * 0.78)], fills[2], ink, 1.7);
    }
  }
  const reverse = [...samples].reverse();
  poly(ctx, [...samples.map(s => at(s, s.width)), ...reverse.map(s => at(s, -s.width))], fills[0], ink, 3.4);
  poly(ctx, [...samples.map(s => at(s, -s.width * 0.37)), ...reverse.map(s => at(s, -s.width * 0.97))], fills[1], ink, 1.6);
  for (let i = 3; i < 99; i += 2) {
    const s = samples[i], w = s.width;
    const a = at(s, -w * 0.38), b = at(s, -w * 0.7, -4), c = at(s, -w * 0.94, -2);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    ctx.strokeStyle = "rgba(65,48,36,.62)"; ctx.lineWidth = 1.25; ctx.stroke();
  }
  // Interlocking scallops run in staggered rows like scales on a carved frieze.
  const flank = new Path2D();
  [...samples.map(s => at(s, s.width * 0.97)), ...reverse.map(s => at(s, -s.width * 0.35))]
    .forEach((point, i) => i ? flank.lineTo(point.x, point.y) : flank.moveTo(point.x, point.y));
  flank.closePath(); ctx.save(); ctx.clip(flank);
  for (let i = 2; i < 99; i += 1) {
    const s = samples[i], w = s.width;
    const spacing = Math.min(10, s.p.distanceTo(samples[i - 1].p)) * 1.08;
    const rows = young ? 2 : 3, h = 1.45 * w / rows;
    for (let row = 0; row < rows; row++) {
      const offset = (row + 0.5) * h - 0.42 * w, shift = (row % 2) * spacing * 0.5;
      ctx.save(); ctx.translate(s.p.x, s.p.y); ctx.transform(s.t.x, s.t.y, s.n.x, s.n.y, 0, 0);
      ctx.beginPath(); ctx.moveTo(shift - spacing * 0.55, offset);
      ctx.quadraticCurveTo(shift, offset - h * 0.75, shift + spacing * 0.55, offset);
      ctx.strokeStyle = "rgba(65,42,29,.52)"; ctx.lineWidth = 1.65; ctx.stroke();
      ctx.translate(0, -1); ctx.strokeStyle = "rgba(246,220,165,.72)"; ctx.lineWidth = 0.93; ctx.stroke();
      ctx.restore();
    }
  }
  // Permanent lapis scales catch the light on the upper flank; the broad base still takes pigment.
  for (let row = 0; row < 2; row++) {
    for (let i = 7 + row; i < 97; i += 2) {
      const sample = samples[i];
      const point = at(sample, sample.width * (row ? 0.39 : 0.73));
      ctx.save(); ctx.translate(point.x, point.y); ctx.transform(sample.t.x, sample.t.y, sample.n.x, sample.n.y, 0, 0);
      paintLapisScale(ctx, (young ? 7.4 : 7.8) * (0.64 + i / 230), 2 + sample.width * 0.27, (i + row) % 3 === 0);
      ctx.restore();
    }
  }
  // The fourth stroke colors the band, framed in fine brass, between the rows of blue scales.
  const cuff = samples.slice(32, 44);
  poly(ctx, [...cuff.map(s => at(s, s.width * 0.985)), ...[...cuff].reverse().map(s => at(s, -s.width * 0.34))], fills[3], "");
  for (let i = 33; i <= 41; i += 2) {
    const s = samples[i], point = at(s, s.width * 0.63);
    ctx.save(); ctx.translate(point.x, point.y); ctx.transform(s.t.x, s.t.y, s.n.x, s.n.y, 0, 0);
    shape(ctx, "M-7 1Q0 -8 7 1", "", "rgba(78,54,31,.53)", 1.3);
    ctx.restore();
  }
  for (const i of [32, 43]) {
    const s = samples[i], a = at(s, s.width * 0.98), b = at(s, -s.width * 0.35);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(s.p.x - s.t.x * 3, s.p.y - s.t.y * 3, b.x, b.y);
    ctx.strokeStyle = "#755e43"; ctx.lineWidth = 3.1; ctx.stroke();
    ctx.strokeStyle = "#efce83"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.restore();
  drawLimb(ctx, samples[36], false, DRAGON_TRAITS.legs); drawLimb(ctx, samples[79], true, DRAGON_TRAITS.legs);
  const s = samples[0]; ctx.save(); ctx.translate(s.p.x, s.p.y); ctx.rotate(Math.atan2(s.t.y, s.t.x));
  const tail = variant === "mountain" ? "M4 1 Q-14 -1 -23 -12 L-18 -2 L-35 -3 L-20 2 L-28 12 Q-10 9 4 1Z"
    : "M4 0 Q-10 -5 -15 -16 Q-12 -9 -21 -10 Q-31 -12 -35 -18 Q-29 -2 -19 -1 Q-30 4 -34 2 Q-24 15 -14 8 Q-8 4 4 1Z";
  shape(ctx, tail, fills[2], ink, 1.8); ctx.restore();
}

function horns(ctx: Context, variant: DragonVariant, stage?: DragonStage) {
  if (stage === "young") {
    shape(ctx, "M-24 -19Q-26 -38 -46 -51Q-29 -51 -15 -33L-12 -19Z M1 -29Q-1 -45 -9 -61Q7 -50 11 -31Z", "#dfb778", ink, 2);
    return;
  }
  if (stage === "master") {
    shape(ctx, "M-38 -39Q-57 -48 -70 -67L-70 -78L-63 -68Q-69 -87 -66 -93Q-62 -71 -46 -56L-49 -69L-37 -48Z M-8 -45Q-14 -59 -14 -74L-11 -81Q-9 -65 -2 -61L-2 -77Q4 -67 4 -51Z", "#bc9054", ink, 2);
  }
  const antlers = variant === "mountain"
    ? ["M-13 -19 Q-24 -46 -47 -61 L-54 -82 L-50 -60 L-72 -74 L-58 -55 Q-30 -36 -27 -16 Z", "M11 -43 L3 -62 L10 -86 L1 -71 L-9 -101 L-5 -66 L-19 -78 L-12 -55 L-1 -38 Z"]
    : ["M-12 -18 Q-29 -34 -58 -39 Q-70 -44 -84 -61 Q-80 -47 -74 -42 Q-87 -39 -93 -46 Q-88 -33 -70 -34 Q-34 -29 -23 -11Z", "M4 -33 Q-4 -53 -24 -62 L-33 -77 L-29 -61 Q-43 -65 -52 -79 Q-47 -60 -28 -53 Q-15 -47 -9 -29Z"];
  for (const horn of antlers) shape(ctx, horn, "#d5ac66", ink, 2.1);
}
function head(ctx: Context, variant: DragonVariant, fills: string[], awake: boolean, stage?: DragonStage) {
  const root = curves[variant][100].p;
  ctx.save(); ctx.translate(root.x, root.y); ctx.rotate(designs[variant].angle); ctx.scale(headScale, headScale);
  horns(ctx, variant, stage);
  ctx.save(); if (stage === "young") ctx.scale(0.7, 0.78);
  const mane = variant === "cloud"
    ? "M31 -29 C11 -56 -9 -23 -18 -43 C-23 -34 -23 -26 -20 -22 C-50 -51 -58 -24 -79 -35 C-73 -18 -55 -17 -48 -12 C-77 -15 -79 7 -92 4 Q-84 21 -51 12 C-65 32 -81 30 -82 31 Q-68 49 -39 30 Q-48 58 -59 64 Q-30 67 -12 44 Q-20 66 -5 72 Q2 54 27 49Z"
    : "M30 -29 Q4 -45 -13 -35 L-36 -49 L-32 -34 Q-52 -37 -78 -49 Q-69 -29 -47 -17 Q-75 -22 -91 -13 Q-78 -2 -58 0 Q-78 6 -87 20 Q-67 24 -45 15 Q-51 34 -72 40 Q-42 48 -24 30 Q-29 52 -45 66 Q-16 61 -3 39 Q-4 59 -10 74 Q11 56 30 45Z";
  shape(ctx, mane, fills[4], ink, 2.8);
  shape(ctx, "M-53 -23 Q-33 -16 -20 -5 M-64 8 Q-40 4 -25 -2 M-42 36 Q-26 23 -18 10 M-24 50 Q-5 30 -4 17", "", "rgba(240,209,152,.71)", 2);
  ctx.restore();
  // Ear, bony brow, cheek, open jaw, teeth and two tapering whiskers.
  shape(ctx, "M-4 -15 Q-22 -30 -50 -25 Q-36 -11 -13 1Z", fills[5]); shape(ctx, "M-37 -22 Q-24 -21 -14 -12", "", gold, 1.9);
  shape(ctx, "M3 4 Q4 26 22 35 Q37 58 65 49 Q92 44 99 32 Q90 36 79 31 L67 29 L54 24 Q44 7 27 4Z", fills[5]);
  shape(ctx, "M33 18 Q48 28 69 30 Q84 31 92 23 Q91 38 64 42 Q45 47 33 33Z", "#613c34", ink, 1.6);
  shape(ctx, "M43 36 Q58 35 68 39 Q56 45 46 42Z", "#bc7867", ink, 1);
  shape(ctx, "M-12 -2 Q-5 -27 9 -31 Q16 -40 26 -37 Q32 -28 48 -27 Q61 -23 65 -13 Q71 -7 84 -10 L95 -16 Q112 -19 118 -8 Q123 3 108 10 L94 13 L91 20 Q75 28 58 19 Q46 19 39 26 Q32 35 20 30 Q24 39 20 45 Q9 41 3 31 Q-6 31 -17 22 Q-12 13 -15 8 Q-25 8 -31 16 Q-31 2 -12 -2Z", fills[5], ink, 3);
  shape(ctx, "M79 20 L84 33 Q88 27 88 18 M96 12 L96 23 L102 10", bone, ink, 1.5);
  shape(ctx, "M26 -11 Q36 -23 48 -14 Q46 -2 34 1 Q26 1 24 -5Z", "#eee4c3", ink, 2.7);
  if (awake) { circle(ctx, 36, -8, 5.3, "#181c1a"); circle(ctx, 38, -10, 1.6, "#fff8d9"); }
  shape(ctx, "M15 -15 Q19 -31 32 -33 L27 -26 Q48 -34 57 -22 Q45 -23 39 -18 Q23 -19 15 -10Z", fills[4], ink, 1.6);
  shape(ctx, "M101 -9 Q107 -15 114 -9 Q109 -8 106 -4Z", ink, "", 0);
  shape(ctx, "M51 8 Q62 2 76 6 M61 12 Q69 10 79 12 M9 11 Q14 3 20 4 M13 16 Q19 10 24 12", "", "rgba(80,58,35,.72)", 1.8);
  const whiskers = stage === "young" ? ["M99 3Q110 7 117 -4Q126 -14 134 -8", "M89 9Q110 18 113 33Q117 42 123 39"] : ["M99 3 C117 6 120 -21 137 -24 C158 -29 165 -9 151 -8 C144 -8 144 -15 150 -16",
    "M89 9 C112 19 114 54 141 56 C157 58 166 40 157 35"];
  for (const line of whiskers) { shape(ctx, line, "", ink, 3.5); shape(ctx, line, "", "#e2bc77", 1.45); }
  if (stage === "master") {
    shape(ctx, "M20 38Q21 73 -12 83Q12 81 23 68Q11 90 -5 98Q22 92 38 56Z", fills[4], ink, 2.1);
    shape(ctx, "M3 82Q17 75 23 65", "", gold, 1.2);
  }
  shape(ctx, "M24 36 Q26 51 14 65 Q37 56 40 42 M32 39 Q43 57 35 68 Q58 49 51 43", fills[4], ink, 1.7);
  ctx.restore();
}

// The hatchling sits upright on its haunches, with its tail curled up off the ground.
function hatchling(ctx: Context, variant: DragonVariant, fills: string[], awake: boolean) {
  const [scales, belly, crest, cuff, mane, face] = fills;
  const feet = DRAGON_TRAITS.legs;
  // Far hind paw and raised forepaw.
  shape(ctx, "M-30 64Q-49 58 -57 77Q-63 91 -52 94L-32 90L-20 78Z M42 28Q66 23 66 6Q65 1 69 2L73 10Q76 4 80 7Q83 11 81 17Q87 15 87 22Q81 36 61 43L46 43Z", feet);
  shape(ctx, "M67 17Q73 22 79 17 M-51 87Q-46 78 -41 82", "", "rgba(239,216,163,.72)", 1.5);
  // Curled tail with a tiny forked plume.
  shape(ctx, "M-45 66C-78 82 -135 69 -154 40C-173 12 -156 -18 -133 -14C-119 -12 -119 2 -128 8Q-137 13 -139 5Q-141 0 -136 -2C-149 -1 -154 14 -142 30C-119 52 -85 36 -64 30Z", scales, ink, 3.1);
  shape(ctx, "M-146 26Q-123 64 -69 45L-57 62Q-108 82 -141 52Q-153 40 -156 31Z", belly, ink, 1.8);
  shape(ctx, "M-139 45L-137 54M-127 51L-125 61M-114 56L-111 64M-100 57L-98 67", "", "rgba(72,52,34,.66)", 1.15);
  const plume = variant === "cloud" ? "M-134 -11Q-132 -24 -122 -22Q-119 -31 -113 -30Q-113 -20 -119 -16Q-112 -17 -108 -13Q-116 -6 -130 -5Z"
    : variant === "river" ? "M-136 -11Q-132 -28 -118 -31Q-122 -24 -121 -19Q-115 -24 -109 -21Q-116 -11 -130 -6Z"
    : "M-135 -9L-128 -29L-125 -22L-113 -33L-119 -17L-111 -18L-129 -6Z";
  shape(ctx, plume, crest, ink, 2);
  // A wide wrapped band is exposed between the curled tip and the haunch.
  shape(ctx, "M-121 45Q-108 49 -96 46L-91 68Q-106 70 -120 63Z", cuff, "#9b784d", 1.7);
  shape(ctx, "M-120 45Q-116 55 -120 63 M-96 46Q-92 58 -91 68", "", "#f3d291", 2.4);
  shape(ctx, "M-119 50Q-115 57 -110 51Q-105 57 -100 51 M-114 59Q-109 65 -104 59", "", "rgba(78,54,31,.53)", 1.1);
  // Soft triangular plates stand proud of the back so the crest is paintable.
  shape(ctx, "M-76 53Q-92 43 -94 25Q-85 26 -79 32Q-91 13 -82 1Q-76 2 -70 8Q-71 -15 -59 -19Q-53 -17 -51 -9Q-49 -35 -36 -37Q-31 -35 -30 -25Q-18 -49 -8 -45Q-4 -39 -8 -26L-41 2L-63 47Z", crest, ink, 2.65);
  // Round torso and segmented cream belly, with a few large, downy scales.
  shape(ctx, "M-3 -38Q28 -54 49 -37Q70 -16 62 13Q58 32 64 57Q69 85 46 96Q16 107 -28 96Q-56 94 -72 77Q-88 58 -80 27Q-74 -6 -51 -20Q-25 -35 -3 -38Z", scales, ink, 3.2);
  shape(ctx, "M42 -15Q58 -16 58 2Q53 27 62 53Q70 84 46 95Q15 103 -11 93Q-31 83 -24 56Q-17 33 0 22Q19 9 27 -6Z", belly, ink, 2.2);
  shape(ctx, "M13 14Q28 29 56 18 M-3 25Q21 44 56 34 M-16 41Q11 60 59 51 M-22 57Q1 78 60 68 M-23 72Q4 91 50 84", "", "rgba(80,53,34,.56)", 1.65);
  for (const [x, y, size] of [[-58, 11, 1], [-43, 0, 1.05], [-29, 12, .92], [-47, 22, 1.12], [-63, 35, .8], [-36, 38, 1], [-66, 51, .7], [-49, 53, .85]]) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    shape(ctx, "M-6 2Q-1 8 5 1", "", ink, 1.6);
    shape(ctx, "M-6 0Q-1 5 5 0", "", "rgba(251,223,172,.8)", 1.5);
    ctx.restore();
  }

  shape(ctx, "M-53 69Q-65 58 -69 75Q-72 87 -71 95Q-69 104 -55 105L-35 104Q-27 101 -30 96Q-32 90 -41 90Q-36 74 -47 67Z M40 65Q47 61 52 69Q56 77 50 88Q64 86 70 94Q74 102 62 105Q45 109 31 103Q24 97 29 85Z", feet, ink, 2.5);
  shape(ctx, "M-51 103Q-52 97 -48 96M-41 102Q-43 98 -40 95M53 104Q52 99 57 96M63 102Q62 97 65 96", "", ink, 1.4);
  shape(ctx, "M4 24Q7 17 14 17Q24 18 21 28L9 43Q13 42 15 45Q16 49 10 53Q5 58 -1 58Q-8 55 -7 49Z", feet, ink, 2.1);
  shape(ctx, "M3 49Q6 51 9 50M-1 54Q1 56 4 55", "", "rgba(235,203,153,.9)", 1.35);
  for (const [x, y, angle] of [[-59, 5, -0.57], [-44, -7, -0.47], [-28, -17, -0.42],
    [-67, 23, -0.65], [-51, 12, -0.60], [-36, 0, -0.47], [-20, -10, -0.42],
    [-72, 42, -0.76], [-60, 32, -0.64]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); paintLapisScale(ctx, 8.5, 8.1, x % 3 === 0); ctx.restore();
  }
  // Pale claw tips show against the jade even on the stubby hatchling feet.
  for (const [x, y] of [[-48, 101], [-38, 100], [55, 101], [64, 99]]) {
    ctx.save(); ctx.translate(x, y); shape(ctx, "M-3 -2Q0 -5 3 -1L4 2Q1 1 -2 2Z", bone, "", 0); ctx.restore();
  }
  // Different neck ruffs retain the river, mountain and cloud families.
  const ruff = variant === "mountain" ? "M34 -82Q13 -85 1 -81L8 -73L-19 -76L-10 -63L-27 -56L-14 -49L-30 -33L-11 -32L-18 -13L1 -17L-4 5L13 -1L20 11L33 -4L43 -27Z"
    : variant === "river" ? "M38 -82Q12 -88 -7 -82Q4 -73 -2 -72Q-20 -78 -27 -64Q-15 -64 -14 -57Q-31 -55 -33 -40Q-19 -42 -16 -37Q-34 -24 -23 -13Q-16 -22 -6 -19Q-16 -3 -5 7Q0 -4 10 -4Q8 12 19 18Q25 5 37 1L46 -31Z"
    : "M35 -81Q14 -92 0 -81Q-13 -82 -16 -69Q-31 -66 -25 -55Q-37 -48 -28 -37Q-38 -23 -22 -19Q-25 -5 -9 -6Q-8 7 7 3Q13 17 24 9Q34 12 43 -5Z";
  shape(ctx, ruff, mane, ink, 2.8);
  shape(ctx, "M-16 -49Q-4 -54 7 -52M-15 -29Q-5 -37 7 -35M-7 -12Q-1 -19 8 -21", "", "rgba(247,220,169,.78)", 1.8);

  // Two rounded horn buds; the snout and cheeks are much shorter than the mature animal's.
  shape(ctx, "M16 -81Q7 -97 12 -102Q20 -110 29 -96L35 -83Z M53 -83Q54 -104 62 -106Q73 -106 71 -91L67 -80Z", "#d7b674", ink, 2.3);
  shape(ctx, "M17 -98L22 -92M62 -101L61 -95", "", "#f6dfaa", 2.6);
  shape(ctx, "M5 -58Q-14 -76 -28 -65Q-18 -45 4 -43Z", face, ink, 2.4);
  shape(ctx, "M-20 -63Q-9 -62 -4 -55", "", gold, 2);
  shape(ctx, "M7 -62Q13 -87 46 -90Q77 -94 93 -70Q101 -58 100 -49Q104 -43 115 -48Q138 -58 146 -41Q156 -24 133 -15Q126 -13 121 -14Q111 9 82 14Q53 21 29 9Q8 5 7 -11Q-9 -18 -2 -34Q-6 -49 7 -62Z", face, ink, 3);
  // Large single eye. The pupil is absent until the player's final stroke.
  shape(ctx, "M55 -52Q59 -73 75 -73Q92 -71 90 -51Q87 -29 72 -28Q58 -27 55 -40Z", "#fff3d4", ink, 2.8);
  if (awake) {
    ctx.save(); ctx.translate(73, -48); ctx.rotate(0.13);
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 13.5, 0, 0, Math.PI * 2); ctx.fillStyle = "#28332d"; ctx.fill();
    circle(ctx, 3, -6, 3.5, "#fff8d9"); circle(ctx, -4, 5, 1.5, "#eedcba"); ctx.restore();
  }
  shape(ctx, "M53 -69Q59 -84 72 -85Q87 -85 94 -71Q83 -78 71 -76Q62 -75 53 -69Z", mane, ink, 1.6);
  shape(ctx, "M109 -30Q122 -23 136 -32M90 -6Q105 -4 116 -15", "", ink, 2.2);
  shape(ctx, "M125 -41Q130 -45 135 -40Q132 -35 127 -36Z", ink, "", 0);
  shape(ctx, "M17 -15Q24 -10 28 -15 M25 -9Q30 -4 37 -8 M39 -19Q47 -14 51 -19", "", "rgba(129,91,53,.64)", 1.55);
  shape(ctx, "M112 -17Q134 2 148 -4Q155 -9 150 -13", "", ink, 2.4);
  shape(ctx, "M112 -17Q134 2 148 -4Q155 -9 150 -13", "", "#e4bf80", 1.05);
}

function context(canvas: HTMLCanvasElement): Context {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo abrir el lienzo del mural.");
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.globalAlpha = 1;
  return ctx;
}
export function paintDragon(canvas: HTMLCanvasElement, state: MuralState, clear = true) {
  const ctx = context(canvas);
  if (clear) ctx.clearRect(0, 0, W, H);
  const fills = resting.map((color, i) => state.paints[i] || color);
  ctx.save();
  if (state.stage === "hatchling") {
    ctx.translate(450, 234); ctx.rotate(hatchlingAngle(state.variant)); ctx.scale(hatchlingScale, hatchlingScale);
    hatchling(ctx, state.variant, fills, state.awakened);
  } else {
    const young = state.stage === "young";
    if (young) { ctx.translate(youngFrame.x, youngFrame.y); ctx.scale(youngFrame.w, youngFrame.h); }
    body(ctx, state.variant, fills, young); head(ctx, state.variant, fills, state.awakened, state.stage);
  }
  ctx.restore();
}

function marker(canvas: HTMLCanvasElement, state: MuralState) {
  const target = muralTarget(state);
  if (!target) return;
  const ctx = context(canvas), x = target.x * W, y = target.y * H;
  for (const [color, width] of [["#504632", 4.5], ["#fff8dd", 2.4]] as const) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    for (let arc = 0; arc < 4; arc++) {
      const a = arc * Math.PI / 2;
      ctx.beginPath(); ctx.arc(x, y, state.active === 6 ? 10 : 15, a + 0.15, a + 1.05); ctx.stroke();
    }
  }
}
export function drawMural(canvas: HTMLCanvasElement, state: MuralState) {
  paintBackdrop(canvas, state.variant); paintDragon(canvas, state, false); marker(canvas, state);
}
export function paintWallDragon(canvas: HTMLCanvasElement, state: MuralState) {
  paintDragon(canvas, state); marker(canvas, state);
}
