import * as THREE from "three";
import { group, type Art } from "./world-models";

// Profile of an oil flame: a full base, a narrow waist and a curved tip.
// The inner, paler tongue shares a mesh and a draw call with the amber body.
function flameMesh() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const slices = 12;
  const rings = [
    [0.0, 0.022, 0.0],
    [0.07, 0.095, -0.01],
    [0.15, 0.12, -0.02],
    [0.23, 0.107, -0.012],
    [0.32, 0.077, 0.014],
    [0.41, 0.046, 0.055],
    [0.51, 0.004, 0.079],
  ];
  function tongue(core: boolean) {
    const start = positions.length / 3;
    const width = core ? 0.56 : 1,
      height = core ? 0.58 : 1;
    const foot = new THREE.Color(core ? "#fff6be" : "#ffcd50");
    const tip = new THREE.Color(core ? "#fff0a3" : "#ff8d24");
    const tint = new THREE.Color();
    rings.forEach(([y, radius, lean], ring) => {
      tint.copy(foot).lerp(tip, y / 0.51);
      for (let j = 0; j < slices; j++) {
        const angle = (j * Math.PI * 2) / slices;
        positions.push(
          width * (lean + radius * Math.cos(angle)),
          y * height,
          radius * width * 0.78 * Math.sin(angle) + (core ? 0.07 : 0),
        );
        colors.push(tint.r, tint.g, tint.b);
        if (ring === 0) continue;
        const lower = start + (ring - 1) * slices;
        const a = lower + j,
          b = lower + ((j + 1) % slices);
        indices.push(a, a + slices, b, b, a + slices, b + slices);
      }
    });
  }
  tongue(false);
  tongue(true);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}

export function templeLamps(a: Art, parent: THREE.Object3D, muralPosition: THREE.Vector3) {
  const bank = group(parent, muralPosition.x, 3.76, muralPosition.z + 0.81);
  const hardware = new THREE.Group();
  const source = flameMesh();
  const auraGeometry = new THREE.PlaneGeometry(0.83, 0.78);
  const auraMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec2 vUv;
      void main(){
        float falloff = clamp(1.0 - 2.0 * length(vUv - 0.5), 0.0, 1.0);
        gl_FragColor = vec4(1.0, 0.42, 0.035, 0.25 * falloff * falloff);
        #include <colorspace_fragment>
      }`,
  });
  const flames = [-1.4, 0, 1.4].map((x) => {
    const stand = group(hardware, x, 0, 0);
    const bronze = "#795b3a",
      patina = "#455e52",
      rim = "#c29758";
    // The brackets are fixed into the lintel and clear the forward edge of the roof.
    a.box(stand, patina, 0, 0.2, -0.98, 0.2, 0.35, 0.23);
    a.bar(stand, bronze, [0, 0.17, -1.0], [0, 0.075, 0.0], 0.052);
    a.bar(stand, patina, [0, 0.34, -1.0], [0, 0.07, -0.1], 0.036);
    a.cone(stand, bronze, 0, 0.079, 0, 0.12, 0.17, 0.083, 16);
    a.cone(stand, patina, 0, 0.145, 0, 0.082, 0.118, 0.09, 16);
    a.cone(stand, bronze, 0, 0.225, 0, 0.288, 0.1, 0.121, 20);
    a.cone(stand, rim, 0, 0.29, 0, 0.32, 0.287, 0.044, 20);
    a.cone(stand, "#3b3026", 0, 0.312, 0, 0.287, 0.287, 0.008, 20);
    a.cone(stand, bronze, 0, 0.325, 0.042, 0.068, 0.09, 0.028, 12);
    a.bar(stand, "#302d28", [0, 0.334, 0.045], [0.021, 0.423, 0.04], 0.039, 0.028);
    a.bar(stand, "#a09280", [0.021, 0.418, 0.04], [0.034, 0.452, 0.04], 0.027, 0.020);
    const light = group(bank, x + 0.034, 0.442, 0.04);
    light.add(new THREE.Mesh(source.geometry, source.material));
    const glow = new THREE.Mesh(auraGeometry, auraMaterial);
    glow.position.set(0, 0.23, -0.113);
    light.add(glow);
    return light;
  });
  bank.add(a.bake(hardware));
  function setLives(lives: number) {
    flames.forEach((flame, i) => {
      flame.visible = i < lives;
    });
  }
  function animate(time: number) {
    flames.forEach((flame, i) => {
      if (!flame.visible) return;
      const breeze = time * 2.2 + i * 2.4;
      flame.rotation.z = 0.065 * Math.sin(breeze) + 0.023 * Math.sin(breeze * 1.9);
      flame.scale.y = 1.0 + 0.055 * Math.sin(breeze * 1.4);
    });
  }
  return { setLives, animate };
}
