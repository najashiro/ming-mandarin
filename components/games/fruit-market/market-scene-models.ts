import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type SceneFruit = 'apple' | 'strawberry' | 'blueberry' | 'banana' | 'watermelon' | 'cherry' | 'mango' | 'orange' | 'grape';
export type SceneVendor = 'lin' | 'mei' | 'chen' | 'lan';
export type SceneStock = Partial<Record<SceneVendor, Partial<Record<SceneFruit, number>>>>;
export type SceneActivity = { id: number; vendorId: SceneVendor; fruitId: SceneFruit; kind?: 'purchase' | 'restock' };
export const SCENE_VENDORS: readonly SceneVendor[] = ['lin', 'mei', 'chen', 'lan'];
export const STALL_LAYOUT: Record<SceneVendor, { x: number; z: number; rotation: number; color: string; deep: string; hanzi: string }> = {
  lin: { x: -4.3, z: 3.4, rotation: .28, color: '#357e61', deep: '#285540', hanzi: '林' },
  mei: { x: 4.3, z: 3.4, rotation: -.28, color: '#c27048', deep: '#8b4939', hanzi: '梅' },
  chen: { x: -4.3, z: -4.2, rotation: .28, color: '#4b7798', deep: '#365770', hanzi: '陈' },
  lan: { x: 4.3, z: -4.2, rotation: -.28, color: '#956487', deep: '#69435f', hanzi: '兰' },
};
export type MarketSceneModel = {
  group: THREE.Group;
  vendors: Record<SceneVendor, THREE.Group>;
  selectionRings: Record<SceneVendor, THREE.Mesh>;
  fruitMarkers: Map<string, THREE.Mesh>;
  pickables: THREE.Object3D[];
  lanterns: THREE.Group[];
  clouds: THREE.Group[];
  updateStock: (stock?: SceneStock) => void;
  animate: (elapsed: number, reducedMotion: boolean) => boolean;
  triggerActivity: (activity: SceneActivity) => void;
  dispose: () => void;
};

const fruitLabels: Record<SceneFruit, string> = {
  apple: '苹果', strawberry: '草莓', blueberry: '蓝莓', banana: '香蕉', watermelon: '西瓜',
  cherry: '樱桃', mango: '芒果', orange: '橙子', grape: '葡萄',
};
const fruits = Object.keys(fruitLabels) as SceneFruit[];
// Back to front: each vendor gives her specialties the front row. The same
// stock-backed instances and interaction IDs follow the reordered crates.
const stallFruitOrder: Record<SceneVendor, readonly SceneFruit[]> = {
  lin: ['strawberry', 'blueberry', 'grape', 'watermelon', 'cherry', 'mango', 'apple', 'banana', 'orange'],
  mei: ['blueberry', 'banana', 'watermelon', 'mango', 'orange', 'grape', 'strawberry', 'cherry', 'apple'],
  chen: ['apple', 'banana', 'mango', 'watermelon', 'strawberry', 'orange', 'blueberry', 'grape', 'cherry'],
  lan: ['apple', 'strawberry', 'blueberry', 'banana', 'cherry', 'grape', 'mango', 'orange', 'watermelon'],
};

/** Original procedural models and canvas signs. No remote textures or model assets. */
export function buildMarketScene(): MarketSceneModel {
  const group = new THREE.Group();
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const geometries = new Set<THREE.BufferGeometry>();
  const textures = new Set<THREE.Texture>();
  const extraMaterials = new Set<THREE.Material>();
  const pickables: THREE.Object3D[] = [];
  const fruitMarkers = new Map<string, THREE.Mesh>();
  const lanterns: THREE.Group[] = [];
  const clouds: THREE.Group[] = [];
  const stockPieces = new Map<string, THREE.Object3D[]>();
  const fruitTemplates = new Map<SceneFruit, THREE.Group>();
  const stockInstances: { mesh: THREE.InstancedMesh; entries: { vendor: SceneVendor; fruit: SceneFruit; piece: number; matrix: THREE.Matrix4; target: THREE.Object3D | null }[] }[] = [];
  const scenery = new THREE.Group(); group.add(scenery);
  const architecture = new THREE.Group(); group.add(architecture);
  const crateWood = new THREE.Group(); group.add(crateWood);
  const shopParts: THREE.Group[] = [];
  const crateFrames: THREE.Group[] = [];
  const sphereGeometry = new THREE.SphereGeometry(1, 12, 8);
  const smallSphereGeometry = new THREE.SphereGeometry(1, 8, 6);
  const detailSphereGeometry = new THREE.SphereGeometry(1, 6, 4);
  const lowSphereGeometry = new THREE.IcosahedronGeometry(1, 1);
  const cylinderGeometry = new THREE.CylinderGeometry(1, 1, 1, 10);
  geometries.add(sphereGeometry); geometries.add(smallSphereGeometry); geometries.add(detailSphereGeometry); geometries.add(lowSphereGeometry); geometries.add(cylinderGeometry);
  const material = (color: string, roughness = .78) => {
    const key = `${color}:${roughness}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 }));
    return materials.get(key)!;
  };
  function mesh(geometry: THREE.BufferGeometry, color: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    geometries.add(geometry);
    const object = new THREE.Mesh(geometry, material(color));
    object.position.set(x, y, z); object.castShadow = true; object.receiveShadow = true; parent.add(object);
    return object;
  }
  function orb(parent: THREE.Object3D, color: string, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, faceted = false) {
    const radius = Math.max(sx, sy, sz);
    const geometry = faceted ? lowSphereGeometry : radius <= .18 || sy < .09 ? detailSphereGeometry : radius <= .42 ? smallSphereGeometry : sphereGeometry;
    const object = mesh(geometry, color, parent, x, y, z);
    object.scale.set(sx, sy, sz); return object;
  }
  function box(parent: THREE.Object3D, color: string, width: number, height: number, depth: number, x: number, y: number, z: number, radius = .04) {
    const geometry = Math.min(width, height, depth) < .16 ? new THREE.BoxGeometry(width, height, depth) : new RoundedBoxGeometry(width, height, depth, 1, Math.min(radius, width / 3, height / 3, depth / 3));
    return mesh(geometry, color, parent, x, y, z);
  }
  function cylinder(parent: THREE.Object3D, color: string, radius: number, height: number, x: number, y: number, z: number) {
    const object = mesh(cylinderGeometry, color, parent, x, y, z); object.scale.set(radius, height, radius); return object;
  }
  function tube(parent: THREE.Object3D, color: string, points: number[][], radius: number, segments = 16) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    return mesh(new THREE.TubeGeometry(curve, segments, radius, 4, false), color, parent);
  }
  function leaf(parent: THREE.Object3D, x: number, y: number, z: number, scale = .25, rotation = -.6) {
    const object = orb(parent, '#638c46', x, y, z, scale, scale * .16, scale * .47);
    object.rotation.set(.3, rotation, -.35); return object;
  }
  /** A fruit crate remains one raycast target while shared colors become few draw calls. */
  function batchStaticParts(parent: THREE.Group) {
    parent.updateWorldMatrix(true, true);
    const inverse = parent.matrixWorld.clone().invert();
    const batches = new Map<THREE.Material, THREE.Mesh[]>();
    parent.traverse(object => {
      if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
      const batch = batches.get(object.material) ?? []; batch.push(object); batches.set(object.material, batch);
    });
    for (const [mat, batch] of batches) {
      if (batch.length < 2) continue;
      const copies = batch.map(object => {
        const copy = object.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
        if (!copy.index) return copy;
        const flat = copy.toNonIndexed(); copy.dispose(); return flat;
      });
      const merged = mergeGeometries(copies, false);
      copies.forEach(geometry => geometry.dispose());
      if (!merged) continue;
      geometries.add(merged);
      batch.forEach(object => object.removeFromParent());
      const combined = new THREE.Mesh(merged, mat); combined.castShadow = true; combined.receiveShadow = true; parent.add(combined);
    }
  }
  function label(parent: THREE.Object3D, text: string, subtitle: string, width: number, height: number, x: number, y: number, z: number, background = '#fff3ce', ink = '#254e3b') {
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = ink; ctx.globalAlpha = .2; ctx.lineWidth = 4; ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
    ctx.font = `${subtitle ? 110 : 130}px "Noto Serif SC", "Songti SC", "PingFang SC", sans-serif`;
    ctx.fillText(text, 384, subtitle ? 103 : 133);
    if (subtitle) { ctx.font = '35px Georgia, serif'; ctx.fillText(subtitle, 384, 201); }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; textures.add(texture);
    const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }); extraMaterials.add(mat);
    const geo = new THREE.PlaneGeometry(width, height); geometries.add(geo);
    const sign = new THREE.Mesh(geo, mat); sign.position.set(x, y, z); parent.add(sign); return sign;
  }

  function fruitModel(kind: SceneFruit, parent: THREE.Object3D, x: number, y: number, z: number, size: number, rotation = 0) {
    const fruit = new THREE.Group(); fruit.position.set(x, y, z); fruit.scale.setScalar(size); fruit.rotation.y = rotation; parent.add(fruit);
    if (kind === 'apple') {
      orb(fruit, '#dc554a', -.2, .02, 0, .66, .64, .63); orb(fruit, '#e7644e', .25, .03, .03, .62, .64, .62);
      cylinder(fruit, '#765238', .065, .48, .03, .77, 0).rotation.z = -.18; leaf(fruit, .35, .8, .02, .38);
    } else if (kind === 'orange') {
      orb(fruit, '#f7a735', 0, 0, 0, .79, .76, .76); cylinder(fruit, '#6e7840', .07, .24, 0, .78, 0); leaf(fruit, .3, .84, .02, .38);
      for (let i = 0; i < 9; i++) { const a = i * 2.399; orb(fruit, '#ef9627', Math.cos(a) * .55, Math.sin(a * .8) * .4, .52, .035); }
    } else if (kind === 'mango') {
      orb(fruit, '#f3b748', 0, 0, 0, .67, .9, .61).rotation.z = -.3;
      orb(fruit, '#db7955', -.13, .5, -.02, .52, .37, .52); cylinder(fruit, '#716044', .055, .28, -.16, .93, 0); leaf(fruit, .17, .99, .02, .4);
    } else if (kind === 'strawberry') {
      const geo = new THREE.SphereGeometry(1, 12, 8); const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const yy = pos.getY(i); const factor = .42 + .3 * (yy + 1); pos.setX(i, pos.getX(i) * factor); pos.setZ(i, pos.getZ(i) * factor); }
      geo.computeVertexNormals(); mesh(geo, '#e25a61', fruit).scale.set(.72, .86, .72);
      for (let i = 0; i < 11; i++) { const a = i * 2.399; const yy = -.55 + i * .11; const r = Math.sqrt(1 - yy * yy) * (.42 + .3 * (yy + 1)) * .73; orb(fruit, '#ffd98a', Math.cos(a) * r, yy * .86, Math.sin(a) * r, .045, .07, .032); }
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; const l = leaf(fruit, Math.cos(a) * .28, .78, Math.sin(a) * .28, .36); l.rotation.y = a; }
    } else if (kind === 'banana') {
      for (let i = 0; i < 3; i++) { const offset = (i - 1) * .24; tube(fruit, i === 1 ? '#f8d05b' : '#edbe45', [[-.66, .42, offset], [-.52, -.15, offset], [-.06, -.5, offset], [.46, -.31, offset], [.76, .2, offset]], .17, 18); orb(fruit, '#886637', -.66, .43, offset, .14, .09, .12); orb(fruit, '#8a6c3d', .76, .21, offset, .11); }
    } else if (kind === 'watermelon') {
      orb(fruit, '#78a65c', 0, 0, 0, .88, .77, .81);
      for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; const points = Array.from({ length: 14 }, (_, j) => { const t = .13 + j / 13 * (Math.PI - .26); return [Math.sin(t) * Math.cos(a) * .892, Math.cos(t) * .78, Math.sin(t) * Math.sin(a) * .823]; }); tube(fruit, '#397149', points, .045, 14); }
      cylinder(fruit, '#587044', .055, .17, 0, .83, 0);
    } else if (kind === 'cherry') {
      orb(fruit, '#bc3e52', -.4, -.15, .02, .46); orb(fruit, '#d64c57', .4, -.1, .07, .45);
      tube(fruit, '#668449', [[-.4, .24, .02], [-.14, .72, 0], [.12, 1.1, 0]], .045, 8);
      tube(fruit, '#668449', [[.4, .28, .07], [.31, .72, 0], [.12, 1.1, 0]], .045, 8); leaf(fruit, .46, 1.02, 0, .43);
    } else {
      const grape = kind === 'grape'; const color = grape ? '#9279b6' : '#647faf';
      const points = grape ? [[-.36,.45,0],[.32,.42,.03],[0,.66,-.22],[-.52,.02,.03],[0,.08,.35],[.48,.03,.03],[-.27,-.37,.04],[.29,-.4,.05],[0,-.72,.03]] : [[-.37,.22,0],[.32,.29,0],[0,-.16,.3],[-.46,-.27,.02],[.39,-.31,.03]];
      points.forEach(([xx, yy, zz], index) => { orb(fruit, index % 3 ? color : grape ? '#a08ac3' : '#8399be', xx, yy, zz, grape ? .32 : .4); if (!grape) orb(fruit, '#415c86', xx, yy + .1, zz + .36, .09, .06, .035); });
      cylinder(fruit, '#736a42', .06, .3, 0, .87, 0); leaf(fruit, .32, .94, 0, .43);
    }
    return fruit;
  }

  function vendorPerson(id: SceneVendor, parent: THREE.Group) {
    const person = new THREE.Group(); parent.add(person); person.position.set(0, 0, -.38); person.userData = { vendorId: id };
    const shirt = id === 'chen' ? '#e1e4d6' : id === 'lan' ? '#f0d9c1' : id === 'lin' ? '#efd3a3' : '#f3d9c0'; const apron = STALL_LAYOUT[id].color; const skin = id === 'chen' ? '#dba77a' : '#efba8c'; const hair = id === 'chen' ? '#393b38' : id === 'lin' ? '#393e36' : '#4b3f38';
    cylinder(person, '#435a50', .19, .72, -.22, .48, 0); cylinder(person, '#435a50', .19, .72, .22, .48, 0);
    orb(person, shirt, 0, 1.36, 0, .59, .73, .36);
    box(person, apron, .78, .81, .12, 0, 1.27, .34, .13);
    box(person, '#ead8b6', .3, .2, .08, .06, 1.14, .43, .04);
    tube(person, apron, [[-.26,1.97,.21],[-.23,1.7,.35],[-.22,1.51,.42]], .055, 6); tube(person, apron, [[.26,1.97,.21],[.23,1.7,.35],[.22,1.51,.42]], .055, 6);
    cylinder(person, skin, .17, .25, 0, 2.02, .04);
    orb(person, hair, 0, 2.48, -.05, .5, .57, .42);
    orb(person, skin, 0, 2.42, .14, .43, .49, .37);
    orb(person, skin, -.42, 2.38, .13, .095, .14, .09); orb(person, skin, .42, 2.38, .13, .095, .14, .09);
    const hairCap = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * .42);
    mesh(hairCap, hair, person, 0, 2.49, .03).scale.set(.5, .55, .46);
    orb(person, hair, id === 'lin' || id === 'chen' ? -.19 : .18, 2.77, .32, .3, .15, .13).rotation.z = id === 'lin' || id === 'chen' ? -.4 : .4;
    if (id === 'lin') {
      // A neat, chin-length bob frames Lin's patient expression.
      orb(person, hair, -.43, 2.39, -.01, .12, .36, .24); orb(person, hair, .43, 2.39, -.01, .12, .36, .24);
    } else if (id === 'mei') {
      orb(person, hair, .08, 3.04, -.13, .29, .28, .27);
      cylinder(person, '#e7ba71', .2, .045, .08, 2.88, -.13);
      orb(person, '#c27048', .3, 3.06, .03, .1, .065, .045);
    } else if (id === 'chen') {
      // A long braid comes over her right shoulder, with alternating locks.
      orb(person, hair, .43, 2.49, .04, .16, .32, .23);
      for (let i = 0; i < 6; i++) orb(person, hair, .46 + (i % 2 ? .035 : -.025), 2.31 - i * .14, .32 + Math.min(i, 3) * .055, .125 - i * .007, .14, .12 - i * .007);
      orb(person, '#4b7798', .46, 1.51, .49, .13, .055, .065);
      orb(person, hair, .47, 1.43, .49, .075, .12, .07);
    } else {
      // Lan wears a flowing half-up ponytail, visibly longer than Mei's bun.
      orb(person, hair, .32, 2.63, -.1, .22, .32, .25);
      tube(person, hair, [[.39,2.64,-.03],[.56,2.4,.16],[.65,2.03,.24],[.59,1.64,.31],[.4,1.49,.4]], .16, 10);
      orb(person, hair, .6, 2.04, .25, .19, .47, .18);
      orb(person, '#956487', .54, 2.53, .31, .16, .075, .065);
      orb(person, '#e7ba71', .54, 2.54, .37, .045);
    }
    for (const side of [-1, 1]) {
      orb(person, '#323a31', side * .15, 2.46, .482, .04, id === 'lan' ? .04 : .052, .026);
      orb(person, '#fff6df', side * .15 + .009, 2.48, .505, .012);
      orb(person, '#e79b81', side * .27, 2.32, .44, .09, .045, .02);
      const lift = id === 'mei' && side === 1 ? .065 : 0;
      tube(person, hair, [[side*.11,2.58+lift,.48],[side*.17,(id === 'chen' ? 2.58 : 2.6)+lift,.47],[side*.23,2.57+lift,.45]], .018, 6);
    }
    orb(person, '#d99e75', 0, 2.37, .52, .045, .065, .04);
    const smile = id === 'mei' ? .13 : id === 'lan' ? .075 : .09;
    tube(person, '#ac6a55', [[-smile,2.23,.47],[0,id === 'chen' ? 2.225 : id === 'mei' ? 2.18 : 2.2,.5],[smile,2.23,.47]], .019, 8);
    const leftArm = orb(person, shirt, -.56, 1.66, .07, .18, .44, .19); leftArm.rotation.z = -.45;
    const rightArm = orb(person, shirt, .56, 1.67, .08, .18, .43, .19); rightArm.rotation.z = .45;
    const leftHand = id === 'lan' ? -.07 : -.33;
    tube(person, skin, [[-.67,1.39,.1],[-.6,1.28,.48],[leftHand,1.35,.62]], .12, 8);
    orb(person, skin, leftHand, 1.36, .63, .15, .11, .12);
    if (id === 'mei') {
      tube(person, skin, [[.67,1.4,.1],[.81,1.7,.3],[.73,2.02,.42]], .105, 8);
      orb(person, skin, .73, 2.1, .43, .11, .16, .08);
    } else {
      const rightHand = id === 'lan' ? .08 : .35;
      tube(person, skin, [[.67,1.4,.1],[.62,1.31,.49],[rightHand,1.36,.64]], .12, 8);
      orb(person, skin, rightHand, 1.37, .65, .15, .11, .12);
    }
    batchStaticParts(person); pickables.push(person); return person;
  }

  function lantern(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1) {
    const item = new THREE.Group(); item.position.set(x, y, z); item.scale.setScalar(scale); parent.add(item);
    cylinder(item, '#876b47', .018, .48, 0, -.24, 0);
    orb(item, '#c94e39', 0, -.77, 0, .37, .46, .37);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; tube(item, '#edb168', [[Math.cos(a)*.14,-.35,Math.sin(a)*.14],[Math.cos(a)*.36,-.77,Math.sin(a)*.36],[Math.cos(a)*.14,-1.19,Math.sin(a)*.14]], .012, 8); }
    cylinder(item, '#b68e45', .16, .07, 0, -.34, 0); cylinder(item, '#b68e45', .16, .07, 0, -1.2, 0);
    cylinder(item, '#bc7651', .035, .27, 0, -1.37, 0); batchStaticParts(item); lanterns.push(item); return item;
  }
  function fruitInstance(kind: SceneFruit, parent: THREE.Object3D, x: number, y: number, z: number, size: number, rotation = 0) {
    let template = fruitTemplates.get(kind);
    if (!template) {
      template = fruitModel(kind, new THREE.Group(), 0, 0, 0, 1);
      batchStaticParts(template); fruitTemplates.set(kind, template);
    }
    const instance = template.clone(true); instance.position.set(x, y, z); instance.scale.setScalar(size); instance.rotation.y = rotation; parent.add(instance);
    return instance;
  }

  /** Curved ceramic roof surfaces, raised corners and individual ridge tiles. */
  function chineseRoof(parent: THREE.Object3D, width: number, depth: number, y: number, color = '#385b59') {
    const roof = new THREE.Group(); roof.position.y = y; parent.add(roof);
    const roofHeight = (x: number, z: number) => .85 * Math.pow(1 - Math.min(1, Math.abs(z) / (depth / 2)), 1.65) + .23 * Math.pow(Math.abs(x) / (width / 2), 6) + .17 * Math.pow(Math.abs(z) / (depth / 2), 7);
    const nx = 22, nz = 12; const positions: number[] = [], indices: number[] = [];
    for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
      const x = (ix / nx - .5) * width, z = (iz / nz - .5) * depth;
      positions.push(x, roofHeight(x, z), z);
    }
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const a = iz * (nx + 1) + ix, b = a + nx + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    mesh(geometry, color, roof);
    // Closely spaced curved tile seams visibly distinguish these roofs from cones.
    for (let ix = 0; ix <= 18; ix++) {
      const x = (ix / 18 - .5) * width;
      for (const side of [-1, 1]) {
        const points = Array.from({ length: 9 }, (_, j) => { const z = side * j / 8 * depth / 2; return [x, roofHeight(x, z) + .025, z]; });
        tube(roof, ix % 3 ? '#426a65' : '#557a70', points, .027, 8);
      }
    }
    for (const z of [-depth / 2, depth / 2]) tube(roof, '#2d504e', Array.from({ length: 13 }, (_, j) => { const x = (j / 12 - .5) * width; return [x, roofHeight(x, z), z]; }), .075, 16);
    tube(roof, '#315653', [[-width / 2 - .14,1.24,0],[-width / 2,1.06,0],[0,.91,0],[width / 2,1.06,0],[width / 2 + .14,1.24,0]], .085, 18);
    for (const side of [-1, 1]) orb(roof, '#698978', side * (width / 2 + .1), 1.28, 0, .12, .15, .12);
    return roof;
  }

  function latticeWindow(parent: THREE.Object3D, x: number, y: number, z: number, width = .9, height = 1.05) {
    box(parent, '#42635c', width, height, .06, x, y, z);
    for (const side of [-1, 1]) box(parent, '#7b5035', .07, height + .12, .09, x + side * width / 2, y, z + .05);
    for (const side of [-1, 1]) box(parent, '#7b5035', width + .12, .07, .09, x, y + side * height / 2, z + .05);
    for (let i = -1; i <= 1; i++) box(parent, '#b89563', .035, height, .04, x + i * width / 4, y, z + .065);
    for (let i = -1; i <= 1; i++) box(parent, '#b89563', width, .035, .04, x, y + i * height / 4, z + .067);
  }

  function shopHouse(parent: THREE.Object3D, tint: string) {
    const home = new THREE.Group(); home.position.set(0, .05, -2.3); parent.add(home);
    box(home, tint, 5.1, 3.15, 2.65, 0, 1.62, 0, .06);
    box(home, '#c8b79a', 5.2, .3, 2.8, 0, .15, 0);
    for (const x of [-2.5, -1.55, 0, 1.55, 2.5]) box(home, '#785339', .13, 3.2, .13, x, 1.65, 1.39);
    for (const y of [.5, 2.85, 3.23]) box(home, '#79573b', 5.2, .12, .15, 0, y, 1.4);
    latticeWindow(home, -1.57, 2.07, 1.39, .95, 1.1); latticeWindow(home, 1.57, 2.07, 1.39, .95, 1.1);
    box(home, '#6d4a33', 1.03, 2.2, .1, 0, 1.15, 1.42);
    for (const x of [-.36, -.12, .12, .36]) box(home, '#9a7650', .035, 2.1, .07, x, 1.15, 1.5);
    orb(home, '#e2bd66', .25, 1.15, 1.56, .055);
    chineseRoof(home, 5.9, 3.6, 3.2);
    return home;
  }

  function stall(id: SceneVendor) {
    const layout = STALL_LAYOUT[id];
    const stallGroup = new THREE.Group(); stallGroup.position.set(layout.x, 0, layout.z); stallGroup.rotation.y = layout.rotation; stallGroup.scale.setScalar(.86); group.add(stallGroup);
    const staticParts = new THREE.Group(); stallGroup.add(staticParts); shopParts.push(staticParts);
    const shade = layout.color, deep = layout.deep;
    shopHouse(staticParts, id === 'lin' || id === 'lan' ? '#eee5cb' : '#e4dfcc');
    box(staticParts, '#a37d56', 5.2, 1, 2.6, 0, .65, .8, .07);
    box(staticParts, '#d8b884', 5.4, .13, 2.8, 0, 1.2, .8, .04);
    for (let i = 0; i < 9; i++) box(staticParts, i % 2 ? '#c39767' : '#bb8d60', .51, .83, .06, -2.18 + i * .545, .68, 2.13, .02);
    box(staticParts, '#99724e', 5.23, .08, .08, 0, .31, 2.18); box(staticParts, '#d4ae7e', 5.23, .07, .08, 0, .98, 2.18);
    for (const side of [-1, 1]) { cylinder(staticParts, '#b78d5e', .09, 3.8, side * 2.55, 1.9, -1.01); orb(staticParts, '#d5b57f', side * 2.55, 3.83, -1.01, .13); }
    box(staticParts, '#b58a58', 5.4, .13, .15, 0, 3.72, -1.0);
    const roof = new THREE.Group(); roof.position.set(0, 3.93, -1.31); roof.rotation.x = .14; staticParts.add(roof);
    for (let i = 0; i < 12; i++) {
      const color = i % 2 ? '#f2dfb4' : shade;
      box(roof, color, .466, .075, 1.65, -2.56 + i * .466, 0, 0, .035);
      const scallop = orb(roof, color, -2.56 + i * .466, -.13, .81, .234, .22, .045); scallop.castShadow = false;
    }
    box(staticParts, deep, 2.3, .65, .12, 0, 3.18, -.98, .08);
    label(staticParts, `${layout.hanzi} · 水果`, '', 2.14, .53, 0, 3.19, -.905, '#f6e6bd', deep);
    const accessoryX = id === 'lin' || id === 'chen' ? -2.8 : 2.8;
    box(staticParts, '#d4ad78', .65, .09, .72, accessoryX, 1.37, .45);
    box(staticParts, '#99724e', .08, 1.23, .12, accessoryX, .7, .45);
    if (id === 'lin') {
      cylinder(staticParts, '#b68e45', .2, .06, accessoryX, 1.45, .45);
      cylinder(staticParts, '#876b47', .035, .32, accessoryX, 1.61, .45);
      cylinder(staticParts, '#b68e45', .29, .045, accessoryX, 1.79, .45);
    } else if (id === 'mei') {
      cylinder(staticParts, '#f2dfb4', .12, .48, accessoryX, 1.53, .29).rotation.z = Math.PI / 2;
      for (const offset of [-.15, .15]) {
        box(staticParts, '#ead8b6', .22, .31, .13, accessoryX + offset, 1.58, .65);
        box(staticParts, '#c27048', .035, .31, .14, accessoryX + offset, 1.58, .65);
      }
    } else if (id === 'chen') {
      box(staticParts, '#785339', .51, .055, .49, accessoryX, 1.45, .45);
      for (const offset of [-.15, 0, .15]) {
        cylinder(staticParts, '#b68e45', .012, .4, accessoryX + offset, 1.5, .45).rotation.x = Math.PI / 2;
        for (const z of [.35, .43, .56]) orb(staticParts, '#4b7798', accessoryX + offset, 1.52, z, .044, .035, .035);
      }
    } else {
      box(staticParts, '#956487', .47, .035, .33, accessoryX, 1.44, .44);
      cylinder(staticParts, '#eee5cb', .12, .19, accessoryX, 1.55, .44);
      cylinder(staticParts, '#79573b', .095, .012, accessoryX, 1.652, .44);
      const handle = mesh(new THREE.TorusGeometry(.08, .022, 4, 8), '#eee5cb', staticParts, accessoryX + .14, 1.57, .44); handle.rotation.y = .2;
    }
    lantern(stallGroup, -2.3, 3.61, -.28, .62); lantern(stallGroup, 2.3, 3.61, -.28, .62);
    const vendor = vendorPerson(id, stallGroup);
    for (let i = 0; i < fruits.length; i++) {
      const fruit = stallFruitOrder[id][i], row = Math.floor(i / 3), column = i % 3;
      const xx = (column - 1) * 1.66, zz = -.04 + row * .9, yy = 1.6 - row * .18;
      const crate = new THREE.Group(); crate.position.set(xx, yy, zz); stallGroup.add(crate); crate.userData = { vendorId: id, fruitId: fruit };
      if (id === 'mei') crate.rotation.y = (column - 1) * .04;
      if (id === 'lan') crate.rotation.y = row === 2 ? (1 - column) * .035 : 0;
      const frame = new THREE.Group(); crate.add(frame); crateFrames.push(frame);
      box(frame, '#8f6b44', 1.47, .12, .79, 0, -.13, 0);
      box(frame, '#d4ad78', 1.5, .23, .065, 0, -.015, .41); box(frame, '#d4ad78', 1.5, .23, .065, 0, -.015, -.41);
      box(frame, '#b98b59', .07, .23, .83, -.73, -.015, 0); box(frame, '#b98b59', .07, .23, .83, .73, -.015, 0);
      label(crate, fruitLabels[fruit], '', .62, .22, 0, -.015, .45, '#f9ebca', '#4a6241');
      const hitBox = mesh(new THREE.BoxGeometry(1.5, .4, .85), '#8f6b44', crate, 0, .05, 0); hitBox.visible = false;
      const pieces = Array.from({ length: 8 }, (_, n) => fruitInstance(fruit, crate, n > 5 ? (n === 6 ? -.23 : .23) : -.45 + (n % 3) * .45, n > 5 ? .47 : .14 + (n > 2 ? .1 : 0), n > 5 ? 0 : n > 2 ? -.18 : .16, fruit === 'watermelon' ? .27 : fruit === 'banana' ? .25 : .23, n * 1.4 - .3));
      stockPieces.set(`${id}:${fruit}`, pieces);
      const marker = mesh(new THREE.RingGeometry(.39, .47, 32), '#edc36f', crate, 0, -.065, 0);
      marker.rotation.x = -Math.PI / 2; marker.scale.set(1.55, .87, 1); marker.visible = false; fruitMarkers.set(`${id}:${fruit}`, marker);
      pickables.push(crate);
    }
    const ring = mesh(new THREE.RingGeometry(2.62, 2.7, 64), '#e4b64f', stallGroup, 0, .035, .7); ring.rotation.x = -Math.PI / 2; ring.scale.y = .72; ring.visible = false; ring.castShadow = false;
    return { vendor, ring };
  }

  // Two shop rows open onto a long pedestrian street. All four counters face the viewer and street.
  const base = box(scenery, '#9a9874', 18.8, .56, 24.8, 0, -.35, -1.2, .8);
  base.receiveShadow = true;
  box(scenery, '#77985f', 18.9, .16, 24.9, 0, -.04, -1.2, .8);
  box(scenery, '#b4b39a', 6.4, .09, 23.6, 0, .035, -.8, .08);
  for (let row = 0; row < 26; row++) for (let col = 0; col < 6; col++) {
    const x = -2.59 + col * 1.04 + (row % 2) * .17;
    box(scenery, (row + col) % 4 ? '#c9c6ad' : '#adaf9c', .97, .05, .79, x, .105, 9.65 - row * .87, .04);
  }
  for (const x of [-3.3, 3.3]) for (let i = 0; i < 22; i++) box(scenery, '#888f79', .2, .17, 1, x, .12, 9.6 - i * 1.06);
  // Small bridges over the drainage channels and warm stone doorstep paving.
  for (const side of [-1, 1]) {
    box(scenery, '#507e74', .4, .02, 22.5, side * 3.55, .04, -1.2);
    for (const z of [3.8, -3.8]) box(scenery, '#bbb59a', 2, .14, 2.8, side * 3.6, .19, z);
  }
  const stalls = Object.fromEntries(SCENE_VENDORS.map(id => [id, stall(id)])) as Record<SceneVendor, ReturnType<typeof stall>>;
  // One GPU instance batch per fruit material serves all four shops. Empty stock
  // collapses its instances, so stock changes do not rebuild meshes or textures.
  group.updateWorldMatrix(true, true);
  shopParts.forEach(part => architecture.attach(part)); batchStaticParts(architecture);
  crateFrames.forEach(part => crateWood.attach(part)); batchStaticParts(crateWood);
  for (const fruit of fruits) {
    const template = fruitTemplates.get(fruit)!; template.updateWorldMatrix(true, true);
    const templateInverse = template.matrixWorld.clone().invert();
    const pieces = SCENE_VENDORS.flatMap(vendor => stockPieces.get(`${vendor}:${fruit}`)!.map((piece, index) => ({ vendor, piece, index })));
    template.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      const instances = new THREE.InstancedMesh(part.geometry, part.material, pieces.length); instances.castShadow = true; instances.receiveShadow = true;
      const partMatrix = new THREE.Matrix4().multiplyMatrices(templateInverse, part.matrixWorld);
      const entries = pieces.map(({ vendor, piece, index }) => ({ vendor, fruit, piece: index, matrix: new THREE.Matrix4().multiplyMatrices(piece.matrixWorld, partMatrix), target: piece.parent }));
      entries.forEach((entry, index) => instances.setMatrixAt(index, entry.matrix));
      instances.userData.pickTargets = pieces.map(({ piece }) => piece.parent);
      // The stock count changes the instance bounds. This small world is cheaper
      // to draw than recomputing its bounding sphere for every sale.
      instances.frustumCulled = false; group.add(instances); pickables.push(instances); stockInstances.push({ mesh: instances, entries });
    });
    pieces.forEach(({ piece }) => piece.removeFromParent());
  }

  function tree(x: number, z: number, size: number, flowering = false) {
    const item = new THREE.Group(); item.position.set(x, .03, z); item.scale.setScalar(size); scenery.add(item);
    cylinder(item, '#805937', .18, 2.1, 0, 1.04, 0);
    tube(item, '#805937', [[0,1.2,0],[-.45,1.8,.1],[-.52,2.2,.08]], .09, 6);
    orb(item, flowering ? '#d9a7a2' : '#487a4c', 0, 2.38, 0, .98, .93, .87, true);
    orb(item, flowering ? '#e8bdb0' : '#668d4b', -.54, 2.13, .16, .66, .65, .64, true);
    orb(item, flowering ? '#edc9b6' : '#7f9f52', .5, 2.43, .25, .66, .61, .65, true);
    orb(item, flowering ? '#d99d9b' : '#4d8150', .16, 2.92, -.09, .64, .59, .6, true);
    orb(item, '#62864c', 0, .1, 0, .58, .16, .54, true);
  }
  for (const side of [-1, 1]) { tree(side * 8.1, 5.2, 1.3); tree(side * 8.3, -1.9, 1.35); tree(side * 7.9, -8.9, 1.55, side === -1); }

  // Jiangnan-inspired white walls, dark tiled roofs, timber lattice and a street gateway.
  const gate = new THREE.Group(); gate.position.set(0, 0, -10.4); scenery.add(gate);
  for (const x of [-2.5, 2.5]) { box(gate, '#e5dfc7', .65, 4.7, .75, x, 2.35, 0); box(gate, '#8e8170', .82, .55, .94, x, .28, 0); }
  box(gate, '#9a6843', 5.8, .72, .62, 0, 4.17, 0); label(gate, '水果市场', '', 3, .63, 0, 4.2, .34, '#e6d1a3', '#385d47');
  chineseRoof(gate, 6.6, 1.8, 4.58);
  lantern(group, -1.6, 4.05, -10, .7); lantern(group, 1.6, 4.05, -10, .7);
  for (const x of [-7.1, 7.1]) {
    const house = new THREE.Group(); house.position.set(x, 0, -10.9); house.scale.setScalar(.83); scenery.add(house); shopHouse(house, '#e5dec4');
    const upstairs = new THREE.Group(); upstairs.position.set(0, 3.6, -2.3); house.add(upstairs);
    box(upstairs, '#e8e0c9', 4.1, 2.2, 2.1, 0, 1.1, 0); latticeWindow(upstairs, -.95, 1.1, 1.1); latticeWindow(upstairs, .95, 1.1, 1.1); chineseRoof(upstairs, 4.9, 3, 2.1);
  }

  // Three receding limestone ridgelines have irregular peaks and deep sloping
  // faces. Their complete silhouettes sit behind the roofline rather than
  // turning into cropped cylinders above the street.
  function mountainRange(z: number, maximum: number, depth: number, shade: string, phase: number) {
    const profile: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i <= 56; i++) {
      const x = -36 + i * 1.28;
      const wave = Math.sin(i * 1.73 + phase) * .5 + Math.cos(i * .73 + phase) * .25;
      const peak = i % 3 === 1 ? .82 + .18 * Math.cos(i + phase) : i % 3 === 2 ? .54 + .17 * wave : .25 + .2 * Math.abs(wave);
      profile.push({ x, y: maximum * peak, z: z + Math.sin(i * .9 + phase) * .65 });
    }
    const vertices: number[] = [], indices: number[] = [];
    profile.forEach(({ x, y, z: crestZ }, i) => {
      vertices.push(x, -.3, crestZ + depth * (.65 + .15 * Math.cos(i)), x, y, crestZ, x, -.4, crestZ - depth);
    });
    for (let i = 0; i < profile.length - 1; i++) {
      const a = i * 3, b = (i + 1) * 3;
      indices.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const mountain = mesh(geometry, shade, scenery); mountain.castShadow = false;
  }
  mountainRange(-28, 4.8, 3.4, '#a2beb9', .3);
  mountainRange(-22.5, 5.8, 3.2, '#7fa99e', 1.6);
  mountainRange(-17.8, 7.1, 2.6, '#5a8877', 2.9);

  for (const [x, z] of [[-7.6,8.7],[7.6,8.7],[-8,-5.8],[8,-5.8]]) {
    cylinder(scenery, '#b77552', .46, .65, x, .34, z);
    for (let j = 0; j < 5; j++) { const a = j * 1.26; const xx = x + Math.cos(a) * .28, zz = z + Math.sin(a) * .25; cylinder(scenery, '#577f44', .025, .57, xx, .9, zz); orb(scenery, j % 2 ? '#ecbe51' : '#db8e81', xx, 1.2, zz, .14, .09, .14); }
  }
  for (const z of [1, -6.5]) {
    tube(scenery, '#85714c', [[-6.8,5.1,z],[0,4.65,z],[6.8,5.1,z]], .023, 24);
    for (const x of [-2.1, 0, 2.1]) lantern(group, x, 4.66 + Math.abs(x) * .03, z, .48);
  }
  for (const [x, y, z, scale] of [[-12,12,-23,1.7],[4,15,-32,2.2],[15,12,-29,1.4]]) {
    const cloud = new THREE.Group(); cloud.position.set(x,y,z); cloud.scale.setScalar(scale); group.add(cloud);
    [[-.7,0,0,.7],[0,.2,0,.85],[.8,0,0,.62],[.15,-.1,.3,.65]].forEach(([xx,yy,zz,r]) => { const puff = orb(cloud,'#f7f0da',xx,yy,zz,r,r*.45,r*.55); puff.castShadow = false; }); clouds.push(cloud); batchStaticParts(cloud);
  }
  const sun = orb(scenery, '#f0cb81', 16, 17, -36, 1.6); sun.castShadow = false;
  batchStaticParts(scenery);

  type Customer = { group: THREE.Group; leftLeg: THREE.Group; rightLeg: THREE.Group; leftArm: THREE.Group; rightArm: THREE.Group; basket: THREE.Group; cargo: Map<SceneFruit, THREE.Group>; vendorId?: SceneVendor; start: number; kind: 'purchase' | 'restock'; active: boolean; offset: number };
  const customers: Customer[] = [];
  let animationTime = 0;
  function customer(index: number, vendorId?: SceneVendor) {
    const person = new THREE.Group(); person.scale.setScalar(.72); group.add(person);
    const body = new THREE.Group(); person.add(body);
    const skin = ['#e2b185','#efc394','#ca946d'][index % 3], shirt = ['#bb7849','#6c8d81','#856ba0','#c7a35e','#597f9c','#8d9b56'][index % 6], trousers = index % 2 ? '#53635d' : '#57656d';
    orb(body, shirt, 0, 1.25, 0, .4, .55, .27); cylinder(body, skin, .13, .22, 0, 1.78, .02);
    orb(body, '#393b34', 0, 2.13, -.035, .37, .43, .33); orb(body, skin, 0, 2.08, .1, .33, .39, .29);
    const cap = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * .43); mesh(cap, '#393b34', body, 0, 2.15, .01).scale.set(.38, .43, .34);
    if (index % 2) orb(body, '#393b34', .23, 2.47, -.11, .19);
    for (const side of [-1, 1]) { orb(body, '#313a32', side * .12, 2.12, .37, .032, .041, .02); orb(body, '#e09778', side * .21, 2.01, .32, .06, .025, .02); }
    tube(body, '#aa7056', [[-.07,1.94,.36],[0,1.92,.38],[.07,1.94,.36]], .014, 5);
    const legs = [-1, 1].map(side => { const limb = new THREE.Group(); limb.position.set(side * .17, .8, 0); person.add(limb); cylinder(limb, trousers, .125, .7, 0, -.32, 0); orb(limb, '#5b4938', 0, -.69, .07, .15, .09, .24); batchStaticParts(limb); return limb; });
    const arms = [-1, 1].map(side => { const limb = new THREE.Group(); limb.position.set(side * .39, 1.55, 0); person.add(limb); orb(limb, shirt, 0, -.17, 0, .135, .28, .14); cylinder(limb, skin, .09, .32, 0, -.46, 0); orb(limb, skin, 0, -.64, .015, .11, .12, .11); batchStaticParts(limb); return limb; });
    const basket = new THREE.Group(); basket.position.set(.53, .58, .13); person.add(basket);
    cylinder(basket, '#b4864b', .3, .34, 0, 0, 0); cylinder(basket, '#855d35', .285, .025, 0, .18, 0);
    for (const y of [-.12, 0, .12]) { const ring = mesh(new THREE.TorusGeometry(.303, .018, 5, 20), '#dbb16d', basket, 0, y, 0); ring.rotation.x = Math.PI / 2; }
    tube(basket, '#986c3e', [[-.29,.13,0],[-.24,.56,0],[0,.69,0],[.24,.56,0],[.29,.13,0]], .028, 12);
    batchStaticParts(body); batchStaticParts(basket);
    const cargo = new Map<SceneFruit, THREE.Group>();
    for (const fruit of fruits) { const load = new THREE.Group(); basket.add(load); fruitInstance(fruit, load, -.09, .25, 0, .23); fruitInstance(fruit, load, .13, .23, .06, .19, 1.3); load.visible = false; cargo.set(fruit, load); }
    // A soft contact shadow follows shoppers without redrawing the static
    // town shadow map for every walking frame.
    person.traverse(part => { if (part instanceof THREE.Mesh) part.castShadow = false; });
    const shadowGeometry = new THREE.CircleGeometry(.48, 20); geometries.add(shadowGeometry);
    const shadowMaterial = new THREE.MeshBasicMaterial({ color: '#41553b', transparent: true, opacity: .19, depthWrite: false }); extraMaterials.add(shadowMaterial);
    const contactShadow = new THREE.Mesh(shadowGeometry, shadowMaterial); contactShadow.rotation.x = -Math.PI / 2; contactShadow.position.y = .025; contactShadow.scale.y = .7; person.add(contactShadow);
    const result: Customer = { group: person, leftLeg: legs[0], rightLeg: legs[1], leftArm: arms[0], rightArm: arms[1], basket, cargo, vendorId, start: 0, kind: 'purchase', active: false, offset: index * 7.3 }; customers.push(result); return result;
  }
  SCENE_VENDORS.forEach((id, index) => customer(index, id)); customer(4); customer(5);
  function moveCustomer(person: Customer, x: number, z: number, angle: number, walking: boolean, time: number) {
    person.group.position.set(x, .12 + (walking ? Math.abs(Math.sin(time * 7)) * .035 : 0), z); person.group.rotation.y = angle;
    const stride = walking ? Math.sin(time * 7) * .37 : 0; person.leftLeg.rotation.x = stride; person.rightLeg.rotation.x = -stride;
    person.leftArm.rotation.x = -stride * .8; person.rightArm.rotation.x = stride * .35; person.basket.rotation.z = walking ? Math.sin(time * 7) * .055 : 0;
  }
  function updateStock(stock?: SceneStock) {
    stockInstances.forEach(({ mesh: instance, entries }) => {
      const targets: (THREE.Object3D | null)[] = [];
      let count = 0;
      entries.forEach(({ vendor, fruit, piece, matrix, target }) => {
        const quantity = stock?.[vendor]?.[fruit] ?? 2 + (SCENE_VENDORS.indexOf(vendor) + fruits.indexOf(fruit) * 3) % 5;
        // Each bundle represents up to two jin: every NPC sale of two jin
        // removes one visible bundle, including in the fullest apple crates.
        if (piece < Math.max(0, Math.ceil(quantity / 2))) { instance.setMatrixAt(count++, matrix); targets.push(target); }
      });
      instance.count = count; instance.userData.pickTargets = targets;
      instance.instanceMatrix.needsUpdate = true;
      instance.boundingSphere = null;
    });
  }
  updateStock();
  function animate(elapsed: number, reducedMotion: boolean) {
    animationTime = elapsed;
    for (const person of customers) {
      if (!person.vendorId) {
        const t = ((reducedMotion ? person.offset : elapsed * .65 + person.offset) % 24) / 24;
        const forward = person.offset < 35; const z = forward ? 11 - t * 23 : -12 + t * 23;
        moveCustomer(person, forward ? -.58 : .65, z, forward ? Math.PI : 0, !reducedMotion, elapsed + person.offset);
        continue;
      }
      const layout = STALL_LAYOUT[person.vendorId], side = layout.x < 0 ? -1 : 1;
      const queueX = layout.x + Math.sin(layout.rotation) * 2.65, queueZ = layout.z + Math.cos(layout.rotation) * 2.65;
      if (!person.active || reducedMotion) { moveCustomer(person, queueX, queueZ, layout.rotation + Math.PI, false, elapsed); continue; }
      const phase = Math.max(0, elapsed - person.start);
      if (phase < 2.4) {
        moveCustomer(person, queueX, queueZ, layout.rotation + Math.PI, false, elapsed);
        person.leftArm.rotation.x = -.5 - Math.sin(Math.min(1, phase / 2.4) * Math.PI) * .9;
      } else if (phase < 5.4) {
        const t = (phase - 2.4) / 3;
        moveCustomer(person, THREE.MathUtils.lerp(queueX, side * .95, t), queueZ + t * .8, side < 0 ? Math.PI / 2 : -Math.PI / 2, true, elapsed);
      } else if (phase < 18) {
        const t = (phase - 5.4) / 12.6;
        moveCustomer(person, side * .95, THREE.MathUtils.lerp(queueZ + .8, 12.5, t), 0, true, elapsed);
      } else {
        person.active = false; person.cargo.forEach(load => { load.visible = false; });
        moveCustomer(person, queueX, queueZ, layout.rotation + Math.PI, false, elapsed);
      }
      if (person.kind === 'restock' && phase > 2) person.cargo.forEach(load => { load.visible = false; });
    }
    if (!reducedMotion) lanterns.forEach((item, i) => { item.rotation.z = Math.sin(elapsed * 1.2 + i * .7) * .023; });
    return !reducedMotion;
  }
  return {
    group,
    vendors: { lin: stalls.lin.vendor, mei: stalls.mei.vendor, chen: stalls.chen.vendor, lan: stalls.lan.vendor },
    selectionRings: { lin: stalls.lin.ring, mei: stalls.mei.ring, chen: stalls.chen.ring, lan: stalls.lan.ring },
    fruitMarkers, pickables, lanterns, clouds, updateStock, animate,
    triggerActivity(activity) {
      const person = customers.find(item => item.vendorId === activity.vendorId); if (!person) return;
      person.start = animationTime; person.active = true; person.kind = activity.kind ?? 'purchase';
      person.cargo.forEach((load, fruit) => { load.visible = fruit === activity.fruitId; });
    },
    dispose() { stockInstances.forEach(({ mesh: instance }) => instance.dispose()); geometries.forEach(geometry => geometry.dispose()); materials.forEach(mat => mat.dispose()); extraMaterials.forEach(mat => mat.dispose()); textures.forEach(texture => texture.dispose()); },
  };
}
