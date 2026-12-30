import * as T from 'three';
import { createWalker } from './market';
import { kit } from './outfits';
import { Masonry } from './street';
import type { Pair } from './duel-types';

const colors = ['#e64b3e', '#2986ce'];
const white = '#fff4d8';
const gold = '#ffca47';
const finish = 3.6;
const step = (score: number) => -finish + (Math.min(score, 5) * (2 * finish)) / 5;

// All geometry in the stands, including spectators, shares one draw call.
function stadium(podium: boolean, winner: number | null) {
  const m = new Masonry();
  m.box('#76b966', 0, -0.17, 0, 40, 0.3, 20);
  for (let x = -16; x <= 16; x += 2) m.box('#8bc469', x, -0.012, 0, 1, 0.01, 20);
  if (podium) {
    m.box('#175b50', 0, 0.03, 0, 8, 0.09, 3.3);
    m.box(gold, 0, 0.09, 1.56, 8, 0.03, 0.08);
    for (const side of [0, 1]) {
      const top = winner === null || side === winner;
      const x = side === 0 ? -1.04 : 1.04;
      const h = top ? 1.05 : 0.58;
      m.box(top ? '#eda830' : '#98b7c3', x, h / 2, 0, 2.04, h, 1.6);
      m.box(top ? '#ffdb67' : '#d5e4e7', x, h, 0, 2.04, 0.089, 1.62);
      m.box(top ? '#ffcf5a' : '#bccdd7', x, h / 2, 0.81, 1.8, h * 0.66, 0.02);
      const dark = top ? '#9c5e1f' : '#4f6875';
      if (top) {
        m.box(dark, x, 0.51, 0.831, 0.1, 0.4, 0.018);
        m.box(dark, x - 0.063, 0.633, 0.831, 0.16, 0.08, 0.018, 0, 0.53);
      } else {
        for (const y of [0.43, 0.32, 0.21]) m.box(dark, x, y, 0.831, 0.24, 0.059, 0.018);
        for (const d of [-1, 1]) m.box(dark, x + d * 0.087, 0.32 + d * 0.056, 0.831, 0.067, 0.12, 0.018);
      }
    }
  } else {
    for (const lane of [-1, 1]) {
      m.box(lane < 0 ? '#cf6040' : '#e4714c', 0, -0.035, lane * 1.4, 40, 0.07, 2.8);
      m.box(lane < 0 ? '#df6a48' : '#ee7d56', 0, 0, lane * 1.4, 40, 0.002, 1.91);
      m.box(colors[lane < 0 ? 0 : 1], -4.55, 0.004, lane * 1.4, 0.53, 0.004, 2.59);
      for (let j = 0; j < 5; j++) {
        const x = step(j);
        for (const sign of [-1, 1]) m.box(white, x, 0.005, lane * 1.4 + sign * 1.15, 0.055, 0.005, 0.42);
        for (const sign of [-1, 1])
          m.branch(
            '#ffbd84',
            [x + 0.59, -0.002, lane * 1.4 + sign * 0.22],
            [x + 0.83, -0.002, lane * 1.4],
            0.041,
          );
      }
    }
    for (const z of [-2.79, 0, 2.79]) m.box(white, 0, 0.005, z, 40, 0.007, 0.075);
    m.box(white, -3.98, 0.005, 0, 0.065, 0.007, 5.6);
    for (let i = 0; i < 20; i++) {
      for (const j of [0, 1]) {
        m.box(
          (i + j) % 2 === 0 ? '#243a45' : white,
          finish - 0.14 + j * 0.28,
          0.005,
          (i - 9.5) * 0.28,
          0.28,
          0.007,
          0.28,
        );
      }
    }
  }

  for (let i = 0; i < 3; i++) {
    const y = 0.41 * i,
      z = -3.9 - 0.8 * i;
    m.box('#567786', 0, y, z, 30, 0.59, 0.84);
    m.box('#e0d6bc', 0, y + 0.32, z, 30, 0.08, 0.84);
    for (let j = -16; j < 17; j++) {
      if (m.random() < 0.16) continue;
      const x = 0.69 * j + 0.08 * i;
      const skin = ['#ffd4a9', '#d98a52', '#f6b270'][(j * j) % 3];
      const cloth = [gold, '#428dd6', '#41b892', '#f98b49', '#f6e1c1', '#c84944'][Math.floor(m.random() * 6)];
      m.post(cloth, x, y + 0.56, z, 0.19, 0.41, true);
      m.bunch(skin, x, y + 0.88, z, 0.212, 0.227, 0.213);
      m.bunch(i === 0 && j % 3 === 1 ? '#df4638' : '#573748', x, y + 0.99, z - 0.035, 0.24, 0.193, 0.238);
      for (const d of [-1, 1]) {
        m.box('#36273b', x + d * 0.07, y + 0.9, z + 0.192, 0.035, 0.057, 0.03);
        if (m.random() > 0.61) {
          m.branch(cloth, [x + d * 0.1, y + 0.67, z], [x + d * 0.28, y + 0.93, z], 0.056);
          m.bunch(skin, x + d * 0.29, y + 0.94, z, 0.076, 0.09, 0.08);
        }
      }
    }
  }
  m.box('#13594b', 0, 0.24, -3.39, 30, 0.53, 0.09);
  m.box('#ffdc85', 0, 0.52, -3.39, 30, 0.06, 0.13);
  for (let j = -19; j <= 19; j++) {
    m.box(j % 2 === 0 ? '#f3ce66' : '#7ed0b1', j * 0.6, 0.259, -3.34, 0.165, 0.165, 0.015, 0, Math.PI / 4);
  }
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = dir * (4.75 + i * 3.4);
      m.post('#914731', x, 1.5, -3.11, 0.064, 2.98);
      m.bunch(gold, x, 3, -3.11, 0.115, 0.115, 0.115);
      m.box(i % 2 ? '#ffac28' : '#cf3b31', x, 1.89, -3.11, 0.5, 1.59, 0.1);
      m.box(gold, x, 1.89, -3.048, 0.236, 0.236, 0.025, 0, 0.7854);
      m.box(gold, x, 1.2, -3.048, 0.5, 0.06, 0.025);
    }
  }
  return m.finish();
}

type TrackConfig = { avatars: Pair<number>; costumes: Pair<string>; podium: boolean; winner: number | null };

export function createTrack(canvas: HTMLCanvasElement, config: TrackConfig) {
  const { podium, winner, avatars, costumes } = config;
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  const camera = new T.OrthographicCamera(-5, 5, 3, -3, 0.1, 90);
  const field = stadium(podium, winner);
  const sun = new T.DirectionalLight('#fff3de', 1.95);
  sun.position.set(-4, 7, 4);
  scene.background = new T.Color('#9ddbeb');
  scene.add(sun, new T.HemisphereLight('#fffaf1', '#dccaae', 2), field);
  const runners = avatars.map((avatar, i) => {
    const runner = createWalker(avatar, false, kit(avatar, costumes[i]), costumes[i]);
    const front = i === 1;
    runner.group.position.set(
      podium ? (front ? 1.04 : -1.04) : -finish,
      podium ? (winner === null || winner === i ? 1.1 : 0.63) : 0.009,
      podium ? 0 : front ? 1.4 : -1.4,
    );
    runner.group.rotation.y = podium ? (front ? -0.19 : 0.19) : 1.02;
    if (!podium) {
      const ring = new T.Mesh(
        new T.RingGeometry(0.317, 0.409, 24),
        new T.MeshBasicMaterial({ color: colors[i] }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.011;
      runner.group.add(ring);
    }
    scene.add(runner.group);
    return runner;
  });
  const elevation = podium ? 0.32 : 0.64;
  const center = podium ? 1.43 : 1.03;
  camera.position.set(0, center + Math.sin(elevation) * 19, Math.cos(elevation) * 19);
  camera.lookAt(0, center, 0);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0,
    start = 0;
  const from = [-finish, -finish];
  const to = [-finish, -finish];
  let scoreCheer = false;
  function draw(t: number) {
    const elapsed = Math.max(0, t - start);
    const u = reduce ? 1 : Math.min(1, elapsed / 615);
    const ratio = u * u * (3 - 2 * u);
    for (const i of [0, 1]) {
      const runner = runners[i];
      const running = u < 1 && from[i] !== to[i];
      if (!podium) {
        runner.group.position.x = from[i] + ratio * (to[i] - from[i]);
        runner.group.rotation.y = running ? 1.26 : 0.92;
      }
      const wave = (podium && (winner === null || winner === i)) || (scoreCheer && !running);
      runner.update(reduce ? 0 : elapsed * (running ? 0.00224 : 0.001), running, false, wave ? 1 : 0);
    }
    renderer.render(scene, camera);
    if (!reduce && elapsed < (podium ? 1900 : scoreCheer ? 1360 : 640)) frame = requestAnimationFrame(draw);
  }
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const aspect = w / h;
    const extent = Math.max(podium ? 3.74 : 5.54, (podium ? 5.4 : 9.8) / aspect) / 2;
    camera.left = -(camera.right = extent * aspect);
    camera.bottom = -(camera.top = extent);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return {
    reflect(a: number, b: number, cheer: boolean) {
      cancelAnimationFrame(frame);
      for (const i of [0, 1]) {
        from[i] = runners[i].group.position.x;
        to[i] = step(i === 0 ? a : b);
      }
      scoreCheer = cheer;
      start = performance.now();
      draw(start);
    },
    release() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const runner of runners) {
        for (const part of runner.group.children) {
          if (part instanceof T.Mesh && part.geometry instanceof T.RingGeometry) part.material.dispose();
        }
        runner.dispose();
      }
      field.traverse((node) => {
        if (node instanceof T.Mesh) {
          node.geometry.dispose();
          node.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
