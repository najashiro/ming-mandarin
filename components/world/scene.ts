import * as T from 'three';
import { createReaction, gestureMs, type Gesture } from './gestures';
import { verticalFov } from './camera';
import { buildAvenue, avenueArrival, type AvenuePlace, venueAt } from './avenue';
import { buildStreet } from './street';
import { avenueLanding } from './avenue-layout';
import { createMarket, createWalker } from './market';
import { home, move, walkable } from './path';
import { playerPosition, type PlayerPosition } from './location';
import { kit } from './outfits';
import { buildClubVenue, clubArrival, clubGate } from './club-venue';
import { fixedPeople, moveAmongPeople, photoFrame, separate, trail } from './crowd';
import { createPeerLayer } from './peers';
import type { Peer } from './social';

import type { Chapter, Encounter } from './mission';
import { arrivals, neighbours, residents, type Neighbour } from './places';

export type Site = Encounter | 'lane';
export type Visit = 'outside' | Encounter | 'pause';
export type GameScene = ReturnType<typeof mountStreet>;
export function mountStreet(
  canvas: HTMLCanvasElement,
  marker: HTMLElement,
  focus: (site: Site | null) => void,
  visit: (site: Site) => void,
  lost: () => void,
  releaseStick: () => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'low-power',
    alpha: false,
  });
  const scene = new T.Scene();
  const sky = new T.Color(0x99d7f4);
  const fog = new T.Fog(0xbde4f3, 14, 43);
  scene.background = sky;
  scene.fog = fog;
  const camera = new T.PerspectiveCamera(62, 1, 0.045, 100);
  camera.rotation.order = 'YXZ';
  const sun = new T.DirectionalLight(0xfff2d8, 1.9);
  sun.position.set(-6, 11, 7);
  const ambient = new T.HemisphereLight(0xfff8eb, 0xe8d3c1, 1.96);
  const street = buildStreet();
  const southWall = street.getObjectByName('southern-wall')!;
  scene.add(sun, ambient, street);
  let avenue: ReturnType<typeof buildAvenue> | undefined;
  let onVenue: ((place: AvenuePlace | null) => void) | null = null;
  let venue: AvenuePlace | null = null;
  let reaction: ReturnType<typeof createReaction> | undefined;
  let gesture: Gesture | undefined;
  let headHeight = 1.85,
    gestureEnd = 0,
    riding = false,
    decor = 0;
  const seller = createMarket();
  seller.group.position.set(3, 0, 2);
  seller.group.rotation.y = -1.13;
  scene.add(seller.group);
  const walkers = [0, 1, 2].map((i) => {
    const person = createWalker(i);
    scene.add(person.group);
    return person;
  });
  const characters = new Map<Neighbour, ReturnType<typeof createWalker>>();
  for (const id of neighbours) {
    const [x, z, yaw, variant] = residents[id];
    const person = createWalker(variant, true);
    person.group.position.set(x, 0, z);
    person.group.rotation.y = yaw;
    characters.set(id, person);
    scene.add(person.group);
  }
  let multiplayer: ReturnType<typeof createPeerLayer> | undefined;
  let stadium: HTMLButtonElement | undefined;
  let profile: ((id: string) => void) | null = null;
  let others: readonly Peer[] = [];
  let actor: ReturnType<typeof createWalker> | null = null;
  let third = false,
    boom = 0,
    waveAt = -10;
  const footTraffic = walkers.map((_, i) => ({ x: [-2.12, 0.64, -0.72][i], z: [4, -5, -14][i] }));
  let destination: Chapter | null = null;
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
    const closeUp = mode !== 'outside' && mode !== 'pause';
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
      if (
        mode !== 'outside' ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,[contenteditable=true]'))
      )
        return;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)
      ) {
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
      if (!tap) return;
      const r = canvas.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      if (multiplayer?.pick((x / r.width) * 2 - 1, 1 - (y / r.height) * 2, camera) || !near) return;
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
      const top = T.MathUtils.clamp((1 - project.y) * 50, 24, 69);
      const left = T.MathUtils.clamp((project.x + 1) * 50, 11, 89);
      const horizontal = left.toFixed(2) + '%',
        vertical = top.toFixed(2) + '%';
      if (marker.style.left !== horizontal) marker.style.left = horizontal;
      if (marker.style.top !== vertical) marker.style.top = vertical;
      return true;
    }
    const { x, z } = player;
    const nextVenue = profile ? venueAt(x, z) : null;
    if (nextVenue !== venue) {
      venue = nextVenue;
      onVenue?.(venue);
    }
    if (mode === 'outside' && z <= 10.1) {
      const onLane = Math.abs(z + 6.5) < 1.95 && x < -4.1;
      function person(id: Neighbour) {
        const [px, pz] = residents[id];
        const distance = Math.hypot(x - px, z - pz);
        if (distance > (id === destination ? 10 : 7.4)) return false;
        if (id === 'door' && !onLane) return false;
        if (id === 'plaza' && Math.abs(z + 29) > 3.3) return false;
        if (id === 'directions' && z > -20.65) return false;
        return show(id, px, distance < 2 ? 1.65 : 2.18, pz);
      }
      if (destination && destination !== 'call' && destination !== 'market') person(destination);
      if (!next && onLane && x < -11.55) {
        next = 'door';
        marker.style.left = '73%';
        marker.style.top = '54%';
      }
      if (!next && onLane) show('door', -12.94, 1.38, -7.36);
      if (!next && x >= -4.1 && z < -0.7 && z > -12.6) show('lane', -4.5, 1.85, -6.5);
      if (!next && x > -3.6 && x < 2.4 && Math.hypot(x - 3, z - 2) < 9.4) {
        if (!show('market', 2.1, 2.25, 1.35)) show('market', 1.94, 1.62, 1.23);
      }
      if (!next && !onLane) {
        let closest = Infinity;
        for (const id of neighbours) {
          const [px, pz] = residents[id];
          const distance = Math.hypot(px - x, pz - z);
          if (distance < closest && person(id)) closest = distance;
        }
      }
    }
    if (stadium) {
      let visible =
        mode === 'outside' &&
        !!profile &&
        player.z < -21 &&
        Math.hypot(player.x - clubGate.x, player.z - clubGate.z) < 11;
      if (visible) {
        project.set(clubGate.x, clubGate.y, clubGate.z).project(camera);
        visible = project.z < 1 && project.z > -1 && Math.abs(project.x) < 0.87 && Math.abs(project.y) < 0.84;
        if (visible) {
          stadium.style.left = (1 + project.x) * 50 + '%';
          stadium.style.top = (1 - project.y) * 50 + '%';
        }
      }
      stadium.hidden = !visible;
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
    if (gesture && now >= gestureEnd) {
      gesture = undefined;
      reaction?.show(undefined, '');
    }
    if (actor) actor.group.visible = false;
    if (mode === 'outside' || mode === 'pause') {
      const key = (code: string) => Number(keys.has(code));
      angle += (key('ArrowLeft') - key('ArrowRight')) * dt * 1.95;
      const forward = -stick.y + key('KeyW') + key('ArrowUp') - key('KeyS') - key('ArrowDown');
      const right = stick.x + key('KeyD') - key('KeyA');
      const speed = Math.hypot(forward, right);
      const cycling = riding && !!actor && (player.z <= 10.1 || Math.abs(player.x) < 4.1);
      const running =
        !!actor &&
        !cycling &&
        (keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) >= 0.89);
      const pace = cycling ? 5.85 : running ? 4.32 : 3.05;
      const step = (dt * pace) / Math.max(1, speed);
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      const dx = step * (right * cos - forward * sin),
        dz = step * (-forward * cos - right * sin);
      const travelled = actor ? moveAmongPeople(player, dx, dz, others) : (move(player, dx, dz), 0);
      // The original single-player street still ends at the old south wall.
      if (!actor && player.z > 10.1) player.z = 10.1;
      gait += dt * speed * (running ? 13 : 10);
      bob = T.MathUtils.damp(bob, reduced ? 0 : Math.min(1, speed) * 0.025, 10, dt);
      camera.position.set(player.x, (cycling ? 1.77 : 1.54) + Math.sin(gait) * bob, player.z);
      // Leave room for the HUD above the restaurant sign when the tab bar is open.
      const headroom = T.MathUtils.clamp((camera.aspect - 2.15) * 0.125, 0, 0.1);
      camera.rotation.set(pitch + headroom, angle, 0, 'YXZ');
      if (third && actor) {
        const boulevard = T.MathUtils.smoothstep(player.z, 9.8, 12.2);
        const wide = T.MathUtils.smoothstep(camera.aspect, 1.68, 3.08);
        const baseReach = camera.aspect > 1.65 ? 3.65 : 2.96;
        // Pull back for the shopfront signs on short landscape displays.
        const avenueReach = camera.aspect < 1 ? 3.11 : 3.88 + wide * 2.04;
        const available = trail(player, sin, cos, T.MathUtils.lerp(baseReach, avenueReach, boulevard));
        boom = !dt || boom > available ? available : T.MathUtils.damp(boom, available, 10, dt);
        if (boom > 1.07) {
          const tilt = T.MathUtils.clamp(pitch * 0.5, -0.55, 0.16);
          camera.position.set(
            player.x + sin * boom,
            1.72 + boom * (0.235 - tilt * 0.4 - boulevard * (0.026 + wide * 0.032)),
            player.z + cos * boom,
          );
          camera.rotation.set(
            -0.385 + tilt * 0.66 + boulevard * (camera.aspect >= 1 ? 0.206 + wide * 0.04 : 0.184),
            angle,
            0,
            'YXZ',
          );
          const aim = travelled > 0.0001 ? Math.atan2(dx, dz) : angle + Math.PI;
          const diff = aim - actor.group.rotation.y;
          actor.group.rotation.y +=
            Math.atan2(Math.sin(diff), Math.cos(diff)) * (dt ? Math.min(1, 13 * dt) : 1);
          actor.group.position.set(player.x, 0, player.z);
          actor.group.visible = true;
          actor.update(
            clock * 1.6,
            travelled > 0.001 && speed > 0.01,
            false,
            Math.min(1, Math.max(0, (waveAt + 1.65 - clock) * 4)),
            gesture ?? '',
            cycling,
            running,
          );
        }
      }
    } else {
      if (mode === 'market') {
        camera.position.copy(vendorEye);
        target.set(3, 1.12, 2);
      } else {
        const [x, z, yaw] = residents[mode];
        const distance = camera.aspect < 1 ? 1.63 : 2.12;
        camera.position.set(x + Math.sin(yaw) * distance, 1.5, z + Math.cos(yaw) * distance);
        target.set(x, camera.aspect < 1 ? 1.06 : 1.16, z);
      }
      camera.lookAt(target);
    }
    camera.updateMatrixWorld();
    ahead.copy(camera.position);
    seller.update(clock, talking && mode === 'market');
    const outside = mode === 'outside' || mode === 'pause';
    characters.forEach(({ group, update }, id) => {
      const [x, z, yaw] = residents[id];
      const distance = Math.hypot(x - player.x, z - player.z);
      group.visible = mode === id || (outside && distance > 0.66 && distance < 26);
      if (!group.visible) return;
      const facing = mode === id || distance > 6 ? yaw : Math.atan2(player.x - x, player.z - z);
      const change = facing - group.rotation.y;
      group.rotation.y +=
        Math.atan2(Math.sin(change), Math.cos(change)) * (mode === id || !dt ? 1 : Math.min(1, dt * 6));
      update(clock, false, talking && mode === id);
    });
    walkers.forEach(({ group, update }, i) => {
      const cycle = (clock * (0.76 + 0.085 * i) + [22, 13, 4][i]) % 50;
      const forwards = cycle < 25;
      let z = -18 + (forwards ? cycle : 50 - cycle);
      let x = [-2.12, 0.64, -0.72][i] + 0.14 * Math.sin(clock * 0.55 + i);
      let direction = forwards ? 0 : Math.PI;
      if (actor) {
        const foot = footTraffic[i];
        const beforeX = foot.x,
          beforeZ = foot.z;
        const goal = { x, z };
        // Move to the side before reaching another person's feet.
        const avoid = (p: { x: number; z: number }) => {
          const along = (p.z - z) * (forwards ? 1 : -1),
            gap = goal.x - p.x;
          if (along < -0.7 || along > 1.8 || Math.abs(gap) > 0.92) return;
          const side = gap >= 0 ? 1 : -1;
          const pass = p.x + side * 0.92;
          const goalX = walkable(pass, z) ? pass : p.x - side * 0.92;
          goal.x += (goalX - goal.x) * Math.min(1, (1.8 - along) / 1.25, (along + 0.7) * 2);
        };
        fixedPeople.forEach(avoid);
        others.forEach(avoid);
        avoid(player);
        if (!dt || Math.abs(goal.z - foot.z) > 2.2) {
          foot.x = x;
          foot.z = z;
        }
        move(
          foot,
          T.MathUtils.clamp(goal.x - foot.x, -dt * 1.45, dt * 1.45),
          T.MathUtils.clamp(goal.z - foot.z, -dt * 1.1, dt * 1.1),
        );
        for (const p of [...fixedPeople, player, ...others, ...footTraffic.slice(0, i)])
          separate(foot, p, 0.78, i % 2 ? 1 : -1);
        x = foot.x;
        z = foot.z;
        if (dt && Math.hypot(x - beforeX, z - beforeZ) > 0.001)
          direction = Math.atan2(x - beforeX, z - beforeZ);
      }
      const dist = Math.hypot(x - ahead.x, z - ahead.z);
      group.visible = dist > 1.05 && dist < 24 && outside;
      if (!group.visible) return;
      group.position.set(x, 0, z);
      group.rotation.y = direction;
      update(clock + i * 1.26, true);
    });
    if (mode === 'outside') multiplayer?.render(camera, dt, clock, lastWidth, lastHeight);
    if (gesture && reaction && actor) {
      // Anchor just above the current hairstyle or hat. If a companion's
      // face lines up with our reaction, shift it to the side of our head.
      const badge = reaction.badge;
      const firstPerson = !actor.group.visible;
      badge.classList.toggle('mw-reaction-first', firstPerson);
      if (!firstPerson) {
        project.set(player.x, headHeight + (riding ? 0.1 : 0), player.z).project(camera);
        const x = Math.round(((1 + project.x) * lastWidth) / 2);
        const y = Math.round(((1 - project.y) * lastHeight) / 2);
        const overlap = others.some((p) => {
          project.set(p.x, p.riding ? 1.57 : 1.47, p.z).project(camera);
          const dx = ((1 + project.x) * lastWidth) / 2 - x;
          const dy = ((1 - project.y) * lastHeight) / 2 - y;
          return Math.abs(project.z) < 1 && Math.abs(dx) < 47 && dy > -78 && dy < 10;
        });
        badge.classList.toggle('mw-reaction-side', overlap);
        if (badge.style.left !== x + 'px') badge.style.left = x + 'px';
        if (badge.style.top !== y + 'px') badge.style.top = y + 'px';
      } else {
        badge.classList.remove('mw-reaction-side');
        if (badge.style.left) badge.style.removeProperty('left');
        if (badge.style.top) badge.style.removeProperty('top');
      }
      badge.hidden = mode !== 'outside';
    }
    placeMarker();
    if (actor && !actor.group.visible && venue === 'shop') {
      actor.group.position.set(player.x, 0, player.z);
      actor.group.rotation.y = angle + Math.PI;
      actor.update(clock * 1.6, false, false, 0, gesture ?? '');
    }
    avenue?.update(player.x, player.z, clock, !!profile);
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
    position() {
      return playerPosition(player, angle);
    },
    onProfile(fn: typeof profile) {
      profile = fn;
      southWall.visible = !fn;
      if (fn && !avenue) {
        avenue = buildAvenue(() => actor?.group ?? null);
        avenue.decorate(decor);
        scene.add(avenue.group);
      }
      if (avenue) avenue.group.visible = !!fn;
      if (fn && !stadium) {
        buildClubVenue(scene);
        stadium = document.createElement('button');
        stadium.type = 'button';
        stadium.hidden = true;
        stadium.className = 'mw-stadium';
        stadium.textContent = '🏆 Duelos';
        stadium.setAttribute('aria-label', 'Entrar al estadio');
        stadium.addEventListener('click', () => profile?.('club'), options);
        canvas.after(stadium);
      }
    },
    onVenue(fn: typeof onVenue) {
      onVenue = fn;
      fn?.(venue);
    },
    avenue(place?: AvenuePlace) {
      if (!profile) return;
      this.meet(place ? avenueLanding(place, others) : avenueArrival);
    },
    mobility(ride: boolean) {
      riding = ride;
      last = 0;
    },
    decorate(style: number) {
      decor = style;
      avenue?.decorate(style);
      last = 0;
    },
    gesture(id: Gesture) {
      if (!actor || !alive) return;
      if (!reaction) {
        reaction = createReaction();
        reaction.badge.classList.add('mw-reaction-self');
        canvas.after(reaction.badge);
      }
      gesture = id;
      gestureEnd = performance.now() + gestureMs;
      reaction.show(id, 'Tú');
      if (id === 'wave') waveAt = clock;
    },
    async photo(): Promise<Blob | null> {
      if (!alive || !actor || renderer.getContext().isContextLost()) return null;
      const shot = camera.clone();
      const w = canvas.width,
        h = canvas.height;
      const print = document.createElement('canvas');
      print.width = w;
      print.height = h;
      const ctx = print.getContext('2d');
      if (!ctx) return null;
      // Choose a clear space in front of the group. Render into a clean frame
      // synchronously, without retaining the WebGL drawing buffer every tick.
      const framing = photoFrame(player, others, angle, shot.aspect);
      if (!framing) return null;
      const yaw = Math.atan2(framing.x - player.x, framing.z - player.z);
      shot.clearViewOffset();
      shot.fov = framing.fov;
      shot.updateProjectionMatrix();
      shot.position.set(framing.x, 1.78, framing.z);
      shot.lookAt(framing.center.x, 1.04, framing.center.z);
      shot.updateMatrixWorld();
      const oldYaw = actor.group.rotation.y;
      const oldVisible = actor.group.visible;
      // Bystanders otherwise cover the people posing for a photo as they walk past.
      const pedestrians = walkers.map(({ group }) => group.visible);
      try {
        walkers.forEach(({ group }) => {
          group.visible = false;
        });
        actor.group.position.set(player.x, 0, player.z);
        actor.group.visible = true;
        actor.group.rotation.y = yaw;
        actor.update(clock, false, false, 0, gesture ?? 'pose', riding, false);
        multiplayer?.render(shot, 0, clock, lastWidth, lastHeight);
        renderer.render(scene, shot);
        ctx.drawImage(canvas, 0, 0);
      } finally {
        walkers.forEach(({ group }, i) => {
          group.visible = pedestrians[i];
        });
        actor.group.rotation.y = oldYaw;
        actor.group.visible = oldVisible;
        if (mode === 'outside') multiplayer?.render(camera, 0, clock, lastWidth, lastHeight);
        else multiplayer?.hide();
        renderer.render(scene, camera);
      }
      const font = Math.max(14, Math.round(Math.min(w, h) * 0.035));
      ctx.font = 'bold ' + font + 'px system-ui,sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#fff8df';
      ctx.shadowColor = '#17332e';
      ctx.shadowBlur = 4;
      ctx.fillText('MÍNG WORLD  ·  北京', w - font, h - font);
      return new Promise((resolve) => print.toBlob(resolve, 'image/png'));
    },
    wardrobe() {
      profile?.('shop');
    },
    visitClub() {
      this.meet(clubArrival);
    },
    appearance(index: number | null, outfit: string) {
      actor?.dispose();
      actor = null;
      if (index !== null) {
        actor = createWalker(index, false, kit(index, outfit), outfit);
        actor.group.visible = false;
        headHeight = new T.Box3().setFromObject(actor.group, true).max.y + 0.045;
        scene.add(actor.group);
      }
      last = 0;
    },
    wave() {
      waveAt = clock;
    },
    camera(behind: boolean) {
      third = behind;
      last = 0;
    },
    peers(players: readonly Peer[]) {
      others = players;
      if (!alive) return;
      if (!players.length) {
        multiplayer?.dispose();
        multiplayer = undefined;
        return;
      }
      multiplayer ??= createPeerLayer(canvas, scene, (id) => profile?.(id));
      multiplayer.sync(players);
    },
    meet(pose: PlayerPosition) {
      if (
        !alive ||
        !Number.isFinite(pose.heading) ||
        !Number.isFinite(pose.x) ||
        !Number.isFinite(pose.z) ||
        !walkable(pose.x, pose.z)
      )
        return;
      clearInput();
      releaseStick();
      player.x = pose.x;
      player.z = pose.z;
      angle = -T.MathUtils.degToRad(pose.heading);
      pitch = -0.074;
      bob = 0;
      last = 0;
    },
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
      if (next === 'outside' && mode !== 'pause' && mode !== 'outside' && mode !== 'market') {
        const [x, z, yaw] = residents[mode];
        player.x = x + Math.sin(yaw) * 2.68;
        player.z = z + Math.cos(yaw) * 2.68;
        angle = yaw;
        pitch = -0.074;
      }
      if (next !== 'outside') {
        multiplayer?.hide();
        if (reaction) reaction.badge.hidden = true;
      }
      mode = next;
      sampleStart = 0;
      samples = 0;
      resize();
    },
    travel(id: Chapter) {
      destination = id;
      [player.x, player.z, angle, pitch] = arrivals[id];
      clearInput();
    },
    afternoon(fraction: number) {
      // One lighting update per milestone. The setting sun changes the
      // colour of existing materials without a post-processing pass.
      const dusk = fraction ** 2;
      sky.setHex(0x99d7f4).lerp(new T.Color(0xf9ae87), dusk);
      fog.color.setHex(0xbde4f3).lerp(new T.Color(0xffccab), dusk);
      sun.color.setHex(0xfff2d8).lerp(new T.Color(0xffb270), dusk);
      sun.position.set(-6, 11 - dusk * 7.5, 7);
      ambient.color.setHex(0xfff8eb).lerp(new T.Color(0xffe1ec), dusk);
      ambient.intensity = 1.96 - dusk * 0.35;
      last = 0;
    },
    track(id: Chapter | null) {
      destination = id;
    },
    reset() {
      gesture = undefined;
      reaction?.show(undefined, '');
      destination = null;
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
      stadium?.remove();
      reaction?.badge.remove();
      avenue?.dispose();
      onVenue = null;
      multiplayer?.dispose();
      multiplayer = undefined;
      actor?.dispose();
      actor = null;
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
