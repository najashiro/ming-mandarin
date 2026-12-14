import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { createVillage } from './world';

export type Village = ReturnType<typeof createVillage>;
const directions: Record<string, [number, number]> = {
  ArrowUp: [0,-1], w: [0,-1], ArrowDown: [0,1], s: [0,1],
  ArrowLeft: [-1,0], a: [-1,0], ArrowRight: [1,0], d: [1,0],
};
export function Walk({ world, enabled }: { world: RefObject<Village | null>; enabled: boolean }) {
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const pressed = keys.current;
    function move() {
      let x = 0, z = 0;
      for (const key of pressed) { x += directions[key][0]; z += directions[key][1]; }
      world.current?.setMove(x, z);
    }
    function change(e: KeyboardEvent) {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!enabled || !Object.hasOwn(directions,key) || e.metaKey || e.altKey || e.ctrlKey) return;
      e.preventDefault();
      if (e.type === 'keydown') pressed.add(key); else pressed.delete(key);
      move();
    }
    function stop() { pressed.clear(); world.current?.setMove(0,0); }
    window.addEventListener('keydown', change);
    window.addEventListener('keyup', change);
    window.addEventListener('blur', stop);
    return () => { window.removeEventListener('keydown',change); window.removeEventListener('keyup',change); window.removeEventListener('blur',stop); stop(); };
  }, [enabled,world]);

  if (!enabled) return null;
  return <div className="dc-walk" aria-label="Mover al artista">
    {([['Arriba','↑',0,-1],['Izquierda','←',-1,0],['Abajo','↓',0,1],['Derecha','→',1,0]] as const).map(([name,symbol,x,z]) =>
      <button key={name} aria-label={`Mover ${name.toLowerCase()}`} onPointerDown={e => {
        e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); world.current?.setMove(x,z);
      }} onLostPointerCapture={() => world.current?.setMove(0,0)}
      onPointerUp={() => world.current?.setMove(0,0)} onPointerCancel={() => world.current?.setMove(0,0)}
      onKeyDown={e => { if(e.key === ' ' || e.key === 'Enter') { e.preventDefault(); world.current?.setMove(x,z); } }}
      onKeyUp={e => { if(e.key === ' ' || e.key === 'Enter') world.current?.setMove(0,0); }}
      onBlur={() => world.current?.setMove(0,0)}>{symbol}</button>)}
  </div>;
}
