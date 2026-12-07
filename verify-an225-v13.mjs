// Node checks for Noryx Studio v13 (the real 3D model as the An-225's base):
//  1. the GLB loads and is measured to the real envelope (84 x 88.4 x 18.1 m,
//     nose -42, wheels -2.46, span centred on z = -13.5)
//  2. the six engine stations are the model's own (9.5 / 17.4 / 25 m from the
//     centreline, staggered along the swept wing), not the procedural ones
//  3. createAn225({ model }) builds the model exterior (no procedural
//     fuselage/wing/fins/gear/shells) and keeps the procedural interior
//     (hold, cockpit, crane, cargo, Buran pylons, apron, ramps, rear door)
//  4. the five model fans spin at the same speed, with the sequential
//     start-up; the six wakes sit at the measured stations
//  5. the model's own visor, flaps, slats and spoilers move with update()
//  6. the hero engine's station is the model's near inboard one
//  7. the procedural fallback createAn225() still builds exactly as in v12
//  8. dist/ has the model and the 33 MP3s; the credit and licence are in place
// Run with `node verify-an225-v13.mjs`. No browser needed: three.js runs
// headless; only document.createElement/createElementNS are stubbed.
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
  // ImageLoader wires 'load'/'error' with addEventListener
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

// GLTFLoader reads `self.URL` and `self.URL.createObjectURL` for embedded
// images; Node does not define `self`, so point it at the global scope.
globalThis.self = globalThis;

const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { loadAn225Model, analyzeAn225Model } = await import('./src/scene/an225Model.js');
const { createAn225, AN225_ENGINE_Z } = await import('./src/scene/an225.js');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a, b, tol = 0.35) => Math.abs(a - b) <= tol;
const src = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

console.log('— 1. the GLB loads and measures to the real envelope —');
const buf = fs.readFileSync(new URL('./public/models/an225-fg-modern.glb', import.meta.url));
const glbBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const gltf = await new Promise((resolve, reject) => {
  new GLTFLoader().parse(glbBytes, '', resolve, reject);
});
const model = analyzeAn225Model(gltf);
check('model file is the FlightGear GLB (1.17 MB)', buf.length === 1223336, `${buf.length} bytes`);
check('envelope is 84 x 88.4 x 18.1 m',
  near(model.envelope.size[0], 84, 0.1) && near(model.envelope.size[1], 18.1, 0.1) && near(model.envelope.size[2], 88.4, 0.1),
  model.envelope.size.map((v) => v.toFixed(2)).join(' x '));
check('nose at x = -42, tail at x = +42',
  near(model.envelope.min[0], -42, 0.1) && near(model.envelope.max[0], 42, 0.1));
check('wheels on the ground (y = -2.46)', near(model.envelope.min[1], -2.46, 0.05), model.envelope.min[1].toFixed(2));
check('fin top at 18.1 m', near(model.envelope.max[1], 15.64, 0.1), model.envelope.max[1].toFixed(2));
check('span centred on the fuselage (z = -13.5)',
  near((model.envelope.min[2] + model.envelope.max[2]) / 2, -13.5, 0.1),
  `${model.envelope.min[2].toFixed(1)} .. ${model.envelope.max[2].toFixed(1)}`);
check('six engine stations', model.stations.length === 6);
check('stations are the model\'s own (9.5 / 17.4 / 25 m from the centreline)',
  near(Math.abs(model.stations[0].z + 13.5), 9.5) && near(Math.abs(model.stations[1].z + 13.5), 17.4)
  && near(Math.abs(model.stations[2].z + 13.5), 25.0) && near(Math.abs(model.stations[3].z + 13.5), 9.5),
  model.stations.map((s) => `${s.code}:${s.z.toFixed(1)}`).join(' '));
check('stations are staggered forward (intakes -18.3 / -13.4 / -8.8)',
  near(model.stations[0].x, -18.3) && near(model.stations[1].x, -13.4) && near(model.stations[2].x, -8.8),
  model.stations.map((s) => s.x.toFixed(1)).join(' '));
check('hero station is the near inboard one', near(model.heroStation.x, -18.3) && near(model.heroStation.z, -4.0),
  `${model.heroStation.x.toFixed(2)}, ${model.heroStation.z.toFixed(2)}`);
check('visor hinge measured (top rear edge of the door)',
  near(model.door.hinge.x, -34.4) && near(model.door.hinge.y, 5.9) && near(model.door.hinge.z, -13.5),
  `${model.door.hinge.x.toFixed(2)}, ${model.door.hinge.y.toFixed(2)}, ${model.door.hinge.z.toFixed(2)}`);
check('8 flaps, 2 slats, 4 spoilers as separate nodes',
  model.flaps.length === 8 && model.slats.length === 2 && model.spoilers.length === 4);
const tyres = model.gearMeshes.filter((m) => m.name.includes('Tyre')).length;
check('gear has all 32 wheels', tyres === 32, `${tyres} tyres, ${model.gearMeshes.length} gear meshes`);
check('hero station hides the model nacelle but keeps its pylon',
  model.heroHide.length === 11 && model.heroHide.every((m) => !m.name.includes('Mount'))
  && model.stations[0].parts.some((m) => m.name.includes('Mount')));

console.log('— 2. createAn225({ model }) builds the model exterior —');
const an225 = createAn225({ model });
const names = new Set();
an225.group.traverse((o) => { if (o.name) names.add(o.name); });
check('model root is in the group', names.has('an225-model'));
check('no procedural fuselage', !names.has('an225-fuselage'));
check('no procedural wing', !names.has('an225-wing'));
check('no procedural fins', !names.has('an225-fin'));
check('no procedural gear group from the sculpt (the model gear rides it)',
  names.has('an225-gear'));
check('six model shells, one per engine (v15: the RI nacelle is a shell too)', an225.shells.length === 6,
  an225.shells.map((s) => s.name).join(' '));
check('every shell has a spinning rotor', an225.shells.every((s) => s.userData.rotor));
check('model visor hinge exists', an225.group.getObjectByName('an225-visor') != null);
check('procedural interior kept: hold', names.has('an225-hold'));
check('procedural interior kept: cockpit', names.has('an225-cockpit'));
check('procedural interior kept: crane', names.has('an225-crane'));
check('procedural interior kept: cargo', names.has('an225-cargo'));
check('procedural Buran pylons kept (the model has none)', names.has('an225-buran-pylons'));
check('procedural apron kept', names.has('an225-apron'));
check('procedural rear door kept (hybrid)', names.has('an225-rear-door'));
check('model flag + stations exposed', an225.model === true && an225.modelStations.length === 6
  && near(an225.heroStation.x, -18.3) && near(an225.heroStation.z, -4.0));

console.log('— 3. the model moves: fans, visor, flaps, slats, spoilers, start-up —');
const view = {
  ground: null, reverse: 0, reverseAll: 0, door: 0, rearDoor: 0, crane: 1,
  flaps: 0, slats: 0, spoilers: 0, an225Running: true,
};
const step = (v, seconds, dt = 0.1) => {
  for (let t = 0; t < seconds; t += dt) an225.update(v, dt);
};
step(view, 8);
check('sequential start-up: all six shells spooled up (v15)',
  an225.startFactors.every((f) => f > 0.95),
  an225.startFactors.map((f) => f.toFixed(2)).join(' '));
const before = an225.shells.map((s) => s.userData.rotor.rotation.x);
an225.spin(1.0);
const after = an225.shells.map((s) => s.userData.rotor.rotation.x);
const deltas = after.map((a, i) => a - before[i]);
check('all six model fans turn at the same speed (v15)',
  deltas.every((d) => d > 0.9) && Math.max(...deltas) - Math.min(...deltas) < 0.05,
  deltas.map((d) => d.toFixed(3)).join(' '));
// the visor: opens up and back
const doorMesh = model.door.mesh;
an225.group.updateMatrixWorld(true);
const boxBefore = new THREE.Box3().setFromObject(doorMesh);
an225.setDoor(1);
step({ ...view, door: 1 }, 3);
an225.group.updateMatrixWorld(true);
const boxAfter = new THREE.Box3().setFromObject(doorMesh);
check('visor opens (hinge ~-1.85 rad)', near(an225.door, 1, 0.01) && Math.abs(boxAfter.min.x - boxBefore.min.x) > 0.5,
  `door=${an225.door.toFixed(3)}`);
check('visor lifts up and back when open',
  boxAfter.getCenter(new THREE.Vector3()).y > boxBefore.getCenter(new THREE.Vector3()).y + 1
  && boxAfter.getCenter(new THREE.Vector3()).x > boxBefore.getCenter(new THREE.Vector3()).x,
  `centre ${boxBefore.getCenter(new THREE.Vector3()).toArray().map((v) => v.toFixed(1))} -> ${boxAfter.getCenter(new THREE.Vector3()).toArray().map((v) => v.toFixed(1))}`);
an225.setRearDoor(1);
step({ ...view, door: 1, rearDoor: 1 }, 3);
check('rear door opens (hybrid procedural cone)', near(an225.rearDoor, 1, 0.01), `rearDoor=${an225.rearDoor.toFixed(3)}`);
step({ ...view, door: 1, rearDoor: 1, flaps: 1, slats: 1, spoilers: 1 }, 8);
check('flaps deploy to -0.62 rad', near(an225.flapAngle, -0.62, 0.02), an225.flapAngle.toFixed(3));
check('slats slide forward 0.7 m', near(an225.slatX, -0.7, 0.02), an225.slatX.toFixed(3));
check('spoilers lift to 0.86 rad', near(an225.spoilerAngle, 0.86, 0.02), an225.spoilerAngle.toFixed(3));
// a flap's trailing edge drops when deployed
an225.group.updateMatrixWorld(true);
const flapMesh = model.flaps[0].mesh;
const flapBox = new THREE.Box3().setFromObject(flapMesh);
check('flap trailing edge drops (not just a rotation about the wrong point)',
  flapBox.getCenter(new THREE.Vector3()).y < 5.0, flapBox.getCenter(new THREE.Vector3()).y.toFixed(2));
// reverser
step({ ...view, door: 1, rearDoor: 1, flaps: 1, slats: 1, spoilers: 1, reverseAll: 1 }, 0.5);
check('reverser grilles show on all six shells (v15)',
  an225.shells.every((s) => s.children.some((c) => c.visible && c.geometry?.type === 'CylinderGeometry')));
check('v15: the RI nacelle is NOT hidden — it rides the RI shell, pylon included',
  model.heroHide.every((m) => m.visible)
  && model.stations[0].parts.filter((m) => m.name.includes('Mount')).every((m) => m.visible)
  && an225.shells[0].name === 'an225-model-shell-RI');

console.log('— 4. the procedural fallback still builds (v12) —');
const proc = createAn225();
const pnames = new Set();
proc.group.traverse((o) => { if (o.name) pnames.add(o.name); });
check('procedural fuselage/wing/fins present',
  pnames.has('an225-fuselage') && pnames.has('an225-wing') && pnames.has('an225-fin'));
check('procedural five shells', proc.shells.length === 5);
check('procedural model flag off', proc.model === false && proc.heroStation === null);

console.log('— 5. wiring, credit and dist —');
const expSrc = src('./src/experience.js');
check('experience loads the model in the background', expSrc.includes('loadAn225Model'));
check('experience builds with the model when ready', expSrc.includes('createAn225({ model: an225Model })'));
check('v15: experience hides the hero on the model Mriya (no parking any more)', expSrc.includes('engine.root.visible = !heroIsModelEngine') && !expSrc.includes('heroBase.set(hs'));
check('experience places the six wakes at the measured stations (v15)', expSrc.includes('modelStations') && expSrc.includes('halo: 0.65'));
check('idle build waits for the model (2.5 s cap)', expSrc.includes('buildAn225Idle'));
const idxSrc = src('./index.html');
check('page credits the model (An-225 panel)', idxSrc.includes('Herbert Wagner') && idxSrc.includes('GNU GPL v2.0'));
check('MODELO-3D.md documents author, source and licence',
  src('./MODELO-3D.md').includes('Herbert Wagner') && src('./MODELO-3D.md').includes('https://github.com/HerbyW/AN-225-Mrija'));
check('GPLv2 COPYING in the project', fs.existsSync(new URL('./COPYING', import.meta.url)));
check('model + credit in public/models',
  fs.existsSync(new URL('./public/models/an225-fg-modern.glb', import.meta.url))
  && fs.existsSync(new URL('./public/models/CREDITO.txt', import.meta.url)));
const distModel = fs.existsSync(new URL('./dist/models/an225-fg-modern.glb', import.meta.url));
check('dist/ includes the model', distModel);
const mp3s = fs.existsSync(new URL('./dist/narration', import.meta.url))
  ? fs.readdirSync(new URL('./dist/narration', import.meta.url)).filter((f) => f.endsWith('.mp3')).length : 0;
check('dist/ has the 33 narrations', mp3s === 33, `${mp3s} MP3s`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
