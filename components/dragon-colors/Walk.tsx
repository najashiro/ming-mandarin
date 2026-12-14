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
    let pointerId: number | null = null;
    let centerX = 0, centerY = 0;
    let travel = (stick.offsetWidth - thumb.offsetWidth) / 2;

    function move(x: number, z: number) {
      stick.dataset.active = String(pointerId !== null || pressed.size > 0);
      stick.style.setProperty('--stick-x', `${x * travel}px`);
      stick.style.setProperty('--stick-y', `${z * travel}px`);
      village.setMove(x, z);
    }

    function moveFromKeys() {
      if (pointerId !== null) return;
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
      if (e.pointerId !== pointerId) return;
      const x = e.clientX - centerX, z = e.clientY - centerY;
      const distance = Math.hypot(x, z);
      const fraction = Math.min(1, distance / travel);
      if (fraction <= deadZone) { move(0, 0); return; }
      const speed = (fraction - deadZone) / (1 - deadZone);
      move(x / distance * speed, z / distance * speed);
    }
    function grab(e: PointerEvent) {
      if (pointerId !== null || !e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      const bounds = stick.getBoundingClientRect();
      centerX = bounds.left + bounds.width / 2;
      centerY = bounds.top + bounds.height / 2;
      travel = Math.max(1, (Math.min(bounds.width, bounds.height) - thumb.offsetWidth) / 2);
      pointerId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      drag(e);
    }
    function releasePointer() {
      const id = pointerId;
      pointerId = null;
      if (id !== null && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
    }
    function release(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      releasePointer();
      moveFromKeys();
    }
    function stop() {
      pressed.clear();
      releasePointer();
      move(0, 0);
    }
    function cancel(e: PointerEvent) {
      if (e.pointerId === pointerId) stop();
    }

    stick.addEventListener('pointerdown', grab, options);
    stick.addEventListener('pointermove', drag, options);
    stick.addEventListener('pointerup', release, options);
    stick.addEventListener('pointercancel', cancel, options);
    stick.addEventListener('lostpointercapture', cancel, options);
    window.addEventListener('keydown', keyDown, options);
    window.addEventListener('keyup', keyUp, options);
    window.addEventListener('blur', stop, options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, options);
    return () => { listeners.abort(); stop(); };
  }, [enabled, world]);

  if (!enabled) return null;
  return <div ref={base} className="dc-joystick" role="group" tabIndex={0} data-active="false"
    aria-label="Mover al artista con el joystick, las flechas o WASD" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight W A S D">
    <span ref={knob} className="dc-joystick-knob" aria-hidden="true"/>
  </div>;
}
