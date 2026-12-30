import * as THREE from 'three';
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

function face(a: Studio, isSeller: boolean, variant: number, animated = isSeller) {
  const pivot = new THREE.Group(), sculpt = new THREE.Group(), eyes = new THREE.Group();
  const dark = variant === 3 ? '#645363' : hair;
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
  if (isSeller || variant === 2) {
    a.cut(sculpt, dark, [.05, .337, -.10], [.163, .136, .147]);
    a.oval(sculpt, isSeller ? jade : '#c43845', .05, .269, -.09, .14, .027, .124);
    a.bar(sculpt, '#9a5132', [-.111, .281, -.10], [.219, .371, -.092], .011);
    a.cut(sculpt, gold, [.229, .375, -.092], [.031, .031, .031]);
  }
  if (!isSeller && variant === 0) {
    a.cut(sculpt, '#993b2c', [0, .217, -.01], [.328, .179, .287]);
    a.cone(sculpt, '#bf4a34', 0, .185, 0, .304, .308, .051).scale.z = .84;
    a.oval(sculpt, '#c74e35', 0, .157, .20, .215, .018, .157);
  }
  for (const side of sides) {
    a.oval(sculpt, skin, side * .262, -.044, -.003, .043, .062, .041);
    a.cut(sculpt, dark, [side * .255, .035, .075], [.04, .105, .064]);
    if (isSeller) a.cut(sculpt, gold, [side * .282, -.094, .018], [.021, .027, .021]);
    a.oval(sculpt, '#fb8568', side * .169, -.078, .166, .049, .03, .009).rotation.y = side * .66;
    a.oval(eyes, '#341f24', side * .111, 0, .203, .025, .047, .013).rotation.y = side * .31;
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
  return { pivot, lids, mouth };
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

export function createWalker(index: number, resident = false, jersey?: string, costume='') {
  const a = atelier(), group = new THREE.Group(), pivot = child(group), body = new THREE.Group();
  const variant = index % 4;
  const fabric = jersey ?? ({ 4: '#C64736', 5: '#397EB9', 6: '#dc627b', 7: '#995a32', 10: '#8270ba' } as Record<number, string>)[index] ??
    ['#465f94', '#eb9053', '#f6c76b', '#458883'][variant];
  const trousers = (costume==='panda' ? '#292934' : costume==='jade' || costume==='night' ? '#202944' : costume==='blossom' ? '#833965' : '') || ['#49364a', '#583636', '#4a566d', '#373d55'][variant];
  const features = face(a, false, variant, resident);
  const head = features.pivot;
  head.position.set(0, 1.473, .019);
  head.scale.setScalar(.921);
  head.rotation.y = Math.sin(index * 4) * .14;
  if (jersey && (variant===0 || variant===2)) {
    for(const s of sides) a.cut(head, '#35202f', [s*.211, .009, -.097], [.098,.18,.12]);
    if (variant===2) a.cut(head,'#342030',[0,-.07,-.208],[.226,.265,.113]);
    else for(const s of sides) a.cut(head,'#452835',[s*.26,-.115,-.083],[.08,.162,.086]);
  }
  if ((resident && (index === 5 || index === 7)) || (jersey && variant === 3)) {
    // Round glasses and a narrow brass bridge.
    const frames = new THREE.Group();
    for (const side of sides) {
      for (let i = 0; i < 12; i++) {
        const rim = (n: number): Point => {
          const phi = (n * Math.PI) / 6;
          return [side * .112 + Math.sin(phi) * .081, Math.cos(phi) * .073, .225 - side * Math.sin(phi) * .028];
        };
        a.bar(frames, '#392930', rim(i), rim(i + 1), .007);
      }
    }
    a.bar(frames, '#805135', [-.034, .01, .251], [.034, .01, .251], .008);
    head.add(a.bake(frames));
  }
  if (resident) pivot.add(head);
  else body.add(head);
  a.cone(body, skin, 0, 1.227, 0, .094, .10, .182);
  a.cone(body, fabric, 0, .945, 0, .242, .205, .491, 8).scale.z = .697;
  a.oval(body, fabric, 0, 1.164, 0, .229, .064, .144);
  a.cone(body, trousers, 0, .683, 0, .19, .204, .119, 8).scale.z = .67;
  if(costume==='panda'){
    for(const s of sides) {
      a.cut(body,'#202330',[s*.125,.985,.183],[.055,.07,.036]);
      a.cut(body,'#fffde4',[s*.111,1.001,.215],[.012,.014,.011]);
      a.cut(head,'#232530',[s*.202,.215,-.018],[.089,.09,.079]);
    }
    a.cut(body,'#202330',[0,.903,.19],[.046,.029,.026]);
    a.cut(body,'#212335',[0,.95,-.182],[.196,.224,.088]);
    a.cut(body,'#fcfaeb',[0,.944,-.249],[.151,.137,.037]);
    for(const s of sides) {
      a.cut(body,'#161725',[s*.088,1.059,-.252],[.046,.05,.036]);
      a.cut(body,'#161725',[s*.058,.966,-.29],[.025,.032,.015]);
    }
    a.cut(body,'#161725',[0,.92,-.29],[.016,.011,.012]);
  } else if(costume){
    const trim=costume==='jade'||costume==='night'?'#f7c464':'#ffedd3';
    a.cone(body,trim,0,1.178,0,.139,.119,.055,8);
    a.cone(body,trim,0,.744,0,.207,.217,.043,8).scale.z=.735;
    for(const s of sides) a.bar(body,trim,[s*.138,1.12,-.115],[s*.016,.91,-.182],.018);
    for(let i=0;i<3;i++)a.bar(body,trim,[-.053,.91+i*.081,.168],[.053,.91+i*.081,.168],.009);
  } else if (variant === 0 || variant === 2) {
    const backpack = '#9c4b2a';
    a.box(body, backpack, 0, .96, -.17, .351, .37, .16);
    a.box(body, '#bf6839', 0, 1.055, -.231, .362, .151, .059);
    a.box(body, '#ffcc71', 0, 1.008, -.264, .054, .036, .01);
    for (const s of sides) {
      a.box(body, backpack, s * .138, 1.139, 0, .044, .128, .242);
      a.box(body, backpack, s * .138, 1.049, .119, .044, .249, .023).rotation.x = .011;
    }
  } else if (variant === 1) {
    a.box(body, '#854132', -.025, .981, .148, .044, .563, .026).rotation.z = -.648;
    a.box(body, '#7a3828', -.139, .75, .159, .232, .202, .132);
    a.box(body, '#c46135', -.139, .807, .182, .241, .096, .114);
    a.box(body, gold, -.139, .779, .243, .036, .04, .019);
  } else {
    a.cone(body, '#19485a', 0, 1.203, 0, .117, .136, .074).scale.z = .84;
    a.box(body, '#19485a', 0, .953, .153, .02, .465, .016);
    for (let i = 0; i < 3; i++) {
      const y = .896 + .106 * i;
      a.bar(body, '#ffb64f', [-.048, y, .157], [.048, y, .157], .007);
      a.cut(body, '#f6d395', [.021, y, .159], [.014, .015, .015], true);
    }
  }
  pivot.add(a.bake(body));
  const limbs = sides.map(side => {
    const hip = child(pivot, side * .107, .685, 0), leg = new THREE.Group();
    a.cone(leg, trousers, 0, -.27, 0, .102, .079, .563, 8);
    a.cut(leg, '#493843', [0, -.602, .048], [.099, .079, .158]);
    a.box(leg, '#f3d7ac', 0, -.661, .051, .16, .034, .211);
    hip.add(a.bake(leg));
    const arm = child(pivot, side * .216, 1.147, 0), parts = new THREE.Group();
    a.cut(parts, fabric, [0, -.014, 0], [.087, .087, .092]);
    a.bar(parts, fabric, [0, 0, 0], [side * .079, -.318, .005], .087, .071);
    a.bar(parts, skin, [side * .079, -.32, .005], [side * .089, -.474, .05], .055, .044);
    a.cut(parts, skin, [side * .09, -.486, .046], [.062, .079, .054]);
    arm.add(a.bake(parts));
    return { hip, arm, side };
  });
  const footprint = shadow(group, .047, .01, .35, .242, .246);
  pivot.scale.setScalar([.975, .94, .925, 1.013][variant]);
  a.dispose();
  return {
    group,
    // The baked Lambert material belongs to the whole street. Only the shadow
    // material and baked geometry are specific to a departing player.
    dispose() {
      group.removeFromParent();
      group.traverse((part) => {
        if (part instanceof THREE.Mesh) part.geometry.dispose();
      });
      footprint.material.dispose();
    },
    update(t: number, walking: boolean, speaking = false, wave = 0) {
      if (resident) {
        const breath = Math.sin(t * 2.1 + index);
        head.rotation.set(.018 * breath + (speaking ? .046 * Math.sin(t * 5) : 0), .045 * Math.sin(t * 1.32), .022 * breath);
        head.position.y = 1.473 + .005 * breath;
        features.lids.scale.y = Math.min(1, .06 + Math.abs(((t + index) % 4.2) - 2.2) * 13);
        features.mouth.scale.y = speaking ? .91 + .36 * Math.sin(t * 18) + .23 * Math.sin(t * 26) : .52;
      }
      const swing = walking ? Math.sin(t * 6.43 + index) : 0;
      pivot.position.y = .008 - swing * swing * .028;
      pivot.rotation.y = swing * .082;
      for (const { hip, arm, side } of limbs) {
        hip.rotation.x = swing * side * .351;
        arm.rotation.x = -swing * side * .345 - .044 - (speaking && side === -1 ? .46 + .2 * Math.sin(t * 4) : 0);
        arm.rotation.z = side * (.02 + .026 * Math.sin(t * 1.95 + index));
        if (wave && side === -1) {
          arm.rotation.x -= wave * .36;
          arm.rotation.z -= wave * (2.17 + .32 * Math.sin(t * 8.4));
        }
      }
    },
  };
}
