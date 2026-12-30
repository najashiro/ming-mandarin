import * as T from 'three';
import { buildNorth, cinema, produce } from './districts';

type Point = [number, number, number];
type Color = string;
const halfPi = Math.PI / 2;
const pi = Math.PI;
const vermilion = '#c14129', red = '#a52e24', oxblood = '#722923', gold = '#efae43';
const slate = '#41465b', blueTile = '#525d74', plaster = '#d4c9b7', stone = '#9c938c';
const greens = ['#79c641', '#a7d649', '#4fa74c', '#bbe350', '#6ab848'];

// Transform the small set of reusable solids straight into one indexed, vertex-coloured mesh.
// This avoids separately cloning, transforming and merging thousands of building parts.
export type Scenery = { tree: typeof tree; lantern: typeof lantern; bicycle: typeof bicycle };
export class Masonry {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private vertex = new T.Vector3();
  private tint = new T.Color();
  private transform = new T.Matrix4();
  private rot = new T.Quaternion();
  private angles = new T.Euler();
  private center = new T.Vector3();
  private size = new T.Vector3();
  private origin = new T.Matrix4();
  private block = new T.BoxGeometry();
  private column = new T.CylinderGeometry(1, 1, 1, 8);
  private flowerpot = new T.CylinderGeometry(1, 0.72, 1, 8);
  private canopy = new T.DodecahedronGeometry(1, 0);
  private leaf = new T.IcosahedronGeometry(1, 0);
  private rim = new T.TorusGeometry(1, 0.086, 4, 16);
  private seed = 239;
  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  // A façade occupies XY, with local +Z pointing towards the player in the street.
  at(x: number, y: number, z: number, yaw: number, paint: () => void) {
    const old = this.origin;
    this.origin = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z).premultiply(old);
    paint();
    this.origin = old;
  }

  private stamp(source: T.BufferGeometry, color: Color) {
    const transform = this.transform.compose(this.center, this.rot, this.size).premultiply(this.origin);
    const vertex = this.vertex, rgb = this.tint.set(color);
    const offset = this.positions.length / 3;
    const p = source.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      vertex.fromBufferAttribute(p, i).applyMatrix4(transform);
      this.positions.push(vertex.x, vertex.y, vertex.z);
      this.colors.push(rgb.r, rgb.g, rgb.b);
    }
    if (source.index) {
      const ids = source.index.array;
      for (let i = 0; i < ids.length; i++) this.indices.push(offset + ids[i]);
    } else {
      for (let i = 0; i < p.count; i++) this.indices.push(offset + i);
    }
  }

  box(color: Color, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0, roll = 0) {
    this.center.set(x, y, z);
    this.size.set(w, h, d);
    this.rot.setFromEuler(this.angles.set(pitch, 0, roll));
    this.stamp(this.block, color);
  }
  post(color: Color, x: number, y: number, z: number, radius: number, h: number, taper = false) {
    this.center.set(x, y, z);
    this.size.set(radius, h, radius);
    this.rot.identity();
    this.stamp(taper ? this.flowerpot : this.column, color);
  }
  branch(color: Color, a: Point, b: Point, radius: number) {
    const direction = new T.Vector3(...b).sub(new T.Vector3(...a));
    this.center.copy(direction).multiplyScalar(0.5).add(new T.Vector3(...a));
    this.size.set(radius, direction.length(), radius);
    this.rot.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
    this.stamp(this.column, color);
  }
  bunch(color: Color, x: number, y: number, z: number, rx: number, ry: number, rz: number, facets = false) {
    this.center.set(x, y, z);
    this.size.set(rx, ry, rz);
    this.rot.setFromEuler(this.angles.set(0, x * y, facets ? z : 0));
    this.stamp(facets ? this.leaf : this.canopy, color);
  }
  ring(color: Color, x: number, y: number, z: number, radius: number) {
    this.center.set(x, y, z);
    this.size.setScalar(radius);
    this.rot.identity();
    this.stamp(this.rim, color);
  }

  // Tiered octagonal roof, with flat planes and slightly upturned corners.
  tier(color: Color, y: number, radius: number, top: number, h: number, lift = 0) {
    const p = new T.Vector3();
    const rgb = this.tint.set(color);
    const start = this.positions.length / 3;
    for (let i = 0; i < 16; i++) {
      const angle = (i - 1) * pi / 8;
      const radiusScale = i % 2 ? Math.cos(pi / 8) : 1;
      for (const [r, dy] of [[radius, i % 2 ? 0 : lift], [top, h]]) {
        p.set(r * Math.sin(angle) * radiusScale, y + dy, r * Math.cos(angle) * radiusScale);
        p.applyMatrix4(this.origin);
        this.positions.push(p.x, p.y, p.z);
        this.colors.push(rgb.r, rgb.g, rgb.b);
      }
      const a = start + i * 2, b = start + ((i + 1) % 16) * 2;
      if (radius > top) this.indices.push(a, b, a + 1, b, b + 1, a + 1);
      else this.indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  // Signs use the Míng corpus, including the campus map in L6.1.
  // A separate basic material keeps the lettering legible in shade.
  readonly group = new T.Group();
  sign(text: '饭馆' | '超市' | '35号' | '大学' | '食堂' | '图书馆' | '体育馆' | '电影' | '服装店' | '电影院' | '咖啡' | '游戏厅' | '我家' | '自行车' | '北京', x: number, y: number, z: number, width: number, height: number, bg: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 192);
    const ink = text === '电影' ? '#bd392b' : text === '超市' ? '#fff4dc' : '#ffdc85';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, 494, 174);
    for (const a of [9, 482]) for (const b of [9, 162]) ctx.strokeRect(a, b, 21, 21);
    ctx.fillStyle = ink;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = 'bold 142px "PingFang SC", "Noto Sans CJK SC", sans-serif';
    const legend = text.length > 2 ? text : text.split('').join('  ');
    ctx.fillText(legend, 256, 103, 455);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const board = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }));
    board.position.set(x, y, z);
    board.applyMatrix4(this.origin);
    this.group.add(board);
    this.box('#4c2d26', x, y, z - 0.065, width + 0.085, height + 0.08, 0.12);
  }
  finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.group.add(mesh);
    return this.group;
  }
}

export function lantern(m: Masonry, x: number, ceiling: number, z: number, r = 0.255) {
  const y = ceiling - r * 1.85;
  m.post('#70412a', x, ceiling - r * 0.48, z, 0.016, r);
  m.bunch('#ff4024', x, y, z, r * 1.16, r * 1.21, r * 1.16);
  m.post('#ff5630', x, y, z, r * 1.115, r * 0.31);
  for (const sign of [-1, 1]) {
    m.post(gold, x, y + sign * r * 1.01, z, r * 0.54, 0.08);
    m.post('#942317', x, y + sign * r * 0.82, z, r * 0.78, 0.027);
  }
  m.post('#f69721', x, y - r * 1.5, z, r * 0.17, r * 0.81);
}

export function plant(m: Masonry, x: number, z: number, r: number, glaze = '#34716d') {
  m.post(glaze, x, 0.62 * r, z, r, 1.22 * r, true);
  m.post(glaze, x, 1.18 * r, z, r * 1.08, r * 0.24);
  m.post('#4a302a', x, 1.3 * r, z, r * 0.92, r * 0.045);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.39;
    m.bunch(greens[i], x + r * 0.65 * Math.cos(a), (1.64 + i * 0.16) * r, z + r * Math.sin(a) * 0.45, r * 0.79, r * 0.83, r * 0.78, true);
  }
}

export function tree(m: Masonry, x: number, z: number, s: number, spread = 1) {
  const bark = '#88533a', d = x < 0 ? 1 : -1;
  m.at(x, 0, z, 0, () => {
    m.post('#998f83', 0, 0.08, 0, 0.41, 0.16);
    m.post('#6b5241', 0, 0.16, 0, 0.355, 0.03);
    m.branch(bark, [0, 0.1, 0], [d * 0.09, 2.1 * s, 0], 0.17 * s);
    m.branch(bark, [d * 0.09, 2 * s, 0], [d * 0.46, 3.72 * s, -0.27], 0.14 * s);
    for (let i = 0; i < 5; i++) {
      const dx = d * s * spread * (i === 4 ? 0.77 : 0.49 + 1.46 * Math.cos(1.49 * i + 0.35));
      const dz = i === 4 ? 0 : 1.27 * spread * Math.sin(i * 1.49 + 0.35) * s;
      const h = (i === 4 ? 5.24 : 3.88 + (i % 3) * 0.35) * s;
      m.branch(bark, [d * 0.28, (2.13 + 0.19 * i) * s, -0.13], [dx, h, dz], 0.09 * s);
      m.bunch(greens[i], dx, h, dz, 1.39 * s * spread, 1.08 * s, 1.39 * s * spread);
      m.bunch(greens[(i + 2) % 5], dx + d * 0.6 * spread, h - 0.38, dz - 0.7 * spread, 0.96 * s * spread, 0.86 * s, 0.97 * s * spread, true);
    }
  });
}

// The outer, flatter row and lifted tips give the tiled roofs a shallow concave profile.
function eaves(m: Masonry, width: number, y: number, deep = true) {
  m.box(oxblood, 0, y - 0.09, 0.17, width, 0.26, 0.55);
  m.box('#d87339', 0, y - 0.09, 0.46, width, 0.046, 0.05);
  m.box(slate, 0, y + 0.05, 0.055, width + 0.15, 0.17, 1.22, 0.16);
  m.box('#626879', 0, y + 0.039, 0.646, width + 0.15, 0.078, 0.066);
  if (deep) {
    m.box('#7e7066', 0, y - 0.25, -1.25, width - 0.055, 0.59, 1.48);
    m.box('#99887c', 0, y + 0.16, -1.52, width - 0.056, 0.31, 0.94);
    m.box(blueTile, 0, y + 0.485, -1.29, width + 0.11, 0.18, 1.77, 0.405);
    m.box(slate, 0, y + 0.87, -2.09, width + 0.23, 0.21, 0.22);
    m.box('#7c8190', 0, y + 1, -2.09, width + 0.28, 0.051, 0.22);
  }
  const count = Math.ceil(width / 0.24);
  for (let i = 0; i < count; i++) {
    const x = width * ((i + 0.5) / count - 0.5);
    const color = i % 3 === 1 ? '#545e71' : '#666f80';
    m.box(color, x, y + 0.15, 0.12, 0.11, 0.095, 1.19, 0.16);
    if (deep) m.box(color, x, y + 0.58, -1.28, 0.11, 0.09, 1.79, 0.405);
  }
  for (const side of [-1, 1]) {
    m.box(slate, side * (width / 2 + 0.035), y + 0.2, 0.045, 0.18, 0.18, 1.35, 0.13);
    m.box(blueTile, side * (width / 2 + 0.04), y + 0.21, 0.66, 0.19, 0.135, 0.35, -0.42);
    if (deep) m.box(slate, side * (width / 2 + 0.035), y + 0.63, -1.28, 0.18, 0.21, 1.81, 0.405);
  }
}

function wall(m: Masonry, width: number, h: number, color: Color, roof: boolean, depth = 1) {
  m.box(color, 0, h / 2, -depth / 2, width, h, depth);
  m.box(stone, 0, 0.22, 0.028, width, 0.44, 0.07);
  m.box('#b4a69b', 0, 0.465, 0.045, width, 0.067, 0.1);
  m.box('#b5a692', 0, h - 0.30, 0.008, width, 0.16, 0.03);
  for (let i = 0; i < width * 1.3; i++) {
    const x = (m.random() - 0.5) * (width - 0.8);
    const y = 0.57 + Math.floor(m.random() * ((h - 1.13) / 0.15)) * 0.15;
    m.box(i % 2 ? '#b4a99e' : '#beb5ac', x, y, 0.005 + i * 0.0003, 0.31, 0.122, 0.012);
  }
  eaves(m, width, h, roof);
}

function lattice(m: Masonry, x: number, y: number, z: number, w: number, h: number, glow = false) {
  m.box('#5f3428', x, y, z, w + 0.14, h + 0.16, 0.14);
  m.box(glow ? '#ffbe62' : '#405161', x, y, z + 0.078, w, h, 0.036);
  const n = Math.max(2, Math.round(w / 0.24));
  for (let i = 0; i <= n; i++) m.box(red, x - w / 2 + i * w / n, y, z + 0.117, i % 3 ? 0.036 : 0.071, h + 0.04, 0.068);
  for (const dy of [-0.5, -0.29, 0.29, 0.5]) m.box(vermilion, x, y + dy * h, z + 0.121, w + 0.14, 0.057, 0.074);
  m.box('#88342a', x, y - h / 2 - 0.072, z + 0.13, w + 0.29, 0.11, 0.26);
}

function gate(m: Masonry, destination = false, c = red) {
  m.box('#76554a', 0, 1.28, 0.06, 2.28, 2.56, 0.16);
  m.box('#b4a08d', 0, 0.076, 0.34, 2.6, 0.15, 0.63);
  m.box('#d9c4ab', 0, 0.193, 0.24, 2.29, 0.10, 0.54);
  for (const s of [-1, 1]) {
    m.box(c, s * 0.44, 1.35, 0.145, 0.865, 2.22, 0.12);
    for (const h of [0.51, 2.07]) for (const dx of [0.25, 0.65]) {
      m.bunch('#d4903e', s * dx, h, 0.219, 0.04, 0.04, 0.032);
    }
    m.box(vermilion, s * 1.033, 1.31, 0.237, 0.165, 2.30, 0.235);
    m.box(stone, s * 1.033, 0.24, 0.25, 0.27, 0.48, 0.32);
    m.box('#d3c1b1', s * 1.033, 0.45, 0.25, 0.31, 0.092, 0.39);
    m.bunch(gold, s * 0.177, 1.30, 0.234, 0.086, 0.082, 0.047);
    m.ring('#f3ba47', s * 0.177, 1.206, 0.277, 0.094);
    if (destination) {
      lantern(m, s * 1.49, 2.68, 0.44, 0.29);
      plant(m, s * 1.55, 0.40, 0.326);
    }
  }
  m.box(oxblood, 0, 2.49, 0.175, 2.56, 0.21, 0.39);
  m.box('#e78138', 0, 2.415, 0.383, 2.54, 0.035, 0.037);
  if (destination) m.sign('35号', 0, 2.47, 0.52, 1.19, 0.49, '#593227');
}

function restaurant(m: Masonry) {
  // Open centre set back from the street. Slatted doors frame lamps and actual tables.
  m.box('#6c3b28', 0, 1.6, -2.42, 7.3, 3.3, 0.15);
  m.box('#c98c57', 0, 0.08, -1.09, 7.22, 0.16, 2.6);
  m.box('#d2b7a4', 0, 0.06, 0.37, 3.38, 0.12, 0.45);
  m.box('#ecd2b9', 0, 0.151, 0.17, 3.17, 0.116, 0.44);
  for (const s of [-1, 1]) {
    m.box('#ce5733', 2.52 * s, 1.48, -1.12, 2.16, 2.96, 2.29);
    lattice(m, 2.58 * s, 1.49, 0.055, 1.46, 1.26);
    // Recessed painted panels and rails darken the open dining room's sidewalls.
    m.box('#753722', s * 1.425, 1.17, -1.144, 0.05, 2.26, 2.34);
    m.at(s * 1.407, 1.62, -1.25, -s * halfPi, () => {
      m.box('#422c26', 0, 0, 0, 1.65, 0.98, 0.046);
      m.box('#f2c988', 0, 0, 0.026, 1.51, 0.84, 0.045);
      m.bunch('#e75c3c', 0.42, 0.14, 0.067, 0.146, 0.146, 0.027);
      for (let i = 0; i < 5; i++) {
        const x = -0.54 + i * 0.27;
        m.bunch(i % 2 ? '#427075' : '#688576', x, -0.202, 0.077 + i * 0.012, 0.223, 0.42 - i * 0.045, 0.021);
      }
      m.box('#554432', 0, -0.475, 0.13, 1.65, 0.16, 0.04);
      m.box('#623725', 0, -0.359, 0.128, 1.62, 0.10, 0.046);
    });
    m.box(oxblood, 1.42 * s, 1.45, 0.115, 0.18, 2.88, 0.21);
    m.box(vermilion, 1.42 * s, 1.45, 0.22, 0.113, 2.88, 0.10);
    m.box('#af2b1f', 3.49 * s, 1.48, 0.1, 0.18, 2.97, 0.23);
    m.post('#5e3928', s * 0.83, 0.51, -1.16, 0.11, 0.68);
    m.post('#e6a456', s * 0.83, 0.85, -1.16, 0.5, 0.10);
    m.post('#fff4db', s * 0.83, 0.96, -1.09, 0.113, 0.13, true);
    m.post('#2b6485', s * 0.83, 1.011, -1.09, 0.113, 0.019);
    for (const f of [-1, 1]) m.box('#46251a', s * (0.89 + f * 0.022), 1.063, -1.09, 0.016, 0.226, 0.014, 0, -s * 0.57);
    m.post('#e1a161', s * 0.59, 0.988, -1.214, 0.064, 0.166);
    for (const z of [-1.86, -0.50]) {
      m.post('#93603b', s * 0.83, 0.4, z, 0.14, 0.46);
      m.box('#c07a45', s * 0.83, 0.62, z, 0.39, 0.082, 0.39);
    }
    m.post('#36271e', s * 0.82, 2.61, -1.10, 0.021, 0.76);
    m.post('#ffac30', s * 0.82, 2.13, -1.10, 0.23, 0.36);
    m.post('#ffe188', s * 0.82, 2.13, -1.10, 0.24, 0.27);
    lantern(m, s * 1.67, 3.03, 0.52, 0.32);
    plant(m, s * 2.84, 0.43, 0.308);
  }
  lattice(m, 0, 1.47, -2.32, 2.59, 1.22, true);
  m.box('#8f281e', 0, 2.95, -0.97, 7.2, 0.91, 2.59);
  m.box('#f27436', 0, 2.55, 0.35, 7.19, 0.08, 0.09);
  eaves(m, 7.21, 3.47);
  m.at(0, 0, 0.59, -0.16, () => m.sign('饭馆', 0, 2.86, 0.035, 2.60, 0.85, '#802719'));
}

export function bicycle(m: Masonry) {
  const mint = '#39b4a8', rubber = '#373a45', alloy = '#dad7c2';
  for (const x of [-0.56, 0.56]) {
    m.ring(rubber, x, 0.34, 0, 0.318);
    m.ring(alloy, x, 0.34, 0, 0.283);
    for (let i = 0; i < 4; i++) m.box('#a49e93', x, 0.34, 0, 0.55, 0.009, 0.012, 0, i * pi / 4);
  }
  const crank: Point = [-0.02, 0.30, 0.018], seat: Point = [-0.19, 0.83, 0.018];
  const rear: Point = [-0.56, 0.34, 0.018], fork: Point = [0.38, 0.78, 0.018];
  for (const [a, b] of [[seat, rear], [crank, rear], [seat, crank], [crank, fork], [seat, fork]]) m.branch(mint, a, b, 0.032);
  m.branch(mint, [0.56, 0.34, 0.018], [0.33, 0.96, 0.018], 0.036);
  m.box(rubber, -0.19, 0.86, 0, 0.225, 0.08, 0.17);
  m.box(rubber, 0.33, 0.97, 0.02, 0.048, 0.048, 0.47);
  m.ring(alloy, -0.02, 0.30, 0.072, 0.088);
  m.box(rubber, 0.08, 0.254, 0.121, 0.082, 0.023, 0.1);
}

// Paint the paving and afternoon shade once. Trees and roofs never need a shadow pass.
function paving(m: Masonry, trees: Point[]) {
  const canvas = document.createElement('canvas');
  const density = 64;
  canvas.width = 19 * density;
  canvas.height = 32 * density;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(density, density);
  ctx.translate(14.5, 20.5);
  ctx.fillStyle = '#c19f81';
  ctx.fillRect(-14.5, -20.5, 19, 32);
  const tile = ['#ebccab', '#edcfb4', '#e5c6a8', '#efd4bb', '#e8c5a3', '#f4d8ba'];
  for (let row = -42; row < 24; row++) {
    for (let col = -17; col <= 5; col++) {
      const x = col * 0.94 + (row % 2) * 0.47;
      const z = row * 0.5;
      ctx.fillStyle = '#ffe4c4';
      ctx.fillRect(x + 0.005, z + 0.006, 0.928, 0.482);
      ctx.fillStyle = tile[Math.floor(m.random() * tile.length)];
      ctx.fillRect(x + 0.02, z + 0.02, 0.912, 0.467);
    }
  }
  for (const edge of [-3.73, 3.73]) {
    for (let i = -30; i < 17; i++) {
      if (edge < 0 && i >= -12 && i <= -7) continue;
      ctx.fillStyle = '#c4a998';
      ctx.fillRect(edge - 0.12, i * 0.72, 0.25, 0.72);
      ctx.fillStyle = '#f3dac1';
      ctx.fillRect(edge - 0.11, i * 0.72, 0.22, 0.693);
    }
  }
  // Local soft darkening in the seams between pavement, stoops and walls.
  function strip(x: number, z: number, dx: number, dz: number, length: number) {
    const grad = ctx.createLinearGradient(x, z, x + dx, z + dz);
    grad.addColorStop(0, 'rgba(65,35,17,.49)');
    grad.addColorStop(1, 'rgba(65,35,17,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, z, dx || length, dz || length);
  }
  strip(-4.3, -20, 0.64, 0, 11.5);
  strip(-4.3, -4.5, 0.64, 0, 15.5);
  strip(4.3, -20, -0.64, 0, 31);
  strip(-14, -8.5, 0.73, 0, 4);
  strip(-14, -8.5, 0, 0.56, 9.7);
  strip(-14, -4.5, 0, -0.56, 9.7);
  strip(4.15, -18, -1.67, 0, 5.55);
  strip(-4.3, 11, 0, -0.56, 8.6);
  ctx.beginPath();
  ctx.rect(-4.4, -5.1, 1.84, 17);
  ctx.rect(-4.4, -21, 1.93, 11);
  ctx.rect(-14.25, -8.6, 1.84, 4.55);
  ctx.rect(-13, -6.1, 9.9, 1.7);
  ctx.moveTo(1.64, 1.13);
  ctx.lineTo(3.95, 0.15);
  ctx.lineTo(4.49, 3.15);
  ctx.lineTo(2.77, 3.95);
  ctx.closePath();
  ctx.rect(-4.36, 8.77, 8.94, 2.36);
  ctx.rect(2.22, -18.4, 2.25, 5.78);
  ctx.rect(2.05, -9.7, 2.26, 2.75);
  for (const [x, z, scale] of trees) {
    const sx = x + 2.26 * scale, sz = z - 2.7 * scale;
    for (let j = 0; j < 12; j++) {
      const radius = (0.57 + m.random() * 0.78) * scale;
      const a = sx + (m.random() - 0.5) * 3.42 * scale;
      const b = sz + (m.random() - 0.5) * 3.2 * scale;
      for (let k = 0; k < 7; k++) {
        const t = k * 2 * pi / 7;
        if (k) ctx.lineTo(a + Math.cos(t) * radius, b + Math.sin(t) * radius);
        else ctx.moveTo(a + radius, b);
      }
      ctx.closePath();
    }
    ctx.moveTo(x - 0.18, z - 0.10);
    ctx.lineTo(sx, sz - 0.20);
    ctx.lineTo(sx + 0.20, sz + 0.06);
    ctx.lineTo(x + 0.14, z + 0.15);
    ctx.closePath();
  }
  ctx.fillStyle = 'rgba(78,72,109,.29)';
  ctx.fill();
  const ao = (x: number, z: number, r: number) => {
    const grad = ctx.createRadialGradient(x, z, 0.02, x, z, r);
    grad.addColorStop(0, 'rgba(59,32,29,.65)');
    grad.addColorStop(1, 'rgba(59,32,29,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x-r, z-r, r*2, r*2);
  };
  for (const [x, z] of trees) ao(x, z, 0.96);
  for (const z of [-1.34, 4.34, -12.93, 9.87]) ao(-3.93, z, 0.55);
  for (const s of [-1, 1]) ao(-13.6, -6.5 + s * 1.55, 0.58);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mesh = new T.Mesh(new T.PlaneGeometry(19, 32), new T.MeshBasicMaterial({ map }));
  mesh.rotation.x = -halfPi;
  mesh.position.set(-5, 0, -4.5);
  m.group.add(mesh);
}

export function buildStreet(): T.Group {
  const m = new Masonry();
  const trees: Point[] = [[-3.91, 6.19, 1.16], [3.88, 5.94, 1.09], [-3.91, -3.58, 0.96],
    [3.87, -2.46, 0.90], [3.87, -10.8, 1.08], [-3.92, -12.34, 1.06],
    [-3.90, -18.8, 0.89], [3.89, -18.77, 0.80], [-10.1, -8.1, 0.82]];
  paving(m, trees);
  for (const [x, z, scale] of trees) tree(m, x, z, scale);

  m.at(-4.3, 0, 1.5, halfPi, () => restaurant(m));
  m.at(-4.3, 0, 8.1, halfPi, () => {
    wall(m, 6, 2.84, plaster, false);
    gate(m);
    plant(m, -1.77, 0.37, 0.30);
  });
  m.at(-4.3, 0, -3.30, halfPi, () => wall(m, 2.4, 2.55, '#cbd0ca', false));
  m.at(-4.3, 0, -14.3, halfPi, () => {
    wall(m, 11.6, 3, '#cfc9bd', true);
    m.at(-3.38, 0, 0, 0, () => gate(m));
    lattice(m, 0.57, 1.56, 0.08, 2.18, 1.16);
    lattice(m, 3.32, 1.56, 0.08, 2.18, 1.16);
    plant(m, -1.37, 0.38, 0.3, '#99583b');
  });

  m.at(4.3, 0, 7.98, -halfPi, () => {
    wall(m, 6.24, 3.38, '#e2c591', true);
    for (const s of [-1, 1]) lattice(m, 2.09*s, 1.46, 0.10, 1.57, 1.7, true);
    gate(m, false, '#317268');
    m.sign('超市', 0, 2.84, 0.49, 2.40, 0.76, '#18544a');
  });
  m.at(4.3, 0, 1.7, -halfPi, () => {
    wall(m, 6.32, 2.96, '#c8c9c8', false);
    lattice(m, 0.39, 1.65, 0.065, 3.32, 1.02);
  });
  m.at(4.3, 0, -5.84, -halfPi, () => {
    wall(m, 8.76, 2.84, '#dfd4c4', true);
    gate(m);
    m.at(1.84, 0, 0.43, 0, () => bicycle(m));
    plant(m, -1.59, 0.40, 0.32);
    lattice(m, -2.97, 1.61, 0.09, 1.68, 1.1);
  });
  m.at(4.3, 0, -15.15, -halfPi, () => cinema(m));
  m.at(3.42, 0, -8.42, -halfPi, () => produce(m));

  const boundary = new Masonry();
  boundary.at(0, 0, 11.05, pi, () => {
    wall(boundary, 8.67, 3.04, '#d9cbb6', true, 2.2);
    gate(boundary, false, '#854433');
    for (const s of [-1, 1]) lattice(boundary, s * 2.65, 1.66, 0.09, 1.64, 1.17);
  });

  // The cross street is a turn behind the restaurant, not a cut-through in the façade.
  m.at(-9.15, 0, -4.5, pi, () => {
    wall(m, 9.7, 2.58, '#d6c9b8', false);
    lattice(m, 2.02, 1.48, 0.09, 2.01, 1.12);
    plant(m, 0, 0.39, 0.28);
  });
  m.at(-9.15, 0, -8.50, 0, () => {
    wall(m, 9.7, 2.83, '#c4c2bb', false);
    lattice(m, 2.26, 1.49, 0.08, 1.71, 1.14);
    m.at(-2.62, 0, 0.32, 0, () => bicycle(m));
  });
  m.at(-14, 0, -6.5, halfPi, () => {
    wall(m, 4.10, 2.98, '#e6cfa6', true, 2.3);
    gate(m, true);
  });

  for (const [x, z, scale] of [[-16.43, -7.45, 1.26], [3.21, 13.55, 1.22]]) tree(m, x, z, scale);
  for (const [x, y, z] of [[-2, 6.10, -11.2], [4.9, 6.5, -16.3], [2, 6.8, 14.2], [-18, 6.8, -6]]) {
    for (const i of [-1, 0, 1]) {
      m.bunch('#fffcf0', x + i * 1.31, y + (i === 0 ? 0.35 : 0), z, 1.66, i === 0 ? 0.72 : 0.4, 1.22);
    }
  }
  const street = m.finish();
  const south = boundary.finish();
  south.name = 'southern-wall';
  street.add(south);
  // Give the northern square its own bounds so Three can cull it when looking south.
  const north = new Masonry();
  buildNorth(north, { tree, lantern, bicycle });
  street.add(north.finish());
  return street;
}
