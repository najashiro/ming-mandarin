import { useEffect, useRef } from 'react';
import { drawMural, MURAL_TARGETS, type MuralState } from './mural';
import { PARTS } from './game';

export function MuralCanvas({ mural, onPaint }: { mural: MuralState; onPaint?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (canvas.current) drawMural(canvas.current, mural); }, [mural]);
  const target = MURAL_TARGETS[mural.variant][mural.active];
  return <div className="dc-painting">
    <canvas width={1080} height={576} ref={canvas} role="img" aria-label="Mural del dragón con tus pinceladas"/>
    {onPaint && target && <button className="dc-stroke" style={{left: target.x * 100 + '%', top: target.y * 100 + '%'}}
      aria-label={'Pintar ' + PARTS[mural.active]} onPointerDown={e => {
        if (e.button === 0 && e.isPrimary) e.currentTarget.setPointerCapture(e.pointerId);
      }} onPointerUp={e => {
        if (e.button === 0 && e.currentTarget.hasPointerCapture(e.pointerId)) { e.preventDefault(); onPaint(); }
      }} onClick={e => { if (e.detail === 0) onPaint(); }}><span aria-hidden="true">✦</span></button>}
  </div>;
}
