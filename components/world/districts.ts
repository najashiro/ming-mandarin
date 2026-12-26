import * as T from 'three';
import type { Masonry, Scenery } from './street';

const jade = '#24736b', deep = '#1d4c54', green = '#33967f', gold = '#ffbd49', cream = '#ffe5b6';
const ink = '#29354b', red = '#c64230', wine = '#873329', stone = '#aaa295';
const sides = [-1, 1], pi = Math.PI, half = pi / 2;

// East frontage. The projecting marquee faces the arriving player as well as the street.
export function cinema(m: Masonry) {
  m.box('#e5b56c', 0, 2.11, -0.62, 9.92, 4.22, 1.25);
  m.box(deep, 0, 2.91, 0.08, 6.64, 3.9, 0.28);
  m.box(jade, 0, 3.75, 0.21, 4.78, 1.99, 0.27);
  m.box(gold, 0, 4.86, 0.14, 6.74, 0.14, 0.49);
  m.box(wine, 0, 1.23, 0.17, 6.62, 2.53, 0.38);
  for (const s of sides) {
    for (const x of [0.47, 1.38]) {
      m.box('#eca652', x * s, 1.22, 0.37, 0.89, 2.38, 0.17);
      m.box('#32485a', x * s, 1.32, 0.47, 0.78, 2.08, 0.06);
      m.box(cream, x * s, 1.08, 0.54, 0.76, 0.035, 0.055);
    }
    m.box(cream, 0.14 * s, 1.13, 0.56, 0.042, 0.58, 0.07);
    m.box(cream, 3.41 * s, 2.54, 0.11, 0.33, 5.08, 0.47);
    m.box(red, 3.41 * s, 2.51, 0.37, 0.14, 5.03, 0.08);
    // Two illustrated posters with film perforations and a mountain/sun skyline.
    m.at(2.52 * s, 1.36, 0.4, 0, () => {
      m.box(ink, 0, 0, 0, 1.14, 1.72, 0.14);
      m.box(s < 0 ? '#ef7153' : '#65a0b6', 0, 0, 0.08, 0.9, 1.56, 0.039);
      for (let i = -4; i <= 4; i++) {
        for (const edge of sides) m.box(cream, edge * 0.51, 0.17 * i, 0.08, 0.061, 0.09, 0.026);
      }
      m.bunch('#ffdb7a', -s * 0.15, 0.24, 0.102, 0.18, 0.177, 0.015);
      for (let i = 0; i < 5; i++) {
        const h = 0.26 + (i * 13 % 5) * 0.16;
        m.box(i % 2 ? ink : deep, -0.36 + i * 0.18, h * 0.5 - 0.75, 0.11, 0.18, h, 0.03);
      }
    });
  }
  // Clapperboard above the canopy with a cream stripe on the hinged arm.
  m.at(0, 4.18, 0.45, 0, () => {
    m.box(ink, 0, 0, 0, 1.42, 0.76, 0.14);
    m.box(ink, -0.04, 0.68, 0, 1.49, 0.21, 0.14, 0, 0.32);
    for (let i = -2; i <= 2; i++) {
      m.box('#fff6d3', i * 0.27, 0.27, 0.08, 0.15, 0.22, 0.029, 0, -0.32);
      m.box('#fff6d3', i * 0.27 - 0.04, 0.68 + 0.09 * i, 0.08, 0.152, 0.22, 0.03, 0, -0.04);
    }
    for (const y of [-0.19, -0.03]) m.box(cream, -0.09, y, 0.078, 0.94, 0.049, 0.028);
  });
  m.box('#af3026', 0, 3, 1.03, 6.91, 1.09, 1.85);
  for (const y of [2.47, 3.54]) {
    m.box(gold, 0, y, 1.04, 7.16, 0.09, 1.98);
    for (let i = -10; i <= 10; i++) m.box('#fff3ac', i * 0.33, y, 2.043, 0.071, 0.076, 0.044);
  }
  m.sign('电影', 0, 3.01, 1.99, 2.65, 0.88, '#ffefc2');
  m.at(3.47, 3, 1.06, half, () => m.sign('电影', 0, 0, 0.036, 1.77, 0.8, '#ffefc2'));
  for (const s of sides) {
    for (const dy of [-0.18, 0, 0.18]) m.box(cream, s * 2.42, 3 + dy, 1.98, 1.31 - Math.abs(dy) * 1.8, 0.068, 0.05);
  }
}

// Striped stall beyond the fruit seller, with crates of melons and citrus.
export function produce(m: Masonry) {
  m.box('#975435', 0, 0.39, 0, 2.47, 0.76, 1.08);
  m.box('#e09b57', 0, 0.77, 0, 2.58, 0.09, 1.19);
  for (const s of sides) m.post('#82432c', s * 1.16, 1.12, -0.42, 0.056, 2.24);
  for (let i = -4; i <= 4; i++) {
    const color = i % 2 ? '#fff3c9' : '#f27935';
    m.box(color, i * 0.312, 2.34, 0.04, 0.313, 0.067, 1.76, 0.19);
    m.box(color, i * 0.312, 2.07, 0.88, 0.312, 0.22, 0.048);
  }
  for (const side of sides) {
    const x = side * 0.57;
    m.box('#ce8048', x, 0.9, 0.02, 1.08, 0.24, 1.04);
    m.box('#f1b463', x, 1, 0.02, 1.12, 0.063, 1.08);
    for (let i = 0; i < 9; i++) {
      const px = x + 0.33 * (i % 3 - 1), z = Math.floor(i / 3) * 0.32 - 0.3;
      m.bunch(side < 0 ? '#75ad44' : '#ffa926', px, 1.095, z, 0.188, 0.156, 0.174, true);
      m.bunch('#287146', px + 0.05, 1.222, z, 0.064, 0.046, 0.08, true);
    }
  }
}

function roof(m: Masonry, width: number, y: number) {
  m.box(wine, 0, y, 0, width - 0.14, 0.21, 1.34);
  for (const s of sides) {
    m.box(deep, 0, y + 0.21, s * 0.48, width, 0.14, 1.16, s * 0.32);
    for (let i = 0; i < width / 0.24; i++) {
      m.box(i % 2 ? jade : green, i * 0.24 - width * 0.5 + 0.065, y + 0.296, s * 0.47, 0.09, 0.086, 1.15, s * 0.32);
    }
    m.box(gold, 0, y + 0.01, s * 0.995, width + 0.22, 0.061, 0.092);
    for (const side of sides) {
      m.box(jade, s * (width / 2 + 0.126), y + 0.166, side * 0.469, 0.54, 0.2, 1.18, side * 0.35, s * 0.43);
      m.box(deep, s * (width / 2 + 0.271), y + 0.332, side * 0.47, 0.124, 0.36, 1.19, side * 0.36, s * 0.57);
    }
  }
  m.box(deep, 0, y + 0.51, 0, width + 0.55, 0.13, 0.2);
  m.box(green, 0, y + 0.6, 0, width + 0.62, 0.096, 0.15);
}

function paifang(m: Masonry, { lantern }: Scenery) {
  for (const s of sides) {
    const x = 2.78 * s;
    m.box('#ae9d86', x, 0.23, 0, 0.8, 0.46, 0.82);
    m.box('#e8cc9f', x, 0.48, 0, 0.84, 0.097, 0.87);
    m.post(red, x, 2.11, 0, 0.24, 3.41);
    for (const y of [0.65, 2.9, 3.32]) m.post(gold, x, y, 0, 0.265, 0.07);
    for (const f of sides) {
      m.box(wine, x + 0.31 * f, 3.05, 0, 0.18, 1.13, 0.27, 0, -f * 0.76);
      m.box(gold, x + 0.31 * f, 3.02, 0.15, 0.047, 1.04, 0.05, 0, -f * 0.76);
      m.box(red, x + 0.22 * f, 3.67, 0, 0.2, 0.65, 1.04, 0, -f * 0.39);
    }
    lantern(m, x - 0.78 * s, 3.18, 0.45, 0.285);
  }
  m.box(red, 0, 3.53, 0, 6.39, 0.82, 0.51);
  m.box(jade, 0, 3.56, 0, 6.37, 0.46, 0.54);
  for (const y of [3.16, 3.86]) m.box(gold, 0, y, 0, 6.51, 0.065, 0.63);
  for (const x of [-2.13, -1.65, 1.65, 2.13]) m.box(gold, x, 3.54, 0, 0.215, 0.215, 0.6, 0, pi / 4);
  m.sign('大学', 0, 3.51, 0.46, 2.44, 0.945, '#12484e');
  roof(m, 6.67, 4.04);
}

function campus(m: Masonry, props: Scenery) {
  m.at(0, 0, -24, 0, () => paifang(m, props));
  // Classroom wings and compass tower. Library north of the canteen, gym to its west.
  m.at(0, 0, -37.5, 0, () => {
    m.box('#ba6a50', 0, 3.13, -2, 20.14, 6.26, 4);
    for (const y of [0.22, 3.13, 6.17]) m.box('#f9d19b', 0, y, 0.025, 20.19, 0.24, 0.33);
    m.box(deep, 0, 6.48, -1.1, 20.65, 0.36, 3.58, 0.25);
    for (const s of sides) {
      for (const x of [2.62, 4.54, 6.42, 8.32]) {
        for (const y of [1.68, 4.58]) {
          if (y < 2 && x > 3 && x < 8) continue;
          m.box(cream, s * x, y, 0.064, 1.5, 1.88, 0.15);
          m.box('#485b6e', s * x, y, 0.149, 1.32, 1.68, 0.046);
          m.box(cream, s * x, y + 0.38, 0.179, 1.34, 0.065, 0.05);
          m.box(cream, s * x, y, 0.178, 0.054, 1.69, 0.051);
          m.box('#f2c794', s * x, y - 0.96, 0.13, 1.64, 0.11, 0.32);
        }
      }
      m.at(s * 5.48, 0, 0.21, 0, () => {
        m.box(wine, 0, 1.35, 0, 3.25, 2.7, 0.3);
        for (const side of sides) {
          m.box(red, side * 0.68, 1.23, 0.15, 1.34, 2.39, 0.11);
          m.box('#375064', side * 0.66, 1.68, 0.22, 1.11, 1.18, 0.08);
          m.box(gold, side * 0.15, 1.06, 0.29, 0.08, 0.46, 0.069);
        }
        m.box(deep, 0, 2.95, 0.36, 3.73, 0.13, 0.93);
        m.sign(s < 0 ? '体育馆' : '图书馆', 0, 2.77, 0.84, 2.83, 0.82, '#1c5154');
      });
    }
    m.box('#a9533f', 0, 4.39, 0, 3.42, 8.78, 0.76);
    for (const x of [-1.66, 1.66]) m.box('#f9ce92', x, 4.4, 0.41, 0.22, 8.76, 0.32);
    for (const y of [0.27, 3.03, 6.11, 8.72]) m.box(cream, 0, y, 0.4, 3.75, 0.18, 0.52);
    for (const y of [1.6, 4.51]) {
      for (const x of [-0.88, 0, 0.88]) {
        m.box('#eeb585', x, y, 0.44, 0.71, 2.21, 0.14);
        m.box('#304453', x, y, 0.53, 0.53, 2.01, 0.07);
      }
    }
    m.bunch(cream, 0, 7.43, 0.46, 1.12, 1.12, 0.09);
    m.ring(ink, 0, 7.43, 0.53, 1.06);
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4;
      m.box(deep, 0.85 * Math.sin(a), 7.43 + 0.85 * Math.cos(a), 0.558, 0.062, 0.148, 0.04, 0, -a);
    }
    for (const s of sides) {
      m.box(s < 0 ? ink : red, 0.21 * s, 7.43 + 0.26 * s, 0.58, 0.19, 0.7, 0.068, 0, -0.68);
    }
    m.bunch(gold, 0, 7.43, 0.64, 0.13, 0.13, 0.062, true);
    roof(m, 4.04, 8.92);
  });
  m.at(6.84, 0, -24, 0, () => {
    m.box('#e3a353', 0, 1.44, 0, 4.1, 2.88, 2.14);
    m.box('#b54c29', 0, 1.08, 1.09, 4.09, 1.93, 0.16);
    m.box('#4d4140', 0, 1.52, 1.19, 3.72, 0.82, 0.08);
    m.box('#fec572', 0, 1.12, 1.26, 4.2, 0.16, 0.5);
    for (let i = -2; i <= 2; i++) {
      m.post('#f4e7c6', 0.55 * i, 1.3, 1.27, 0.17, 0.19, true);
      m.bunch('#fcaf45', 0.55 * i, 1.39, 1.27, 0.153, 0.079, 0.145, true);
    }
    for (const s of sides) props.lantern(m, s * 1.6, 2.79, 1.44, 0.22);
    m.sign('食堂', 0, 2.43, 1.24, 2.04, 0.75, '#883528');
    m.at(0, 0, -1.13, pi, () => {
      m.box(wine, 0, 1.37, 0, 3.67, 1.47, 0.18);
      m.box('#404f57', 0, 1.37, 0.092, 3.48, 1.28, 0.047);
      for (let i = -4; i <= 4; i++) m.box(red, 0.36 * i, 1.37, 0.136, 0.049, 1.3, 0.049);
      m.sign('食堂', 0, 2.44, 0.24, 2.05, 0.71, '#883528');
    });
    m.box(wine, 0, 0.22, 0, 4.21, 0.44, 2.32);
    m.box(deep, 0, 2.92, -0.49, 4.4, 0.17, 2.66);
    for (const s of sides) {
      m.box(red, s * 2.046, 1.58, 0, 0.129, 2.71, 0.19);
      m.box('#dc7541', s * 2.056, 2.55, 0, 0.14, 0.15, 2.24);
    }
    m.at(0, 0, 1.22, 0, () => roof(m, 4.13, 2.89));
  });
}

function garden(m: Masonry, { lantern, tree }: Scenery) {
  // Faceted hills cover the far shore and give the sightline a second layer.
  for (let j = -4; j <= 4; j++) {
    m.bunch(j % 2 ? '#58877a' : '#779988', 38 + 1.4 * Math.cos(j), -0.6, -29 + 6.35 * j, 6.35, 6.4 + 1.6 * Math.sin(j * 4.2), 6.6, true);
    if (Math.abs(j) < 3) {
      for (const s of sides) m.bunch(s > 0 ? '#598d6f' : '#559476', 17 + 4.67 * j, 0, -29 + s * 15, 6.45, 3.59 + 1.18 * Math.sin(j * 4.2), 5.95, true);
    }
  }
  // Bridge, deck and water are baked into the scenery, no reflection or shadow pass.
  m.box('#4bb5b4', 20.2, -0.34, -29, 15.6, 0.11, 13.8);
  m.box('#379699', 15.15, -0.291, -29.47, 5.01, 0.026, 3.83);
  m.post('#369296', 19.39, -0.289, -29.45, 3.35, 0.021);
  for (let i = 0; i < 78; i++) {
    const x = 12.8 + 13.4 * m.random(), z = -34.96 + 11.92 * m.random();
    m.box(i % 3 ? '#72cebf' : '#96e3d6', x, -0.28, z, 0.035, 0.009, 0.15 + 0.86 * m.random());
    if (i % 3 || Math.abs(z + 29) < 2) continue;
    for (const s of sides) m.post(s < 0 ? '#448f51' : '#84b542', x + s * 0.2, -0.258, z + s * 0.19, 0.286, 0.025);
    for (let j = 0; j < 5; j++) {
      const a = j * 2 * pi / 5;
      m.bunch(j % 2 ? '#fc7d9d' : '#ffb2b8', x + Math.cos(a) * 0.087, -0.14, z + Math.sin(a) * 0.087, 0.086, 0.145, 0.085, true);
    }
    m.bunch(gold, x, -0.076, z, 0.068, 0.072, 0.073, true);
  }
  for (const s of sides) {
    m.box('#89a751', 19.1, -0.14, -29 + s * 6.9, 17.6, 0.63, 1.69);
    for (let i = 0; i < 16; i++) {
      const x = 12.65 + 0.95 * i, z = -29 + s * 6.12;
      m.bunch(i % 2 ? '#878f89' : '#b3aa99', x, -0.041, z, 0.72, 0.24 + m.random() * 0.4, 0.55, true);
      m.bunch(i % 2 ? '#559644' : '#82b143', x, 0.43, z + s * 0.86, 1.14, 0.56 + m.random() * 0.69, 0.86, true);
      if (i % 5 === 1) tree(m, x, z + s * 1.06, 0.86 + m.random() * 0.38);
    }
    for (let i = 0; i < 4; i++) {
      const x = 12.46 + 1.33 * i;
      m.post(wine, x, 0.26, -29 + s * 1.69, 0.094, 1.04);
      m.post(gold, x, 0.78, -29 + s * 1.69, 0.111, 0.085);
    }
    for (const y of [0.28, 0.67]) m.box(red, 14.47, y, -29 + s * 1.69, 4.12, 0.105, 0.12);
    m.box('#d9c4a5', 12.61, -0.063, -29 + s * 3.93, 0.38, 0.46, 4.37);
  }
  for (let i = 0; i < 16; i++) m.box(i % 3 ? '#d6945b' : '#e2a26a', 12.63 + i * 0.245, -0.058, -29, 0.237, 0.112, 3.57);
  m.box('#8cad5b', 28, 0, -29, 3.13, 0.52, 14);
  for (let i = 0; i < 9; i++) {
    m.bunch('#659c4a', 26.6, 0.44, -35 + i * 1.64, 1.22, 1.07, 1.36, true);
    if (i % 2 === 0) tree(m, 27.26, -35 + i * 1.64, i === 4 ? 1.41 : 1.02);
  }
  // A double-eaved lakeside pavilion. Octagonal flared roof segments meet at the ribs.
  m.at(19, 0, -29, 0, () => {
    m.at(0, 0, 0, pi / 8, () => {
      m.post('#af6642', 0, -0.29, 0, 3.02, 0.43);
      m.post('#e7af72', 0, -0.042, 0, 3.09, 0.083);
      m.post(wine, 0, 2.88, 0, 3.12, 0.24);
      m.post(deep, 0, 2.76, 0, 1.78, 0.11);
      m.post(gold, 0, 2.7, 0, 1.41, 0.061);
      m.post('#ba3d2a', 0, 2.65, 0, 1.23, 0.054);
      m.post(gold, 0, 3, 0, 3.18, 0.07);
      m.post(jade, 0, 3.52, 0, 1.49, 0.87);
      m.post(red, 0, 3.77, 0, 1.53, 0.19);
      m.post(gold, 0, 3.9, 0, 1.63, 0.07);
    });
    for (let i = 0; i < 8; i++) {
      m.at(0, 0, 0, i * pi / 4, () => {
        m.post('#aea899', 0.99, 0.16, 2.4, 0.198, 0.32);
        m.post(red, 0.99, 1.58, 2.4, 0.129, 2.53);
        for (const y of [0.35, 2.48]) m.post(gold, 0.99, y, 2.4, 0.154, 0.071);
        m.box(wine, 0, 2.64, 2.4, 2.08, 0.23, 0.21);
        if (i !== 6) {
          m.box(red, 0, 0.68, 2.42, 1.96, 0.092, 0.14);
          m.box(wine, 0, 0.37, 2.42, 1.96, 0.072, 0.14);
          for (const x of [-0.52, 0, 0.52]) m.box(red, x, 0.32, 2.42, 0.061, 0.59, 0.089);
        }
        if (i % 2 === 1) lantern(m, 0, 2.63, 2.63, 0.235);
        m.branch('#244961', [1.39, 3.27, 3.36], [0.97, 3.29, 2.36], 0.076);
        m.branch('#244961', [0.97, 3.29, 2.36], [0.48, 3.74, 1.16], 0.073);
      });
    }
    m.tier('#1e4554', 2.94, 3.02, 3.68, 0.085);
    m.tier('#33748a', 3.02, 3.68, 2.55, 0.27, 0.25);
    m.tier('#306279', 3.28, 2.57, 1.18, 0.51);
    m.tier('#163f52', 3.86, 1.49, 2.21, 0.083);
    m.tier('#367c8a', 3.94, 2.21, 1.36, 0.22, 0.16);
    m.tier('#304967', 4.15, 1.37, 0.08, 0.8);
    m.bunch(gold, 0, 4.99, 0, 0.16, 0.23, 0.16);
    m.post(gold, 0, 5.18, 0, 0.042, 0.42);
  });
}

function squarePaving(m: Masonry) {
  // Small prelit texture for the courtyard. The southern seam meets the old street at z = −20.5.
  const canvas = document.createElement('canvas');
  canvas.width = 23 * 48;
  canvas.height = 18 * 48;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(48, 48);
  ctx.translate(10, 38.5);
  ctx.fillStyle = '#b6a997';
  ctx.fillRect(-10, -38.5, 23, 18);
  const tile = ['#ecd4b8', '#f4ddbd', '#edd4b6', '#e8ceb4'];
  for (let i = 0; i < 23; i++) for (let j = 0; j < 18; j++) {
    ctx.fillStyle = tile[Math.floor(m.random() * tile.length)];
    ctx.fillRect(i - 9.995, j - 38.495, 0.982, 0.982);
  }
  for (const r of [1.88, 2.04, 2.28]) {
    ctx.lineWidth = r === 1.88 ? 0.16 : 0.049;
    ctx.strokeStyle = '#bf8164';
    ctx.beginPath();
    ctx.arc(0, -29, r, 0, pi * 2);
    ctx.stroke();
  }
  for (const s of sides) {
    ctx.fillStyle = '#bd9a83';
    ctx.fillRect(s * 2.27, -27, 0.16, 6.5);
    ctx.fillRect(1.8, -29 + s * 1.53, 11.2, 0.14);
    ctx.fillRect(s * 8.03, -38, 0.15, 9);
  }
  ctx.fillStyle = 'rgba(84,63,99,.24)';
  ctx.beginPath();
  ctx.rect(-10, -38.5, 1.56, 18);
  ctx.rect(-10, -38.5, 23, 2.08);
  ctx.rect(-2.32, -26.19, 6.86, 1.62);
  ctx.rect(5.41, -26.82, 4.75, 3.83);
  for (const [x, z] of [[-7.52, -25.16], [-6.62, -34.78], [9.63, -34.97], [9.07, -23.4]]) {
    for (let i = 0; i < 13; i++) {
      const dx = x + (m.random() - 0.5) * 3.3, dz = z + (m.random() - 0.5) * 2.65;
      ctx.moveTo(dx + 0.74, dz);
      ctx.arc(dx, dz, 0.74, 0, 2 * pi);
    }
  }
  ctx.fill();
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const ground = new T.Mesh(new T.PlaneGeometry(23, 18), new T.MeshBasicMaterial({ map }));
  ground.position.set(1.5, 0, -29.5);
  ground.rotation.x = -half;
  m.group.add(ground);
}

export function buildNorth(m: Masonry, props: Scenery) {
  squarePaving(m);
  campus(m, props);
  garden(m, props);
  // Enclosing walls leave the return street and the east garden path clear.
  function boundary(x: number, z: number, yaw: number, width: number) {
    m.at(x, 0, z, yaw, () => {
      m.box('#e0c9a9', 0, 1.13, -0.24, width, 2.26, 0.48);
      m.box(stone, 0, 0.18, 0.02, width, 0.36, 0.15);
      m.box(ink, 0, 2.28, 0, width + 0.13, 0.18, 0.88);
      m.box('#677985', 0, 2.42, 0, width + 0.15, 0.1, 0.65);
      for (let i = 0; i < width / 3; i++) m.box(wine, 0.7 + i * 3 - width / 2, 1.1, 0, 0.18, 2.17, 0.25);
    });
  }
  boundary(-9.66, -29, half, 17.64);
  for (const s of sides) {
    boundary(s * 6.92, -20.52, pi, 5.7);
    boundary(9.66, -29 + s * 5.82, -half, 5.94);
    boundary(11.33, -29 + s * 6.17, s > 0 ? pi : 0, 3.68);
    props.tree(m, s * 8.54, -35.44, 1.14);
    props.tree(m, s * 8.48, -21.86, 1);
    m.box('#b17b5d', s * 8.65, 0.16, -35.41, 1.72, 0.31, 3.49);
    for (let i = 0; i < 6; i++) {
      const z = -36.7 + i * 0.52;
      m.bunch(i % 2 ? '#7cb443' : '#4a9b4c', s * 8.13, 0.48, z, 0.43, 0.35, 0.48, true);
      for (const j of sides) m.bunch(j < 0 ? '#ef6179' : '#ffd045', s * 8.09 + 0.12 * j, 0.78, z - 0.064 * j, 0.126, 0.132, 0.12, true);
    }
    for (const x of [-6, 0, 4]) m.bunch('#fffbeb', x + s, 8.9, -42, 1.75, 0.68, 1.28);
  }
  m.at(-8.23, 0, -24, -0.17, () => props.bicycle(m));
  m.at(5.61, 0, -20.88, pi, () => props.bicycle(m));
}
