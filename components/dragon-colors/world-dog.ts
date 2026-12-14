import * as THREE from 'three';
import type { Art } from './world-models';
import { petTailGeometry } from './world-pet-tail';

type Ring = [z: number, y: number, halfWidth: number, halfHeight: number];
const coat = {
  cinnamon: '#b97943',
  mantle: '#a56438',
  warm: '#c88950',
  honey: '#dea56c',
  cream: '#edd0a0',
  dark: '#382e28',
};

// Elliptical sections taper through the rib cage and from cheek to muzzle.
// Their underside fades into the buff markings of the legs and bib.
function furShape(sections: Ring[], upper: string, lower: string, sides = 16) {
  const positions: number[] = [], colors: number[] = [], faces: number[] = [];
  const top = new THREE.Color(upper), bottom = new THREE.Color(lower), color = new THREE.Color();
  sections.forEach(([z, y, w, h], ring) => {
    for (let n = 0; n < sides; n++) {
      const a = n * Math.PI * 2 / sides;
      const height = Math.sin(a);
      positions.push(Math.cos(a) * w, y + height * h, z);
      color.copy(bottom).lerp(top, THREE.MathUtils.smoothstep(height, -0.85, 0.52));
      colors.push(color.r, color.g, color.b);
      if (ring === 0) continue;
      const back = (ring - 1) * sides, front = ring * sides, next = (n + 1) % sides;
      faces.push(back + n, back + next, front + next, back + n, front + next, front + n);
    }
  });
  for (let n = 1; n < sides - 1; n++) {
    const end = (sections.length - 1) * sides;
    faces.push(0, n + 1, n, end, end + n, end + n + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function dogEars(a: Art, head: THREE.Group, temporary: THREE.BufferGeometry[]) {
  // Broad at the skull, pricked and slightly splayed at their rounded tips.
  for (const side of [-1, 1]) {
    const shell = new THREE.BufferGeometry();
    const x = (amount: number) => side * amount;
    shell.setAttribute('position', new THREE.Float32BufferAttribute([
      x(.048), .244, .014, x(.157), .227, -.024, x(.146), .239, .028,
      x(.132), .383, -.026, x(.096), .248, -.082,
    ], 3));
    const triangles = [0, 2, 3, 2, 1, 3, 1, 4, 3, 4, 0, 3, 0, 4, 2, 1, 2, 4];
    if (side < 0) triangles.reverse();
    shell.setIndex(triangles); shell.computeVertexNormals();
    temporary.push(shell); a.shape(head, shell, coat.warm, [0, 0, 0], [1, 1, 1]);
    const lining = new THREE.BufferGeometry();
    lining.setAttribute('position', new THREE.Float32BufferAttribute([
      x(.077), .253, .027, x(.139), .250, .033, x(.130), .346, -.005,
    ], 3));
    lining.setIndex(side > 0 ? [0, 1, 2] : [0, 2, 1]);
    lining.computeVertexNormals();
    temporary.push(lining); a.shape(head, lining, '#a56350', [0, 0, 0], [1, 1, 1]);
  }
}

function dogTail() {
  const base = new THREE.Color(coat.cinnamon), tip = new THREE.Color(coat.cream), tint = new THREE.Color();
  return petTailGeometry({
    points: [
      [0, 0, 0], [-.025, .065, -.093], [-.052, .17, -.139],
      [-.067, .264, -.092], [-.069, .280, .005], [-.064, .230, .098],
      [-.039, .162, .114], [-.002, .141, .075], [.022, .156, .047],
    ],
    rings: 18, sides: 10, capped: true, diagonal: 'forward',
    radiusAt: (t) => .005 + .074 * Math.pow(Math.sin(t * Math.PI), .65) + .037 * (1 - t),
    colorAt: (t) => tint.copy(base).lerp(tip, THREE.MathUtils.smoothstep(t, .55, .90)),
  });
}

export function createVillageDog(a: Art): { group: THREE.Group; update: (time: number, attention?: number) => void } {
  const group = new THREE.Group();
  group.name = 'Perro de la aldea';
  const body = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group();
  const temporary: THREE.BufferGeometry[] = [];
  function fur(parent: THREE.Group, shape: THREE.BufferGeometry) {
    temporary.push(shape);
    a.shape(parent, shape, '#ffffff', [0, 0, 0], [1, 1, 1]);
  }

  fur(body, furShape([
    [-.372, .465, .085, .10], [-.326, .452, .15, .146], [-.235, .451, .17, .156],
    [-.075, .454, .147, .151], [.060, .437, .160, .179], [.151, .441, .168, .192],
    [.230, .468, .145, .177], [.281, .500, .10, .145],
  ], coat.mantle, coat.honey));
  const neck = a.oval(body, coat.cinnamon, 0, .552, .218, .138, .189, .13);
  neck.rotation.x = .42;
  const bib = a.oval(body, coat.cream, 0, .493, .286, .105, .157, .074);
  bib.rotation.x = .33;
  // A worn red cloth collar marks this dog as part of the household.
  a.bar(body, '#873e30', [0, .594, .226], [0, .617, .234], .131, .128);
  a.oval(body, '#c6a268', 0, .575, .347, .019, .026, .010);

  for (const side of [-1, 1]) {
    const x = side * .107, stagger = side * .020;
    a.oval(body, coat.cinnamon, x, .418, .155, .073, .123, .081);
    a.bar(body, coat.warm, [x, .394, .159], [x * 1.07, .225, .177 + stagger], .052, .038);
    a.bar(body, coat.honey, [x * 1.07, .230, .177 + stagger], [x * 1.09, .085, .174 + stagger], .038, .029);
    a.bar(body, coat.cream, [x * 1.09, .092, .174 + stagger], [x * 1.10, .040, .19 + stagger], .030, .034);
    a.oval(body, coat.cream, x * 1.10, .034, .214 + stagger, .045, .034, .071);

    const haunch = a.oval(body, coat.cinnamon, x * 1.02, .386, -.228, .093, .136, .108);
    haunch.rotation.x = -.32;
    a.bar(body, coat.warm, [x, .397, -.226], [x * 1.1, .257, -.166], .076, .051);
    a.bar(body, coat.honey, [x * 1.1, .257, -.166], [x * 1.14, .135, -.303 - stagger], .053, .032);
    a.bar(body, coat.cream, [x * 1.14, .14, -.303 - stagger], [x * 1.15, .043, -.285 - stagger], .033, .027);
    a.oval(body, coat.cream, x * 1.15, .032, -.26 - stagger, .041, .032, .063);
  }

  fur(head, furShape([
    [-.126, .145, .062, .073], [-.092, .147, .116, .112], [-.026, .148, .151, .132],
    [.040, .148, .154, .131], [.099, .133, .140, .108], [.145, .109, .107, .075],
    [.175, .088, .089, .061], [.228, .087, .069, .048], [.249, .095, .052, .035],
  ], coat.warm, coat.cream));
  dogEars(a, head, temporary);
  for (const side of [-1, 1]) {
    const cheek = a.oval(head, coat.cream, side * .088, .094, .123, .053, .046, .067);
    cheek.rotation.y = side * .36;
    const eye = a.oval(head, coat.dark, side * .108, .169, .130, .024, .021, .021);
    eye.rotation.y = side * .5;
    a.oval(head, '#faf1d5', side * .117, .176, .144, .0053, .0056, .0046);
    const brow = a.oval(head, coat.honey, side * .105, .198, .113, .031, .012, .019);
    brow.rotation.z = side * .12;
  }
  a.oval(head, '#805b43', 0, .058, .214, .061, .017, .044);
  a.oval(head, '#efcda0', 0, .066, .211, .069, .023, .054);
  a.oval(head, coat.dark, 0, .109, .249, .056, .032, .035);
  a.oval(head, '#786859', -.012, .127, .271, .015, .0045, .008);

  fur(tail, dogTail());
  const trunk = a.bake(body), skull = a.bake(head), plume = a.bake(tail);
  head.clear(); tail.clear(); head.add(skull); tail.add(plume);
  head.position.set(0, .575, .223); tail.position.set(0, .504, -.311);
  group.add(trunk, head, tail);
  temporary.forEach(geometry => geometry.dispose());
  function update(time: number, attention = 0) {
    // Short, soft wags with rests, as the head turns to follow activity in the street.
    const interest = .5 + .5 * Math.sin(time * .79);
    tail.rotation.y = -.09 + Math.sin(time * 4.15) * (.12 + .25 * interest * interest + .46 * attention);
    tail.rotation.z = .035 * Math.sin(time * 3.8);
    head.rotation.y = .16 + .23 * Math.sin(time * .56 + .2);
    head.rotation.x = -.015 + .045 * Math.sin(time * .82 - .7) - .105 * attention;
    head.rotation.z = .038 * Math.sin(time * .61);
  }
  update(0);
  return { group, update };
}
