import * as THREE from "three";
import { paintBackdrop, paintWallDragon, muralTarget, type MuralState } from "./mural-art";

export { drawMural, muralTarget, MURAL_TARGETS } from "./mural-art";
export type { MuralState, DragonVariant, DragonStage } from "./mural-art";

function surface() {
  const canvas = document.createElement("canvas");
  canvas.width = 1440;
  canvas.height = 768;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return { canvas, texture };
}

export function createDragonMural() {
  const group = new THREE.Group();
  const paper = surface();
  const drawing = surface();
  const boardGeo = new THREE.PlaneGeometry(6, 3.2);
  const boardMaterial = new THREE.MeshBasicMaterial({ map: paper.texture, toneMapped: false });
  const board = new THREE.Mesh(boardGeo, boardMaterial);
  group.add(board);

  const edgeGeometry = new THREE.BoxGeometry(1, 1, 1);
  const wood = new THREE.MeshStandardMaterial({ color: 0x523d30, roughness: 0.83 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xb39055, roughness: 0.74 });
  function rail(x: number, y: number, z: number, width: number, height: number, depth: number, material: THREE.Material) {
    const piece = new THREE.Mesh(edgeGeometry, material);
    piece.position.set(x, y, z); piece.scale.set(width, height, depth); group.add(piece);
  }
  for (const side of [-1, 1]) {
    rail(0, side * 1.63, -0.025, 6.17, 0.083, 0.15, wood);
    rail(side * 3.035, 0, -0.025, 0.093, 3.27, 0.15, wood);
    rail(0, side * 1.595, 0.025, 6.05, 0.018, 0.062, trim);
  }

  const dragonGeometry = new THREE.PlaneGeometry(6, 3.2, 36, 10);
  const dragonMaterial = new THREE.MeshBasicMaterial({
    map: drawing.texture, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, toneMapped: false,
  });
  const dragon = new THREE.Mesh(dragonGeometry, dragonMaterial);
  dragon.position.z = 0.018;
  group.add(dragon);
  const vertices = dragonGeometry.getAttribute("position") as THREE.BufferAttribute;
  const original = new Float32Array(vertices.array);

  // Gold motes rise from the last brushstroke when the painted creature lifts away.
  const motesGeometry = new THREE.BufferGeometry();
  const moteCount = 40;
  const motesPositions = new Float32Array(moteCount * 3);
  const moteAttribute = new THREE.BufferAttribute(motesPositions, 3);
  motesGeometry.setAttribute("position", moteAttribute);
  const moteMaterial = new THREE.PointsMaterial({ size: 0.038, color: 0xffda88, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const motes = new THREE.Points(motesGeometry, moteMaterial);
  motes.frustumCulled = false;
  motes.visible = false;
  group.add(motes);

  let current: MuralState | null = null;
  let flightStart: number | null = null;
  let completedFlight = false;
  const eyePosition = new THREE.Vector2();
  function flatten() {
    vertices.copyArray(original); vertices.needsUpdate = true;
    dragon.position.set(0, 0, 0.018); dragon.rotation.set(0, 0, 0);
    dragon.scale.setScalar(1); dragon.visible = true; motes.visible = false;
    flightStart = null; completedFlight = false;
  }
  function update(state: MuralState) {
    if (!current || current.variant !== state.variant) {
      paintBackdrop(paper.canvas, state.variant); paper.texture.needsUpdate = true;
    }
    if (!state.awakened || !current?.awakened || state.variant !== current.variant || state.stage !== current.stage) flatten();
    if (state.awakened) {
      const eye = muralTarget({ ...state, active: 6, awakened: false });
      if (eye) eyePosition.set((eye.x - 0.5) * 6, (0.5 - eye.y) * 3.2);
    }
    paintWallDragon(drawing.canvas, state); drawing.texture.needsUpdate = true;
    current = state;
  }
  function animate(time: number) {
    if (!current?.awakened || completedFlight) return;
    flightStart ??= time;
    const sec = Math.max(0, time - flightStart);
    // Head lifts first, pulling the long body off the plaster before the ascent.
    const takeoff = THREE.MathUtils.smoothstep(sec, 0.08, 2);
    const travel = Math.max(0, sec - 1.1);
    dragon.position.set(
      0.23 * takeoff + travel * (0.25 + 0.14 * travel),
      0.34 * takeoff + 0.36 * travel + 0.08 * travel * travel,
      0.018 + 0.54 * takeoff + 0.28 * Math.sin(travel * 0.7) - 0.08 * travel * travel,
    );
    dragon.rotation.set(-0.10 * takeoff, -0.24 * takeoff + 0.12 * Math.sin(travel), 0.07 * takeoff + 0.09 * Math.sin(travel * 0.75));
    dragon.scale.setScalar(1 + 0.07 * takeoff - Math.min(0.68, travel * 0.045));
    for (let i = 0; i < vertices.count; i++) {
      const x = original[i * 3], y = original[i * 3 + 1], head = (x + 3) / 6;
      const flex = takeoff * (1 - 0.44 * head);
      vertices.setXYZ(i, x, y + (0.09 * Math.sin(x * 1.2 - sec * 3) + 0.04 * Math.sin(x * 2.1 - sec * 3.5)) * flex,
        (0.19 * Math.sin(x * 1.3 - sec * 2.4) + head * 0.12) * flex);
    }
    vertices.needsUpdate = true;
    motes.visible = sec < 4;
    if (motes.visible) {
      moteMaterial.opacity = Math.min(1, sec * 3) * Math.min(1, (4 - sec) / 2);
      for (let i = 0; i < moteCount; i++) {
        const phase = i * 2.39996, life = Math.max(0, sec - (i % 7) * 0.07);
        moteAttribute.setXYZ(i, eyePosition.x + Math.cos(phase) * life * (0.34 + (i % 4) * 0.18),
          eyePosition.y + life * (0.22 + (i % 5) * 0.14) + 0.18 * Math.sin(phase),
          0.04 + Math.abs(Math.sin(phase)) * life * 0.55);
      }
      moteAttribute.needsUpdate = true;
    }
    if (sec > 10) { dragon.visible = false; completedFlight = true; }
  }
  function dispose() {
    boardGeo.dispose(); boardMaterial.dispose(); edgeGeometry.dispose(); wood.dispose(); trim.dispose();
    dragonGeometry.dispose(); dragonMaterial.dispose(); paper.texture.dispose(); drawing.texture.dispose();
    motesGeometry.dispose(); moteMaterial.dispose();
    group.clear();
  }
  update({ variant: "river", paints: [], active: -1, awakened: false });
  return { group, update, animate, dispose };
}
