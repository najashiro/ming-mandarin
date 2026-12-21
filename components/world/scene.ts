import * as T from 'three';
import { verticalFov } from './camera';
import { buildStreet } from './street';
import { createMarket, createWalker } from './market';
import { home, move } from './path';

export type Site = 'market' | 'door' | 'lane';
export type Visit = 'outside' | 'market' | 'door' | 'pause';
export type GameScene = ReturnType<typeof mountStreet>;
export function mountStreet(
  canvas: HTMLCanvasElement,
  marker: HTMLElement,
  focus: (site: Site | null) => void,
  visit: (site: Site) => void,
  lost: () => void,
  releaseStick: () => void,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power', alpha: false });
  const scene = new T.Scene();
  const sky = 0x99d7f4;
  scene.background = new T.Color(sky);
  scene.fog = new T.Fog(0xbde4f3, 14, 43);
  const camera = new T.PerspectiveCamera(62, 1, 0.045, 100);
  camera.rotation.order = 'YXZ';
  const sun = new T.DirectionalLight(0xfff2d8, 1.9);
  sun.position.set(-6, 11, 7);
  scene.add(sun, new T.HemisphereLight(0xfff8eb, 0xe8d3c1, 1.96), buildStreet());
  const seller = createMarket();
  seller.group.position.set(3, 0, 2);
  seller.group.rotation.y = -1.13;
  scene.add(seller.group);
  const neighbours = [0, 1, 2].map((i) => {
    const person = createWalker(i);
    scene.add(person.group);
    return person;
  });
  const host = createWalker(3);
  host.group.position.set(-12.78, 0, -6.42);
  host.group.rotation.y = Math.PI / 2;
  scene.add(host.group);
  const player = { ...home };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keys = new Set<string>();
  const stick = { x: 0, y: 0 };
  let angle = 0,
    pitch = -0.074,
    mode: Visit = 'outside',
    last = 0,
    frame = 0,
    clock = 0;
  let talking = false,
    drag: { x: number; y: number; id: number; distance: number } | null = null;
  let near: Site | null = null,
    gait = 0,
    bob = 0,
    alive = true;
  let dpr = Math.min(devicePixelRatio, 1.6),
    samples = 0,
    sampleStart = 0;
  const target = new T.Vector3();
  seller.group.updateMatrixWorld();
  const vendorEye = new T.Vector3(0, 1.53, 2.5).applyMatrix4(seller.group.matrixWorld);
  const guestEye = new T.Vector3(-10.13, 1.53, -6.5);
  const ahead = new T.Vector3();
  let lastWidth = 0,
    lastHeight = 0;
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    if (lastWidth && (w !== lastWidth || h !== lastHeight)) {
      // Never carry a pointer displacement across two coordinate systems.
      clearInput();
      releaseStick();
      sampleStart = 0;
      samples = 0;
    }
    lastWidth = w;
    lastHeight = h;
    const ratio = Math.min(dpr, Math.sqrt(1920000 / (w * h)));
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
      renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const closeUp = mode === 'market' || mode === 'door';
    camera.fov = verticalFov(camera.aspect, closeUp);
    // Compose to the left of the response bubble on a short display. This shifts
    // the image plane without turning the character or stretching their face.
    if (closeUp && h <= 350 && w >= 2 * h) camera.setViewOffset(w, h, 0.255 * w, 0, w, h);
    else camera.clearViewOffset();
    last = 0;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const events = new AbortController();
  const options = { signal: events.signal };
  function clearInput() {
    keys.clear();
    stick.x = stick.y = 0;
    drag = null;
  }
  window.addEventListener('blur', clearInput, options);
  window.visualViewport?.addEventListener(
    'resize',
    () => {
      if (lastWidth !== canvas.clientWidth || lastHeight !== canvas.clientHeight) resize();
    },
    options,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (mode !== 'outside' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) {
        keys.add(e.code);
        e.preventDefault();
      }
      if (e.code === 'KeyE' && near && !e.repeat) visit(near);
    },
    options,
  );
  window.addEventListener('keyup', (e) => keys.delete(e.code), options);
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (mode !== 'outside' || drag) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 };
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      const sensitivity = 3.45 / Math.min(880, canvas.clientWidth);
      angle -= dx * sensitivity;
      pitch = T.MathUtils.clamp(pitch - dy * sensitivity, -0.85, 0.64);
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.distance += Math.abs(dx) + Math.abs(dy);
    },
    options,
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = drag.distance < 9;
      drag = null;
      if (!near || !tap) return;
      const r = canvas.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      if (near === 'market') {
        const ray = new T.Raycaster();
        ray.setFromCamera(new T.Vector2((x / r.width) * 2 - 1, 1 - (y / r.height) * 2), camera);
        if (ray.intersectObject(seller.group, true).length) visit('market');
      } else if (Math.abs(x - marker.offsetLeft) < r.width * 0.22) visit(near);
    },
    options,
  );
  canvas.addEventListener(
    'lostpointercapture',
    (e) => {
      if (drag?.id === e.pointerId) drag = null;
    },
    options,
  );
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      lost();
    },
    options,
  );
  const project = new T.Vector3();
  function placeMarker() {
    let next: Site | null = null;
    function show(site: Site, x: number, y: number, z: number) {
      project.set(x, y, z).project(camera);
      if (project.z >= 1 || project.z <= -1 || Math.abs(project.x) > 0.97 || Math.abs(project.y) > 0.98)
        return false;
      next = site;
      const left = T.MathUtils.clamp((project.x + 1) * 50, 11, 89);
      const top = T.MathUtils.clamp((1 - project.y) * 50, 24, 69);
      const horizontal = left.toFixed(2) + '%',
        vertical = top.toFixed(2) + '%';
      if (marker.style.left !== horizontal) marker.style.left = horizontal;
      if (marker.style.top !== vertical) marker.style.top = vertical;
      return true;
    }
    const { x, z } = player;
    if (mode === 'outside') {
      if (x < -11.55) {
        next = 'door';
        marker.style.left = '73%';
        marker.style.top = '54%';
      }
      if (!next && x < -4.1 && Math.abs(z + 6.5) < 1.95) show('door', -12.94, 1.38, -7.36);
      if (!next && x >= -4.1 && z < -0.7 && z > -13) show('lane', -4.5, 1.85, -6.5);
      if (!next && x > -3.6 && x < 2.4 && Math.hypot(x - 3, z - 2) < 9.4) {
        // The canopy can leave the frame while the counter is still in reach.
        if (!show('market', 2.1, 2.25, 1.35)) show('market', 1.94, 1.62, 1.23);
      }
    }
    if (next !== near) {
      near = next;
      marker.hidden = !next;
      focus(near);
    }
  }
  function tick(now: number) {
    if (!alive || document.hidden) return;
    frame = requestAnimationFrame(tick);
    if (last && (mode === 'pause' || now - last < 15)) return;
    const dt = last ? Math.min(0.065, (now - last) / 1000) : 0;
    last = now;
    if (mode !== 'pause') clock += dt;
    if (mode === 'outside') {
      const key = (code: string) => Number(keys.has(code));
      angle += (key('ArrowLeft') - key('ArrowRight')) * dt * 1.95;
      const forward = -stick.y + key('KeyW') + key('ArrowUp') - key('KeyS') - key('ArrowDown');
      const right = stick.x + key('KeyD') - key('KeyA');
      const speed = Math.hypot(forward, right),
        step = (dt * 3.05) / Math.max(1, speed);
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      move(player, step * (right * cos - forward * sin), step * (-forward * cos - right * sin));
      gait += dt * speed * 10;
      bob = T.MathUtils.damp(bob, reduced ? 0 : Math.min(1, speed) * 0.025, 10, dt);
      camera.position.set(player.x, 1.54 + Math.sin(gait) * bob, player.z);
      // Leave room for the HUD above the restaurant sign when the tab bar is open.
      const headroom = T.MathUtils.clamp((camera.aspect - 2.15) * 0.125, 0, 0.1);
      camera.rotation.set(pitch + headroom, angle, 0, 'YXZ');
    } else if (mode !== 'pause') {
      const sale = mode === 'market';
      camera.position.copy(sale ? vendorEye : guestEye);
      target.set(sale ? 3 : -12.8, 1.12, sale ? 2 : -6.5);
      camera.lookAt(target);
    }
    camera.updateMatrixWorld();
    ahead.copy(camera.position);
    seller.update(clock, talking && mode === 'market');
    host.group.visible = mode === 'door' || (player.x < -2 && player.z < -3);
    if (host.group.visible) host.update(clock, false);
    neighbours.forEach(({ group, update }, i) => {
      const cycle = (clock * (0.76 + 0.085 * i) + [22, 13, 4][i]) % 50;
      const forwards = cycle < 25;
      const z = -18 + (forwards ? cycle : 50 - cycle);
      const x = [-2.12, 0.64, -0.72][i] + 0.14 * Math.sin(clock * 0.55 + i);
      const dist = Math.hypot(x - ahead.x, z - ahead.z);
      group.visible = dist > 1.05 && dist < 24 && mode !== 'market' && mode !== 'door';
      if (!group.visible) return;
      group.position.set(x, 0, z);
      group.rotation.y = forwards ? 0 : Math.PI;
      update(clock + i * 1.26, true);
    });
    placeMarker();
    renderer.render(scene, camera);
    if (mode !== 'pause') {
      if (!sampleStart) sampleStart = now;
      samples++;
      if (now - sampleStart > 2500) {
        if ((samples * 1000) / (now - sampleStart) < 38 && dpr > 1) {
          dpr = Math.max(1, dpr - 0.25);
          resize();
        }
        sampleStart = now;
        samples = 0;
      }
    }
  }
  function visibility() {
    cancelAnimationFrame(frame);
    clearInput();
    last = 0;
    sampleStart = 0;
    samples = 0;
    if (!document.hidden) frame = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', visibility, options);
  visibility();
  return {
    stick,
    speaking(value: boolean) {
      talking = value;
    },
    mode(next: Visit) {
      clearInput();
      if (next === 'outside' && mode === 'market') {
        player.x = vendorEye.x;
        player.z = vendorEye.z;
        angle = 0.18;
        pitch = -0.08;
      }
      if (next === 'outside' && mode === 'door') {
        player.x = guestEye.x;
        player.z = guestEye.z;
        angle = Math.PI / 2;
        pitch = -0.074;
      }
      mode = next;
      sampleStart = 0;
      samples = 0;
      resize();
    },
    reset() {
      Object.assign(player, home);
      angle = 0;
      pitch = -0.074;
      clearInput();
    },
    enterLane() {
      player.x = -4.65;
      player.z = -6.5;
      angle = Math.PI / 2;
      pitch = -0.07;
      clearInput();
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(frame);
      events.abort();
      observer.disconnect();
      const materials = new Set<T.Material>(),
        geometries = new Set<T.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points) {
          geometries.add(o.geometry);
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
        }
        if (o instanceof T.Sprite) materials.add(o.material);
      });
      materials.forEach((m) => {
        if ('map' in m && m.map instanceof T.Texture) m.map.dispose();
        m.dispose();
      });
      geometries.forEach((g) => g.dispose());
      renderer.dispose();
    },
  };
}
