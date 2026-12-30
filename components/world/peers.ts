import * as T from 'three';
import { createReaction } from './gestures';
import { lines } from './lines';
import { createWalker } from './market';
import { walkable } from './path';
import type { Peer } from './social';

import { kit } from './outfits';
// Walkers face local +Z; the player camera faces local -Z.
const yaw = (heading: number) => Math.PI - T.MathUtils.degToRad(heading);

function makeVisitor(peer: Peer, layer: HTMLElement, scene: T.Scene, select: (id: string) => void) {
  const walker = createWalker(peer.avatar, false, kit(peer.avatar, peer.outfit), peer.outfit);
  walker.group.position.set(peer.x, 0, peer.z);
  walker.group.rotation.y = yaw(peer.heading);
  walker.group.visible = false;
  scene.add(walker.group);

  const label = document.createElement('div');
  label.className = 'mw-peer';
  label.dataset.peerId = peer.id;
  label.hidden = true;
  const bubble = document.createElement('span');
  bubble.className = 'mw-peer-phrase';
  bubble.lang = 'zh-Hans';
  const badge = document.createElement('button');
  badge.type = 'button';
  badge.addEventListener('click', () => select(peer.id));
  badge.className = 'mw-peer-badge';
  const name = document.createElement('bdi');
  badge.append(name);
  const reaction = createReaction();
  label.append(bubble, reaction.badge, badge);
  layer.append(label);
  return {
    peer,
    walker,
    label,
    reaction,
    bubble,
    name,
    badge,
    outfit: peer.outfit || '',
    wave: 0,
    speed: 0,
    left: NaN,
    top: NaN,
  };
}

// The street is one large baked mesh. Sampling its path avoids a triangle
// raycast per frame and prevents labels floating through the walls of alleys.
function clearView(from: T.Vector3, to: T.Vector3, distance: number) {
  const count = Math.ceil(distance / 0.5);
  for (let i = 1; i < count; i++) {
    const t = i / count;
    if (!walkable(from.x + t * (to.x - from.x), from.z + t * (to.z - from.z))) return false;
  }
  return true;
}

export function createPeerLayer(canvas: HTMLCanvasElement, scene: T.Scene, select: (id: string) => void) {
  const layer = document.createElement('div');
  layer.className = 'mw-peer-layer';
  layer.hidden = true;
  canvas.after(layer);
  const visitors = new Map<string, ReturnType<typeof makeVisitor>>();
  const projected = new T.Vector3();

  function remove(id: string) {
    const entry = visitors.get(id);
    if (!entry) return;
    entry.label.remove();
    entry.walker.dispose();
    visitors.delete(id);
  }

  function sync(players: readonly Peer[]) {
    const present = new Set<string>();
    for (const peer of players) {
      present.add(peer.id);
      let entry = visitors.get(peer.id);
      if (!entry || entry.peer.avatar !== peer.avatar || entry.outfit !== (peer.outfit || '')) {
        remove(peer.id);
        entry = makeVisitor(peer, layer, scene, select);
        visitors.set(peer.id, entry);
      }
      const { label, name, bubble, walker } = entry;
      const mark = (peer.friend ? '★ ' : '') + peer.name;
      if (name.textContent !== mark) name.textContent = mark;
      entry.badge.setAttribute('aria-label', 'Ver a ' + peer.name);
      entry.badge.dataset.rank = peer.badge || 'Bronce';
      entry.badge.dataset.playing = String(!!peer.dueling);
      if (label.dataset.busy !== String(peer.busy)) label.dataset.busy = String(peer.busy);
      entry.reaction.show(peer.gesture, peer.name);
      const words = peer.phrase ? lines[peer.phrase].zh : '';
      if (bubble.textContent !== words) bubble.textContent = words;
      if (bubble.hidden !== !words) bubble.hidden = !words;
      const { position } = walker.group;
      // A trip from the map is a teleport, not a run through the buildings.
      if (Math.hypot(position.x - peer.x, position.z - peer.z) > 4) {
        position.set(peer.x, 0, peer.z);
        walker.group.rotation.y = yaw(peer.heading);
      }
      entry.peer = peer;
    }
    for (const id of visitors.keys()) if (!present.has(id)) remove(id);
  }

  function render(camera: T.PerspectiveCamera, dt: number, clock: number, width: number, height: number) {
    if (layer.hidden) layer.hidden = false;
    const ease = 1 - Math.exp(-dt * 11);
    for (const entry of visitors.values()) {
      const { peer, label, walker } = entry;
      const { position, rotation } = walker.group;
      const dx = peer.x - position.x,
        dz = peer.z - position.z;
      const walking = dx * dx + dz * dz > 0.0016;
      position.x += dx * (walking ? ease : 1);
      position.z += dz * (walking ? ease : 1);
      const turn = yaw(peer.heading) - rotation.y;
      rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      entry.wave += (Number(peer.phrase === 'hi') - entry.wave) * ease;

      const distance = Math.hypot(camera.position.x - position.x, camera.position.z - position.z);
      projected.set(position.x, peer.riding ? 2.1 : 2, position.z).project(camera);
      const visible =
        distance > 0.64 &&
        distance < 29 &&
        projected.z > -1 &&
        projected.z < 1 &&
        Math.abs(projected.x) < 1.13 &&
        clearView(camera.position, position, distance);
      walker.group.visible = visible;
      const showName =
        distance < 15 && visible && projected.y < 1 && projected.y > -1 && Math.abs(projected.x) < 1;
      if (label.hidden === showName) label.hidden = !showName;
      if (!visible) continue;
      const velocity = (Math.hypot(dx, dz) * ease) / Math.max(0.001, dt);
      entry.speed += (velocity - entry.speed) * (1 - Math.exp(-dt * 5));
      walker.update(clock * 1.5, walking, false, entry.wave, peer.gesture, peer.riding, entry.speed > 3.45);
      if (!showName) continue;
      label.style.opacity = String(Math.min(1, (15 - distance) / 7));
      const left = Math.round((1 + projected.x) * 0.5 * width);
      const top = Math.round((1 - projected.y) * 0.5 * height);
      if (entry.left !== left || entry.top !== top) {
        // In a short landscape viewport there may be no room over the name.
        if (top < 98) label.dataset.dock = left < width / 2 ? 'right' : 'left';
        else if (label.dataset.dock) delete label.dataset.dock;
        label.style.transform = `translate3d(${left}px,${top}px,0) translate(-50%,-100%)`;
        entry.left = left;
        entry.top = top;
      }
    }
  }

  return {
    sync,
    render,
    pick(x: number, y: number, camera: T.Camera) {
      const ray = new T.Raycaster();
      ray.setFromCamera(new T.Vector2(x, y), camera);
      let hit: string | undefined,
        depth = Infinity;
      for (const { peer, walker } of visitors.values()) {
        if (!walker.group.visible) continue;
        const obj = ray.intersectObject(walker.group, true)[0];
        if (obj && obj.distance < depth) {
          hit = peer.id;
          depth = obj.distance;
        }
      }
      if (hit) select(hit);
      return !!hit;
    },
    hide() {
      layer.hidden = true;
      for (const { walker } of visitors.values()) walker.group.visible = false;
    },
    dispose() {
      for (const id of visitors.keys()) remove(id);
      layer.remove();
    },
  };
}
