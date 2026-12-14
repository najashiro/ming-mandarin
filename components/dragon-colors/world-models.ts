import * as THREE from "three";

type Point = [number, number, number];
type Shape = THREE.Object3D;
const boxGeometry = () => new THREE.BoxGeometry(1, 1, 1);
const roundGeometry = () => new THREE.SphereGeometry(1, 12, 9);
const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

export const palette = {
  beam: "#5b3930",
  edge: "#283f43",
  tile: "#304e52",
  tileLight: "#52696c",
  red: "#ac4435",
  gold: "#d5a35a",
  plaster: "#e2d6be",
  stone: "#a49e8a",
  leaf: "#4e7361",
};

// The scenery is baked into a handful of meshes. Each source color is baked into
// the vertices so window lattice, roof tiles and paving need no extra draw calls.
export function art() {
  const cube = boxGeometry();
  const sphere = roundGeometry();
  const axial = new Map<string, THREE.CylinderGeometry>();
  const sourceMaterials = new Map<string, THREE.MeshBasicMaterial>();
  function shape(
    parent: Shape,
    geometry: THREE.BufferGeometry,
    color: string,
    position: Point,
    scale: Point,
  ) {
    let paint = sourceMaterials.get(color);
    if (!paint) {
      paint = new THREE.MeshBasicMaterial({ color });
      sourceMaterials.set(color, paint);
    }
    const mesh = new THREE.Mesh(geometry, paint);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }
  function box(
    parent: Shape,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return shape(parent, cube, color, [x, y, z], [w, h, d]);
  }
  function oval(
    parent: Shape,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    return shape(parent, sphere, color, [x, y, z], [w, h, d]);
  }
  function cone(
    parent: Shape,
    color: string,
    x: number,
    y: number,
    z: number,
    top: number,
    base: number,
    h: number,
    n = 12,
  ) {
    const key = [top, base, h, n].join("/");
    let geometry = axial.get(key);
    if (!geometry) {
      geometry = new THREE.CylinderGeometry(top, base, h, n);
      axial.set(key, geometry);
    }
    return shape(parent, geometry, color, [x, y, z], [1, 1, 1]);
  }
  function bar(parent: Shape, color: string, from: Point, to: Point, r: number, top = r) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to);
    const direction = b.sub(a);
    const mid = a.addScaledVector(direction, 0.5);
    const m = cone(parent, color, mid.x, mid.y, mid.z, top, r, direction.length(), 8);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return m;
  }
  function bake(root: Shape) {
    root.updateMatrixWorld(true);
    const inverse = root.matrixWorld.clone().invert();
    const transform = new THREE.Matrix4(),
      normalTransform = new THREE.Matrix3();
    const positions: number[] = [],
      normals: number[] = [],
      colors: number[] = [];
    const p = new THREE.Vector3(),
      n = new THREE.Vector3();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const g = obj.geometry,
        pos = g.getAttribute("position"),
        nor = g.getAttribute("normal");
      const color = (obj.material as THREE.MeshBasicMaterial).color;
      const tinted = g.getAttribute("color");
      transform.multiplyMatrices(inverse, obj.matrixWorld);
      normalTransform.getNormalMatrix(transform);
      const count = g.index ? g.index.count : pos.count;
      for (let j = 0; j < count; j++) {
        const index = g.index ? g.index.getX(j) : j;
        p.fromBufferAttribute(pos, index).applyMatrix4(transform);
        n.fromBufferAttribute(nor, index).applyNormalMatrix(normalTransform);
        positions.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
        if (tinted)
          colors.push(
            color.r * tinted.getX(index),
            color.g * tinted.getY(index),
            color.b * tinted.getZ(index),
          );
        else colors.push(color.r, color.g, color.b);
      }
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    out.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    out.computeBoundingSphere();
    return new THREE.Mesh(out, material);
  }
  function dispose() {
    cube.dispose();
    sphere.dispose();
    axial.forEach((g) => g.dispose());
    sourceMaterials.forEach((m) => m.dispose());
  }
  return { box, oval, cone, bar, bake, dispose, shape };
}
export type Art = ReturnType<typeof art>;

export function group(parent: Shape, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function lantern(a: Art, parent: Shape, x: number, y: number, z: number, size = 0.33) {
  const g = group(parent, x, y, z);
  g.scale.setScalar(size);
  a.bar(g, palette.beam, [0, 1.28, 0], [0, 0.77, 0], 0.045);
  a.oval(g, "#ca4632", 0, 0, 0, 0.72, 0.83, 0.72);
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4;
    a.oval(g, "#dd5940", Math.cos(t) * 0.38, 0, Math.sin(t) * 0.38, 0.37, 0.76, 0.37);
  }
  [-0.76, 0.76].forEach((h) => a.cone(g, palette.gold, 0, h, 0, 0.34, 0.34, 0.16));
  a.bar(g, palette.gold, [0, -0.79, 0], [0, -1.06, 0], 0.047);
  a.cone(g, "#c5482d", 0, -1.19, 0, 0.06, 0.12, 0.27);
}

function roofY(x: number, t: number, width: number, rise: number) {
  const edge = Math.abs(x / width);
  return rise * Math.pow(1 - t, 1.8) + 0.33 * Math.pow(edge, 5) * (0.25 + 0.75 * t) + 0.11 * t * t;
}
// Curved eaves and a raised spine give the tiled roofs their sweeping silhouette.
export function roof(a: Art, parent: Shape, y: number, width: number, depth: number, rise: number) {
  const w = width / 2,
    d = depth / 2,
    rows = 6,
    cols = 12;
  const positions: number[] = [];
  for (const sign of [-1, 1]) {
    const point = (i: number, j: number): Point => {
      const t = j / rows,
        x = ((i / cols) * 2 - 1) * w;
      return [x, y + roofY(x, t, w, rise), sign * t * d];
    };
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const p = point(i, j),
          q = point(i + 1, j),
          r = point(i, j + 1),
          s = point(i + 1, j + 1);
        if (sign === 1) positions.push(...p, ...r, ...q, ...q, ...r, ...s);
        else positions.push(...p, ...q, ...r, ...q, ...s, ...r);
      }
    for (const j of [2, 4])
      for (let i = 0; i < cols; i++) a.bar(parent, "#445e60", point(i, j), point(i + 1, j), 0.027);
    for (let i = 0; i <= cols; i++) {
      for (let j = 0; j < rows; j += 2) a.bar(parent, palette.tileLight, point(i, j), point(i, j + 2), 0.036);
      if (i < cols) a.bar(parent, palette.edge, point(i, rows), point(i + 1, rows), 0.092);
    }
    const gable = sign * w;
    for (let j = 0; j < rows; j++) {
      const t = j / rows,
        t2 = (j + 1) / rows;
      for (const face of [-1, 1])
        a.bar(
          parent,
          palette.edge,
          [gable, y + roofY(gable, t, w, rise), face * t * d],
          [gable, y + roofY(gable, t2, w, rise), face * t2 * d],
          0.071,
        );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  a.shape(parent, geometry, palette.tile, [0, 0, 0], [1, 1, 1]);
  a.bar(parent, palette.edge, [-w, y + rise + 0.11, 0], [w, y + rise + 0.11, 0], 0.105);
  for (const s of [-1, 1]) {
    a.bar(
      parent,
      palette.edge,
      [s * (w - 0.18), y + rise + 0.11, 0],
      [s * (w + 0.19), y + rise + 0.4, 0],
      0.115,
      0.055,
    );
    a.oval(parent, palette.gold, s * (w + 0.19), y + rise + 0.43, 0, 0.08, 0.1, 0.08);
  }
}

export function house(
  a: Art,
  parent: Shape,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  rotation = 0,
) {
  const g = group(parent, x, 0, z);
  g.rotation.y = rotation;
  const f = d * 0.5;
  a.box(g, "#969587", 0, 0.22, 0, w + 0.14, 0.44, d + 0.14);
  a.box(g, palette.plaster, 0, h * 0.5 + 0.25, 0, w, h, d);
  a.box(g, palette.beam, 0, h + 0.23, 0, w + 0.2, 0.23, d + 0.18);
  for (const i of [-1, 1]) {
    a.box(g, palette.beam, i * (w / 2 - 0.12), h / 2 + 0.26, f + 0.01, 0.18, h, 0.22);
    a.box(g, palette.beam, i * (w / 2 - 0.12), h / 2 + 0.26, -f + 0.01, 0.18, h, 0.22);
    const wx = i * w * 0.302,
      wy = h * 0.6,
      ww = w * 0.215,
      wh = h * 0.4;
    a.box(g, palette.beam, wx, wy, f + 0.035, ww + 0.13, wh + 0.14, 0.12);
    a.box(g, "#dcc385", wx, wy, f + 0.103, ww, wh, 0.04);
    for (const k of [-0.3, 0, 0.3]) a.box(g, "#705147", wx + k * ww, wy, f + 0.14, 0.045, wh, 0.032);
    for (const k of [-0.28, 0.28]) a.box(g, "#705147", wx, wy + k * wh, f + 0.14, ww, 0.046, 0.034);
  }
  a.box(g, "#684a3f", 0, 1.01, f + 0.04, w * 0.18, 1.7, 0.13);
  a.box(g, palette.beam, 0, h * 0.88, f + 0.08, w, 0.095, 0.12);
  for (const side of [-1, 1]) {
    a.bar(
      g,
      palette.beam,
      [side * (w * 0.5 - 0.18), h * 0.79, f + 0.13],
      [side * (w * 0.5 - 0.6), h * 0.97, f + 0.13],
      0.059,
    );
    a.box(g, "#a48a61", side * w * 0.301, h * 0.6 - h * 0.23, f + 0.15, w * 0.245, 0.088, 0.18);
    a.oval(g, palette.gold, side * w * 0.054, 1.0, f + 0.12, 0.036, 0.04, 0.027);
  }
  a.box(g, palette.stone, 0, 0.16, f + 0.28, w * 0.28, 0.22, 0.5);
  roof(a, g, h + 0.23, w + 0.98, d + 1.18, Math.min(1.2, w * 0.19));
}

export function painter(a: Art, elder = false) {
  const figure = new THREE.Group();
  const body = new THREE.Group();
  const coat = elder ? "#6b7e6e" : "#277a77",
    cuff = elder ? "#d4c7a7" : "#83b8a2",
    dark = "#303c3a",
    skin = elder ? "#c49673" : "#d3a17a";
  const pivotY = elder ? 0.39 : 0.52;
  a.cone(body, coat, 0, pivotY + 0.24, 0, 0.21, 0.31, 0.55, 14);
  a.oval(body, coat, 0, pivotY + 0.49, 0, 0.29, 0.2, 0.195);
  a.cone(body, "#8e4435", 0, pivotY + 0.19, 0, 0.266, 0.276, 0.09);
  a.bar(body, cuff, [-0.13, pivotY + 0.65, 0.12], [0.17, pivotY + 0.24, 0.19], 0.048);
  a.oval(body, skin, 0, pivotY + 0.85, 0.01, 0.214, 0.244, 0.201);
  a.oval(body, "#2b3335", 0, pivotY + 0.97, -0.018, 0.216, 0.141, 0.205);
  if (elder) {
    a.cone(body, "#c6a564", 0, pivotY + 1.1, 0, 0.065, 0.36, 0.17, 18);
    a.cone(body, "#e7d7b8", 0, pivotY + 0.64, 0.15, 0.115, 0.035, 0.28);
    a.oval(body, "#eee1cb", 0, pivotY + 0.75, 0.193, 0.105, 0.032, 0.027);
  } else {
    a.oval(body, "#293438", 0, pivotY + 1.125, -0.062, 0.119, 0.12, 0.12);
    a.cone(body, palette.red, 0, pivotY + 1.064, -0.062, 0.106, 0.106, 0.042);
    a.bar(body, palette.gold, [-0.15, pivotY + 1.07, -0.065], [0.19, pivotY + 1.18, -0.065], 0.021);
    a.bar(body, "#9e6c45", [-0.19, pivotY + 0.58, -0.11], [0.24, pivotY + 0.1, -0.19], 0.043);
    a.box(body, "#ab764b", 0.205, pivotY + 0.06, -0.13, 0.24, 0.23, 0.11);
    a.bar(body, "#b58857", [0.17, pivotY + 0.01, -0.17], [0.2, pivotY + 0.62, -0.19], 0.026);
  }
  for (const s of [-1, 1]) a.oval(body, dark, s * 0.09, pivotY + 0.85, 0.184, 0.017, 0.024, 0.014);
  const torso = a.bake(body);
  figure.add(torso);
  const legs: THREE.Group[] = [],
    arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = group(figure, s * 0.13, pivotY, 0),
      seg = new THREE.Group();
    if (elder) {
      a.bar(seg, dark, [0, 0, 0], [s * 0.09, -0.08, 0.22], 0.095);
      a.bar(seg, dark, [s * 0.09, -0.08, 0.22], [s * 0.09, -0.33, 0.19], 0.075);
      a.oval(seg, "#292f31", s * 0.09, -0.34, 0.22, 0.087, 0.065, 0.126);
    } else {
      a.bar(seg, dark, [0, 0, 0], [0, -0.39, 0], 0.101, 0.073);
      a.oval(seg, "#343f40", 0, -0.43, 0.04, 0.092, 0.08, 0.145);
      a.oval(seg, "#999480", 0, -0.49, 0.044, 0.092, 0.023, 0.146);
    }
    leg.add(a.bake(seg));
    legs.push(leg);
    const arm = group(figure, s * 0.23, pivotY + 0.52, 0),
      sleeve = new THREE.Group();
    a.bar(sleeve, coat, [0, 0, 0], [s * 0.07, -0.25, 0.038], 0.111, 0.091);
    a.bar(sleeve, cuff, [s * 0.07, -0.26, 0.038], [s * 0.08, -0.3, 0.065], 0.092);
    a.oval(sleeve, skin, s * 0.08, -0.341, 0.071, 0.068, 0.078, 0.066);
    if (!elder && s === 1) {
      a.bar(sleeve, "#633f2a", [0.075, -0.35, -0.07], [0.075, -0.3, 0.3], 0.028);
      a.bar(sleeve, "#d2bd94", [0.075, -0.3, 0.3], [0.075, -0.29, 0.39], 0.041, 0.005);
    }
    arm.add(a.bake(sleeve));
    arms.push(arm);
  }
  return { figure, legs, arms };
}
