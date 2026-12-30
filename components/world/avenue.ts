import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { bicycle, lantern, Masonry, plant, tree } from './street';
import { createWalker } from './market';
import {
  avenueArrivals,
  avenuePlaces,
  cabinetOffsets,
  cinemaSeats,
  frontage,
  type AvenuePlace,
} from './avenue-layout';

export {
  avenueArrivals,
  avenueArrival,
  venueAt,
  nearestSeat,
  nearestCabinet,
  type AvenuePlace,
} from './avenue-layout';

const sides = [-1, 1];
const cream = '#ffe8bc',
  jade = '#207161',
  jadeDark = '#164446',
  wood = '#75402d';
const red = '#c94332',
  gold = '#f9b342',
  ink = '#30334d',
  tile = '#505770';

const shops = {
  shop: ['服装店', '#a23d59', '#ed8f7e', '#ffe3c0'],
  arcade: ['游戏厅', '#363163', '#31c4c4', '#383454'],
  film: ['电影院', '#822d32', '#ed5945', '#452539'],
  cafe: ['咖啡', '#1d6259', '#5db696', '#f3d3a4'],
  bike: ['自行车', '#266269', '#efae38', '#becebc'],
  home: ['我家', '#814029', '#ce5740', '#f8dcc0'],
} as const;

// All room furniture is defined in facade coordinates. +Z looks out into
// the pedestrian street. Each shop is a separate batch for frustum culling.
function facade(m: Masonry, place: AvenuePlace) {
  const [label, trim, accent, plaster] = shops[place];
  const night = place === 'film' || place === 'arcade';
  m.box(plaster, 0, 1.87, -6.86, 9, 3.75, 0.28);
  m.box(night ? ink : '#edcdab', 0, 3.65, -3.45, 9, 0.14, 7.05);
  for (const side of sides) {
    m.box(plaster, side * 4.4, 1.84, -3.31, 0.22, 3.7, 6.75);
    m.box(trim, side * 4.26, 0.18, -3.3, 0.07, 0.36, 6.68);
    m.box(trim, side * 3.14, 0.17, 0.01, 2.71, 0.34, 0.26);
    m.box(trim, side * 3.14, 2.65, 0.01, 2.71, 0.31, 0.26);
    for (const x of [1.86, 4.36]) {
      m.box(trim, side * x, 1.54, 0, 0.23, 3.08, 0.33);
      m.box(accent, side * x, 1.65, 0.17, 0.07, 2.87, 0.03);
      m.box(wood, side * x, 0.21, 0, 0.29, 0.42, 0.39);
    }
    m.box(trim, side * 3.14, 2.19, 0.02, 2.36, 0.075, 0.18);
    for (let i = 0; i < 6; i++) m.box(trim, side * (2.15 + i * 0.38), 2.375, 0.02, 0.036, 0.34, 0.1);
    for (let i = 0; i < 3; i++) {
      const depth = 1.31 + i * 2.05;
      m.box(night ? '#433748' : '#ad7964', 0, 3.51, -depth, 8.8, 0.16, 0.18);
      m.box(night ? accent : '#fff3c4', side * 1.95, 3.4, -depth, 2.48, 0.06, 0.13);
    }
    lantern(m, side * 3.29, 2.85, 0.64, 0.255);
  }
  m.box(trim, 0, 3.12, 0, 9.01, 0.82, 0.47);
  m.box(accent, 0, 2.79, 0.33, 8.97, 0.069, 0.57);
  m.box(tile, 0, 3.85, -0.2, 9, 0.2, 2.09, 0.22);
  m.box(ink, 0, 3.61, 0.86, 9, 0.13, 0.13);
  for (let i = -18; i <= 18; i++) m.box('#616d7d', i * 0.242, 3.96, -0.18, 0.095, 0.112, 2.14, 0.22);
  m.sign(label, 0, 3.18, 0.42, 2.72, 0.89, trim);
  if (night) {
    for (const side of sides) {
      for (let i = 0; i < 9; i++)
        m.bunch(
          place === 'film' ? '#ffdf89' : '#89f9e7',
          side * (1.6 + 0.319 * i),
          3.21,
          0.34,
          0.074,
          0.074,
          0.071,
        );
    }
  } else {
    for (let i = -4; i <= 4; i++) {
      const fabric = i % 2 ? cream : accent;
      m.box(fabric, i * 0.4, 2.74, 0.71, 0.4, 0.08, 0.94, 0.24);
      m.box(fabric, i * 0.4, 2.54, 1.15, 0.39, 0.21, 0.065);
      m.bunch(fabric, i * 0.4, 2.45, 1.15, 0.204, 0.102, 0.039);
    }
  }
  for (let i = 0; i < 16; i++) {
    const floor = night ? (i % 2 ? '#473342' : '#4d3746') : i % 2 ? '#c79770' : '#d2a47b';
    m.box(floor, 0, -0.037, -(i + 0.5) * 0.43, 8.91, 0.088, 0.43);
  }
  m.box(trim, 0, 0.011, -0.59, 3.5, 0.008, 1.15);
  m.box(accent, 0, 0.017, -0.6, 3.35, 0.006, 0.98);
  m.box(trim, 0, 0.022, -0.6, 3.24, 0.004, 0.86);
}

function shop(m: Masonry) {
  // Clothes on display in the two front windows, hanging rail on either side.
  for (const side of sides) {
    const x = side * 2.83;
    m.post('#b68259', x, 0.07, -0.96, 0.63, 0.14);
    m.post(cream, x, 0.15, -0.96, 0.57, 0.05);
    m.post('#cfb28b', x, 0.68, -0.96, 0.057, 1.1);
    m.bunch('#fff4d9', x, 1.66, -0.96, 0.197, 0.256, 0.21);
    m.post('#fff4d9', x, 1.41, -0.96, 0.102, 0.28);
    const shirt = side < 0 ? '#e16980' : '#348fb8';
    m.box(shirt, x, 1.14, -0.96, 0.53, 0.53, 0.33);
    for (const s of sides) {
      m.box(shirt, x + 0.313 * s, 1.27, -0.96, 0.2, 0.235, 0.29, 0, s * 0.38);
      m.box(cream, x + 0.34 * s, 1.17, -0.96, 0.2, 0.055, 0.3, 0, s * 0.38);
      m.box(cream, x + 0.07 * s, 1.354, -0.779, 0.167, 0.038, 0.029, 0, 0.63 * s);
      if (side === 1) m.box(ink, x + 0.137 * s, 0.602, -0.96, 0.235, 0.58, 0.3);
    }
    if (side === -1) m.post('#b0405e', x, 0.704, -0.96, 0.4, 0.35);
    for (const d of [2.47, 5.02]) m.post(gold, side * 3.68, 0.95, -d, 0.035, 1.9);
    m.box(gold, side * 3.68, 1.88, -3.745, 0.075, 0.08, 2.62);
    for (let i = 0; i < 9; i++) {
      const d = 2.72 + i * 0.262;
      const fabric = ['#bd4a58', '#f48971', '#efb642', '#266d68', '#499ebb', '#314d76'][Math.floor(i / 1.5)];
      m.box(wood, side * 3.68, 1.74, -d, 0.035, 0.28, 0.043);
      m.box(fabric, side * 3.68, 1.23, -d, 0.61, 0.8, 0.157);
      for (const s of sides) m.box(fabric, side * 3.68 + s * 0.324, 1.47, -d, 0.21, 0.26, 0.16, 0, s * 0.36);
    }
  }
  for (const side of sides) {
    m.box(wood, side * 2.8, 1.49, -6.61, 2.34, 2.89, 0.1);
    m.box(gold, side * 2.8, 1.49, -6.535, 2.19, 2.76, 0.07);
    m.box('#b6d8de', side * 2.8, 1.49, -6.45, 2, 2.53, 0.06);
    m.box('#e4f1ee', side * 2.5, 1.98, -6.405, 0.09, 1.05, 0.03, 0, -0.5);
    m.box('#e4f1ee', side * 2.84, 1.93, -6.405, 0.045, 0.71, 0.03, 0, -0.5);
  }
  m.box('#a95b45', 0, 0.44, -4.98, 2.4, 0.88, 0.65);
  m.box('#f1b780', 0, 0.9, -4.98, 2.56, 0.095, 0.82);
  m.box('#883946', 0, 0.48, -4.642, 2.12, 0.56, 0.029);
  m.ring(gold, 0, 0.47, -4.61, 0.18);
  m.box(ink, 0.8, 1.075, -5.03, 0.39, 0.24, 0.08, -0.19);
  m.box('#57d3c6', 0.8, 1.075, -4.98, 0.34, 0.17, 0.027, -0.19);
  for (let i = 0; i < 3; i++)
    m.box(['#ce4c56', '#edac5d', jade][i], -0.83, 1 + 0.085 * i, -4.94, 0.47, 0.084, 0.43);
}

function cinema(m: Masonry) {
  // Shared aisle and two rows. The same offsets determine seat labels in the ticket.
  m.box('#8d2333', 0, 0.009, -3.66, 1.69, 0.01, 5.33);
  for (const side of sides) {
    m.box(gold, side * 0.78, 0.016, -3.66, 0.038, 0.006, 5.33);
    for (let i = 0; i < 12; i++)
      m.post(i % 2 ? '#812037' : '#a22c43', side * 4.1, 1.7, -i * 0.52 - 0.42, 0.22, 3.38);
    for (let i = 0; i < 4; i++)
      m.post(i % 2 ? '#b92e34' : '#8c202b', side * (3.07 + 0.32 * i), 1.69, -6.42, 0.247, 3.46);
    m.box('#f78552', side * 3.17, 2.96, -6.15, 0.086, 0.85, 0.088);
  }
  m.box('#262237', 0, 1.89, -6.635, 6.2, 3.15, 0.12);
  m.box('#ffe7aa', 0, 1.89, -6.555, 5.84, 2.85, 0.08);
  m.box('#ffb766', 0, 1.89, -6.495, 5.61, 2.65, 0.04);
  for (let i = 0; i < 14; i++) {
    const h = 0.37 + 0.059 * ((i * 5) % 6);
    m.box('#cf6653', (i - 6.5) * 0.4, 0.57 + h / 2, -6.45, 0.4, h, 0.035);
  }
  m.sign('电影', 0, 2.03, -6.35, 2.33, 0.97, '#fff8dd');
  for (const { offset: x, depth } of cinemaSeats) {
    const z = -depth;
    m.box('#4b2031', x, 0.19, z, 0.64, 0.38, 0.54);
    m.box(red, x, 0.48, z, 0.68, 0.19, 0.69);
    m.box('#831d37', x, 0.81, z + 0.302, 0.76, 0.93, 0.2, -0.09);
    m.box('#b82f40', x, 0.79, z + 0.38, 0.68, 0.84, 0.12, -0.09);
    m.box('#dd4852', x, 1.18, z + 0.333, 0.76, 0.2, 0.27, -0.09);
    for (const side of sides) m.box(wood, x + side * 0.376, 0.64, z, 0.086, 0.15, 0.73);
  }
}

function arcade(m: Masonry) {
  m.box('#111b36', 0, 1.63, -6.56, 7.95, 3.24, 0.21);
  const colours = ['#ff7769', '#65d5ff', '#ffe16b'];
  for (const side of sides) {
    for (let i = 0; i < 5; i++)
      m.box(i % 2 ? '#08becb' : '#c451cc', side * 4.12, 1.68, -1.6 - i, 0.081, 2.7, 0.12, -0.37);
    for (let i = 0; i < 3; i++) {
      m.box('#402975', side * 3.61, 0.5, -2.1 - 1.5 * i, 0.84, 1, 1.24);
      m.box('#2ebdcf', side * 3.61, 0.33, -2.1 - 1.5 * i, 0.86, 0.052, 1.25);
    }
  }
  for (let i = 0; i < 3; i++) {
    const c = colours[i];
    m.at(cabinetOffsets[i], 0, -5.78, 0, () => {
      m.box(ink, 0, 1.1, 0, 1.35, 2.2, 0.91);
      for (const dir of sides) m.box(c, dir * 0.64, 1.05, 0.46, 0.077, 2.1, 0.081);
      m.box(c, 0, 2.2, 0.1, 1.4, 0.33, 1.13);
      m.box('#311e47', 0, 2.2, 0.68, 1.12, 0.2, 0.026);
      for (let n = -2; n <= 2; n++) m.box(c, 0.155 * n, 2.2, 0.697, 0.105, 0.105, 0.022, 0, 0.78);
      m.box('#121b31', 0, 1.56, 0.46, 1.12, 0.87, 0.14);
      m.box('#173966', 0, 1.56, 0.54, 1, 0.73, 0.04);
      if (i === 0) {
        m.bunch('#ff6859', 0, 1.54, 0.59, 0.229, 0.216, 0.035);
        m.bunch('#8bd36d', 0.108, 1.79, 0.59, 0.123, 0.059, 0.04, true);
      } else if (i === 1) {
        m.ring(c, 0, 1.56, 0.59, 0.25);
        m.box(cream, 0, 1.64, 0.595, 0.03, 0.18, 0.03);
        m.box(cream, 0.07, 1.56, 0.595, 0.178, 0.032, 0.029);
      } else {
        for (const dir of sides) m.box(c, 0.151, 1.56 + dir * 0.1, 0.59, 0.31, 0.068, 0.04, 0, dir * -0.78);
        m.box(c, -0.07, 1.56, 0.59, 0.54, 0.07, 0.04);
      }
      m.box('#635080', 0, 1.03, 0.54, 1.35, 0.145, 0.54);
      m.box(c, 0, 0.91, 0.795, 1.34, 0.077, 0.055);
      m.post('#d3dfe7', -0.345, 1.21, 0.65, 0.03, 0.24);
      m.bunch(red, -0.345, 1.32, 0.65, 0.085, 0.085, 0.085);
      for (const dir of sides) m.post(dir < 0 ? c : red, 0.26 + dir * 0.11, 1.124, 0.64, 0.07, 0.063);
    });
  }
}

function cafe(m: Masonry) {
  function cup(x: number, y: number, z: number) {
    m.post('#fff2d2', x, y + 0.085, z, 0.102, 0.17, true);
    m.ring('#fff2d2', x + 0.104, y + 0.1, z, 0.051);
    m.post('#733523', x, y + 0.173, z, 0.089, 0.01);
  }
  for (const side of sides) {
    const x = side * 2.78;
    m.post(wood, x, 0.41, -2.16, 0.11, 0.81);
    m.post('#8e4b2e', x, 0.79, -2.16, 0.77, 0.12);
    m.post('#ecad67', x, 0.86, -2.16, 0.75, 0.04);
    for (const s of sides) {
      m.box(jadeDark, x, 0.26, -2.16 + s, 0.52, 0.52, 0.49);
      m.box('#da9c5f', x, 0.51, -2.16 + s, 0.66, 0.08, 0.63);
      m.box(jade, x, 0.81, -2.16 + s * 1.24, 0.61, 0.64, 0.074);
      cup(x, 0.89, -2.16 + s * 0.31);
    }
    m.box('#8d5d41', 2.94 * side, 1.74, -6.48, 2.24, 1.66, 0.18);
    for (let n = 0; n < 3; n++) {
      m.box(wood, 2.94 * side, 1.08 + n * 0.52, -6.33, 2.24, 0.08, 0.42);
      for (let j = 0; j < 5; j++) cup(2.94 * side + (j - 2) * 0.39, 1.13 + n * 0.52, -6.26);
    }
  }
  m.box(jadeDark, 0, 0.46, -5.37, 7.12, 0.92, 0.79);
  for (let i = -12; i <= 12; i++) m.box(jade, i * 0.28, 0.47, -4.952, 0.18, 0.79, 0.05);
  m.box('#d99955', 0, 0.97, -5.37, 7.33, 0.14, 0.93);
  m.box('#275444', 0, 2.2, -6.53, 2.8, 1.42, 0.14);
  for (let i = 0; i < 4; i++) {
    m.box(cream, -0.59, 2.59 - 0.26 * i, -6.44, 1.06, 0.036, 0.023);
    m.box(gold, 0.77, 2.59 - 0.26 * i, -6.44, 0.32, 0.036, 0.023);
  }
  for (let i = 0; i < 4; i++) cup(1 + i * 0.34, 1.05, -5.1);
  for (const s of sides) {
    const x = s * 2.71;
    m.post(wood, x, 2.98, -2.16, 0.021, 1.13);
    m.post('#dd6f36', x, 2.54, -2.16, 0.32, 0.28, true);
    m.bunch('#fff3aa', x, 2.35, -2.16, 0.14, 0.14, 0.14);
  }
}

function bikes(m: Masonry) {
  m.box('#27676e', 0, 1.63, -6.4, 8.25, 3.25, 0.24);
  for (const side of sides) {
    for (let n = 0; n < 2; n++) {
      const d = 2.64 + n * 2.42;
      m.at(side * 3.23, 0, -d, side * -1.1, () => {
        m.box('#df894c', 0, 0.092, 0, 1.99, 0.185, 0.81);
        m.at(0, 0.2, 0, 0, () => bicycle(m));
      });
    }
    m.at(side * 2.58, 1.04, -6.09, 0, () => bicycle(m));
    for (let n = 0; n < 3; n++)
      m.box(cream, side * (2.16 + n * 0.33), 2.71, -6.22, 0.154, 0.53, 0.053, 0, -0.48);
  }
  m.box(wood, 0, 0.48, -5.98, 2.36, 0.96, 1.11);
  m.box(gold, 0, 1.02, -5.98, 2.49, 0.15, 1.15);
  m.at(0, 1.11, -5.98, 0, () => bicycle(m));
}

function apartment(m: Masonry) {
  m.box(wood, 2.99, 0.32, -3.9, 1.93, 0.62, 3.47);
  m.box(cream, 2.99, 0.67, -3.9, 1.94, 0.3, 3.51);
  m.box('#fff4e2', 2.99, 0.89, -5.07, 1.35, 0.18, 0.58);
  m.box(wood, -3.6, 0.81, -4.03, 0.89, 1.6, 3.53);
  for (let i = 0; i < 3; i++) {
    m.box('#db9f6b', -3.13, 0.11 + i * 0.56, -4.04, 0.14, 0.082, 3.47);
    for (let j = 0; j < 9; j++) {
      const h = 0.25 + ((i * j + j) % 4) * 0.056;
      m.box(
        [gold, red, jade, cream, ink][(j + i) % 5],
        -3.06,
        0.15 + i * 0.56 + h / 2,
        -5.4 + j * 0.325,
        0.32,
        h,
        0.245,
      );
    }
  }
  m.box(wood, 0, 0.51, -6.3, 3.03, 1, 0.7);
  m.box('#dea46a', 0, 1.03, -6.3, 3.19, 0.11, 0.78);
  plant(m, -2.7, -2.27, 0.38);
  m.box('#85412c', 0, 2.18, -6.67, 3.09, 1.68, 0.08);
  m.box('#ffc980', 0, 2.18, -6.61, 2.93, 1.54, 0.08);
  m.bunch('#ff8143', -0.57, 2.39, -6.54, 0.403, 0.403, 0.041);
  for (let i = 0; i < 4; i++)
    m.bunch('#39796c', (i - 1.5) * 0.65, 1.61, -6.5 + i * 0.055, 0.49, 0.19 + (i % 3) * 0.17, 0.05, true);
  for (const s of sides) lantern(m, s * 2.88, 3.57, -5.73, 0.24);
}

function furnishings(style: number) {
  const m = new Masonry();
  const [fabric, accent] = [
    [jade, '#91d3b7'],
    ['#c94b64', '#ffc7a8'],
    ['#344873', '#9da7e1'],
  ][style];
  m.box(fabric, 2.99, 0.84, -3.38, 1.96, 0.14, 2.42);
  m.box(accent, 2.99, 0.93, -4.33, 1.97, 0.08, 0.33);
  m.box(fabric, 0, 0.016, -3.64, 3.12, 0.015, 2.59);
  m.box(accent, 0, 0.029, -3.64, 2.88, 0.018, 2.34);
  m.box(fabric, 0, 0.043, -3.64, 2.77, 0.012, 2.23);
  for (let i = -1; i <= 1; i++) m.box(accent, 0.748 * i, 0.059, -3.64, 0.41, 0.02, 0.41, 0, 0);
  for (const side of sides) {
    for (let i = 0; i < 5; i++)
      m.post(i % 2 ? accent : fabric, side * (1.5 + i * 0.138), 2.19, -6.37, 0.107, 2.41);
    m.post(fabric, side * 1.08, 1.32, -6.11, 0.143, 0.48, true);
    m.bunch(accent, side * 1.08, 1.63, -6.11, 0.223, 0.185, 0.21, true);
  }
  return m.finish();
}

function street(m: Masonry) {
  // Lantern gate replacing the boundary wall in the online room only.
  m.at(0, 0, 11.1, Math.PI, () => {
    for (const x of [-3.69, 0, 3.69]) {
      m.post('#9b8d83', x, 0.24, 0, 0.38, 0.48);
      m.post(red, x, 2.22, 0, 0.201, 3.9);
      for (const h of [0.53, 3.33, 3.9]) m.post(gold, x, h, 0, 0.223, 0.11);
      m.box(jadeDark, x, 3.47, 0, 0.73, 0.17, 0.76);
    }
    for (const side of sides) {
      m.box('#ede0c4', side * 4.13, 1.6, 0, 0.69, 3.2, 0.31);
      for (const x of [0.67, 2.99]) lantern(m, side * x, 3.54, 0.24, 0.247);
      m.box(jadeDark, 0, 3.96, 0.28 * side, 8.77, 0.73, 0.19);
      m.box('#e68e41', 0, 3.65, 0.42 * side, 8.62, 0.058, 0.12);
    }
    for (let i = -12; i <= 12; i++) {
      const h = 4.45 + Math.pow(Math.abs(i) / 12, 5) * 0.47;
      m.box(tile, i * 0.37, h, 0, 0.377, 0.22, 1.85);
      m.box('#e6a547', i * 0.37, h + 0.149, 0, 0.07, 0.127, 1.89);
    }
    for (const side of sides)
      m.at(0, 0, 0.54 * side, side > 0 ? 0 : Math.PI, () => m.sign('北京', 0, 3.98, 0, 2.17, 0.89, jadeDark));
  });
  m.box('#c9b09a', 0, -0.09, 25.4, 8.97, 0.157, 27.94);
  for (let n = 0; n < 34; n++) {
    for (let j = 0; j < 7; j++) {
      const x = (j - 3) * 0.86 + (n % 2) * 0.2;
      m.box(
        ['#e2c6aa', '#dec1a1', '#e3cab1', '#ebcfb2'][Math.floor(m.random() * 4)],
        x,
        -0.036,
        11.84 + 0.822 * n,
        0.843,
        0.071,
        0.804,
      );
    }
    for (const s of sides)
      m.box(n % 2 ? '#b5a498' : '#c1ae97', s * 3.686, -0.016, 11.84 + 0.822 * n, 1.36, 0.033, 0.806);
  }
  for (const s of sides) {
    m.box('#f8d795', s * 2.968, 0.006, 25.4, 0.077, 0.013, 27.88);
    m.box('#bdab8d', s * 3.107, 0.005, 25.4, 0.11, 0.01, 27.88);
    m.box('#e4cdb3', s * 4.371, 1.8, 11.61, 0.22, 3.6, 1.22);
    for (const z of [12.5, 21, 30, 38.5]) {
      if (s === 1 && z === 12.5) continue;
      tree(m, s * 3.55, z, 1.14 + 0.11 * m.random(), 0.61);
    }
  }
  for (const z of [20.87, 29.87, 38.27]) {
    for (let n = -4; n <= 4; n++) {
      const y = (i: number) => 3.96 + i * i * 0.055;
      m.branch(wood, [n - 0.5, y(n - 0.5), z], [n + 0.5, y(n + 0.5), z], 0.022);
      lantern(m, n, y(n), z, 0.198);
    }
  }
  m.box('#e2cba7', 0, 1.53, 39.53, 9.02, 3.06, 0.34);
  m.box(ink, 0, 3.06, 39.41, 9.08, 0.21, 0.77);
  m.box('#ae4434', 0, 1.27, 39.31, 2.39, 2.56, 0.18);
  m.box(wood, 0, 1.27, 39.19, 0.091, 2.55, 0.08);
  for (const s of sides) {
    m.ring(gold, s * 0.25, 1.24, 39.165, 0.103);
    lantern(m, s * 1.46, 2.98, 39.05, 0.25);
    plant(m, s * 2.94, 39.09, 0.34);
  }
  // Distinctive three-tier landmark at the end of the lane.
  m.at(0, 0, 43.6, 0, () => {
    for (let i = 0; i < 3; i++) {
      const y = 3.85 + 2.26 * i;
      const r = 4.42 - 0.86 * i;
      m.post(red, 0, y - 0.56, 0, r * 0.651, 2.51);
      for (let j = 0; j < 8; j++)
        m.at(0, 0, 0, (j * Math.PI) / 4, () => {
          m.box(jadeDark, 0, y - 0.14, r * 0.61, r * 0.39, 0.67, 0.085);
          for (let k = -2; k <= 2; k++) m.box(cream, k * 0.19, y - 0.14, r * 0.626, 0.075, 0.541, 0.029);
        });
      m.tier(ink, y + 0.41, r, r * 0.63, 0.1, 0.52);
      m.tier('#686782', y + 0.5, r, i === 2 ? 0.08 : r * 0.49, i === 2 ? 1.95 : 1, 0.52);
      m.tier(gold, y + 0.39, r + 0.015, r, 0.11, 0.52);
    }
    m.post(gold, 0, 11.13, 0, 0.081, 1.73);
    m.bunch(gold, 0, 11.66, 0, 0.208, 0.31, 0.208);
  });
}

// Baked shadows lend depth to the warm afternoon pavement without realtime
// shadow maps on mobile. The texture is shared by the entire avenue.
function afternoonShade() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 1024;
  const g = canvas.getContext('2d')!;
  g.scale(canvas.width / 8.7, canvas.height / 27.7);
  g.translate(4.35, -11.43);
  for (const side of sides) {
    const border = g.createLinearGradient(side * 4.35, 0, side * 2.67, 0);
    border.addColorStop(0, '#37192170');
    border.addColorStop(0.5, '#3719212c');
    border.addColorStop(1, '#37192100');
    g.fillStyle = border;
    g.fillRect(Math.min(side * 4.35, side * 2.67), 11.43, 1.68, 27.7);
    for (const z of [12.5, 21, 30, 38.5]) {
      const x = side * 3.55;
      g.fillStyle = '#3c26472c';
      g.beginPath();
      g.moveTo(x - 0.18, z);
      g.lineTo(x + 0.18, z);
      g.lineTo(x + 1.59, z - 1.72);
      g.lineTo(x + 1.21, z - 1.72);
      g.fill();
      const shade = g.createRadialGradient(x, z, 0, x, z, 0.94);
      shade.addColorStop(0, '#2a1725b5');
      shade.addColorStop(1, '#2a172500');
      g.fillStyle = shade;
      g.fillRect(x - 1, z - 1, 2, 2);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const cx = x + 1.74 + Math.cos(a) * 0.82;
        const cz = z - 1.91 + Math.sin(a) * 0.97;
        g.moveTo(cx, cz);
        g.ellipse(cx, cz, 0.95, 0.89, 0, 0, Math.PI * 2);
      }
      g.fillStyle = '#4034582d';
      g.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  const plane = new T.Mesh(
    new T.PlaneGeometry(8.7, 27.7),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
    }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(0, 0.016, 25.28);
  return plane;
}

export function buildAvenue(actor: () => T.Group | null) {
  const lane = new Masonry();
  street(lane);
  const group = lane.finish();
  group.add(afternoonShade());
  const shopkeepers: { character: ReturnType<typeof createWalker>; z: number }[] = [];
  const rooms = { shop, cafe, film: cinema, arcade, bike: bikes, home: apartment };
  const styles = [0, 1, 2].map(furnishings);
  const mirror = new Reflector(new T.PlaneGeometry(1.99, 2.51), {
    color: 0x8a959b,
    textureWidth: 320,
    textureHeight: 384,
    multisample: 0,
    clipBias: 0.003,
  });
  mirror.position.set(2.8, 1.49, -6.375);
  mirror.visible = false;
  // In first person the body is absent from the main pass, but must still
  // be visible to the reflected camera. No second avatar or GPU buffers.
  const reflect = mirror.onBeforeRender;
  mirror.onBeforeRender = function (...args) {
    const body = actor();
    if (!body || body.visible) return reflect.apply(this, args);
    try {
      body.visible = true;
      reflect.apply(this, args);
    } finally {
      body.visible = false;
    }
  };
  for (const place of avenuePlaces) {
    const { x, z } = avenueArrivals[place];
    const m = new Masonry();
    facade(m, place);
    rooms[place](m);
    const room = m.finish();
    room.position.set(Math.sign(x) * frontage, 0, z);
    room.rotation.y = (-Math.sign(x) * Math.PI) / 2;
    if (place === 'shop') room.add(mirror);
    if (place === 'home') room.add(...styles);
    if (place === 'shop' || place === 'cafe') {
      const character = createWalker(place === 'shop' ? 6 : 5, true);
      character.group.position.set(0, 0, place === 'shop' ? -5.91 : -6.11);
      room.add(character.group);
      shopkeepers.push({ character, z });
    }
    group.add(room);
  }
  function decorate(style: number) {
    const index = Number.isInteger(style) && style >= 0 && style < styles.length ? style : 0;
    styles.forEach((item, n) => {
      item.visible = n === index;
    });
  }
  decorate(0);
  return {
    group,
    decorate,
    update(x: number, z: number, t: number, active: boolean) {
      group.visible = active && z > -32;
      if (!group.visible) return;
      mirror.visible = x < -4.05 && Math.abs(z - avenueArrivals.shop.z) < 4.2;
      if (mirror.visible) mirror.position.x = z > avenueArrivals.shop.z ? -2.8 : 2.8;
      for (const { character, z: front } of shopkeepers) {
        character.group.visible = Math.abs(z - front) < 9;
        if (character.group.visible) character.update(t, false, false);
      }
    },
    dispose() {
      mirror.dispose();
      mirror.geometry.dispose();
      mirror.removeFromParent();
      for (const { character } of shopkeepers) character.dispose();
    },
  };
}
