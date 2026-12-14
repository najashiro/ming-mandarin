import { SplineCurve, Vector2 } from "three";

export type DragonVariant = "river" | "cloud" | "mountain";
export type MuralState = {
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
const ink = "#332d29";
const bone = "#f3e3ba";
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
    leg(s[79], true)[2], headPoint(variant, -46, 4), headPoint(variant, 44, 3), headPoint(variant, 36, -8)]
    .map(({ x, y }) => ({ x: x / W, y: y / H }));
}
export const MURAL_TARGETS: Record<DragonVariant, readonly Point[]> = {
  river: targets("river"), cloud: targets("cloud"), mountain: targets("mountain"),
};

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
function body(ctx: Context, variant: DragonVariant, fills: string[]) {
  const samples = curves[variant];
  drawLimb(ctx, samples[28], false, fills[3], true); drawLimb(ctx, samples[83], true, fills[3], true);

  // The dorsal spikes follow the spine tangent even where the dragon doubles back.
  for (let i = 3; i < 99; i += 2) {
    const s = samples[i], height = 6 + s.width * (variant === "mountain" ? 0.63 : 0.38);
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
    const rows = 3, h = 1.45 * w / rows;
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
  ctx.restore();
  drawLimb(ctx, samples[36], false, fills[3]); drawLimb(ctx, samples[79], true, fills[3]);
  const s = samples[0]; ctx.save(); ctx.translate(s.p.x, s.p.y); ctx.rotate(Math.atan2(s.t.y, s.t.x));
  const tail = variant === "mountain" ? "M4 1 Q-14 -1 -23 -12 L-18 -2 L-35 -3 L-20 2 L-28 12 Q-10 9 4 1Z"
    : "M4 0 Q-10 -5 -15 -16 Q-12 -9 -21 -10 Q-31 -12 -35 -18 Q-29 -2 -19 -1 Q-30 4 -34 2 Q-24 15 -14 8 Q-8 4 4 1Z";
  shape(ctx, tail, fills[2], ink, 1.8); ctx.restore();
}

function horns(ctx: Context, variant: DragonVariant) {
  const antlers = variant === "mountain"
    ? ["M-13 -19 Q-24 -46 -47 -61 L-54 -82 L-50 -60 L-72 -74 L-58 -55 Q-30 -36 -27 -16 Z", "M11 -43 L3 -62 L10 -86 L1 -71 L-9 -101 L-5 -66 L-19 -78 L-12 -55 L-1 -38 Z"]
    : ["M-12 -18 Q-29 -34 -58 -39 Q-70 -44 -84 -61 Q-80 -47 -74 -42 Q-87 -39 -93 -46 Q-88 -33 -70 -34 Q-34 -29 -23 -11Z", "M4 -33 Q-4 -53 -24 -62 L-33 -77 L-29 -61 Q-43 -65 -52 -79 Q-47 -60 -28 -53 Q-15 -47 -9 -29Z"];
  for (const horn of antlers) shape(ctx, horn, "#d5ac66", ink, 2.1);
}
function head(ctx: Context, variant: DragonVariant, fills: string[], awake: boolean) {
  const root = curves[variant][100].p;
  ctx.save(); ctx.translate(root.x, root.y); ctx.rotate(designs[variant].angle); ctx.scale(headScale, headScale);
  horns(ctx, variant);
  const mane = variant === "cloud"
    ? "M31 -29 C11 -56 -9 -23 -18 -43 C-23 -34 -23 -26 -20 -22 C-50 -51 -58 -24 -79 -35 C-73 -18 -55 -17 -48 -12 C-77 -15 -79 7 -92 4 Q-84 21 -51 12 C-65 32 -81 30 -82 31 Q-68 49 -39 30 Q-48 58 -59 64 Q-30 67 -12 44 Q-20 66 -5 72 Q2 54 27 49Z"
    : "M30 -29 Q4 -45 -13 -35 L-36 -49 L-32 -34 Q-52 -37 -78 -49 Q-69 -29 -47 -17 Q-75 -22 -91 -13 Q-78 -2 -58 0 Q-78 6 -87 20 Q-67 24 -45 15 Q-51 34 -72 40 Q-42 48 -24 30 Q-29 52 -45 66 Q-16 61 -3 39 Q-4 59 -10 74 Q11 56 30 45Z";
  shape(ctx, mane, fills[4], ink, 2.8);
  shape(ctx, "M-53 -23 Q-33 -16 -20 -5 M-64 8 Q-40 4 -25 -2 M-42 36 Q-26 23 -18 10 M-24 50 Q-5 30 -4 17", "", "rgba(240,209,152,.71)", 2);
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
  const whiskers = ["M99 3 C117 6 120 -21 137 -24 C158 -29 165 -9 151 -8 C144 -8 144 -15 150 -16",
    "M89 9 C112 19 114 54 141 56 C157 58 166 40 157 35"];
  for (const line of whiskers) { shape(ctx, line, "", ink, 3.5); shape(ctx, line, "", "#e2bc77", 1.45); }
  shape(ctx, "M24 36 Q26 51 14 65 Q37 56 40 42 M32 39 Q43 57 35 68 Q58 49 51 43", fills[4], ink, 1.7);
  ctx.restore();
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
  body(ctx, state.variant, fills); head(ctx, state.variant, fills, state.awakened);
}

function marker(canvas: HTMLCanvasElement, state: MuralState) {
  const target = MURAL_TARGETS[state.variant][state.active];
  if (!target || state.awakened) return;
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
