'use client';

import { useEffect, useRef, useState } from 'react';
import type { FruitId } from '@/data/fruit-market';
import type * as Three from 'three';
import type { SceneActivity, SceneStock, SceneVendor } from './market-scene-models';
import { MarketPanorama } from './MarketArtwork';

type Props = {
  vendorId: SceneVendor | null;
  fruitId: FruitId | null;
  onVendorSelect: (id: SceneVendor) => void;
  onFruitSelect: (id: FruitId) => void;
  onSelection?: (vendorId: SceneVendor, fruitId: FruitId) => void;
  active: boolean;
  helpLanguage?: 'zh' | 'es' | 'en';
  stock?: SceneStock;
  activity?: SceneActivity;
  onReady?: (ready: boolean) => void;
};
type Runtime = {
  select: (vendorId: SceneVendor | null, fruitId: FruitId | null, active: boolean, stock?: SceneStock, activity?: SceneActivity) => void;
  reset: () => void;
  dispose: () => void;
};

/** A real WebGL diorama. All models and textures are generated locally. */
export function MarketScene3D(props: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const latestProps = useRef(props);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [interactionHint, setInteractionHint] = useState('拖动查看 · 双指缩放');
  const help = props.helpLanguage ?? 'zh';
  const fallbackPrimary = '此浏览器暂不支持 3D。请用页面上的按钮选择售货员和水果。';
  const fallbackHelp = help === 'es' ? 'La vista 3D no está disponible. Puedes continuar con los botones de vendedoras y frutas.' : 'The 3D view is unavailable. Continue using the vendor and fruit buttons.';

  useEffect(() => { latestProps.current = props; });
  useEffect(() => {
    runtimeRef.current?.select(props.vendorId, props.fruitId, props.active, props.stock, props.activity);
  }, [props.vendorId, props.fruitId, props.active, props.stock, props.activity]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let cancelled = false;
    let createdRuntime: Runtime | null = null;
    let abortInitialisation: (() => void) | null = null;
    const fail = () => {
      if (cancelled) return;
      setStatus('unavailable'); latestProps.current.onReady?.(false);
    };
    async function create() {
      const [THREE, { OrbitControls }, { buildMarketScene, SCENE_VENDORS, STALL_LAYOUT }] = await Promise.all([
        import('three'), import('three/examples/jsm/controls/OrbitControls.js'), import('./market-scene-models'),
      ]);
      if (cancelled || !mount) return;
      let renderer: Three.WebGLRenderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' }); }
      catch { fail(); return; }
      abortInitialisation = () => { renderer.dispose(); renderer.domElement.remove(); };
      const mobile = window.matchMedia('(max-width: 700px)').matches;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let qualityRatio = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
      renderer.setPixelRatio(qualityRatio);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = .96;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; renderer.domElement.style.display = 'block';
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.setAttribute('aria-label', '三维水果市场。请选择售货员或水果，也可以使用页面上的按钮。');
      renderer.domElement.setAttribute('role', 'img');
      mount.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#c5dfd2');
      scene.fog = new THREE.Fog('#c5dfd2', 35, 100);
      const camera = new THREE.PerspectiveCamera(39, 1, .1, 150);
      camera.position.set(10.5, 10.8, 19);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 1.6, .5);
      controls.enableDamping = true; controls.dampingFactor = .09; controls.enablePan = false;
      controls.minPolarAngle = .48; controls.maxPolarAngle = 1.28;
      controls.minAzimuthAngle = -.75; controls.maxAzimuthAngle = .75;
      controls.minDistance = 7.5; controls.maxDistance = 65;
      controls.rotateSpeed = .58; controls.zoomSpeed = .75;
      controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
      const hemi = new THREE.HemisphereLight('#fff4d6', '#87a281', 1.8); scene.add(hemi);
      const sun = new THREE.DirectionalLight('#fff2d4', 2.2); sun.position.set(-6, 14, 10); sun.castShadow = true;
      sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
      sun.shadow.camera.left = -17; sun.shadow.camera.right = 17; sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
      sun.shadow.camera.near = .5; sun.shadow.camera.far = 55; sun.shadow.normalBias = .035; sun.shadow.bias = -.00015;
      scene.add(sun);
      const fill = new THREE.DirectionalLight('#c9e3ee', .5); fill.position.set(8, 7, -7); scene.add(fill);
      const model = buildMarketScene(); scene.add(model.group);
      abortInitialisation = () => { model.dispose(); renderer.dispose(); renderer.domElement.remove(); };
      const groundGeometry = new THREE.PlaneGeometry(150, 150);
      const groundMaterial = new THREE.MeshStandardMaterial({ color: '#c4d5b7', roughness: 1 });
      const ground = new THREE.Mesh(groundGeometry, groundMaterial); ground.rotation.x = -Math.PI / 2; ground.position.y = -.64; ground.receiveShadow = true; scene.add(ground);
      const raycaster = new THREE.Raycaster(); const pointer = new THREE.Vector2();
      const targetCamera = new THREE.Vector3(); const targetLook = new THREE.Vector3();
      const lastCamera = new THREE.Vector3(); const lastTarget = new THREE.Vector3();
      let selectedVendor: SceneVendor | null = null;
      let selectedFruit: FruitId | null = null;
      let playing = false;
      let focusing = true;
      let visible = true;
      let interacted = false;
      let frame = 0;
      let idleFrames = 0;
      let lastTick = 0;
      let renderCost = 0;
      let slowFrames = 0;
      let animationUntil = 0;
      let latestActivityId: number | undefined;
      let latestStock: SceneStock | undefined;
      let isDisposed = false;
      let width = 0; let height = 0;
      let pointerDown: { x: number; y: number; time: number } | null = null;
      const heldPointers = new Set<number>();
      let multiTouch = false;
      let hoverObject: Three.Object3D | null = null;
      let elapsed = 0;

      const schedule = () => {
        if (!frame && !isDisposed && playing && visible && !document.hidden) frame = requestAnimationFrame(render);
      };
      function cameraDestination(vendor: SceneVendor | null) {
        const aspect = width / Math.max(1, height);
        const narrow = width <= 760;
        if (vendor) {
          const { x, z } = STALL_LAYOUT[vendor];
          const shiftX = narrow ? 0 : width > 1100 ? 2.85 : 2.5;
          const shiftY = narrow ? 1.15 : 0;
          targetLook.set(x + shiftX, 1.65 + shiftY, z + .4);
          const distance = Math.min(28, Math.max(12.2, 3.35 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(.38, aspect))));
          targetCamera.set(x + shiftX + (x < 0 ? -1.5 : 1.5), 1.65 + shiftY + distance * .64, z + .4 + distance * .77);
        } else {
          const shiftX = narrow ? 0 : selectedVendor ? 4.1 : -4.4;
          const shiftY = narrow ? 5 : 0;
          targetLook.set(shiftX, 2 + shiftY, -1.4);
          const distance = Math.min(62, Math.max(narrow ? 52 : 34, 10 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(.38, aspect))));
          targetCamera.set(shiftX + distance * .08, 2 + shiftY + distance * .58, -1.4 + distance * .81);
        }
        focusing = true; idleFrames = 0; animationUntil = performance.now() + 1500;
        if (reducedMotion.matches) { camera.position.copy(targetCamera); controls.target.copy(targetLook); focusing = false; }
        schedule();
      }
      function render(now: number) {
        frame = 0;
        if (isDisposed || !playing || !visible || document.hidden) return;
        // Leave at least as much CPU time for input as the previous render cost.
        // Slow GPUs automatically reduce resolution; no device/browser sniffing.
        const frameInterval = Math.max(focusing || now < animationUntil ? 1000 / 30 : 1000 / (mobile ? 20 : 24), renderCost * 2);
        if (now - lastTick < frameInterval) { schedule(); return; }
        const delta = lastTick ? Math.min(.1, (now - lastTick) / 1000) : 0;
        elapsed += delta;
        lastTick = now;
        let moving = false;
        if (focusing) {
          const ease = 1 - Math.exp(-delta * 7);
          camera.position.lerp(targetCamera, ease); controls.target.lerp(targetLook, ease);
          if (camera.position.distanceToSquared(targetCamera) < .001 && controls.target.distanceToSquared(targetLook) < .001) {
            camera.position.copy(targetCamera); controls.target.copy(targetLook); focusing = false;
          }
          moving = true;
        }
        controls.update();
        if (camera.position.distanceToSquared(lastCamera) > .000001 || controls.target.distanceToSquared(lastTarget) > .000001) moving = true;
        lastCamera.copy(camera.position); lastTarget.copy(controls.target);
        if (!reducedMotion.matches && now < animationUntil) {
          moving = true;
        }
        if (model.animate(elapsed, reducedMotion.matches)) moving = true;
        const renderStart = performance.now();
        renderer.render(scene, camera);
        const duration = performance.now() - renderStart;
        renderCost = renderCost ? renderCost * .7 + duration * .3 : duration;
        slowFrames = duration > 32 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        if (slowFrames >= 6 && qualityRatio > .85) {
          qualityRatio = Math.max(.85, qualityRatio - .15); slowFrames = 0;
          renderer.setPixelRatio(qualityRatio); renderer.setSize(width, height, false);
        }
        idleFrames = moving ? 0 : idleFrames + 1;
        if (moving || idleFrames < 8) schedule();
      }
      function resize() {
        const rect = mount!.getBoundingClientRect();
        const nextWidth = Math.max(1, Math.round(rect.width)); const nextHeight = Math.max(1, Math.round(rect.height));
        if (width === nextWidth && height === nextHeight) return;
        width = nextWidth; height = nextHeight;
        renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
        cameraDestination(selectedVendor);
      }
      function pick(event: PointerEvent) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(model.pickables, true)[0];
        if (!hit) return null;
        if (hit.instanceId !== undefined && hit.object.userData.pickTargets) return hit.object.userData.pickTargets[hit.instanceId] as Three.Object3D;
        let target: Three.Object3D | null = hit.object;
        while (target && !target.userData.vendorId) target = target.parent;
        return target;
      }
      function down(event: PointerEvent) {
        heldPointers.add(event.pointerId);
        if (heldPointers.size > 1) multiTouch = true;
        pointerDown = { x: event.clientX, y: event.clientY, time: performance.now() };
        focusing = false; idleFrames = 0; schedule();
      }
      function move(event: PointerEvent) {
        if (event.pointerType === 'touch' || pointerDown) return;
        const target = pick(event);
        if (target === hoverObject) return;
        hoverObject = target; renderer.domElement.style.cursor = target ? 'pointer' : 'grab';
      }
      function up(event: PointerEvent) {
        heldPointers.delete(event.pointerId);
        if (multiTouch) { if (heldPointers.size === 0) multiTouch = false; pointerDown = null; return; }
        const downAt = pointerDown; pointerDown = null;
        if (!downAt || Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 8 || performance.now() - downAt.time > 650) return;
        const target = pick(event);
        if (!target) return;
        const { vendorId, fruitId } = target.userData as { vendorId: SceneVendor; fruitId?: FruitId };
        if (fruitId && latestProps.current.onSelection) latestProps.current.onSelection(vendorId, fruitId);
        else { latestProps.current.onVendorSelect(vendorId); if (fruitId) latestProps.current.onFruitSelect(fruitId); }
        if (!interacted) { interacted = true; setInteractionHint('逛一逛 · 点水果开始对话'); }
        animationUntil = performance.now() + 1800; schedule();
      }
      function endPointer() { heldPointers.clear(); multiTouch = false; pointerDown = null; renderer.domElement.style.cursor = 'grab'; }
      function controlStart() { focusing = false; idleFrames = 0; animationUntil = performance.now() + 400; schedule(); }
      function controlChange() { idleFrames = 0; schedule(); }
      function visibilityChange() {
        if (document.hidden) { if (frame) cancelAnimationFrame(frame); frame = 0; }
        else { lastTick = 0; schedule(); }
      }
      function contextLost(event: Event) { event.preventDefault(); createdRuntime?.dispose(); runtimeRef.current = null; fail(); }
      renderer.domElement.addEventListener('pointerdown', down);
      renderer.domElement.addEventListener('pointermove', move);
      renderer.domElement.addEventListener('pointerup', up);
      renderer.domElement.addEventListener('pointercancel', endPointer);
      renderer.domElement.addEventListener('pointerleave', endPointer);
      renderer.domElement.addEventListener('webglcontextlost', contextLost);
      controls.addEventListener('start', controlStart); controls.addEventListener('change', controlChange);
      document.addEventListener('visibilitychange', visibilityChange);
      const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(mount);
      const intersectionObserver = new IntersectionObserver(entries => {
        visible = entries[0]?.isIntersecting ?? true;
        if (!visible && frame) { cancelAnimationFrame(frame); frame = 0; }
        else schedule();
      }, { threshold: .01 }); intersectionObserver.observe(mount);

      createdRuntime = {
        select(vendorId, fruitId, active, stock, activity) {
          const vendorChanged = vendorId !== selectedVendor;
          selectedVendor = vendorId; selectedFruit = fruitId; playing = active;
          controls.enabled = active;
          SCENE_VENDORS.forEach(id => { model.selectionRings[id].visible = id === selectedVendor; });
          model.fruitMarkers.forEach((marker, key) => { marker.visible = key === `${selectedVendor}:${selectedFruit}`; });
          if (stock !== latestStock) { latestStock = stock; model.updateStock(stock); renderer.shadowMap.needsUpdate = true; }
          if (!activity) latestActivityId = undefined;
          if (activity && activity.id !== latestActivityId) { latestActivityId = activity.id; model.triggerActivity(activity); }
          if (!active && frame) { cancelAnimationFrame(frame); frame = 0; }
          if (vendorChanged) cameraDestination(vendorId);
          else { idleFrames = 0; schedule(); }
        },
        reset() { cameraDestination(null); },
        dispose() {
          if (isDisposed) return;
          isDisposed = true;
          if (frame) cancelAnimationFrame(frame);
          resizeObserver.disconnect(); intersectionObserver.disconnect();
          document.removeEventListener('visibilitychange', visibilityChange);
          controls.removeEventListener('start', controlStart); controls.removeEventListener('change', controlChange); controls.dispose();
          renderer.domElement.removeEventListener('pointerdown', down); renderer.domElement.removeEventListener('pointermove', move); renderer.domElement.removeEventListener('pointerup', up);
          renderer.domElement.removeEventListener('pointercancel', endPointer); renderer.domElement.removeEventListener('pointerleave', endPointer); renderer.domElement.removeEventListener('webglcontextlost', contextLost);
          model.dispose(); groundGeometry.dispose(); groundMaterial.dispose(); sun.shadow.map?.dispose(); renderer.dispose();
          renderer.domElement.remove();
        },
      };
      abortInitialisation = null;
      runtimeRef.current = createdRuntime;
      resize();
      createdRuntime.select(latestProps.current.vendorId, latestProps.current.fruitId, latestProps.current.active, latestProps.current.stock, latestProps.current.activity);
      controls.update(); schedule();
      if (!cancelled) { setStatus('ready'); latestProps.current.onReady?.(true); }
    }
    void create().catch(() => { if (createdRuntime) createdRuntime.dispose(); else abortInitialisation?.(); fail(); });
    return () => { cancelled = true; createdRuntime?.dispose(); runtimeRef.current = null; };
  }, []);

  return <div className="fm-3d-scene" data-scene-status={status} style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
    <div ref={mountRef} className="fm-3d-canvas" style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }} />
    {status === 'loading' && <div className="fm-3d-status" role="status"><span className="fm-copy"><span lang="zh-CN">正在准备水果市场…</span>{help !== 'zh' && <small lang={help}>{help === 'es' ? 'Preparando el mercado…' : 'Preparing the market…'}</small>}</span></div>}
    {status === 'unavailable' && <div className="fm-3d-fallback"><MarketPanorama/><div className="fm-3d-status fm-3d-unavailable" role="status" style={{ width: 'min(390px, 90%)', height: 'auto', maxWidth: '90%', whiteSpace: 'normal', textAlign: 'center', top: 'auto', bottom: '12%', left: '50%', transform: 'translateX(-50%)' }}><span className="fm-copy"><strong lang="zh-CN">继续逛市场</strong><span lang="zh-CN">{fallbackPrimary}</span>{help !== 'zh' && <small lang={help}>{fallbackHelp}</small>}</span></div></div>}
    {status === 'ready' && <div className="fm-3d-controls"><span lang="zh-CN">{interactionHint}</span><button type="button" onClick={() => runtimeRef.current?.reset()} aria-label={help === 'zh' ? '查看市场全景' : help === 'es' ? '查看市场全景 · Ver todo el mercado' : '查看市场全景 · View the entire market'}><span className="fm-copy"><span lang="zh-CN">全景</span>{help !== 'zh' && <small lang={help}>{help === 'es' ? 'Ver mercado' : 'View market'}</small>}</span></button></div>}
  </div>;
}
