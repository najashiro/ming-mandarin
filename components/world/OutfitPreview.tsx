import { useEffect, useRef } from 'react';
import * as T from 'three';
import { kit } from './outfits';
import { createWalker } from './market';

type Preview = { avatar: number; outfit: string; back?: boolean };
function mount(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(32, 1, 0.01, 15);
  cam.position.set(0, 1.09, 3.78);
  cam.lookAt(0, 0.93, 0);
  const light = new T.DirectionalLight(0xfff2d9, 2.2);
  light.position.set(-3, 5, 4);
  scene.add(light, new T.HemisphereLight(0xffffed, 0xffd7c0, 2.3));
  let model: ReturnType<typeof createWalker> | undefined,
    turn = -0.26,
    facingBack = false;
  function paint() {
    if (!model) return;
    model.group.rotation.y = turn;
    renderer.render(scene, cam);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    cam.aspect = w / h;
    cam.position.z = Math.max(3.78, 1.69 / cam.aspect);
    cam.lookAt(0, 0.93, 0);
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
    turn += (e.clientX - start) * 0.032;
    start = e.clientX;
    paint();
  }
  function turnKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    turn += e.key === 'ArrowRight' ? 0.34 : -0.34;
    paint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('keydown', turnKey);
  return {
    dress(avatar: number, outfit: string, back: boolean) {
      model?.dispose();
      model = createWalker(avatar, false, kit(avatar, outfit), outfit);
      model.update(0, false);
      scene.add(model.group);
      if (back !== facingBack) turn = back ? Math.PI - 0.28 : -0.26;
      facingBack = back;
      paint();
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('keydown', turnKey);
      observer.disconnect();
      model?.dispose();
      renderer.dispose();
    },
  };
}

export default function OutfitPreview({ avatar, outfit, back = false }: Preview) {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef<ReturnType<typeof mount> | null>(null);
  useEffect(() => {
    const preview = mount(ref.current!);
    view.current = preview;
    return () => {
      preview.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => {
    view.current?.dress(avatar, outfit, back);
  }, [avatar, outfit, back]);
  return <canvas aria-label="Probador en 3D" tabIndex={0} ref={ref} />;
}
