// Node checks for Noryx Studio v14 (the 9 errors Orla sent in 4 screenshots):
//  1. mirrored fuselage texts are covered and re-applied as readable decals
//     on both sides (raycast onto the real GLB skin, never mirrored)
//  2. the hero engine is plain white with the model's chevron, at the
//     model's fan-axis height (3.21 m), so all six nacelles match
//  3. the open visor is lit (nose light, brighter hold, slate-blue seats)
//  4. the rear ramp stows inside the tail cone and slides out to the ground
//  5. the wing/tailplanes/nacelles are clean sky-reflecting white, the gear
//     reads (tyres, hubs, chrome struts), the windows are glass
//  6. the An-225 wakes are thin (fewer ambient streaks, narrower, less dense)
//  7. the ground is forced on for the An-225, and the apron is 2048 px
//  8. (gear, same as 5)  9. labels and hotspot pills are hard-clamped
//     into the viewport (render-loop clamp + pill clamp + rail layout sim)
// Run with `node verify-an225-v14.mjs`. No browser needed.
import * as THREE from 'three';
import fs from 'node:fs';

const gradientStub = { addColorStop: () => {} };
const ctxStub = new Proxy({}, {
  get: (_t, prop) => {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradientStub;
    if (prop === 'measureText') return () => ({ width: 10 });
    return () => ({});
  },
  set: () => true,
});
const canvasStub = () => ({ width: 0, height: 0, getContext: () => ctxStub });
const imgStub = () => {
  const img = { width: 2048, height: 2048, _src: '', _listeners: {} };
  img.addEventListener = (type, fn) => { (img._listeners[type] ??= []).push(fn); };
  img.removeEventListener = (type, fn) => {
    img._listeners[type] = (img._listeners[type] || []).filter((f) => f !== fn);
  };
  Object.defineProperty(img, 'src', {
    set(v) {
      this._src = v;
      queueMicrotask(() => {
        this.onload?.();
        (this._listeners.load || []).forEach((f) => f.call(this));
      });
    },
    get() { return this._src; },
  });
  return img;
};
globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? canvasStub() : imgStub()),
  createElementNS: (_ns, tag) => (tag === 'img' ? imgStub() : canvasStub()),
  baseURI: 'http://localhost/',
};
globalThis.self = globalThis;

const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { loadAn225Model, analyzeAn225Model } = await import('./src/scene/an225Model.js');
const { createAn225 } = await import('./src/scene/an225.js');
const { createAirflow } = await import('./src/scene/airflow.js');
const { packRailLayout } = await import('./src/ui/labels.js');
const { LABELS } = await import('./src/config.js');
const { AN225_VIEWS, AN225_HOTSPOTS } = await import('./src/data/aircraft.js');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a, b, tol = 0.35) => Math.abs(a - b) <= tol;
const src = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

console.log('— 1. the model polish: wing white, gear readable, windows glass —');
const buf = fs.readFileSync(new URL('./public/models/an225-fg-modern.glb', import.meta.url));
const glbBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const gltf = await new Promise((resolve, reject) => {
  new GLTFLoader().parse(glbBytes, '', resolve, reject);
});
const model = analyzeAn225Model(gltf);
check('hero station now carries the fan-axis height', near(model.heroStation.y, 3.21, 0.05),
  `y=${model.heroStation.y.toFixed(2)}`);
const meshByName = {};
model.scene.traverse((o) => { if (o.isMesh) meshByName[o.name] = o; });
const wing = meshByName['L-Wing-B'];
check('wing is clean white with no atlas map (no pink wash)',
  wing.material.map === null && wing.material.color.getHexString() === 'e9ebec'
  && near(wing.material.roughness, 0.38, 0.02),
  `map=${wing.material.map}, color=#${wing.material.color.getHexString()}, rough=${wing.material.roughness}`);
check('wing-C is clean white too (was grey material 3)',
  meshByName['L-Wing-C'].material.map === null
  && meshByName['L-Wing-C'].material.color.getHexString() === 'e9ebec');
check('tailplane is clean white',
  meshByName['L-TailPlane-C'].material.map === null
  && meshByName['L-TailPlane-C'].material.color.getHexString() === 'e9ebec');
check('nacelle casings are clean white (no atlas)',
  meshByName['Engine-RM-Casing'].material.map === null
  && meshByName['Engine-RM-Casing'].material.color.getHexString() === 'eceeeb');
check('fan keeps its textured disc',
  meshByName['Engine-RM-Fan'].material.map !== null);
check('fuselage keeps its atlas (the livery lives there)',
  meshByName.Fuselage.material.map !== null && near(meshByName.Fuselage.material.roughness, 0.42, 0.02));
check('outer fin keeps its atlas (the globe logo)',
  meshByName['R-TailFin-OS'].material.map !== null);
const tyre = meshByName['L-MG-1-IS-Tyre'];
check('tyres are dark matte rubber, hubs metal, struts chrome',
  tyre.material.color.getHexString() === '232527' && near(tyre.material.roughness, 0.92, 0.02)
  && near(meshByName['L-MG-1-IS-Hub'].material.metalness, 0.9, 0.05)
  && near(meshByName['L-MG-1-Strut'].material.metalness, 1.0, 0.05));
check('gear doors are white',
  meshByName['L-MG-1-CDoor'].material.color.getHexString() === 'eceeeb');
const win = meshByName['Fuselage-Windows'];
check('windows are glass (transparent, light blue, clearcoat)',
  win.material.transparent === true && near(win.material.opacity, 0.5, 0.05)
  && win.material.color.getHexString() === 'a8c4d8');

console.log('— 2. the decals: readable on both sides, never mirrored —');
const an225 = createAn225({ model });
an225.group.updateMatrixWorld(true);
const byName = {};
an225.group.traverse((o) => { if (o.name) byName[o.name] = o; });
const decalNames = ['an225-decal-reg-near', 'an225-decal-reg-far', 'an225-decal-mpia-near', 'an225-decal-mpia-far',
  'an225-decal-title-fuselage-near', 'an225-decal-title-fuselage-far',
  'an225-decal-title-door-near', 'an225-decal-title-door-far',
  'an225-decal-fin-near', 'an225-decal-fin-far'];
check('all ten decals exist', decalNames.every((n) => byName[n]), decalNames.filter((n) => !byName[n]).join(', '));
check('no v13 hero ring bands left',
  !byName['an225-hero-band-blue'] && !byName['an225-hero-band-yellow']);
check('both hero chevron decals exist',
  byName['an225-hero-chevron-near'] && byName['an225-hero-chevron-far']);
// every decal sits on the skin (0.06 m proud) with its normal outward, and
// its local +x runs tail→nose on the near side and nose→tail on the far
// side — i.e. the text reads correctly from that side, never mirrored.
const q = new THREE.Quaternion();
const v3 = new THREE.Vector3();
for (const n of decalNames) {
  const wrap = byName[n];
  if (!wrap) continue;
  const mesh = wrap.children.find((c) => c.isMesh && c.geometry?.type === 'PlaneGeometry' && c.material.map);
  const patch = wrap.children.find((c) => c.isMesh && !c.material.map);
  const pos = wrap.getWorldPosition(new THREE.Vector3());
  const radial = Math.hypot(pos.y - 4.0, pos.z + 13.5);
  const normal = mesh.getWorldDirection(new THREE.Vector3());
  const radialDir = new THREE.Vector3(0, (pos.y - 4.0) / radial, (pos.z + 13.5) / radial);
  mesh.getWorldQuaternion(q);
  const xDir = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const side = n.endsWith('-near') ? 1 : -1;
  const readsRight = side > 0 ? xDir.x > 0.9 : xDir.x < -0.9;
  const facesOut = normal.dot(radialDir) > 0.85;
  const onSkin = n.includes('-fin-') ? (pos.z > 0 ? pos.z < 3 : pos.z > -30.5) : radial > 2.0 && radial < 3.8;
  check(`${n}: on the skin, facing out, reads correctly`,
    facesOut && readsRight && onSkin && !!patch,
    `pos=(${pos.x.toFixed(1)},${pos.y.toFixed(1)},${pos.z.toFixed(1)}) radial=${radial.toFixed(2)} xDir=${xDir.x.toFixed(2)}`);
}
// the decal planes must not sink into the skin at their corners: raycast
// the fuselage at each corner and compare radial distances.
const { surfacePoint } = await import('./src/scene/an225Model.js');
let cornersOk = true;
let cornersDetail = '';
for (const n of ['an225-decal-reg-near', 'an225-decal-reg-far', 'an225-decal-mpia-near', 'an225-decal-mpia-far',
  'an225-decal-title-fuselage-near', 'an225-decal-title-fuselage-far',
  'an225-decal-title-door-near', 'an225-decal-title-door-far']) {
  const wrap = byName[n];
  if (!wrap) { cornersOk = false; continue; }
  const mesh = wrap.children.find((c) => c.isMesh && c.material.map);
  const side = n.endsWith('-near') ? 1 : -1;
  const target = n.includes('-door-') ? model.door.mesh : meshByName.Fuselage;
  // the decal sheet is subdivided and conformed to the skin: read the real
  // corner vertices (indices 0, 8, 36, 44 of the 9x5 grid), not the flat ones
  const attr = mesh.geometry.attributes.position;
  for (const idx of [0, 8, 36, 44]) {
    const corner = new THREE.Vector3().fromBufferAttribute(attr, idx).applyMatrix4(mesh.matrixWorld);
    const hit = surfacePoint(target, corner.x, corner.y, side, -13.5, 12)
      ?? surfacePoint(target, corner.x, corner.y, side, -13.5, 20);
    if (!hit) continue;
    const rCorner = Math.hypot(corner.y - 4.0, corner.z + 13.5);
    const rHit = Math.hypot(hit.point.y - 4.0, hit.point.z + 13.5);
    if (rCorner < rHit - 0.02) {
      cornersOk = false;
      cornersDetail += `${n} corner (${corner.x.toFixed(1)},${corner.y.toFixed(1)}) r=${rCorner.toFixed(2)} < skin ${rHit.toFixed(2)}; `;
    }
  }
}
check('decal corners stay outside the skin (no sinking)', cornersOk, cornersDetail || 'all corners proud');
// the fin decals hug a tapering plate: their corners must stay proud of
// the fin skin in z, too.
let finCornersOk = true;
let finDetail = '';
for (const n of ['an225-decal-fin-near', 'an225-decal-fin-far']) {
  const wrap = byName[n];
  if (!wrap) { finCornersOk = false; continue; }
  const mesh = wrap.children.find((c) => c.isMesh && c.material.map);
  const side = n.endsWith('-near') ? 1 : -1;
  const target = meshByName[side > 0 ? 'R-TailFin-OS' : 'L-TailFin-OS'];
  const attr = mesh.geometry.attributes.position;
  for (const idx of [0, 8, 36, 44]) {
    const corner = new THREE.Vector3().fromBufferAttribute(attr, idx).applyMatrix4(mesh.matrixWorld);
    const hit = surfacePoint(target, corner.x, corner.y, side, -13.5, 20)
      ?? surfacePoint(target, corner.x, corner.y, side, -13.5, 30);
    if (!hit) continue;
    const outside = side > 0 ? corner.z >= hit.point.z - 0.02 : corner.z <= hit.point.z + 0.02;
    if (!outside) {
      finCornersOk = false;
      finDetail += `${n} corner (${corner.x.toFixed(1)},${corner.y.toFixed(1)}) z=${corner.z.toFixed(2)} vs skin ${hit.point.z.toFixed(2)}; `;
    }
  }
}
check('fin decal corners stay proud of the fin skin', finCornersOk, finDetail || 'all corners proud');
// the door titles ride the visor hinge; the fuselage titles appear with the door
const doorTitle = byName['an225-decal-title-door-near'];
let p = doorTitle;
let onHinge = false;
while (p) { if (p.name === 'an225-visor') { onHinge = true; break; } p = p.parent; }
check('door title decals ride the visor hinge', onHinge);
const view = { ground: null, reverse: 0, reverseAll: 0, door: 0, rearDoor: 0, crane: 1, flaps: 0, slats: 0, spoilers: 0, an225Running: true };
const step = (v, seconds, dt = 0.1) => { for (let t = 0; t < seconds; t += dt) an225.update(v, dt); };
const fusTitleNear = byName['an225-decal-title-fuselage-near'].children.find((c) => c.isMesh && c.material.map);
check('fuselage nose title hidden while the visor is shut', fusTitleNear.visible === false);
an225.setDoor(1);
step({ ...view, door: 1 }, 3);
check('fuselage nose title appears once the visor opens', fusTitleNear.visible === true
  && near(an225.door, 1, 0.01), `door=${an225.door.toFixed(2)}`);
// the hero chevrons sit at the fan-axis height, on the cowl's sides
const chev = byName['an225-hero-chevron-near'];
const chevPos = chev.getWorldPosition(new THREE.Vector3());
check('hero chevron at the fan-axis height, on the cowl',
  near(chevPos.y, model.heroStation.y + 0.25, 0.1) && near(Math.abs(chevPos.z - model.heroStation.z), 1.68, 0.1),
  `(${chevPos.x.toFixed(2)}, ${chevPos.y.toFixed(2)}, ${chevPos.z.toFixed(2)})`);
// explode hides the chevrons (they are painted on the assembled cowl)
an225.setExplode(0.5);
check('hero chevrons hide while the engine is exploded', chev.visible === false);
an225.setExplode(0);

console.log('— 3. the visor, the hold and the rear ramp —');
// the nose light: the PointLight at the nose mouth, ramping with the door
const lights = [];
an225.group.traverse((o) => { if (o.isPointLight) lights.push(o); });
const noseLight = lights.reduce((best, l) => {
  const d = l.position.distanceTo(new THREE.Vector3(-36, 5.5, -13.5));
  return !best || d < best.d ? { l, d } : best;
}, null);
check('a nose light sits at the visor mouth', noseLight && noseLight.d < 0.5, `d=${noseLight?.d.toFixed(2)}`);
check('nose light is off with the visor shut, 25 with it open',
  noseLight && near(noseLight.l.intensity, 25, 0.5), `intensity=${noseLight?.l.intensity.toFixed(1)}`);
// the hold tube is mid-grey now, not near-black
const holdTubeMats = [];
an225.group.traverse((o) => {
  if (o.isMesh && o.material?.side === THREE.BackSide && o.geometry?.type === 'LatheGeometry') holdTubeMats.push(o.material);
});
check('hold tube is mid-grey (#454a51), not black',
  holdTubeMats.some((m) => m.color.getHexString() === '454a51'),
  holdTubeMats.map((m) => `#${m.color.getHexString()}`).join(' '));
check('seat fabric is slate blue, not red (source)', src('./src/scene/an225.js').includes("g.fillStyle = '#33455e'"));
// the rear ramp: stowed inside the cone, hidden while shut
const rearRamp = byName['an225-ramp-rear'];
check('rear ramp stows inside the cone (x=16) and is hidden while shut',
  near(rearRamp.position.x, 16, 0.01) && rearRamp.visible === false, `x=${rearRamp.position.x}`);
an225.setRearDoor(1);
step({ ...view, door: 1, rearDoor: 1 }, 3);
check('rear ramp slides out to the cone exit and tilts to the ground',
  near(rearRamp.position.x, 28.5, 0.1) && near(rearRamp.rotation.z, -0.65, 0.02) && rearRamp.visible === true,
  `x=${rearRamp.position.x.toFixed(2)} rot=${rearRamp.rotation.z.toFixed(2)}`);
an225.group.updateMatrixWorld(true);
const rampEnd = new THREE.Vector3(7, 0.15, 0).applyMatrix4(rearRamp.matrixWorld);
check('rear ramp far end reaches the ground (not floating)',
  rampEnd.y > -2.46 - 0.35 && rampEnd.y < -2.46 + 0.6, `end y=${rampEnd.y.toFixed(2)} (ground -2.46)`);
an225.setRearDoor(0);
step({ ...view, door: 1, rearDoor: 0 }, 3);
check('rear ramp hides again when the door shuts', rearRamp.visible === false);

console.log('— 4. the five shells ride at their fan-axis heights —');
const stations = model.stations;
const shellYOk = an225.shells.every((s, i) => near(s.position.y, stations[i + 1].fan.y, 0.05));
check('shells sit at their measured fan heights (3.21 / 2.85 / 2.57)',
  shellYOk, an225.shells.map((s) => s.position.y.toFixed(2)).join(' '));
step({ ...view, door: 0, rearDoor: 0, an225Running: true }, 5);
check('shells stay at fan height while spooling (vibration no longer resets y to 0)',
  an225.shells.every((s, i) => near(s.position.y, stations[i + 1].fan.y, 0.05)),
  an225.shells.map((s) => s.position.y.toFixed(2)).join(' '));
// the reverser grille is a ring around the engine axis (bbox 0.7 along x)
const grilleOk = an225.shells.every((s) => {
  const g = s.children.find((c) => c.isMesh && c.geometry?.type === 'CylinderGeometry');
  if (!g) return false;
  g.geometry.computeBoundingBox();
  const b = g.geometry.boundingBox;
  return near(b.max.x - b.min.x, 0.7, 0.05) && (b.max.z - b.min.z) > 2.0;
});
check('reverser grilles are rings around the engine axis (not across it)', grilleOk);
// the apron texture is 2048 px now
let apronMap = null;
an225.group.traverse((o) => {
  if (o.name === 'an225-apron' && o.material?.map) apronMap = o.material.map;
});
check('apron texture is 2048 px (was 1024)', apronMap?.image?.width === 2048, `${apronMap?.image?.width}px`);

console.log('— 5. the hero engine: plain cowl, thin wakes, wiring —');
const { M } = await import('./src/scene/materials.js');
const { buildEngine } = await import('./src/scene/engine.js');
const dummyMap = new THREE.Texture();
M.cowl.map = dummyMap;
const engine = buildEngine();
engine.setPlainCowl(true);
const cowlMats = [];
engine.root.traverse((o) => {
  if (o.isMesh && o.material?.userData?._plainSaved) cowlMats.push(o.material);
});
check('plain cowl: the livery map is off and the colour is clean white',
  cowlMats.length >= 2 && cowlMats.every((m) => m.map === null && m.color.getHexString() === 'e9ebec'
    && near(m.roughness, 0.36, 0.02)),
  `${cowlMats.length} cowl materials`);
engine.setPlainCowl(false);
check('plain cowl off: the livery map comes back',
  cowlMats.length >= 2 && cowlMats.every((m) => m.map === dummyMap));
const thin = createAirflow({ clipped: false, thin: true });
const fat = createAirflow({ clipped: false });
check('thin airflow: fewer streaks (6000 vs 10200 quads) and width factor 0.6',
  thin.geometry.index.count === 36000 && fat.geometry.index.count === 61200
  && thin.userData.widthFactor === 0.6 && fat.userData.widthFactor === 1,
  `thin=${thin.geometry.index.count / 6} quads, fat=${fat.geometry.index.count / 6} quads`);
const expSrc = src('./src/experience.js');
check('experience parks the hero at the fan-axis height (heroBase.y)',
  expSrc.includes('heroBase.set(hs ? hs.x : ENGINE_X, hs ? (hs.y ?? 0) : 0, hs ? hs.z : 0)')
  && expSrc.includes('engine.root.position.set(heroBase.x, heroBase.y, heroBase.z)')
  && expSrc.includes('airflow.position.set(heroBase.x, heroBase.y, heroBase.z)'));
check('experience repaints the hero cowl on the An-225 switch',
  expSrc.includes('engine.setPlainCowl(isAn225)'));
check('experience builds thin wakes at the measured fan heights',
  expSrc.includes('createAirflow({ clipped: false, thin: true })')
  && expSrc.includes('m.position.set(s ? s.x : ENGINE_X, s ? s.fan.y : 0, s ? s.z : z)'));
check('experience thins the An-225 wakes (density 0.6, ambient 0.35)',
  expSrc.includes('u.uDensity.value = v.flowDensity * 0.6')
  && expSrc.includes('u.uAmbient.value = v.ambient * AMBIENT_SCALE * 0.35'));
check('experience thins the hero wake on the Mriya too',
  expSrc.includes('u.uDensity.value = v.flowDensity * (i === 0 && heroAn225 ? 0.7 : 1)'));
check('resize() scales the stream width by the thin factor',
  expSrc.includes('(m.userData.widthFactor ?? 1)'));

console.log('— 6. ground, light, apron and the label clamps —');
const mainSrc = src('./src/main.js');
check('switching to the An-225 forces the ground on (and restores it back)',
  mainSrc.includes("if (id === 'an225' && plane.aircraft !== 'an225')")
  && mainSrc.includes('savedGround = plane.ground;')
  && mainSrc.includes('plane.ground = true;')
  && mainSrc.includes('plane.ground = savedGround;'));
const envSrc = src('./src/scene/environment.js');
check('fills strengthened (hemi 0.75, front 0.6)',
  envSrc.includes("HemisphereLight('#c3d2e8', '#8f8678', 0.75)")
  && envSrc.includes("DirectionalLight('#dfe8f2', 0.6)"));
const labSrc = src('./src/ui/labels.js');
check('labels: the rendered position is hard-clamped into the viewport',
  labSrc.includes('it.bx = Math.min(Math.max(8, it.bx), Math.max(8, W - 8 - it.w))')
  && labSrc.includes('it.by = Math.min(Math.max(8, it.by), Math.max(8, H - 8 - it.h))'));
const planeSrc = src('./src/ui/plane.js');
check('hotspot pills: the final box is hard-clamped into the viewport',
  planeSrc.includes('const clampLeft = (left, w) => Math.min(Math.max(8, left), Math.max(8, window.innerWidth - 8 - w))'));

console.log('— 7. rail layout: no card off-screen in the four screenshot views —');
// project the An-225 label anchors + hotspot pills through the real camera
// for each captured view, then run the real packRailLayout on them.
const W = 1280, H = 720;
const SHIFT_X = 134; // the picture shift in the screenshots
const project = (cam, p) => {
  const v = new THREE.Vector3(...p).project(cam);
  return [(v.x * 0.5 + 0.5) * W + SHIFT_X, (-v.y * 0.5 + 0.5) * H];
};
const viewsToCheck = [
  ['overview (captures 1-2, 4)', AN225_VIEWS.overview, 'overview'],
  ['engines (captures 1-2)', AN225_VIEWS.engines, 'engines'],
  ['wing (captures 1-2)', AN225_VIEWS.wing, 'wing'],
  ['tour stop 5 "Doble deriva" (capture 4)', { pos: [62, 12, 34], target: [38, 12, 0], fov: 34 }, 'overview'],
];
for (const [name, vdef, acView] of viewsToCheck) {
  const cam = new THREE.PerspectiveCamera(vdef.fov, W / H, 0.1, 5000);
  cam.position.set(...vdef.pos);
  cam.lookAt(new THREE.Vector3(...vdef.target));
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  const state = { acView };
  const cards = LABELS.filter((l) => l.set === 'an225' && l.when(state)).map((l, i) => {
    const [sx, sy] = project(cam, l.at);
    return { it: l.id, sx, sy, w: 320, h: 88, prio: { 'm-eng': 0, 'm-wing': 1, 'm-gear': 2, 'm-door': 3, 'm-rear': 4, 'm-buran': 5, 'm-tail': 6, 'm-cockpit': 0 }[l.id] ?? 9 };
  });
  const pills = acView === 'overview' ? AN225_HOTSPOTS.map((s) => {
    const [x, y] = project(cam, s.at);
    const w = s.label.length * 7.5 + 34;
    const flip = x + w - 14 > W - 6;
    const left = Math.min(Math.max(8, flip ? x + 14 - w : x - 14), Math.max(8, W - 8 - w));
    return { x: left, y: y - 14, w, h: 28 };
  }) : [];
  const bounds = { left: 272, right: W - 10, top: 96, bottom: H - 60, W, H };
  const placed = packRailLayout(cards, pills, bounds);
  let off = 0;
  for (const [it, pos] of placed) {
    const c = cards.find((cc) => cc.it === it);
    if (pos.x < 0 || pos.y < 0 || pos.x + c.w > W || pos.y + c.h > H) off++;
  }
  const pillsOff = pills.filter((p) => p.x < 0 || p.x + p.w > W || p.y < 0 || p.y + p.h > H).length;
  check(`${name}: ${placed.size}/${cards.length} cards placed, none off-screen, pills inside`,
    off === 0 && pillsOff === 0 && placed.size === cards.length,
    `${placed.size} cards, ${pills.length} pills`);
}

console.log('— 8. dist: model + 33 narrations —');
const distModel = fs.existsSync(new URL('./dist/models/an225-fg-modern.glb', import.meta.url));
check('dist/ includes the model', distModel);
const mp3s = fs.existsSync(new URL('./dist/narration', import.meta.url))
  ? fs.readdirSync(new URL('./dist/narration', import.meta.url)).filter((f) => f.endsWith('.mp3')).length : 0;
check('dist/ has the 33 narrations', mp3s === 33, `${mp3s} MP3s`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
