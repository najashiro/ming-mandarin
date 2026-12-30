import * as THREE from 'three';
import { lookFor } from './outfits';
import { createCityBike } from './city-bike';
import { art, group as child, type Art } from '../dragon-colors/world-models';

type Point = [number, number, number];
const sides = [-1, 1];
const skin = '#ffbd83';
const hair = '#412934';
const jade = '#18735d';
const shirt = '#ff925a';
const gold = '#ffcb54';

// All hard surfaces, including the individual fruits, are baked with vertex
// colours. Only independently animated joints need their own draw call.
function atelier() {
  const a = art();
  const poly = new THREE.DodecahedronGeometry(1);
  const pebble = new THREE.IcosahedronGeometry(1);
  function cut(root: THREE.Object3D, color: string, pos: Point, size: Point, simple = false) {
    return a.shape(root, simple ? pebble : poly, color, pos, size);
  }
  return { ...a, cut, dispose() { poly.dispose(); pebble.dispose(); a.dispose(); } };
}
type Studio = ReturnType<typeof atelier>;

function shadow(parent: THREE.Group, x: number, z: number, w: number, d: number, opacity: number) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({
    color: '#472835', transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }));
  mesh.scale.set(w, d, 1);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, .012, z);
  parent.add(mesh);
  return mesh;
}

// A short stack of polygon rings allows a flattened chin, swept hairline
// and a tapered strawberry without a separate mesh file or texture atlas.
function rings(a: Art, root: THREE.Group, color: string, rows: Point[], n = 12, sweep = 0) {
  const points: number[] = [];
  const point = (row: number, step: number): Point => {
    const [y, rx, rz] = rows[row], p = (step + .5) * Math.PI * 2 / n;
    const lift = row === 0 ? sweep * (Math.max(0, Math.cos(p)) + .3 * Math.sin(p)) : 0;
    return [Math.sin(p) * rx, y + lift, Math.cos(p) * rz];
  };
  for (let r = 1; r < rows.length; r++) {
    for (let i = 0; i < n; i++) {
      const p = point(r - 1, i), q = point(r - 1, i + 1), u = point(r, i), v = point(r, i + 1);
      if (rows[r - 1][1]) points.push(...p, ...q, ...u);
      if (rows[r][1]) points.push(...q, ...v, ...u);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.computeVertexNormals();
  return a.shape(root, geo, color, [0, 0, 0], [1, 1, 1]);
}

function face(a: Studio, isSeller: boolean, variant: number, animated = isSeller, look: ReturnType<typeof lookFor> = {}, canWink = false) {
  const pivot = new THREE.Group(), sculpt = new THREE.Group(), eyes = new THREE.Group();
  // Keep just one eye out of the static face for player-controlled avatars.
  const eye = canWink ? new THREE.Group() : null;
  const dark = look.hair?.color || (variant === 3 ? '#645363' : hair);
  const cap = look.hat?.id === 'visor' || (!look.hat && !look.hair && variant === 0 && !isSeller);
  const wool = look.hat?.id === 'wool';
  rings(a, sculpt, skin, [
    [-.238, 0, 0], [-.217, .128, .134], [-.159, .217, .185],
    [-.067, .265, .219], [.062, .269, .219], [.17, .225, .183], [.23, 0, 0],
  ], 14);
  // The cap curls down at the temples and is brushed towards one side.
  a.cut(sculpt, dark, [0, .056, -.086], [.303, .266, .227]);
  rings(a, sculpt, dark, [[-.071, .298, .252], [.155, .302, .246], [.24, .248, .202],
    [.295, .154, .13], [.317, 0, 0]], 12, .19);
  a.cut(sculpt, dark, [-.113, .152, .16], [.188, .072, .092]).rotation.z = .54;
  a.cut(sculpt, dark, [.174, .156, .137], [.136, .073, .083]).rotation.z = -.61;
  if (isSeller || (!cap && !wool && !look.hair && variant === 2)) {
    a.cut(sculpt, dark, [.05, .337, -.10], [.163, .136, .147]);
    a.oval(sculpt, isSeller ? jade : '#c43845', .05, .269, -.09, .14, .027, .124);
    a.bar(sculpt, '#9a5132', [-.111, .281, -.10], [.219, .371, -.092], .011);
    a.cut(sculpt, gold, [.229, .375, -.092], [.031, .031, .031]);
  }
  if (look.hair?.id==='twins' || look.hair?.id==='bob') {
    const twin = look.hair.id==='twins';
    for(const side of sides){
      a.cut(sculpt,dark,[side*.239,-.056,-.064],[.078,.217,.135]);
      if(twin) {
        a.cut(sculpt,dark,[side*.275,(wool||cap) ? .066 : .185,-.119],[.112,.123,.116]);
        a.oval(sculpt,'#f3cc62',side*.269,wool||cap?-.011:.107,-.048,.062,.032,.046);
      } else {
        a.cut(sculpt,dark,[side*.229,-.207,-.066],[.099,.113,.128]);
      }
    }
    if(!twin)a.cut(sculpt,dark,[0,-.125,-.173],[.295,.208,.135]);
  }
  if (cap) {
    a.cut(sculpt, look.hat?.color || '#993b2c', [0, .217, -.01], [.328, .179, .287]);
    a.cone(sculpt, look.hat ? '#214657':'#bf4a34', 0, .185, 0, .304, .308, .051).scale.z = .84;
    a.oval(sculpt, look.hat?.color || '#c74e35', 0, .157, .20, .215, .018, .157);
    if(look.hat) a.cut(sculpt,gold,[0,.241,.253],[.035,.043,.018]);
  } else if(wool) {
    a.cut(sculpt,'#f4a434',[0,.222,-.025],[.333,.219,.298]);
    a.cone(sculpt,'#d57a29',0,.162,-.011,.321,.321,.087).scale.z=.882;
    a.cut(sculpt,'#fff4cb',[0,.442,-.036],[.067,.068,.067]);
    a.box(sculpt,'#fff0ca',-.088,.166,.259,.083,.051,.015).rotation.y=-.25;
  }
  for (const side of sides) {
    a.oval(sculpt, skin, side * .262, -.044, -.003, .043, .062, .041);
    a.cut(sculpt, dark, [side * .255, .035, .075], [.04, .105, .064]);
    if (isSeller) a.cut(sculpt, gold, [side * .282, -.094, .018], [.021, .027, .021]);
    a.oval(sculpt, '#fb8568', side * .169, -.078, .166, .049, .03, .009).rotation.y = side * .66;
    a.oval(eye && side === -1 ? eye : eyes, '#341f24', side * .111, 0, .203, .025, .047, .013).rotation.y = side * .31;
    if (isSeller) {
      a.oval(eyes, '#fff2cc', side * .110 - .005, .019, .215, .006, .008, .004);
      a.oval(sculpt, '#583136', side * .111, .078, .196, .033, .008, .008).rotation.z = -side * .09;
    }
  }
  a.cut(sculpt, '#ee9157', [0, -.049, .216], [.019, .024, .027], true);
  const lips = new THREE.Group();
  const smile = new THREE.Shape();
  smile.moveTo(-.056, .013);
  smile.quadraticCurveTo(0, -.003, .056, .013);
  smile.bezierCurveTo(.042, -.063, -.042, -.063, -.056, .013);
  a.shape(lips, new THREE.ShapeGeometry(smile, 7), '#7d322d', [0, 0, 0], [1, 1, 1]);
  a.oval(lips, '#ff8265', 0, -.029, .002, .031, .012, .004);
  const mouth = a.bake(lips);
  mouth.position.set(0, -.096, .211);
  mouth.rotation.x = .333;
  const lids = a.bake(eyes);
  if (animated) pivot.add(a.bake(sculpt), lids, mouth);
  else {
    sculpt.add(lids, mouth);
    pivot.add(a.bake(sculpt));
    lids.geometry.dispose();
    mouth.geometry.dispose();
  }
  return { pivot, lids, mouth, wink: eye ? a.bake(eye) : null };
}

function vendor(a: Studio, main: THREE.Group) {
  const upper = child(main, 0, 1.168, 0);
  const trunk = new THREE.Group();
  a.cone(trunk, skin, 0, .078, 0, .088, .10, .185);
  a.cone(trunk, shirt, 0, -.197, 0, .213, .233, .456, 10).scale.z = .72;
  a.oval(trunk, shirt, 0, -.008, 0, .255, .077, .161);
  a.cone(trunk, jade, 0, -.386, .005, .235, .282, .333).scale.z = .756;
  a.box(trunk, jade, 0, -.154, .145, .318, .265, .061);
  a.box(trunk, '#268669', 0, -.324, .188, .215, .13, .012);
  a.box(trunk, '#3f9974', 0, -.262, .198, .215, .016, .01);
  for (const side of sides) {
    a.box(trunk, jade, .126 * side, -.001, .122, .05, .148, .041).rotation.x = -.51;
    a.oval(trunk, gold, .126 * side, -.042, .18, .019, .019, .011);
    a.box(trunk, '#ffc08a', .052 * side, .033, .144, .102, .067, .021).rotation.z = .51 * side;
    a.cone(trunk, '#303246', .117 * side, -.805, 0, .10, .077, .594, 8);
    a.cut(trunk, '#433441', [.117 * side, -1.10, .033], [.093, .074, .156]);
  }
  upper.add(a.bake(trunk));
  const head = face(a, true, 0);
  upper.add(head.pivot);
  head.pivot.position.set(0, .352, .014);

  function arm(side: number) {
    const shoulder = child(upper, .207 * side, 0, 0), parts = new THREE.Group();
    const greeting = side < 0;
    const elbow: Point = greeting ? [-.148, -.146, .097] : [.13, -.212, .023];
    const wrist: Point = greeting ? [-.322, -.031, .31] : [.149, -.319, .297];
    a.cut(parts, shirt, [0, -.012, 0], [.092, .092, .111]);
    a.bar(parts, shirt, [0, 0, 0], elbow, .096, .076);
    a.bar(parts, skin, elbow, wrist, .063, .046);
    a.bar(parts, '#ffb682', [elbow[0] * .79, elbow[1] * .79, elbow[2] * .79], elbow, .091, .091);
    a.cut(parts, skin, elbow, [.066, .066, .066]);
    const hand = child(parts, ...wrist);
    hand.rotation.y = greeting ? -.49 : -.08;
    hand.rotation.x = greeting ? -.13 : .35;
    a.cut(hand, skin, [0, .004, .066], [.073, .044, .105]);
    a.cut(hand, skin, [greeting ? .058 : -.058, .024, .048], [.026, .028, .06]).rotation.y = greeting ? .49 : -.49;
    shoulder.add(a.bake(parts));
    return shoulder;
  }
  const welcome = arm(-1);
  arm(1);
  return (t: number, speaking: boolean) => {
    const breath = Math.sin(t * 2.08), syllable = Math.sin(t * 17) * .28 + Math.sin(t * 27.5) * .15;
    upper.position.y = 1.168 + breath * .005;
    head.pivot.rotation.set((speaking ? .055 * Math.sin(t * 6) : 0) - .022 * breath, .034 * Math.sin(t * 1.37), .082 + .035 * Math.sin(t * 1.45));
    head.lids.scale.y = Math.min(1, .07 + Math.abs((t % 3.98) - 2.72) * 12);
    head.mouth.scale.y = speaking ? .86 + syllable : .64;
    welcome.rotation.x = -.16 - .073 * Math.sin(t * 3.26) - (speaking ? .11 + .097 * Math.sin(t * 5) : 0);
    welcome.rotation.y = -.17 * Math.sin(t * 1.48);
  };
}

function stall(a: Studio, scenery: THREE.Group) {
  const cedar = '#935032', honey = '#de914c', edge = '#ffbc68';
  a.box(scenery, '#67382a', 0, .342, .668, 2.86, .659, .61);
  for (let i = 0; i < 19; i++) {
    a.box(scenery, ['#b06239', '#c77840', '#ac5636'][i % 3], (i - 9) * .149, .35, .984, .143, .64, .043);
  }
  for (const sign of sides) {
    const x = 1.369 * sign;
    a.box(scenery, cedar, x, .36, .682, .096, .64, .744);
    a.box(scenery, '#744133', x, 1.32, -.41, .106, 2.64, .109);
    a.box(scenery, cedar, x, 1.43, .76, .065, 1.75, .07);
    a.bar(scenery, cedar, [x, 2.244, .958], [x, 2.69, -.6], .056);
    a.bar(scenery, honey, [x, 1.90, .76], [x, 2.48, .001], .035);
    a.box(scenery, edge, x, 1.9, .76, .076, .037, .078);
  }
  a.box(scenery, '#8f462a', 0, .626, 1.01, 2.845, .086, .076);
  a.box(scenery, honey, 0, .70, .659, 2.935, .082, .78);
  a.box(scenery, '#8f462a', 0, .124, 1.01, 2.857, .092, .077);
  a.box(scenery, '#f1aa63', 0, .723, 1.041, 2.942, .028, .023);
  a.bar(scenery, '#81452d', [-1.445, 2.273, .986], [1.445, 2.273, .986], .049);

  // Alternating, sewn panels and a rounded scalloped front valance.
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * .30;
    const color = i % 2 ? '#4ab28a' : '#329e79';
    a.box(scenery, color, x, 2.524, .183, .301, .046, 1.772).rotation.x = .279;
    a.box(scenery, color, x, 2.224, 1.026, .30, .143, .043);
    const panel = a.cone(scenery, color, x, 2.157, 1.026, .151, .151, .044, 12);
    const seam = a.cone(scenery, '#fed98c', x, 2.143, 1.025, .151, .151, .038, 12);
    for (const piece of [panel, seam]) {
      piece.rotation.x = Math.PI / 2;
      piece.scale.z = .624;
    }
  }
  a.box(scenery, '#7bd8a9', 0, 2.284, 1.048, 3.002, .043, .014);

  const berry = new THREE.Group();
  rings(a, berry, '#ed253d', [[-.076, 0, 0], [-.022, .044, .044], [.029, .058, .058], [.052, .037, .037], [.054, 0, 0]], 7);
  for (let k = 0; k < 3; k++) {
    a.cut(berry, '#68a435', [0, .054, 0], [.013, .011, .041], true).rotation.y = k * Math.PI / 3;
  }
  for (const [x,y,z] of [[-.023, .022, .050], [.022, .018, .050], [0, -.009, .048], [0, .042, .046]]) {
    a.cut(berry, '#ffe2a2', [x, y, z], [.005, .008, .005], true);
  }
  const strawberry = a.bake(berry);
  for (let bin = 0; bin < 3; bin++) {
    const tray = child(scenery, -.985 + bin * .729, .814, .669);
    tray.rotation.x = .159;
    a.box(tray, '#944d2e', 0, .005, 0, .691, .054, .675);
    for (const side of sides) {
      a.box(tray, honey, .331 * side, .072, 0, .034, .155, .666);
      a.box(tray, '#df8241', 0, .072, .324 * side, .684, .138, .031);
      a.box(tray, edge, 0, .135, .326 * side, .687, .02, .032);
      for (const end of sides) {
        a.box(tray, '#f3a65a', side * .29, .068, end * .342, .067, .168, .028);
        a.cut(tray, '#78452c', [side * .29, .11, end * .355], [.009, .009, .005], true);
      }
    }
    const count = bin === 2 ? 5 : 4;
    for (let layer = 0; layer < 2; layer++) {
      const width = count - layer;
      for (let k = 0; k < width * width; k++) {
        const step = .585 / count, wave = Math.cos(13 * k + bin);
        const x = ((k % width) - (width - 1) / 2) * step;
        const z = (Math.floor(k / width) - (width - 1) / 2) * step;
        const y = .112 + layer * .715 * step + .011 * wave;
        if (bin === 2) {
          const fruit = strawberry.clone();
          fruit.position.set(x, y, z);
          fruit.rotation.set(-.14 + .39 * wave, Math.sin(k) * .53, wave * .59);
          fruit.scale.setScalar(1.13 + wave * .06);
          tray.add(fruit);
        } else {
          const color = bin === 1 ? (wave > 0 ? '#c62230' : '#ed3735') : (wave > 0 ? '#ff9a19' : '#ffb329');
          a.cut(tray, color, [x, y, z], [.085, .081, .085]).rotation.y = k * .76;
          a.bar(tray, '#71402b', [x, y + .053, z], [x + .02 * wave, y + .093, z], .007);
          if (k % 3 !== 0) a.cut(tray, '#699b32', [x + .031 * wave, y + .089, z], [.053, .015, .024], true).rotation.z = wave * .56;
        }
      }
    }
  }

  const scale = child(scenery, 1.073, .743, .706);
  a.box(scale, '#454a50', 0, .035, 0, .402, .059, .342);
  a.box(scale, '#d1cec0', 0, .129, 0, .389, .164, .338);
  a.box(scale, '#464948', 0, .131, .172, .296, .093, .016);
  a.box(scale, '#89bfb1', -.043, .132, .182, .176, .065, .014);
  for (let i = 0; i < 2; i++) a.oval(scale, i ? '#ffa260' : '#f0d387', .071 + .043 * i, .13, .185, .016, .016, .008);
  a.cone(scale, '#626974', 0, .234, 0, .077, .083, .06);
  a.cone(scale, '#919eab', 0, .317, 0, .245, .154, .125, 10).scale.z = .81;
  a.cone(scale, '#cad0cf', 0, .376, 0, .252, .248, .023, 10).scale.z = .81;
  a.cone(scale, '#adb3b3', 0, .388, 0, .225, .222, .005, 10).scale.z = .81;
}

export function createMarket() {
  const a = atelier(), group = new THREE.Group(), scenery = new THREE.Group();
  stall(a, scenery);
  group.add(a.bake(scenery));
  shadow(group, 0, .32, 1.64, .90, .29);
  const update = vendor(a, group);
  a.dispose();
  return { group, update };
}

export function createWalker(index: number, resident = false, jersey?: string, costume = '') {
  const a = atelier(),
    group = new THREE.Group(),
    pivot = child(group),
    body = new THREE.Group();
  const variant = index % 4;
  const look = lookFor(costume);
  const set = look.set?.id;
  const player = !!jersey;
  const style = look.top?.id;
  const bag =
    look.bag?.id ||
    (set === 'panda'
      ? 'bear'
      : set
        ? 'nobag'
        : variant === 0 || variant === 2
          ? 'classic'
          : variant === 1
            ? 'satchel'
            : 'nobag');
  const fabric =
    jersey ??
    ({ 4: '#C64736', 5: '#397EB9', 6: '#dc627b', 7: '#995a32', 10: '#8270ba' } as Record<number, string>)[
      index
    ] ??
    ['#465f94', '#eb9053', '#f6c76b', '#458883'][variant];
  const trousers =
    look.bottom?.color ||
    (set === 'panda'
      ? '#292934'
      : set === 'jade' || set === 'night'
        ? '#202944'
        : set === 'blossom'
          ? '#833965'
          : '') ||
    ['#49364a', '#583636', '#4a566d', '#373d55'][variant];
  const features = face(a, false, variant, resident, look, player);
  const head = features.pivot;
  head.position.set(0, 1.473, 0.019);
  head.scale.setScalar(0.921);
  head.rotation.y = Math.sin(index * 4) * 0.14;
  if (jersey && !look.hair && (variant === 0 || variant === 2)) {
    for (const s of sides) a.cut(head, '#35202f', [s * 0.211, 0.009, -0.097], [0.098, 0.18, 0.12]);
    if (variant === 2) a.cut(head, '#342030', [0, -0.07, -0.208], [0.226, 0.265, 0.113]);
    else for (const s of sides) a.cut(head, '#452835', [s * 0.26, -0.115, -0.083], [0.08, 0.162, 0.086]);
  }
  if (
    (resident && (index === 5 || index === 7)) ||
    (jersey && (look.eyes ? look.eyes.id !== 'clear' : variant === 3))
  ) {
    // Round glasses and a narrow brass bridge.
    const frames = new THREE.Group();
    for (const side of sides) {
      for (let i = 0; i < 12; i++) {
        const rim = (n: number): Point => {
          const phi = (n * Math.PI) / 6;
          return [
            side * 0.112 + Math.sin(phi) * 0.081,
            Math.cos(phi) * 0.073,
            0.225 - side * Math.sin(phi) * 0.028,
          ];
        };
        a.bar(frames, look.eyes?.color || '#392930', rim(i), rim(i + 1), 0.007);
      }
    }
    if (look.eyes?.id === 'sun') {
      for (const side of sides) {
        a.oval(frames, '#292439', side * 0.112, 0, 0.222, 0.083, 0.073, 0.024).rotation.y = side * 0.333;
        a.bar(frames, '#b4d8e3', [side * 0.112 - 0.03, 0.014, 0.248], [side * 0.112, 0.04, 0.245], 0.007);
      }
    }
    a.bar(frames, '#805135', [-0.034, 0.01, 0.251], [0.034, 0.01, 0.251], 0.008);
    head.add(a.bake(frames));
  }
  const torso = child(pivot, 0, 0.685, 0);
  const upper = child(torso, 0, -0.685, 0);
  if (resident) upper.add(head);
  else body.add(head);
  a.cone(body, skin, 0, 1.227, 0, 0.094, 0.1, 0.182);
  a.cone(body, fabric, 0, 0.945, 0, 0.242, 0.205, 0.491, 8).scale.z = 0.697;
  a.oval(body, fabric, 0, 1.164, 0, 0.229, 0.064, 0.144);
  a.cone(body, trousers, 0, 0.683, 0, 0.19, 0.204, 0.119, 8).scale.z = 0.67;
  if (look.bottom?.id === 'pleat') {
    a.cone(body, trousers, 0, 0.593, 0, 0.203, 0.292, 0.254, 12).scale.z = 0.8;
    a.cone(body, '#efa563', 0, 0.494, 0, 0.279, 0.286, 0.019, 12).scale.z = 0.8;
  }
  if (style === 'honey') {
    a.cone(body, '#352d43', 0, 1.174, 0, 0.204, 0.224, 0.065, 10).scale.z = 0.78;
    a.box(body, '#443134', 0, 0.953, 0.16, 0.023, 0.444, 0.039);
    for (const s of sides)
      a.box(body, '#764035', s * 0.121, 0.861, 0.129, 0.076, 0.025, 0.028).rotation.z = s * 0.62;
    a.box(body, '#ffedbc', 0, 1.067, 0.192, 0.035, 0.053, 0.021);
  } else if (style === 'silk' || (!style && set && set !== 'panda')) {
    const trim = set === 'jade' || set === 'night' || style === 'silk' ? '#f7c464' : '#ffedd3';
    a.cone(body, trim, 0, 1.178, 0, 0.139, 0.119, 0.055, 8);
    a.cone(body, trim, 0, 0.744, 0, 0.207, 0.217, 0.043, 8).scale.z = 0.735;
    for (const s of sides) a.bar(body, trim, [s * 0.138, 1.12, -0.115], [s * 0.016, 0.91, -0.182], 0.018);
    for (let i = 0; i < 3; i++)
      a.bar(body, trim, [-0.053, 0.91 + i * 0.081, 0.168], [0.053, 0.91 + i * 0.081, 0.168], 0.009);
  } else if (style) {
    a.cone(body, '#fff2cb', 0, 1.201, 0, 0.142, 0.158, 0.035, 10).scale.z = 0.84;
    a.box(body, '#fff0ce', 0.098, 1.047, 0.158, 0.079, 0.09, 0.017).rotation.y = 0.33;
  } else if (set === 'panda') {
    for (const side of sides) {
      a.cut(body, '#202330', [side * 0.125, 0.985, 0.15], [0.055, 0.07, 0.036]);
      a.cut(body, '#fffde4', [side * 0.111, 1.001, 0.184], [0.012, 0.014, 0.011]);
      if (!look.hat) a.cut(head, '#232530', [side * 0.222, 0.245, -0.018], [0.097, 0.1, 0.089]);
    }
    a.cut(body, '#202330', [0, 0.903, 0.166], [0.046, 0.029, 0.026]);
  } else if (variant === 3) {
    a.cone(body, '#19485a', 0, 1.203, 0, 0.117, 0.136, 0.074).scale.z = 0.84;
    a.box(body, '#19485a', 0, 0.953, 0.153, 0.02, 0.465, 0.016);
    for (let i = 0; i < 3; i++) {
      const y = 0.896 + 0.106 * i;
      a.bar(body, '#ffb64f', [-0.048, y, 0.157], [0.048, y, 0.157], 0.007);
      a.cut(body, '#f6d395', [0.021, y, 0.159], [0.014, 0.015, 0.015], true);
    }
  }
  if (look.neck?.id === 'scarf') {
    a.oval(body, '#b32a39', 0, 1.204, 0, 0.197, 0.071, 0.165);
    a.box(body, '#ce3142', -0.088, 1.049, 0.174, 0.095, 0.322, 0.043).rotation.z = -0.19;
    a.box(body, '#ffbc54', -0.11, 0.925, 0.198, 0.094, 0.021, 0.01).rotation.z = -0.19;
  } else if (look.neck?.id === 'tie') {
    for (const side of sides) a.cut(body, '#296fa3', [side * 0.064, 1.164, 0.157], [0.064, 0.052, 0.023]);
    a.cut(body, '#1a3762', [0, 1.164, 0.177], [0.028, 0.031, 0.02]);
  } else if (look.neck?.id === 'gem') {
    for (const side of sides) a.bar(body, gold, [side * 0.129, 1.191, 0.123], [0, 1.008, 0.192], 0.007);
    a.cut(body, '#2ccc87', [0, 0.99, 0.197], [0.036, 0.049, 0.027]);
  }
  if (bag === 'bear') {
    a.cut(body, '#212335', [0, 0.95, -0.182], [0.196, 0.224, 0.088]);
    a.cut(body, '#fcfaeb', [0, 0.944, -0.249], [0.151, 0.137, 0.037]);
    for (const s of sides) {
      a.cut(body, '#161725', [s * 0.107, 1.069, -0.249], [0.055, 0.055, 0.036]);
      a.cut(body, '#161725', [s * 0.058, 0.966, -0.285], [0.029, 0.037, 0.015]);
      a.cut(body, '#fff4cf', [s * 0.054, 0.975, -0.3], [0.007, 0.008, 0.005]);
      a.box(body, '#262531', s * 0.161, 1.15, 0, 0.042, 0.103, 0.262);
      a.box(body, '#262531', s * 0.163, 1.103, 0.117, 0.035, 0.175, 0.027);
    }
    a.cut(body, '#161725', [0, 0.925, -0.29], [0.019, 0.014, 0.012]);
  } else if (bag === 'classic' || bag === 'pack') {
    const backpack = bag === 'pack' ? '#107866' : '#9c4b2a';
    a.box(body, backpack, 0, 0.96, -0.17, 0.351, 0.37, 0.16);
    a.box(body, bag === 'pack' ? '#2dae81' : '#bf6839', 0, 1.055, -0.231, 0.362, 0.151, 0.059);
    a.box(body, '#ffcc71', 0, 1.008, -0.264, 0.054, 0.036, 0.01);
    for (const s of sides) {
      a.box(body, backpack, s * 0.138, 1.139, 0, 0.044, 0.128, 0.242);
      a.box(body, backpack, s * 0.138, 1.049, 0.119, 0.044, 0.249, 0.023).rotation.x = 0.011;
    }
    if (bag === 'pack') {
      a.bar(body, '#da853f', [-0.207, 1.162, -0.184], [0.207, 1.162, -0.184], 0.059);
      for (const s of sides)
        a.bar(body, '#784136', [s * 0.111, 1.162, -0.184], [s * 0.14, 1.162, -0.184], 0.06);
    }
  } else if (bag === 'satchel' || bag === 'pouch') {
    a.box(body, '#854132', -0.025, 0.981, 0.166, 0.044, 0.563, 0.026).rotation.z = -0.648;
    a.box(body, bag === 'satchel' ? '#7a3828' : '#bd6327', -0.139, 0.75, 0.159, 0.232, 0.202, 0.132);
    a.box(body, bag === 'satchel' ? '#c46135' : '#eba52e', -0.139, 0.807, 0.182, 0.241, 0.096, 0.114);
    a.box(body, gold, -0.139, 0.779, 0.243, 0.036, 0.04, 0.019);
  }
  upper.add(a.bake(body));
  const wink = features.wink;
  if (wink) {
    wink.name = 'wink-eye';
    wink.position.copy(head.position);
    wink.rotation.copy(head.rotation);
    wink.scale.copy(head.scale);
    upper.add(wink);
  }
  const limbs = sides.map((side) => {
    const hip = child(pivot, side * 0.107, 0.685, 0),
      leg = new THREE.Group();
    const knee = child(hip, 0, -0.292, 0),
      shin = new THREE.Group();
    const legColor = look.bottom?.id === 'pleat' ? '#343442' : trousers;
    const radius = look.bottom?.id === 'pleat' ? 0.067 : 0.085;
    a.cone(leg, legColor, 0, -0.138, 0, 0.101, radius, 0.311, 8);
    a.cut(leg, legColor, [0, -0.292, 0], [radius, 0.075, radius]);
    a.cone(shin, legColor, 0, -0.135, 0, radius, 0.073, 0.275, 8);
    a.cut(shin, look.shoes?.color || '#493843', [0, -0.31, 0.048], [0.099, 0.079, 0.158]);
    a.box(shin, '#f3d7ac', 0, -0.369, 0.051, 0.16, 0.034, 0.211);
    if (look.shoes) {
      a.box(shin, '#fff5da', 0, -0.247, 0.086, 0.101, 0.028, 0.038);
      a.box(shin, '#fff5da', 0.089 * side, -0.307, 0.042, 0.018, 0.029, 0.113).rotation.x = -0.39;
    }
    if (player) {
      hip.add(a.bake(leg));
      knee.add(a.bake(shin));
    } else {
      shin.position.y = -0.292;
      leg.add(shin);
      hip.add(a.bake(leg));
    }
    const arm = child(upper, side * 0.216, 1.147, 0),
      parts = new THREE.Group();
    const elbow = child(arm, side * 0.066, -0.267, 0.005),
      sleeve = new THREE.Group();
    a.cut(parts, fabric, [0, -0.014, 0], [0.087, 0.087, 0.092]);
    a.bar(parts, fabric, [0, 0, 0], [side * 0.066, -0.267, 0.005], 0.087, 0.071);
    a.cut(parts, fabric, [side * 0.066, -0.267, 0.005], [0.071, 0.071, 0.071]);
    a.bar(sleeve, style === 'honey' ? fabric : skin, [0, 0, 0], [side * 0.023, -0.207, 0.04], 0.058, 0.044);
    a.cut(sleeve, skin, [side * 0.024, -0.219, 0.041], [0.062, 0.079, 0.054]);
    if (player) {
      a.cut(sleeve, skin, [-side * 0.014, -0.201, 0.081], [0.026, 0.042, 0.031]);
      arm.add(a.bake(parts));
      elbow.add(a.bake(sleeve));
    } else {
      sleeve.position.copy(elbow.position);
      parts.add(sleeve);
      arm.add(a.bake(parts));
    }
    return { hip, knee, arm, elbow, side };
  });
  const footprint = shadow(group, 0.047, 0.01, 0.35, 0.242, 0.246);
  pivot.scale.setScalar([0.975, 0.94, 0.925, 1.013][variant]);
  a.dispose();
  let bike: ReturnType<typeof createCityBike> | undefined, pulse: THREE.Mesh | undefined;
  let cycle = 0,
    last = 0,
    momentum = 0;
  function heart() {
    const contour = new THREE.Shape();
    contour.moveTo(0, -0.117);
    contour.bezierCurveTo(-0.275, 0.081, -0.07, 0.175, 0, 0.078);
    contour.bezierCurveTo(0.07, 0.175, 0.275, 0.081, 0, -0.117);
    const shape = new THREE.ExtrudeGeometry(contour, {
      depth: 0.034,
      bevelThickness: 0.007,
      bevelSize: 0.009,
      bevelSegments: 1,
      curveSegments: 8,
    });
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: '#f34866' }));
    upper.add(mesh);
    return mesh;
  }
  return {
    group,
    dispose() {
      group.removeFromParent();
      group.traverse((part) => {
        if (part instanceof THREE.Mesh) part.geometry.dispose();
      });
      footprint.material.dispose();
      if (pulse && pulse.material instanceof THREE.Material) pulse.material.dispose();
    },
    update(
      t: number,
      walking: boolean,
      speaking = false,
      wave = 0,
      gesture = '',
      riding = false,
      running = false,
    ) {
      if (resident) {
        const breath = Math.sin(t * 2.1 + index);
        head.rotation.set(
          0.018 * breath + (speaking ? 0.046 * Math.sin(t * 5) : 0),
          0.045 * Math.sin(t * 1.32),
          0.022 * breath,
        );
        head.position.y = 1.473 + 0.005 * breath;
        features.lids.scale.y = Math.min(1, 0.06 + Math.abs(((t + index) % 4.2) - 2.2) * 13);
        features.mouth.scale.y = speaking ? 0.91 + 0.36 * Math.sin(t * 18) + 0.23 * Math.sin(t * 26) : 0.52;
      }
      if (wink) {
        wink.scale.y = head.scale.y * (gesture === 'wink' ? 0.12 : 1);
      }
      const dt = Math.min(0.14, Math.max(0, t - last));
      last = t;
      momentum += (Number(walking) - momentum) * (1 - Math.exp(-dt * 17));
      if (riding && !bike) {
        bike = createCityBike();
        group.add(bike.root);
      }
      if (bike) {
        bike.root.visible = riding;
        if (riding) {
          cycle += dt * momentum * 6.8;
          bike.turn(cycle);
          bike.root.scale.setScalar(pivot.scale.x);
        }
      }
      if (gesture === 'heart' && !pulse) pulse = heart();
      if (pulse) {
        pulse.visible = gesture === 'heart' && !riding;
        pulse.position.set(0, 1.065, 0.475);
        pulse.scale.setScalar(1 + 0.094 * Math.sin(t * 8));
      }
      const beat = t * (running ? 8.85 : 6.43) + index;
      const swing = Math.sin(beat) * momentum;
      pivot.position.y = riding
        ? 0.104 * pivot.scale.y
        : 0.008 - swing * swing * 0.028 + (running ? 0.062 * momentum * Math.abs(Math.cos(beat)) : 0);
      pivot.rotation.y = riding ? 0.025 * Math.sin(cycle) : swing * (running ? 0.135 : 0.082);
      torso.rotation.set(riding ? 0.137 : running ? momentum * 0.13 : 0, 0, 0);
      if (!riding) {
        if (gesture === 'bow') torso.rotation.x = 0.49 + 0.078 * Math.sin(t * 3.41);
        if (gesture === 'laugh') torso.rotation.x = -0.14 + 0.115 * Math.sin(t * 9.4);
        if (gesture === 'pose') torso.rotation.z = -0.148;
        if (gesture === 'wink') torso.rotation.z = 0.105;
      }
      for (const { hip, knee, arm, elbow, side } of limbs) {
        const stride = side * swing;
        arm.rotation.set(
          -stride * (running ? 0.56 : 0.345) -
            0.044 -
            (speaking && side === -1 ? 0.46 + 0.2 * Math.sin(t * 4) : 0),
          0,
          side * (0.02 + 0.026 * Math.sin(t * 1.95 + index)),
        );
        hip.rotation.set(stride * (running ? 0.64 : 0.351), 0, 0);
        knee.rotation.x = player
          ? (running ? 0.89 : 0.287) * momentum * Math.max(0, side * Math.cos(beat))
          : 0;
        elbow.rotation.set(running ? -1.04 * momentum : -0.097 * momentum, 0, 0);
        if (riding) {
          // Two-link inverse kinematics keep the rider's ankles over the cranks.
          const reach = 0.056 + side * 0.108 * Math.sin(cycle),
            drop = 0.411 - side * 0.108 * Math.cos(cycle);
          const flex = 2 * Math.acos(Math.min(1, Math.hypot(reach, drop) / 0.591));
          hip.rotation.x = -Math.atan2(reach, drop) - flex * 0.5;
          knee.rotation.x = flex;
          arm.rotation.set(-0.618, 0.018 * side, -0.034 * side);
          elbow.rotation.x = -0.99;
          continue;
        }
        if ((wave || gesture === 'wave') && side === -1) {
          const amount = gesture === 'wave' ? 1 : wave;
          arm.rotation.x -= amount * 0.36;
          arm.rotation.z -= amount * (1.91 + 0.19 * Math.sin(t * 6));
          elbow.rotation.z = -amount * (0.84 + 0.39 * Math.sin(t * 8.4));
        }
        if (gesture === 'pose') {
          arm.rotation.set(-0.11, 0, side * (side === 1 ? 2.45 : 1.79));
          elbow.rotation.z = side * (0.16 + 0.18 * Math.sin(t * 4));
          hip.rotation.z = side * 0.19;
        } else if (gesture === 'laugh' || gesture === 'heart') {
          arm.rotation.set(-0.75, -side * 0.36, side * 0.07);
          elbow.rotation.set(-1.39, 0, -side * 0.51);
        } else if (gesture === 'wink' && side === -1) {
          arm.rotation.set(-0.42, 0, -1.01);
          elbow.rotation.set(-0.58, 0, -2.48);
        } else if (gesture === 'like' && side === -1) {
          arm.rotation.set(-1.12, 0, -0.07);
          elbow.rotation.set(-0.91, 0, 0.03);
        } else if (gesture === 'bow') {
          arm.rotation.set(0.27, 0, 0);
          elbow.rotation.set(-0.34, 0, -side * 0.42);
        }
      }
    },
  };
}
