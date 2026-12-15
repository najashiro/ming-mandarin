import * as THREE from "three";
import { createDragonMural, type MuralState } from "./mural";
import { art, painter } from "./world-models";
import { master, vendor, type TeacherMood } from "./world-people";
import { templeLamps } from "./world-lamps";
import { villageNeighbors } from "./world-neighbors";
import { neighborEncounters } from "./encounters";
import type { NeighborId } from "./neighbor-audio";
import type { PetSound } from "./sound";
import { awakeningSequence, FINALE, type FinaleMoment, type FinaleSound } from "./finale";
import { createVillageCat } from "./world-cat";
import { createVillageDog } from "./world-dog";
import { clearVillageSegment, villageBounds as bounds, villageRoute } from "./village-route";
import {
  catLocation,
  dogLocation,
  makeVillageTerrain,
  marketX,
  muralPosition,
  muralX,
  obstacles,
  spawn,
  teacherLocation,
  vendorLocation,
} from "./world-village";

type Zone = "mural" | "market" | null;
export type VillageResident = NeighborId | PetSound;
type VillageEvents = {
  onNear: (zone: Zone) => void;
  onGreeting: (id: VillageResident) => boolean;
  onLeavePet: () => void;
  playFinale: (cue: FinaleSound) => Promise<boolean>;
  onFinaleMoment: (moment: FinaleMoment) => void;
};
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function interaction(x: number, z: number): Zone {
  if (Math.abs(x - muralX) < 3.85 && z > -0.65 && z < 3.25) return "mural";
  if (Math.abs(x - marketX) < 2.9 && z > -0.72 && z < 3.15) return "market";
  return null;
}
function makeSky() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(128, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new THREE.Color("#ecd9b6") },
        zenith: { value: new THREE.Color("#77a9b1") },
        sunset: { value: new THREE.Color("#f3b389") },
        disc: { value: new THREE.Color("#fff0b3") },
      },
      vertexShader: `varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec3 dir;uniform vec3 horizon,zenith,sunset,disc;
    void main(){
      vec3 ray=normalize(dir);
      vec3 c=mix(horizon,zenith,smoothstep(-0.08,0.70,ray.y));
      float angle=distance(ray,normalize(vec3(0.31,0.29,-1.)));
      c=mix(c,sunset,0.54*exp(-angle*3.4));
      c=mix(c,disc,1.0-smoothstep(.044,.048,angle));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
}

export function createVillage(host: HTMLDivElement, events: VillageEvents) {
  const renderer = new THREE.WebGLRenderer({
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#d9d9bc");
  scene.fog = new THREE.FogExp2("#d9d8ba", 0.0145);
  const sky = makeSky();
  sky.renderOrder = -10;
  scene.add(sky);
  const camera = new THREE.PerspectiveCamera(49, 1, 0.12, 180);
  const ambient = new THREE.HemisphereLight(0xf1f7f0, 0xb7bbac, 1.92);
  const sun = new THREE.DirectionalLight(0xffddaa, 1.66);
  sun.position.set(-12, 20, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 1, far: 56 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0011;
  sun.shadow.normalBias = 0.025;
  scene.add(ambient, sun);
  const models = art();
  const terrain = makeVillageTerrain(models);
  // In a narrow alley a roof can sit between the camera and the painter.
  // Cut a soft opening in that obstruction while keeping the surrounding street visible.
  const painterFocus = { value: new THREE.Vector3(spawn.x, 0.95, spawn.z) };
  terrain.city.material = terrain.city.material.clone();
  terrain.city.material.onBeforeCompile = (shader) => {
    shader.uniforms.painterFocus = painterFocus;
    shader.vertexShader =
      "varying vec3 villagePoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvillagePoint = (modelMatrix * vec4(transformed, 1.)).xyz;",
      );
    shader.fragmentShader =
      "varying vec3 villagePoint; uniform vec3 painterFocus;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `
        #include <clipping_planes_fragment>
        if (painterFocus.z < -0.9 && villagePoint.y > 0.12) {
          vec3 sight = painterFocus - cameraPosition;
          float depth = dot(villagePoint - cameraPosition, sight) / dot(sight, sight);
          if (depth > 0.01 && depth < 0.98) {
            float radius = distance(villagePoint, cameraPosition + sight * depth);
            float visibility = smoothstep(0.88, 1.32, radius);
            float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
            if (grain >= visibility) discard;
          }
        }
      `,
      );
  };
  terrain.city.castShadow = true;
  terrain.city.receiveShadow = true;
  scene.add(terrain.city, terrain.mountains);
  renderer.shadowMap.needsUpdate = true;
  const mural = createDragonMural();
  mural.group.position.copy(muralPosition);
  scene.add(mural.group);
  const teacher = master(models);
  teacher.figure.position.copy(teacherLocation);
  teacher.figure.rotation.y = 0.2;
  teacher.figure.scale.setScalar(1.09);
  const merchant = vendor(models);
  merchant.figure.position.copy(vendorLocation);
  merchant.figure.scale.setScalar(1.045);
  merchant.figure.rotation.y = -0.16;
  scene.add(teacher.figure, merchant.figure);
  const artist = painter(models);
  artist.figure.name = "apprentice";
  artist.figure.position.set(spawn.x, 0, spawn.z);
  artist.figure.rotation.y = Math.PI;
  scene.add(artist.figure);
  const bowl = new THREE.Group();
  models.cone(bowl, "#836443", 0, 0.015, 0, 0.174, 0.122, 0.12);
  models.cone(bowl, "#d5b77c", 0, 0.084, 0, 0.178, 0.172, 0.028);
  const vessel = models.bake(bowl);
  const pigment = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial());
  pigment.scale.set(0.153, 0.044, 0.153);
  pigment.position.y = 0.104;
  vessel.add(pigment);
  vessel.position.set(-0.083, -0.33, 0.19);
  vessel.visible = false;
  artist.arms[0].add(vessel);
  const neighbors = villageNeighbors(models, scene);
  const greetOnApproach = neighborEncounters(events.onGreeting);
  let nearbyPet: PetSound | null = null;
  function meetResidents(x: number, z: number, zone: Zone, exploring: boolean, age: number) {
    const previous = nearbyPet;
    const catDistance = Math.hypot(x - catLocation.x, z - catLocation.z);
    const dogDistance = Math.hypot(x - dogLocation.x, z - dogLocation.z);
    nearbyPet = null;
    if (exploring) {
      if (catDistance <= (previous === "cat" ? 1.7 : 1.14)) nearbyPet = "cat";
      else if (dogDistance <= (previous === "dog" ? 1.85 : 1.27)) nearbyPet = "dog";
    }
    if (previous && previous !== nearbyPet) events.onLeavePet();
    const neighbor = exploring && !zone ? neighbors.nearest(x, z) : null;
    greetOnApproach(nearbyPet ?? neighbor, age);
  }
  function clearPath(from: { x: number; z: number }, to: { x: number; z: number }) {
    return clearVillageSegment(from, to, obstacles, neighbors.positions);
  }
  function clearGround(x: number, z: number) {
    const point = { x, z };
    return clearPath(point, point);
  }
  const cat = createVillageCat(models);
  cat.group.position.copy(catLocation);
  cat.group.rotation.y = 0.42;
  const dog = createVillageDog(models);
  dog.group.position.copy(dogLocation);
  dog.group.rotation.y = -1;
  scene.add(cat.group, dog.group);
  const lamps = templeLamps(models, scene, muralPosition);
  models.dispose();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.73),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 st;
    void main(){ st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 st;
    void main(){float r=length(st*2.-1.);gl_FragColor=vec4(.14,.16,.12,.26*(1.-smoothstep(.15,1.,r)));}
    `,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  const catShadow = shadow.clone();
  catShadow.position.copy(catLocation);
  catShadow.position.y += 0.009;
  catShadow.scale.set(0.62, 0.76, 1);
  const dogShadow = shadow.clone();
  dogShadow.position.copy(dogLocation);
  dogShadow.position.y += 0.025;
  dogShadow.rotation.z = dog.group.rotation.y;
  dogShadow.scale.set(0.65, 1.65, 1);
  scene.add(shadow, catShadow, dogShadow);
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const projection = new THREE.Vector3();
  function speakerPoint(speaker: "master" | "vendor" | "dragon") {
    if (speaker === "dragon") mural.headPoint(projection);
    else (speaker === "master" ? teacher.anchor : merchant.anchor).getWorldPosition(projection);
    projection.project(camera);
    if (projection.z < -1 || projection.z > 1 || Math.abs(projection.x) > 1 || Math.abs(projection.y) > 1)
      return null;
    return { x: 0.5 + 0.5 * projection.x, y: 0.5 - 0.5 * projection.y };
  }
  const desired = new THREE.Vector2(), cameraTarget = new THREE.Vector3();
  let route: { x: number; z: number }[] = [];
  let zone: Zone = interaction(spawn.x, spawn.z),
    last = 0,
    age = 0,
    steps = 0,
    frame = 0,
    disposed = false,
    paused = false;
  let cameraBack = 7.3, finaleTime = 0;
  let hatchlingFinale = false;
  let finale: ReturnType<typeof awakeningSequence> | null = null;
  const shotStart = new THREE.Vector3(), shotStartLook = new THREE.Vector3();
  const dragonFocus = new THREE.Vector3(), shotEye = new THREE.Vector3();
  const follow = artist.figure.position.clone();
  function positionCamera() {
    if (finale && motionPreference.matches) {
      // A fixed wide shot lets the dragon take off across the frame.
      const distance = hatchlingFinale
        ? Math.max(7, 5.8 / Math.max(0.42, camera.aspect))
        : Math.max(8.4, 7.15 / Math.max(0.42, camera.aspect));
      cameraTarget.set(muralX + (hatchlingFinale ? 0.65 : 0.9), hatchlingFinale ? 2.05 : 2.65, muralPosition.z + 1.2);
      camera.position.set(cameraTarget.x + (hatchlingFinale ? 0.22 : 1.1), cameraTarget.y + 1.85, cameraTarget.z + distance);
    } else if (finale) {
      mural.focusPoint(dragonFocus);
      const blend = THREE.MathUtils.smoothstep(finaleTime, 0, 1.35);
      const flying = THREE.MathUtils.smoothstep(finaleTime, FINALE.takeoff, FINALE.end);
      // Keep the hatchling's profile and curled tail legible during its bow,
      // then widen the shot as it climbs away from the apprentice.
      const close = hatchlingFinale ? 1 - flying : 0;
      const distance = Math.max(6.9 - 1.7 * close, (6.4 - 1.85 * close) / Math.max(0.42, camera.aspect));
      cameraTarget.copy(dragonFocus);
      cameraTarget.x = THREE.MathUtils.lerp(cameraTarget.x + 0.33 * (1 - flying), muralX, 0.22 * flying);
      cameraTarget.y = Math.max(1.02, cameraTarget.y - 0.3 * flying);
      shotEye.set(cameraTarget.x + 1.1 - 0.88 * close, cameraTarget.y + 1.85 - 0.7 * close, cameraTarget.z + distance + 1.35 * flying);
      camera.position.lerpVectors(shotStart, shotEye, blend);
      cameraTarget.lerp(shotStartLook, 1 - blend);
    } else {
      camera.position.set(follow.x + 0.52, 3.3 + cameraBack * 0.11, follow.z + cameraBack);
      cameraTarget.set(follow.x, 2.5, follow.z - 2.18);
    }
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
  }
  function resize() {
    const width = Math.max(1, host.clientWidth),
      height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    cameraBack = Math.max(7.2, 8.65 / Math.max(0.43, camera.aspect));
    camera.updateProjectionMatrix();
    positionCamera();
    if (paused) renderer.render(scene, camera);
  }
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  canvas.setAttribute("aria-label", "Aldea con un gato junto al mural del dragón y un perro cerca del mercado de pigmentos");
  host.appendChild(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  events.onNear(zone);

  // Raycasting to the front of a building also works when the ground is
  // obscured by its roof. Direct input always takes over from tap-to-walk.
  const ray = new THREE.Raycaster(),
    cursor = new THREE.Vector2(),
    hit = new THREE.Vector3();
  const facade = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.72),
    facadeHit = new THREE.Vector3();
  const press = new THREE.Vector2();
  let streetPointer: number | null = null;
  function walkTo(x: number, z: number) {
    desired.set(0, 0);
    route = villageRoute(artist.figure.position, { x, z }, clearPath);
  }
  function stopWalking() {
    desired.set(0, 0);
    route = [];
  }
  function pointerDown(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    streetPointer = !paused && !finale && e.target === canvas ? e.pointerId : null;
    if (streetPointer !== null) press.set(e.clientX, e.clientY);
  }
  function cancelStreetTap(e: PointerEvent) {
    if (e.pointerId === streetPointer) streetPointer = null;
  }
  function pointerUp(e: PointerEvent) {
    if (e.pointerId !== streetPointer) return;
    streetPointer = null;
    if (paused || finale || e.button !== 0 || !e.isPrimary || Math.hypot(press.x - e.clientX, press.y - e.clientY) > 14) return;
    const rect = canvas.getBoundingClientRect();
    cursor.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    ray.setFromCamera(cursor, camera);
    if (ray.ray.intersectPlane(facade, facadeHit) && facadeHit.y > 0 && facadeHit.y < 4.55) {
      for (const [center, width] of [
        [muralX, 3.5],
        [marketX, 2.45],
      ]) {
        if (Math.abs(facadeHit.x - center) < width) {
          walkTo(center, 1.55);
          return;
        }
      }
    }
    if (
      !ray.ray.intersectPlane(ground, hit) ||
      hit.x < bounds.left ||
      hit.x > bounds.right ||
      hit.z < bounds.back ||
      hit.z > bounds.front ||
      !clearGround(hit.x, hit.z)
    )
      return;
    walkTo(hit.x, hit.z);
  }
  // A release over the street can also belong to a drag that started on the joystick.
  window.addEventListener("pointerdown", pointerDown, true);
  canvas.addEventListener("pointercancel", cancelStreetTap);
  canvas.addEventListener("pointerup", pointerUp);
  function loop(now: number) {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    if (paused || document.hidden) {
      last = now;
      return;
    }
    const delta = last ? Math.min((now - last) / 1000, 0.15) : 0;
    last = now;
    age += delta;
    const pos = artist.figure.position;
    const reducedMotion = motionPreference.matches;
    neighbors.update(age, false, pos.x, pos.z);
    if (route.length && Math.hypot(route[0].x - pos.x, route[0].z - pos.z) < 0.001) route.shift();
    const waypoint = route[0];
    const dx = waypoint ? waypoint.x - pos.x : desired.x;
    const dz = waypoint ? waypoint.z - pos.z : desired.y;
    const len = Math.hypot(dx, dz);
    const fullStep = 4.2 * delta;
    const move = waypoint ? Math.min(len, fullStep) : fullStep * Math.min(1, len);
    let walked = 0;
    if (len > 0.001) {
      const oldX = pos.x,
        oldZ = pos.z;
      const x = THREE.MathUtils.clamp(pos.x + (dx / len) * move, bounds.left, bounds.right);
      const z = THREE.MathUtils.clamp(pos.z + (dz / len) * move, bounds.back, bounds.front);
      if (waypoint && !finale) {
        if (clearPath(pos, { x, z })) {
          pos.x = x;
          pos.z = z;
        } else {
          // A walking resident may have entered the planned path.
          const goal = route[route.length - 1];
          walkTo(goal.x, goal.z);
        }
      } else {
        if (clearGround(x, pos.z)) pos.x = x;
        if (clearGround(pos.x, z)) pos.z = z;
      }
      walked = Math.hypot(pos.x - oldX, pos.z - oldZ);
      if (finale && walked < 0.002 && delta > 0) route = [];
      const turn = Math.atan2(dx, dz) - artist.figure.rotation.y;
      artist.figure.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 14);
    }
    if (walked > 0) steps += walked * 3.45;
    const stride = walked > 0.001 ? Math.sin(steps) : 0;
    artist.legs.forEach((leg, i) => {
      leg.rotation.x = (i === 0 ? stride : -stride) * 0.55;
    });
    artist.arms.forEach((arm, i) => {
      arm.rotation.x = (i === 0 ? -stride : stride) * 0.34;
    });
    pos.y = walked > 0.001 ? Math.abs(stride) * 0.049 : 0;
    shadow.position.set(pos.x, 0.025, pos.z);
    painterFocus.value.set(pos.x, pos.y + 0.95, pos.z);
    const nearby = interaction(pos.x, pos.z);
    if (nearby !== zone) {
      zone = nearby;
      events.onNear(zone);
    }
    const navigating = route.length > 0;
    meetResidents(pos.x, pos.z, zone, !navigating && !finale, age);
    if (!finale) {
      cameraTarget.copy(pos);
      // Share the frame with the person speaking when the artist stops at a station.
      if (zone && !navigating && walked < 0.001) {
        const speakerX = zone === "mural" ? teacherLocation.x : vendorLocation.x;
        cameraTarget.x = THREE.MathUtils.lerp(pos.x, speakerX, 0.34);
      }
      follow.lerp(cameraTarget, reducedMotion ? 1 : 1 - Math.exp(-6 * delta));
    } else {
      finaleTime = finale(delta);
      mural.animate(finaleTime, reducedMotion);
      if (!navigating) {
        mural.headPoint(dragonFocus);
        const turn = Math.atan2(dragonFocus.x - pos.x, dragonFocus.z - pos.z) - artist.figure.rotation.y;
        artist.figure.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, 6 * delta);
      }
    }
    positionCamera();
    teacher.update(age, false);
    merchant.update(age, false, zone === 'market');
    cat.update(age);
    const dogDistance = Math.hypot(pos.x - dogLocation.x, pos.z - dogLocation.z);
    dog.update(age, 1 - THREE.MathUtils.smoothstep(dogDistance, 1.3, 3.3));
    if (!reducedMotion) lamps.animate(age);
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(loop);
  return {
    setPaused(value: boolean) {
      if (paused === value) return;
      paused = value;
      streetPointer = null;
      desired.set(0, 0);
      last = 0;
    },
    setMove(x: number, z: number) {
      if (paused || finale) return;
      desired.set(x, z);
      if (x || z) route = [];
    },
    stopWalking,
    walkTo(zone: Exclude<Zone, null>) {
      if (paused || finale) return;
      walkTo(zone === "market" ? marketX : muralX, spawn.z);
    },
    setMural(state: MuralState) {
      if (state.stage === "hatchling" && state.active >= 5) neighbors.watchFromTemple();
      if (state.awakened && !finale) {
        hatchlingFinale = state.stage === "hatchling";
        shotStart.copy(camera.position);
        shotStartLook.copy(cameraTarget);
        finale = awakeningSequence(events.playFinale, events.onFinaleMoment);
        finaleTime = 0;
        route = [{ x: muralX + (hatchlingFinale ? 1.95 : 2.6), z: hatchlingFinale ? 2.3 : 2.75 }];
        desired.set(0, 0);
      }
      if (!state.awakened) finale = null;
      mural.update(state);
    },
    setCarried(hex: string | null) {
      vessel.visible = hex !== null;
      if (hex) pigment.material.color.set(hex);
    },
    setLives: lamps.setLives,
    setTeacherMood(mood: TeacherMood) {
      teacher.setMood(mood, age);
      teacher.update(age, false);
    },
    speakerPoint,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointerdown", pointerDown, true);
      canvas.removeEventListener("pointercancel", cancelStreetTap);
      canvas.removeEventListener("pointerup", pointerUp);
      scene.remove(mural.group);
      mural.dispose();
      const geometries = new Set<THREE.BufferGeometry>(),
        materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          geometries.add(obj.geometry);
          for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m);
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      sun.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
