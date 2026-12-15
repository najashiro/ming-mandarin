import { useEffect, useRef, type RefObject } from 'react';
import type { createVillage } from './world';

export type Village = ReturnType<typeof createVillage>;
const directions: Record<string, string> = {
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right',
};
const deadZone = 0.16;

export function Walk({ world, enabled }: { world: RefObject<Village | null>; enabled: boolean }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!enabled || !base.current || !knob.current || !world.current) return;
    const stick = base.current, thumb = knob.current, village = world.current;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const pressed = new Set<string>();
    let pointer: PointerEvent | null = null;
    let centerX = 0, centerY = 0;
    let travel = (stick.offsetWidth - thumb.offsetWidth) / 2;

    function move(x: number, z: number) {
      stick.dataset.active = String(pointer !== null || pressed.size > 0);
      stick.style.setProperty('--stick-x', `${x * travel}px`);
      stick.style.setProperty('--stick-y', `${z * travel}px`);
      village.setMove(x, z);
    }

    function moveFromKeys() {
      if (pointer !== null) return;
      const active = new Set(Array.from(pressed, key => directions[key]));
      const x = Number(active.has('right')) - Number(active.has('left'));
      const z = Number(active.has('down')) - Number(active.has('up'));
      const length = Math.hypot(x, z) || 1;
      move(x / length, z / length);
    }

    function keyDown(e: KeyboardEvent) {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!Object.hasOwn(directions, key) || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey) return;
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches('input,textarea,select'))) return;
      e.preventDefault();
      if (!pressed.has(key)) { pressed.add(key); moveFromKeys(); }
    }
    function keyUp(e: KeyboardEvent) {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (pressed.delete(key)) { e.preventDefault(); moveFromKeys(); }
    }

    function drag(e: PointerEvent) {
      if (e.pointerId !== pointer?.pointerId) return;
      const outsideScreen = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight;
      if (outsideScreen || (e.buttons === 0 && e.pointerType !== 'touch')) { releasePointer(); return; }
      const x = e.clientX - centerX, z = e.clientY - centerY;
      const distance = Math.hypot(x, z);
      const fraction = Math.min(1, distance / travel);
      if (fraction <= deadZone) { move(0, 0); return; }
      const speed = (fraction - deadZone) / (1 - deadZone);
      move(x / distance * speed, z / distance * speed);
    }
    function grab(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || (pointer && pointer.pointerType !== e.pointerType)) return;
      // A fresh primary contact can take over if the browser missed the previous release.
      if (pointer) releasePointer();
      if (!(e.target instanceof Node) || !stick.contains(e.target)) return;
      e.preventDefault();
      const bounds = stick.getBoundingClientRect();
      centerX = bounds.left + bounds.width / 2;
      centerY = bounds.top + bounds.height / 2;
      travel = Math.max(1, (Math.min(bounds.width, bounds.height) - thumb.offsetWidth) / 2);
      pointer = e;
      try {
        stick.setPointerCapture(e.pointerId);
      } catch {
        // Window listeners still track the drag when capture is unavailable.
      }
      drag(e);
    }
    function releasePointer() {
      if (!pointer) return;
      const id = pointer.pointerId;
      pointer = null;
      moveFromKeys();
      if (stick.hasPointerCapture?.(id)) stick.releasePointerCapture(id);
    }
    function release(e: PointerEvent) {
      if (e.pointerId === pointer?.pointerId) releasePointer();
    }
    function finishTouch(e: TouchEvent) {
      if (pointer?.pointerType !== 'touch') return;
      // Safari may end a system gesture with touchcancel instead of pointerup.
      const stillHeld = Array.from(e.touches).some(touch => touch.target instanceof Node && stick.contains(touch.target));
      if (!stillHeld) releasePointer();
    }
    function stop() {
      pressed.clear();
      if (pointer) releasePointer();
      else move(0, 0);
    }

    const capture = { ...options, capture: true };
    window.addEventListener('pointerdown', grab, capture);
    window.addEventListener('pointermove', drag, capture);
    window.addEventListener('pointerup', release, capture);
    window.addEventListener('pointercancel', release, capture);
    window.addEventListener('lostpointercapture', release, capture);
    window.addEventListener('pointerout', e => { if (!e.relatedTarget) release(e); }, capture);
    window.addEventListener('touchend', finishTouch, capture);
    window.addEventListener('touchcancel', finishTouch, capture);
    window.addEventListener('keydown', keyDown, options);
    window.addEventListener('keyup', keyUp, options);
    window.addEventListener('blur', stop, options);
    window.addEventListener('pagehide', stop, options);
    window.addEventListener('orientationchange', stop, options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, options);
    return () => { listeners.abort(); stop(); };
  }, [enabled, world]);

  if (!enabled) return null;
  return <div ref={base} className="dc-joystick" role="group" tabIndex={0} data-active="false"
    aria-label="Mover al artista con el joystick, las flechas o WASD" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight W A S D">
    <span ref={knob} className="dc-joystick-knob" aria-hidden="true"/>
  </div>;
}
