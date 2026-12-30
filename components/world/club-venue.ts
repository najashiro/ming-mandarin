import * as T from 'three';
import { Masonry } from './street';

// The marker sits on the running lanes, inside the walkable courtyard. The
// ticket gate and both stands stay behind the existing western collision line.
export const clubGate = { x: -8.72, y: 1.75, z: -27.8 };
export const clubArrival = { x: -2.55, z: clubGate.z, heading: 270 };

export function buildClubVenue(scene: T.Scene): void {
  const m = new Masonry();
  const jade = '#176253',
    dark = '#143e3d',
    gold = '#ffb745',
    ivory = '#fff0bf';
  const red = '#e9583c',
    blue = '#2587b1',
    origin = -9.59;
  m.at(origin, 0, clubGate.z, Math.PI / 2, () => {
    // A short rubber approach with two lanes and a chequered finish.
    m.box('#a5362f', 0, 0.006, 2.23, 2.86, 0.01, 3.76);
    for (const side of [-1, 1]) {
      m.box('#d45b42', side * 0.69, 0.013, 2.23, 1.31, 0.006, 3.76);
      m.box(ivory, side * 1.36, 0.018, 2.23, 0.054, 0.005, 3.76);
      for (const d of [-1, 1]) {
        m.at(side * 0.69 + d * 0.14, 0.021, 3.21, -d * 0.93, () => m.box(ivory, 0, 0, 0, 0.38, 0.005, 0.077));
      }
    }
    m.box(ivory, 0, 0.018, 2.23, 0.053, 0.005, 3.76);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 2; j++) {
        m.box((i + j) % 2 ? dark : ivory, (i - 7.5) * 0.17, 0.025, 0.95 + j * 0.17, 0.17, 0.005, 0.17);
      }

    // Recessed glass doors and two team colours carried into the bleachers.
    m.box(dark, 0, 1.37, 0.16, 4.28, 2.74, 0.22);
    for (const s of [-1, 1]) {
      const team = s < 0 ? red : blue;
      m.box(jade, s * 0.66, 1.21, 0.29, 1.28, 2.42, 0.12);
      m.box('#224a54', s * 0.66, 1.39, 0.37, 1.13, 1.79, 0.07);
      m.box('#497e82', s * 0.66, 2.06, 0.414, 1.13, 0.38, 0.014);
      m.box(gold, s * 0.16, 1.06, 0.44, 0.057, 0.51, 0.11);
      m.box(ivory, s * 1.66, 1.37, 0.36, 0.54, 2.74, 0.29);
      m.box(team, s * 1.66, 1.44, 0.52, 0.41, 2.55, 0.07);
      for (let n = 0; n < 3; n++) {
        m.box(ivory, s * 1.66, 0.63 + n * 0.23, 0.57, 0.39, 0.075, 0.04, 0, s * 0.37);
      }
      // Roof stands rise above the existing 2.47 m campus wall.
      for (let row = 0; row < 3; row++) {
        const y = 2.51 + row * 0.39,
          z = -0.7 - 0.56 * row;
        m.box('#b6a897', s * 3.34, y - 0.25, z, 2.71, 0.48, 0.6);
        for (let seat = 0; seat < 5; seat++) {
          const x = s * (2.28 + seat * 0.53);
          const tint = (row + seat) % 4 === 1 ? ivory : team;
          m.box(tint, x, y, z, 0.46, 0.12, 0.42);
          m.box(tint, x, y + 0.17, z - 0.18, 0.46, 0.35, 0.085, -0.12);
        }
      }
      // Floodlight banks on the outer posts.
      m.post(dark, s * 3.1, 3.49, -1.2, 0.066, 2.45);
      m.box(dark, s * 3.1, 4.58, -1.12, 1.18, 0.62, 0.18);
      for (const col of [-1, 0, 1])
        for (const row of [-1, 1]) {
          m.box('#fff4bb', s * 3.1 + 0.37 * col, 4.58 + row * 0.14, -1, 0.3, 0.21, 0.11);
        }
      // A gold cup and side handles form the silhouette over the marquee.
      m.ring(gold, s * 0.31, 4.12, 0.23, 0.18);
    }
    m.post(gold, 0, 4.08, 0.26, 0.36, 0.46, true);
    m.post(gold, 0, 3.78, 0.26, 0.091, 0.27);
    m.post(gold, 0, 3.64, 0.26, 0.26, 0.095);
    m.box(jade, 0, 3.01, 0.25, 4.65, 1.09, 0.8);
    for (const y of [2.51, 3.53]) m.box(gold, 0, y, 0.33, 4.76, 0.093, 0.91);
    for (const s of [-1, 1])
      for (const y of [2.8, 3, 3.2]) {
        m.box(ivory, s * 1.86, y, 0.69, y === 3 ? 0.61 : 0.4, 0.065, 0.045);
      }
  });
  const canvas = document.createElement('canvas');
  canvas.width = 576;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#123f39';
  ctx.fillRect(0, 0, 576, 160);
  ctx.strokeStyle = '#f8c568';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 566, 150);
  ctx.fillStyle = '#fff0bc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('MÍNG CLUB', 288, 85, 525);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(2.87, 0.8), new T.MeshBasicMaterial({ map }));
  sign.rotation.y = Math.PI / 2;
  sign.position.set(origin + 0.67, 3.02, clubGate.z);
  const venue = m.finish();
  venue.add(sign);
  scene.add(venue);
}
