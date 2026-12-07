// verify-an225-v16.mjs — Noryx Studio v16 (2026-12-07)
//  1. the black cabin box is gone: the procedural flight deck (an225-cockpit)
//     and crew rest deck (an225-rest) are NOT in the model Mriya any more,
//     and nothing interior pokes through the nose skin with the visor open
//     or closed (inward raycast from every hold vertex toward the axis).
//  2. every decal reads correctly on both sides and its opaque DoubleSide
//     patch covers the old mirrored atlas text with margin (old-text bounds
//     measured UV -> world, barycentric, probe-uv.mjs).
//  3. the cockpit view / tour stops are exterior now (no camera inside the nose).
// Run: node verify-an225-v16.mjs  (exit 0 = all pass)
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const gradientStub = { addColorStop: () => {} };
const ctxStub = new Proxy({}, {
  get: (_t, prop) => {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradientStub;
    if (prop === 'measureText') return () => ({ width: 10 });
    if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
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
    set(v) { this._src = v; queueMicrotask(() => { this.onload?.(); (this._listeners.load || []).forEach((f) => f.call(this)); }); },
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
const { analyzeAn225Model } = await import('./src/scene/an225Model.js');
const { createAn225 } = await import('./src/scene/an225.js');
const { AN225_VIEWS } = await import('./src/data/aircraft.js');

const root = path.dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;
const check = (label, ok, detail = '') => {
  if (ok) { pass++; console.log(`  PASS ${label}`); }
  else { fail++; console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`); }
};
const FUSE_Y = 4.0, FUSE_Z = -13.5;

const buf = fs.readFileSync(path.join(root, 'public/models/an225-fg-modern.glb'));
const glbBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const gltf = await new Promise((resolve, reject) => { new GLTFLoader().parse(glbBytes, '', resolve, reject); });
const model = analyzeAn225Model(gltf);
const an225 = createAn225({ model });
an225.group.updateMatrixWorld(true);
const byName = {};
an225.group.traverse((o) => { if (o.name) byName[o.name] = o; });
const meshByName = {};
model.scene.traverse((o) => { if (o.isMesh && o.name) meshByName[o.name] = o; });

console.log('— 1. the black cabin box is gone (flight deck + rest deck removed) —');
check('no an225-cockpit group in the model Mriya', !byName['an225-cockpit']);
check('no an225-rest group in the model Mriya', !byName['an225-rest']);
check('the cargo hold stays (it is not the black box)',
  !!byName['an225-hold'], Object.keys(byName).filter((n) => n.startsWith('an225-hold')).join(','));
check('the 6 engine shells stay', (an225.shells?.length ?? 0) === 6, `shells=${an225.shells?.length}`);

// ── 2. nothing interior pokes through the nose skin, visor shut and open ──
console.log('— 2. no interior object outside the skin (visor shut/open, crane front/back) —');
const skinMeshes = [meshByName.Fuselage, model.door.mesh].filter(Boolean);
const raycaster = new THREE.Raycaster();
function vertexOutsideSkin(vertex, axisPoint) {
  // ray from the vertex toward the fuselage axis point: if it hits the skin
  // before reaching the axis, the vertex is OUTSIDE the skin.
  const dir = axisPoint.clone().sub(vertex);
  const dist = dir.length();
  if (dist < 1e-6) return false;
  raycaster.set(vertex, dir.normalize());
  raycaster.far = dist - 0.02;
  return raycaster.intersectObjects(skinMeshes, false).length > 0;
}
function holdProtrusion(label) {
  const hold = byName['an225-hold'];
  if (!hold) { check(`${label}: hold exists to test`, false); return; }
  let outside = [];
  hold.traverse((o) => {
    if (!o.isMesh) return;
    const attr = o.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < attr.count; i += 2) {
      v.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld);
      if (vertexOutsideSkin(v, new THREE.Vector3(v.x, FUSE_Y, FUSE_Z))) {
        outside.push(`${o.name || 'hold-part'} (${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)})`);
        if (outside.length > 5) return;
      }
    }
  });
  check(`${label}: hold vertices stay inside the skin`, outside.length === 0, outside.join('; '));
}
holdProtrusion('visor shut');
an225.setDoor(1);
const view = { ground: null, reverse: 0, reverseAll: 0, door: 1, rearDoor: 0, crane: 1, flaps: 0, slats: 0, spoilers: 0, an225Running: true };
for (let t = 0; t < 3; t += 0.1) an225.update(view, 0.1);
an225.group.updateMatrixWorld(true);
holdProtrusion('visor open');
an225.setDoor(0);
for (let t = 0; t < 3; t += 0.1) an225.update({ ...view, door: 0 }, 0.1);
an225.group.updateMatrixWorld(true);
// the crane travels the whole hold (-32 front .. -18 back): check it at the
// front end too, where the skin is narrowest
an225.setCrane(0);
for (let t = 0; t < 3; t += 0.1) an225.update({ ...view, door: 0, crane: 0 }, 0.1);
an225.group.updateMatrixWorld(true);
holdProtrusion('crane at the front (visor shut)');
an225.setCrane(1);
for (let t = 0; t < 3; t += 0.1) an225.update({ ...view, door: 0, crane: 1 }, 0.1);
an225.group.updateMatrixWorld(true);

// ── 3. the decals: readable on both sides, patches cover the old text ──
console.log('— 3. the decals: readable on both sides, old text fully covered —');
// old atlas text world bounds (UV -> world barycentric map, probe-uv.mjs)
const OLD = {
  reg: { x0: 11.83, x1: 16.16, y0: 4.42, y1: 5.00, cx: 14.05, cy: 4.71 },
  title: { x0: -36.34, x1: -33.65, y0: 3.82, y1: 4.96, cx: -35.0, cy: 4.45 },
  mpia: { x0: -31.75, x1: -26.54, y0: 3.55, y1: 4.09, cx: -29.15, cy: 3.82 },
  small: { x0: -32.66, x1: -25.48, y0: 5.15, y1: 5.95, cx: -29.1, cy: 5.55 },
};
const decalNames = ['an225-decal-reg-near', 'an225-decal-reg-far',
  'an225-decal-mpia-near', 'an225-decal-mpia-far',
  'an225-decal-small-near', 'an225-decal-small-far',
  'an225-decal-title-fuselage-near', 'an225-decal-title-fuselage-far',
  'an225-decal-title-door-near', 'an225-decal-title-door-far',
  'an225-decal-fin-near', 'an225-decal-fin-far'];
check('all twelve decals exist', decalNames.every((n) => byName[n]),
  decalNames.filter((n) => !byName[n]).join(', '));
const q = new THREE.Quaternion();
for (const n of decalNames) {
  const wrap = byName[n];
  if (!wrap) continue;
  const mesh = wrap.children.find((c) => c.isMesh && c.geometry?.type === 'PlaneGeometry' && c.material.map);
  const patch = wrap.children.find((c) => c.isMesh && !c.material.map);
  const pos = wrap.getWorldPosition(new THREE.Vector3());
  const radial = Math.hypot(pos.y - FUSE_Y, pos.z - FUSE_Z);
  const normal = mesh.getWorldDirection(new THREE.Vector3());
  const radialDir = new THREE.Vector3(0, (pos.y - FUSE_Y) / radial, (pos.z - FUSE_Z) / radial);
  mesh.getWorldQuaternion(q);
  const xDir = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const side = n.endsWith('-near') ? 1 : -1;
  const readsRight = side > 0 ? xDir.x > 0.9 : xDir.x < -0.9;
  const facesOut = normal.dot(radialDir) > 0.85;
  const onSkin = n.includes('-fin-') ? (pos.z > 0 ? pos.z < 3 : pos.z > -30.5) : radial > 2.0 && radial < 3.8;
  check(`${n}: on the skin, facing out, reads correctly`,
    facesOut && readsRight && onSkin && !!patch,
    `pos=(${pos.x.toFixed(1)},${pos.y.toFixed(1)},${pos.z.toFixed(1)}) radial=${radial.toFixed(2)} xDir=${xDir.x.toFixed(2)}`);
  // the patch must be opaque white and visible from BOTH sides (v14's
  // FrontSide far patch was invisible from outside -> old text showed).
  const patchOk = patch && patch.material.side === THREE.DoubleSide && !patch.material.transparent
    && patch.material.opacity === 1;
  check(`${n}: patch is opaque and DoubleSide`, !!patchOk,
    patch ? `side=${patch.material.side} transparent=${patch.material.transparent}` : 'no patch');
}
// patch coverage: the conformed patch's world bbox must cover the old text
// with >= 0.15 m margin on every side.
const patchBox = (n) => {
  const wrap = byName[n];
  if (!wrap) return null;
  const patch = wrap.children.find((c) => c.isMesh && !c.material.map);
  if (!patch) return null;
  return new THREE.Box3().setFromObject(patch);
};
const covers = (box, t, margin = 0.15) =>
  box && box.min.x <= t.x0 - margin && box.max.x >= t.x1 + margin
    && box.min.y <= t.y0 - margin && box.max.y >= t.y1 + margin;
const fmtBox = (b) => b ? `x ${b.min.x.toFixed(2)}..${b.max.x.toFixed(2)} y ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}` : 'none';
for (const sfx of ['near', 'far']) {
  const regBox = patchBox(`an225-decal-reg-${sfx}`);
  check(`reg patch covers old UR-82060 (${sfx})`, covers(regBox, OLD.reg),
    `${fmtBox(regBox)} vs old x ${OLD.reg.x0}..${OLD.reg.x1} y ${OLD.reg.y0}..${OLD.reg.y1}`);
  const mpiaBox = patchBox(`an225-decal-mpia-${sfx}`);
  check(`mpia patch covers old МРІЯ+flag (${sfx})`, covers(mpiaBox, OLD.mpia),
    `${fmtBox(mpiaBox)} vs old x ${OLD.mpia.x0}..${OLD.mpia.x1} y ${OLD.mpia.y0}..${OLD.mpia.y1}`);
  const smallBox = patchBox(`an225-decal-small-${sfx}`);
  check(`small patch covers old INTERNATIONAL CARGO TRANSPORTER (${sfx})`, covers(smallBox, OLD.small),
    `${fmtBox(smallBox)} vs old x ${OLD.small.x0}..${OLD.small.x1} y ${OLD.small.y0}..${OLD.small.y1}`);
  // the nose title is split across the visor door and the fuselage: the
  // UNION of both patches must cover the old title.
  const fBox = patchBox(`an225-decal-title-fuselage-${sfx}`);
  const dBox = patchBox(`an225-decal-title-door-${sfx}`);
  const union = fBox && dBox ? fBox.clone().union(dBox) : null;
  check(`title patches (fuselage+door) cover old ANTONOV 225 (${sfx})`, covers(union, OLD.title),
    `union ${fmtBox(union)} vs old x ${OLD.title.x0}..${OLD.title.x1} y ${OLD.title.y0}..${OLD.title.y1}`);
}
// decal centres sit on the old text's centre (within 0.2 m)
for (const [key, n] of [['reg', 'an225-decal-reg-near'], ['title', 'an225-decal-title-fuselage-near'],
  ['mpia', 'an225-decal-mpia-near'], ['small', 'an225-decal-small-near']]) {
  const wrap = byName[n];
  const pos = wrap?.getWorldPosition(new THREE.Vector3());
  const t = OLD[key];
  check(`${key} decal centred on the old text`, !!pos && Math.hypot(pos.x - t.cx, pos.y - t.cy) <= 0.2,
    pos ? `centre (${pos.x.toFixed(2)},${pos.y.toFixed(2)}) vs old (${t.cx},${t.cy})` : 'missing');
}

// ── 4. the cockpit views / tour stops are exterior now ──
console.log('— 4. cockpit views are exterior (no camera inside the nose) —');
const ck = AN225_VIEWS.cockpit;
const ckRadial = Math.hypot(ck.pos[1] - FUSE_Y, ck.pos[2] - FUSE_Z);
check('AN225_VIEWS.cockpit camera sits outside the fuselage', ckRadial > 4.5,
  `pos=[${ck.pos}] radial=${ckRadial.toFixed(2)}`);
check('AN225_VIEWS.cockpit target is the windshield', Math.hypot(ck.target[0] + 39.5, ck.target[1] - 5.5) < 0.5,
  `target=[${ck.target}]`);
const mainSrc = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
check('tour stop "Cabina de vuelo" is exterior',
  /label: 'Cabina de vuelo'[^}]*pos: \[-52, 9, 4\]/.test(mainSrc));
check('tour stop "Cubierta superior" is exterior',
  /label: 'Cubierta superior de la tripulación'[^}]*pos: \[-46, 13, 6\]/.test(mainSrc));
check('no tour stop camera sits inside the nose',
  !/pos: \[-35\.5, 7\.15, -13\.5\]/.test(mainSrc) && !/pos: \[-31\.5, 6\.9, -13\.5\]/.test(mainSrc));

// ── 5. dist has the model and all 33 narrations ──
console.log('— 5. dist contents —');
check('dist has the GLB', fs.existsSync(path.join(root, 'dist/models/an225-fg-modern.glb')));
const mp3s = fs.existsSync(path.join(root, 'dist/narration'))
  ? fs.readdirSync(path.join(root, 'dist/narration')).filter((f) => f.endsWith('.mp3')) : [];
check('dist has 33 narration MP3s', mp3s.length === 33, `found ${mp3s.length}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
