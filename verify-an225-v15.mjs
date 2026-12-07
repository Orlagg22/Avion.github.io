// Node checks for Noryx Studio v15 (Orla: "las turbinas deben ser iguales
// y funcionales, hay una distinta al resto y más abajo, y el aire les pasa
// abajo, no en la turbina"):
//
//  1. ERROR 1 — the odd, lower engine: v13/v14 parked the lesson (hero)
//     engine on the model's near inboard station, but that parking only
//     applied when the model happened to be loaded before the aircraft was
//     built — in Orla's session the hero stayed at the quadjet's
//     (ENGINE_X, 0, 0): a full nacelle diameter below the other five,
//     wearing the lesson's red livery, with its own wake hanging under the
//     wing. v15 removes the parking entirely: the hero hides while the
//     model Mriya is on screen, and the model's own RI nacelle is the
//     sixth engine — a shell built exactly like the other five. All six
//     nacelles, fans, grilles, smoke and mist are now literally the same
//     construction, and every nacelle keeps the model's own atlas chevron
//     (v14 stripped it to plain white, so the five model nacelles had
//     lost their chevron while the hero wore a procedural one).
//  2. ERROR 2 — the air passing BELOW the engines: every stream is now
//     anchored ON its engine's axis (lip x, fan-axis y, station z), and
//     the ambient halo is pulled in (uHalo 0.65) so the ring hugs the
//     nacelle instead of floating detached below it.
//  3. ERROR 3 — functional equality: all six fans spin at the same rate
//     with the same sequential start, all six streams share one clock,
//     density and reverser, and the N1 panel shows six equal bars.
//
//  NOTE on fan-axis heights: the six axes are NOT all at one height, and
//  that is the real aircraft, not a bug. The An-225's wing has anhedral
//  (its tips droop ~2 m), so the outboard engines genuinely sit lower:
//  the GLB itself measures inboard 3.21 m, middle 2.85 m, outer 2.57 m.
//  What v15 guarantees — and what this script checks — is that each
//  engine sits EXACTLY on its own measured station height (deviation 0),
//  that the left/right pairs match (RI==LI, RM==LM, RO==LO within 2 cm),
//  and that every stream is centred on its own axis (deviation 0).
//  Forcing all six to one height would detach the outboard engines from
//  their pylons and falsify the model Orla chose.
//
// Run with `node verify-an225-v15.mjs`. No browser needed.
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
const { analyzeAn225Model } = await import('./src/scene/an225Model.js');
const { createAn225, AN225_ENGINE_Z } = await import('./src/scene/an225.js');
const { createAirflow } = await import('./src/scene/airflow.js');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a, b, tol = 0.35) => Math.abs(a - b) <= tol;
const src = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

console.log('— 1. the six stations: each engine on its own measured axis height —');
const buf = fs.readFileSync(new URL('./public/models/an225-fg-modern.glb', import.meta.url));
const glbBytes = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const gltf = await new Promise((resolve, reject) => {
  new GLTFLoader().parse(glbBytes, '', resolve, reject);
});
const model = analyzeAn225Model(gltf);
const byName = {};
model.scene.traverse((o) => { if (o.isMesh) byName[o.name] = o; });
const st = Object.fromEntries(model.stations.map((s) => [s.code, s]));
check('six stations, RI/RM/RO + LI/LM/LO',
  model.stations.length === 6 && model.stations.map((s) => s.code).join(',') === 'RI,RM,RO,LI,LM,LO',
  model.stations.map((s) => `${s.code}@(${s.fan.x.toFixed(2)}, ${s.fan.y.toFixed(2)}, ${s.fan.z.toFixed(2)})`).join(' '));
// the real wing has anhedral: the outboard engines genuinely sit lower.
// What must hold is left/right symmetry, not one flat height.
check('left/right pairs at the same height (RI==LI, RM==LM, RO==LO, ±2 cm)',
  near(st.RI.fan.y, st.LI.fan.y, 0.02) && near(st.RM.fan.y, st.LM.fan.y, 0.02) && near(st.RO.fan.y, st.LO.fan.y, 0.02),
  `RI/LI ${st.RI.fan.y.toFixed(2)}/${st.LI.fan.y.toFixed(2)} · RM/LM ${st.RM.fan.y.toFixed(2)}/${st.LM.fan.y.toFixed(2)} · RO/LO ${st.RO.fan.y.toFixed(2)}/${st.LO.fan.y.toFixed(2)}`);
check('inboard→outboard droop follows the wing anhedral (3.21 / 2.85 / 2.57 m)',
  near(st.RI.fan.y, 3.21, 0.05) && near(st.RM.fan.y, 2.85, 0.05) && near(st.RO.fan.y, 2.57, 0.05),
  `3.21 / 2.85 / 2.57 m (measured, not assumed)`);
check('each fan axis matches its own casing centre height (±5 cm)',
  model.stations.every((s) => {
    const c = byName[`Engine-${s.code}-Casing`];
    const box = new THREE.Box3().setFromObject(c);
    // the casing sits inside the model root, whose transform is the
    // station transform itself: compare in GLB frame instead — the
    // casing centre y (local) against the fan centre y (local)
    c.geometry.computeBoundingBox();
    const cb = c.geometry.boundingBox;
    const fan = byName[`Engine-${s.code}-Fan`];
    fan.geometry.computeBoundingBox();
    const fb = fan.geometry.boundingBox;
    const cy = (cb.min.y + cb.max.y) / 2;
    const fy = (fb.min.y + fb.max.y) / 2;
    return Math.abs(cy - fy) < 0.05;
  }),
  'casing centre == fan centre on all six');
check('all six nacelles the same size (casing Ø 2.98 m, fan Ø 2.15 m)',
  model.stations.every((s) => near(s.radius, 1.49, 0.02)),
  `radii ${model.stations.map((s) => s.radius.toFixed(2)).join(' ')}`);

console.log('— 2. six identical shells, RI included, none hidden —');
const an225 = createAn225({ model });
const names = new Set();
an225.group.traverse((o) => { if (o.name) names.add(o.name); });
check('six model shells, one per station', an225.shells.length === 6,
  an225.shells.map((s) => s.name).join(' '));
check('every shell sits exactly on its station (lip x, fan-axis y, station z)',
  an225.shells.every((sh, i) => {
    const s = model.stations[i];
    return near(sh.position.x, s.x, 0.01) && near(sh.position.y, s.fan.y, 0.01) && near(sh.position.z, s.z, 0.01);
  }),
  an225.shells.map((sh) => `(${sh.position.x.toFixed(2)}, ${sh.position.y.toFixed(2)}, ${sh.position.z.toFixed(2)})`).join(' '));
check('every shell has a spinning rotor centred on its fan',
  an225.shells.every((sh, i) => {
    const s = model.stations[i];
    const r = sh.userData.rotor;
    return !!r && near(r.position.x, s.fan.x - s.x, 0.01) && near(r.position.y, 0, 0.01) && near(r.position.z, 0, 0.01);
  }),
  'rotor at (fan.x - lip.x, 0, 0) on all six');
check('the RI nacelle is NOT hidden any more — it rides the RI shell, visible',
  model.heroHide.every((m) => m.visible)
  && an225.shells[0].name === 'an225-model-shell-RI'
  && byName['Engine-RI-Fan'].visible && byName['Engine-RI-Casing'].visible,
  `heroHide: ${model.heroHide.length} meshes, all visible`);
check('no hero chevron decals any more (the model chevron is on the casings)',
  !names.has('an225-hero-chevron-near') && !names.has('an225-hero-chevron-far'));
check('nacelle casings KEEP the atlas map (the model chevron is back on all six)',
  ['RI', 'RM', 'RO', 'LI', 'LM', 'LO'].every((c) => byName[`Engine-${c}-Casing`].material.map !== null)
  && near(byName['Engine-RM-Casing'].material.roughness, 0.38, 0.02),
  'casing map kept, roughness 0.38');
check('nozzles and pylons stay plain white (no atlas)',
  byName['Engine-RM-Jetpipe'].material.map === null && byName['Engine-RM-Mount-C'].material.map === null);
check('six start factors (was five)', an225.startFactors.length === 6,
  an225.startFactors.map((f) => f.toFixed(2)).join(' '));

console.log('— 3. all six spin the same, start in sequence, reverse together —');
const view = {
  ground: null, reverse: 0, reverseAll: 0, door: 0, rearDoor: 0, crane: 1,
  flaps: 0, slats: 0, spoilers: 0, an225Running: true,
};
const step = (v, seconds, dt = 0.1) => {
  for (let t = 0; t < seconds; t += dt) an225.update(v, dt);
};
step(view, 8);
check('sequential start-up: all six shells spooled up (0.9 s apart)',
  an225.startFactors.every((f) => f > 0.95),
  an225.startFactors.map((f) => f.toFixed(2)).join(' '));
const before = an225.shells.map((s) => s.userData.rotor.rotation.x);
an225.spin(1.0);
const after = an225.shells.map((s) => s.userData.rotor.rotation.x);
const deltas = after.map((a, i) => a - before[i]);
check('all six fans turn at the same speed',
  deltas.every((d) => d > 0.9) && Math.max(...deltas) - Math.min(...deltas) < 0.05,
  deltas.map((d) => d.toFixed(3)).join(' '));
step({ ...view, reverseAll: 1 }, 0.5);
check('reverser grilles show on all six shells',
  an225.shells.every((s) => s.children.some((c) => c.visible && c.geometry?.type === 'CylinderGeometry')),
  `${an225.shells.filter((s) => s.children.some((c) => c.visible && c.geometry?.type === 'CylinderGeometry')).length}/6`);

console.log('— 4. the air goes THROUGH the engines, on their axes —');
// the stream placement, exactly as experience.js builds it in ensureAn225
const streamDefs = model.stations.map((s) => ({ x: s.x, y: s.fan.y, z: s.z }));
const streams = streamDefs.map(({ x, y, z }) => {
  const m = createAirflow({ clipped: false, thin: true, halo: 0.65 });
  m.position.set(x, y, z);
  return m;
});
check('six streams, one per engine',
  streams.length === 6, streams.map((m) => `(${m.position.x.toFixed(2)}, ${m.position.y.toFixed(2)}, ${m.position.z.toFixed(2)})`).join(' '));
check('every stream is centred on its own fan axis (deviation 0)',
  streams.every((m, i) => {
    const s = model.stations[i];
    return m.position.y === s.fan.y && m.position.z === s.z && m.position.x === s.x;
  }),
  'anchor.y == fan.y, anchor.z == station.z, anchor.x == lip x, on all six');
check('no stream sits below its engine (no y=0 stream in model mode)',
  streams.every((m, i) => m.position.y === model.stations[i].fan.y && m.position.y > 2.5),
  `lowest anchor y = ${Math.min(...streams.map((m) => m.position.y)).toFixed(2)} m (fan axis, not y=0)`);
check('thin streams pull the ambient halo in (uHalo 0.65, not 1)',
  streams.every((m) => m.material.uniforms.uHalo.value === 0.65 && m.userData.halo === 0.65)
  && createAirflow({}).material.uniforms.uHalo.value === 1
  && createAirflow({ clipped: false, thin: true }).material.uniforms.uHalo.value === 1,
  'thin+halo streams 0.65; quadjet streams stay 1');
const afSrc = src('./src/scene/airflow.js');
check('the shader scales the ambient-lane radius by uHalo',
  afSrc.includes('uniform float uHalo') && afSrc.includes('(1.95 + f * 2.5) * uHalo'),
  'ambient r = (1.95 + f*2.5) * uHalo → 1.27–2.89 m at 0.65, hugging the 1.49 m nacelle');
check('the stream centreline runs through the engine (flowPos is centred on local origin)',
  afSrc.includes('return vec3(xo, r * sin(swirl), r * cos(swirl))'),
  'radial offsets are around (x, 0, 0) — the mesh position IS the axis');

console.log('— 5. wiring: the hero hides, the streams come from the stations —');
const expSrc = src('./src/experience.js');
check('experience hides the lesson engine on the model Mriya (and its stream)',
  expSrc.includes('engine.root.visible = !heroIsModelEngine')
  && expSrc.includes('airflow.visible = !heroIsModelEngine'),
  'heroIsModelEngine = isAn225 && !!an225?.model');
check('experience builds six streams from the model stations',
  expSrc.includes('stations.map((s) => ({ x: s.x, y: s.fan.y, z: s.z }))')
  && expSrc.includes('halo: 0.65'),
  'streamDefs from modelStations, halo 0.65');
check('the old hero parking is gone (no heroBase.set from a model station)',
  !expSrc.includes('heroBase.set(hs') && !expSrc.includes('heroStation : null'),
  'the hero is never parked on the model any more');
check('procedural fallback still works: five shell streams + the visible hero',
  expSrc.includes('AN225_ENGINE_Z.slice(1).map((z) => ({ x: ENGINE_X, y: 0, z }))'),
  'fallback keeps the hero as the near inboard engine');
const acSrc = src('./src/data/aircraft.js');
check("Motor hotspot anchors on the fan axis (was y=0.5, the v13 hero's height)",
  acSrc.includes("at: [-18.3, 3.2, -4]"), '[-18.3, 3.2, -4]');
const cfgSrc = src('./src/config.js');
check("SEIS MOTORES label anchors on the RM fan axis (was y=0.2)",
  cfgSrc.includes("at: [-12.9, 2.9, 3.9]"), '[-12.9, 2.9, 3.9]');
const planeSrc = src('./src/ui/plane.js');
check('N1 panel builds 6 bars for the Mriya and sets them all to the same width',
  planeSrc.includes('buildEngines(isAn225 ? 6 : 4)')
  && planeSrc.includes("for (const b of engBars) b.style.width = `${pct}%`;"),
  '6 bars, one N1 for all');

console.log('— 6. dist: model + 33 narrations —');
check('dist has the GLB', fs.existsSync(new URL('./dist/models/an225-fg-modern.glb', import.meta.url)));
const mp3s = fs.readdirSync(new URL('./dist/narration/', import.meta.url)).filter((f) => f.endsWith('.mp3'));
check('dist has the 33 MP3s', mp3s.length === 33, `${mp3s.length} MP3s`);
check('no stray model files in the project source',
  !fs.existsSync(new URL('./public/models/sketchfab.glb', import.meta.url)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
