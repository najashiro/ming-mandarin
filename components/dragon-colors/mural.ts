import * as THREE from "three";
import { createLivingDragon } from "./living-dragon";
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
  function rail(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    material: THREE.Material,
  ) {
    const piece = new THREE.Mesh(edgeGeometry, material);
    piece.position.set(x, y, z);
    piece.scale.set(width, height, depth);
    group.add(piece);
  }
  for (const side of [-1, 1]) {
    rail(0, side * 1.63, -0.025, 6.17, 0.083, 0.15, wood);
    rail(side * 3.035, 0, -0.025, 0.093, 3.27, 0.15, wood);
    rail(0, side * 1.595, 0.025, 6.05, 0.018, 0.062, trim);
  }

  const dragonMaterial = new THREE.MeshBasicMaterial({
    map: drawing.texture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const ink = new THREE.Mesh(boardGeo, dragonMaterial);
  ink.name = "mural-dragon-ink";
  ink.position.z = 0.018;
  group.add(ink);
  const reveal = { value: 0 };
  const inkBounds = { value: new THREE.Vector2(0, 1) };
  dragonMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.reveal = reveal;
    shader.uniforms.inkBounds = inkBounds;
    shader.fragmentShader =
      "uniform float reveal; uniform vec2 inkBounds;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
      float away = 1. - clamp((vMapUv.x - inkBounds.x) / (inkBounds.y - inkBounds.x), 0., 1.);
      diffuseColor.a *= 1. - smoothstep(away * .45, away * .45 + .55, reveal);`,
      );
  };

  // Gold motes rise from the last brushstroke when the painted creature lifts away.
  const motesGeometry = new THREE.BufferGeometry();
  const moteCount = 40;
  const motesPositions = new Float32Array(moteCount * 3);
  const moteAttribute = new THREE.BufferAttribute(motesPositions, 3);
  motesGeometry.setAttribute("position", moteAttribute);
  const moteMaterial = new THREE.PointsMaterial({
    size: 0.038,
    color: 0xffda88,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const motes = new THREE.Points(motesGeometry, moteMaterial);
  motes.frustumCulled = false;
  motes.visible = false;
  group.add(motes);

  let current: MuralState | null = null;
  let animal: ReturnType<typeof createLivingDragon> | null = null;
  const eyePosition = new THREE.Vector2();
  function update(state: MuralState) {
    if (!current || current.variant !== state.variant) {
      paintBackdrop(paper.canvas, state.variant);
      paper.texture.needsUpdate = true;
    }
    const changed =
      !current ||
      state.variant !== current.variant ||
      state.stage !== current.stage ||
      state.paints.some((value, i) => value !== current?.paints[i]);
    if (!state.awakened || changed) {
      animal?.dispose();
      animal = null;
      ink.visible = true;
      reveal.value = 0;
      motes.visible = false;
    }
    if (state.awakened && !animal) {
      const eye = muralTarget({ ...state, active: 6, awakened: false });
      if (eye) eyePosition.set((eye.x - 0.5) * 6, (0.5 - eye.y) * 3.2);
      // The small dragon occupies the middle of the wall. Wipe from its muzzle to its tail.
      if (state.stage === "hatchling") inkBounds.value.set(0.27, 0.66);
      else inkBounds.value.set(0, 1);
      animal = createLivingDragon(state);
      group.add(animal.shadow, animal.figure);
    }
    paintWallDragon(drawing.canvas, state);
    drawing.texture.needsUpdate = true;
    current = state;
  }
  function animate(elapsed: number, reducedMotion = false) {
    if (!animal) return;
    const sec = Math.max(0, elapsed);
    animal.pose(sec, reducedMotion);
    reveal.value = current?.stage === "hatchling"
      ? THREE.MathUtils.smoothstep(sec, 0.13, 0.53)
      : THREE.MathUtils.smoothstep(sec, 0.09, 1.21);
    ink.visible = reveal.value < 1;
    motes.visible = !reducedMotion && sec > 0 && sec < 1.8;
    if (motes.visible) {
      moteMaterial.opacity = Math.min(1, sec * 4) * (1 - THREE.MathUtils.smoothstep(sec, 0.8, 1.8));
      for (let i = 0; i < moteCount; i++) {
        const phase = i * 2.39996,
          life = Math.max(0, sec - (i % 7) * 0.06);
        moteAttribute.setXYZ(
          i,
          eyePosition.x + Math.cos(phase) * life * (0.34 + (i % 4) * 0.18),
          eyePosition.y + life * (0.23 + (i % 5) * 0.15) + 0.12 * Math.sin(phase),
          0.04 + Math.abs(Math.sin(phase)) * life * 0.48,
        );
      }
      moteAttribute.needsUpdate = true;
    }
  }
  function focusPoint(target: THREE.Vector3) {
    if (animal) return animal.focus.getWorldPosition(target);
    return group.getWorldPosition(target);
  }
  function headPoint(target: THREE.Vector3) {
    if (animal) return animal.bubbleAnchor.getWorldPosition(target);
    return group.localToWorld(target.set(eyePosition.x, eyePosition.y + 0.32, 0.04));
  }
  function dispose() {
    boardGeo.dispose();
    boardMaterial.dispose();
    edgeGeometry.dispose();
    wood.dispose();
    trim.dispose();
    animal?.dispose();
    animal = null;
    dragonMaterial.dispose();
    paper.texture.dispose();
    drawing.texture.dispose();
    motesGeometry.dispose();
    moteMaterial.dispose();
    group.clear();
  }
  update({ variant: "river", paints: [], active: -1, awakened: false });
  return { group, update, animate, focusPoint, headPoint, dispose };
}
