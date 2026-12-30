import { useEffect, useRef } from 'react';
import * as T from 'three';
import { kit } from './outfits';
import { createWalker } from './market';

export default function OutfitPreview({ avatar, outfit }: { avatar: number; outfit: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const turn = useRef(-0.26);
  useEffect(() => {
    const canvas = ref.current!;
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(32, 1, 0.01, 15);
    cam.position.set(0, 1.08, 3.74);
    cam.lookAt(0, 0.96, 0);
    const light = new T.DirectionalLight(0xfff2d9, 2.2);
    light.position.set(-3, 5, 4);
    scene.add(light, new T.HemisphereLight(0xffffed, 0xffd7c0, 2.3));
    const model = createWalker(avatar, false, kit(avatar, outfit), outfit);
    scene.add(model.group);
    function paint() {
      model.group.rotation.y = turn.current;
      model.update(0, false);
      renderer.render(scene, cam);
    }
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      paint();
    }
    let start = 0;
    function down(e: PointerEvent) {
      canvas.setPointerCapture(e.pointerId);
      start = e.clientX;
    }
    function move(e: PointerEvent) {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      turn.current += (e.clientX - start) * 0.032;
      start = e.clientX;
      paint();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      observer.disconnect();
      model.dispose();
      renderer.dispose();
    };
  }, [avatar, outfit]);
  return <canvas aria-label="Probador en 3D" ref={ref} />;
}
