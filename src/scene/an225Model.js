import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// v13: the An-225's exterior is a real 3D model instead of the procedural
// sculpt — the FlightGear An-225 by Herbert Wagner (HerbyW), GPLv2, already
// measured for Noryx Studio in v10 and kept in
// ~/workspace/an225-3d-reference/ (see MODELO-3D.md for the credit and the
// licence). The Sketchfab model by KOG_THORNS (CC-BY 4.0) could not be
// downloaded: its API answers 401 without a logged-in account, and no
// credentials are invented for it.
// The GLB's own frame: nose -Z, tail +Z, up +Y, span X, 1 unit = 1 m.
// It is mapped here onto the world frame the procedural aircraft used:
// nose at x = -42, fuselage axis y = 4.0, centreline z = -13.5, 84 m long,
// 88.4 m span, 18.1 m tall, wheels on the ground at y = -2.46.
// The GLB calls the near side "R" and the far side "L" (its left wing is
// +X); the engine codes below are in AN225_ENGINE_Z order — near inboard
// first (the hero engine's station), then near middle, near outer, far
// inboard, far middle, far outer.

export const AN225_MODEL_LENGTH = 84;
export const AN225_MODEL_SPAN = 88.4;
export const AN225_MODEL_HEIGHT = 18.1;
export const AN225_MODEL_GROUND_Y = -2.46;
export const AN225_MODEL_ENGINE_CODES = ['RI', 'RM', 'RO', 'LI', 'LM', 'LO'];
const ENGINE_PREFIX = (code) => `Engine-${code}-`;

function modelUrl() {
  // same pattern as the livery sheets: relative to the page, so the built
  // site works from any folder (Vite base is './')
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL('models/an225-fg-modern.glb', document.baseURI).href;
  }
  return 'models/an225-fg-modern.glb';
}

/** Load the GLB and measure it. Resolves to the handle `analyzeAn225Model` builds. */
export async function loadAn225Model() {
  const gltf = await new GLTFLoader().loadAsync(modelUrl());
  return analyzeAn225Model(gltf);
}

/**
 * v14: reassign the GLB's materials by mesh name. The FlightGear file
 * shares one white+atlas material (ac3dmat1-tex) across ~everything, so
 * the wing reads pinkish-grey from below (the atlas's wing region is a
 * salmon-tinted white), the tyres/hubs/struts are all the same dark
 * grey, and the windows are nearly black. Cloning per category (never
 * mutating the shared material) gives: clean sky-reflecting white on
 * the wing/tailplanes/nacelles, readable tyres with metal hubs and
 * chrome struts, and glass windows the flight deck shows through.
 * The fuselage/door/fin-outer keep their atlas map (the livery lives
 * there) with a lower roughness and a stronger environment response.
 */
export function polishAn225ModelMaterials(scene) {
  const cache = new Map();
  const std = (key, opts) => {
    if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial(opts));
    return cache.get(key);
  };
  const phys = (key, opts) => {
    if (!cache.has(key)) cache.set(key, new THREE.MeshPhysicalMaterial(opts));
    return cache.get(key);
  };
  const cleanWhite = () => std('white', { color: '#e9ebec', roughness: 0.38, metalness: 0.05, envMapIntensity: 1.25 });
  const cowlWhite = () => std('cowl', { color: '#eceeeb', roughness: 0.35, metalness: 0.05, envMapIntensity: 1.1 });
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.name;
    const base = o.material;
    const keepTex = (key, roughness, envMapIntensity) => {
      // clone the atlas material: same map, better light response
      if (!cache.has(key)) {
        const m = base.clone();
        m.roughness = roughness;
        m.envMapIntensity = envMapIntensity;
        cache.set(key, m);
      }
      return cache.get(key);
    };
    if (n === 'Fuselage-Windows') {
      // real glass: the dark flight deck shows through instead of a black slab
      o.material = phys('glass', {
        color: '#a8c4d8', roughness: 0.06, metalness: 0, transparent: true,
        opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2.0,
      });
    } else if (/-Tyre$/.test(n)) {
      o.material = std('tyre', { color: '#232527', roughness: 0.92, metalness: 0, envMapIntensity: 0.4 });
    } else if (/-Hub$/.test(n)) {
      o.material = std('hub', { color: '#d3d6da', roughness: 0.28, metalness: 0.9, envMapIntensity: 1.2 });
    } else if (/-Strut$/.test(n)) {
      o.material = std('strut', { color: '#e8ebee', roughness: 0.16, metalness: 1.0, envMapIntensity: 1.4 });
    } else if (/-(CDoor|LDoor|UDoor|IS-Door|OS-Door)$/.test(n)) {
      o.material = std('geardoor', { color: '#eceeeb', roughness: 0.4, metalness: 0.05, envMapIntensity: 1.0 });
    } else if (/WheelWell$/.test(n)) {
      o.material = std('well', { color: '#33363b', roughness: 0.9, metalness: 0, envMapIntensity: 0.4 });
    } else if (/^Engine-[A-Z]{2}-(Casing|Bypass-C)/.test(n)) {
      // v15: the nacelle body KEEPS its atlas map — the model's own
      // blue/yellow chevron lives there. v14 stripped it to plain white,
      // so the five model nacelles lost their chevron while the hero wore
      // a procedural one: the six engines could never look the same.
      // (key 'cowlAtlas', not 'cowl': that key is the plain-white
      // cowlWhite() material — sharing it would hand the casings the
      // plain material or the nozzles the atlas, whichever traversed first)
      o.material = keepTex('cowlAtlas', 0.38, 1.1);
    } else if (/^Engine-[A-Z]{2}-(Jetpipe|Jetpipe-C|Mount)/.test(n)) {
      o.material = cowlWhite();
    } else if (/^Engine-[A-Z]{2}-Fan$/.test(n)) {
      o.material = keepTex('fan', 0.5, 0.8);
    } else if (/^Engine-[A-Z]{2}-(Intake-Liner|Bypass-Liner|Jetpipe-Liner)/.test(n)) {
      o.material = keepTex('liner', 0.6, 0.5);
    } else if (/^[LR]-TailFin-OS$/.test(n)) {
      // outer fin: keep the atlas (the Antonov globe lives there)
      o.material = keepTex('finos', 0.4, 1.1);
    } else if (/^[LR]-TailFin-IS$/.test(n)) {
      o.material = cleanWhite();
    } else if (/^[LR]-(Wing|TailPlane|Elevator|Aileron|Flap|Flap-Cover|Wing-Slat)/.test(n)
      || /^[LR]W-(Spoilers|Flap-Br)/.test(n)
      || /^[LR][LU]-Rudder-/.test(n)
      || /^[LR]-TailFin-C$/.test(n)) {
      // wing, tailplane and control surfaces: clean white, no atlas map —
      // the atlas's wing region is a pinkish-grey wash that kills the volume
      o.material = cleanWhite();
    } else if (/^(Fuselage|FrontCargoDoor|DoorLeft|UC-Blister)$/.test(n)) {
      o.material = keepTex('fuselage', 0.42, 1.1);
    } else {
      o.material = keepTex('default', 0.42, 1.1);
    }
  });
}

/**
 * v14: the exact surface point + outward normal on a model mesh at a
 * given (x, y) on one side — a raycast from outside the airframe toward
 * the centreline, so decal patches sit on the real skin, not on the
 * procedural profile (the GLB's nose is blunter than FUSE). Call after
 * the model's matrixWorld is up to date; returns null if the ray misses.
 */
export function surfacePoint(mesh, x, y, side, centreZ = -13.5, offset = 12) {
  const origin = new THREE.Vector3(x, y, centreZ + side * offset);
  const dir = new THREE.Vector3(0, 0, -side);
  const ray = new THREE.Raycaster(origin, dir);
  const hits = ray.intersectObject(mesh, false);
  if (!hits.length) return null;
  const h = hits[0];
  return {
    point: h.point.clone(),
    normal: h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize(),
  };
}


function collectMeshes(scene) {
  const byName = new Map();
  scene.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      byName.set(o.name, o);
    }
  });
  return byName;
}

function boxOf(mesh) {
  return mesh.geometry.boundingBox;
}

function centreOf(mesh) {
  const b = boxOf(mesh);
  return [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2];
}

/**
 * Measure the loaded GLB and build the handle the scene uses:
 * `root` (the model, rotated and scaled to the real envelope in the Noryx
 * frame), the six engine stations in AN225_ENGINE_Z order, the visor hinge,
 * the flap/slat/spoiler pivots, the gear meshes and the meshes to hide at
 * the hero engine's station (the lesson engine hangs there instead).
 */
export function analyzeAn225Model(gltf) {
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const byName = collectMeshes(scene);
  const mesh = (name) => {
    const m = byName.get(name);
    if (!m) throw new Error(`An-225 model: missing mesh ${name}`);
    return m;
  };

  // whole-model envelope, in GLB coordinates
  const mn = [Infinity, Infinity, Infinity];
  const mx = [-Infinity, -Infinity, -Infinity];
  for (const m of byName.values()) {
    const b = boxOf(m);
    for (let k = 0; k < 3; k++) {
      mn[k] = Math.min(mn[k], b.min[['x', 'y', 'z'][k]]);
      mx[k] = Math.max(mx[k], b.max[['x', 'y', 'z'][k]]);
    }
  }
  // rotY(+90°): (x, y, z) -> (z, y, -x) — nose -Z lands on -X, left wing
  // -X lands on +Z (the near side). Then a per-axis scale lands the
  // envelope on the real 84 × 88.4 × 18.1 m.
  const rMin = [mn[2], mn[1], -mx[0]];
  const rMax = [mx[2], mx[1], -mn[0]];
  const scale = [
    AN225_MODEL_LENGTH / (rMax[0] - rMin[0]),
    AN225_MODEL_HEIGHT / (rMax[1] - rMin[1]),
    AN225_MODEL_SPAN / (rMax[2] - rMin[2]),
  ];
  const pos = [
    -AN225_MODEL_LENGTH / 2 - rMin[0] * scale[0],
    AN225_MODEL_GROUND_Y - rMin[1] * scale[1],
    -13.5 - ((rMin[2] + rMax[2]) / 2) * scale[2],
  ];
  // GLB point -> Noryx point (the wrapper's transform, written out)
  const toNoryx = ([x, y, z]) => [z * scale[0] + pos[0], y * scale[1] + pos[1], -x * scale[2] + pos[2]];

  const root = new THREE.Group();
  root.name = 'an225-model';
  root.position.set(...pos);
  root.scale.set(...scale);
  scene.rotation.y = Math.PI / 2;
  root.add(scene);

  // ── the six D-18T stations ──
  const stations = AN225_MODEL_ENGINE_CODES.map((code) => {
    const prefix = ENGINE_PREFIX(code);
    const parts = [...byName.values()].filter((m) => m.name.startsWith(prefix));
    const solid = parts.filter((m) => !m.name.includes('Mount'));
    const fan = mesh(`${prefix}Fan`);
    const fanC = centreOf(fan);
    const frontZ = Math.min(...solid.map((m) => boxOf(m).min.z));
    const exhaustZ = Math.max(
      ...parts.filter((m) => m.name.includes('Jetpipe')).map((m) => boxOf(m).max.z)
    );
    const casing = mesh(`${prefix}Casing`);
    const radius = (boxOf(casing).max.x - boxOf(casing).min.x) / 2;
    const fanN = toNoryx(fanC);
    return {
      code,
      // the shell's airflow sits at the intake front, on the engine axis
      x: frontZ * scale[0] + pos[0],
      z: -fanC[0] * scale[2] + pos[2],
      fan: { x: fanN[0], y: fanN[1], z: fanN[2] },
      exhaustX: exhaustZ * scale[0] + pos[0],
      radius,
      parts,
    };
  });

  // ── the nose visor (FrontCargoDoor): hinged at its top rear edge ──
  const doorMesh = mesh('FrontCargoDoor');
  const doorBox = boxOf(doorMesh);
  const doorHinge = {
    x: doorBox.max.z * scale[0] + pos[0],
    y: doorBox.max.y * scale[1] + pos[1],
    z: -13.5,
  };

  // ── flaps, slats, spoilers: hinge = leading edge, top of the panel ──
  const hingeFrom = (m) => {
    const b = boxOf(m);
    return {
      x: b.min.z * scale[0] + pos[0],
      y: b.max.y * scale[1] + pos[1],
      z: -((b.min.x + b.max.x) / 2) * scale[2] + pos[2],
    };
  };
  const centreNoryx = (m) => toNoryx(centreOf(m));
  const flaps = [];
  for (const side of ['L', 'R']) {
    for (let i = 1; i <= 4; i++) {
      const m = mesh(`${side}-Flap-${i}`);
      flaps.push({ mesh: m, hinge: hingeFrom(m) });
    }
  }
  const slats = ['L-Wing-Slat', 'R-Wing-Slat'].map((name) => {
    const m = mesh(name);
    return { mesh: m, centre: centreNoryx(m) };
  });
  const spoilers = ['LW-Spoilers-Inner', 'LW-Spoilers-Outer', 'RW-Spoilers-Inner', 'RW-Spoilers-Outer']
    .map((name) => {
      const m = mesh(name);
      return { mesh: m, hinge: hingeFrom(m) };
    });

  // ── landing gear: every tyre, hub, strut, door and wheel well ──
  const gearMeshes = [...byName.values()].filter((m) => /^(L|R)-(MG|NG)-/.test(m.name) || m.name.endsWith('WheelWell'));
  // the hero engine's station: hide the model's own inboard nacelle there
  // (fan, casing, jetpipe, liners) but KEEP its pylon — the lesson engine
  // hangs from it.
  const heroHide = stations[0].parts.filter((m) => !m.name.includes('Mount'));

  // v14: materials by mesh name (clean wing, readable gear, glass
  // windows) — after measuring, so the polish cannot move a station.
  polishAn225ModelMaterials(scene);

  return {
    gltf,
    scene,
    root,
    scale: [...scale],
    position: [...pos],
    envelope: {
      min: [rMin[0] * scale[0] + pos[0], rMin[1] * scale[1] + pos[1], rMin[2] * scale[2] + pos[2]],
      max: [rMax[0] * scale[0] + pos[0], rMax[1] * scale[1] + pos[1], rMax[2] * scale[2] + pos[2]],
      size: [AN225_MODEL_LENGTH, AN225_MODEL_HEIGHT, AN225_MODEL_SPAN],
    },
    stations,
    // v14: the hero station carries the fan-axis HEIGHT too (3.21 m).
    // v13 only carried x/z, so the lesson engine hung at y=0 — a full
    // nacelle diameter below the model's other five, detached from its
    // pylon — and its wake hung under the wing with it.
    heroStation: { x: stations[0].x, y: stations[0].fan.y, z: stations[0].z },
    door: { mesh: doorMesh, hinge: doorHinge },
    flaps,
    slats,
    spoilers,
    gearMeshes,
    heroHide,
    toNoryx,
  };
}
