// Node geometry check for the An-225 (v9): proportions vs the real aircraft,
// the moving parts (rear door, crane, flaps/slats/spoilers, engine start),
// and the v9 realism pass (PBR materials, canvas skin textures, apron,
// vibration, gear flex, reverser spray). Run with `node verify-an225-v9.mjs`.
// No browser needed: three.js geometry runs headless; only
// document.createElement('canvas') is stubbed.
import * as THREE from 'three';

// ── minimal canvas stub: canvasTex only draws on a 2d context, never read back.
// Gradients need a real addColorStop, so they get their own stub object.
const gradientStub = { addColorStop: () => {} };
const ctxStub = new Proxy({}, {
  get: (_t, prop) => {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradientStub;
    return () => ({});
  },
  set: () => true,
});
globalThis.document = {
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => ctxStub,
  }),
};

const { createAn225, AN225_ENGINE_Z, AN225_FUSE_Z } = await import('./src/scene/an225.js');
const { AN225_VIEWS } = await import('./src/data/aircraft.js');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const boxOf = (obj) => new THREE.Box3().setFromObject(obj);
const find = (root, name) => {
  const out = [];
  root.traverse((o) => { if (o.name === name) out.push(o); });
  return out;
};

const an225 = createAn225();
const g = an225.group;
g.updateMatrixWorld(true);

// the apron is a 170 × 140 m concrete stand, not part of the aircraft:
// take it out for the proportions, then put it back for the v9 checks
const apron0 = find(g, 'an225-apron')[0];
g.remove(apron0);

console.log('── proportions (closed, parked) ──');
const env = boxOf(g);
g.add(apron0);
const size = new THREE.Vector3();
env.getSize(size);
console.log(`  envelope: ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m`);
check('length 84 m', near(size.x, 84, 0.6), `${size.x.toFixed(2)} m`);
check('height 18.1 m', near(size.y, 18.1, 0.4), `${size.y.toFixed(2)} m (ground ${env.min.y.toFixed(2)} → fin ${env.max.y.toFixed(2)})`);
check('span 88.4 m', near(size.z, 88.4, 0.6), `${size.z.toFixed(2)} m`);

// fuselage diameter: the main tube's own box (y extent, it is a lathe about x)
const tube = find(g, 'an225-fuselage')[0];
const tubeBox = boxOf(tube);
const fuseD = tubeBox.max.y - tubeBox.min.y;
console.log(`  fuselage diameter: ${fuseD.toFixed(2)} m (tube y ${tubeBox.min.y.toFixed(2)}..${tubeBox.max.y.toFixed(2)})`);
check('fuselage Ø 7.0 m', near(fuseD, 7.0, 0.15), `${fuseD.toFixed(2)} m`);
check('length/diameter 12.0', near(size.x / fuseD, 12.0, 0.4), (size.x / fuseD).toFixed(2));

// wing: root chord from the loft box, tip chord from vertices near the tip
const wings = find(g, 'an225-wing');
check('two half-wings', wings.length === 2, `${wings.length}`);
const wingBox = boxOf(wings[0]);
const rootChord = wingBox.max.x - wingBox.min.x;
console.log(`  wing root chord: ${rootChord.toFixed(2)} m (x ${wingBox.min.x.toFixed(2)}..${wingBox.max.x.toFixed(2)})`);
check('root chord ≈ 15.7 m', near(rootChord, 15.7, 0.4), `${rootChord.toFixed(2)} m`);
let tipMinX = Infinity, tipMaxX = -Infinity, tipMinY = Infinity, tipMaxY = -Infinity;
let finite = true;
for (const w of wings) {
  const pos = w.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) finite = false;
    // the last full station (s = 42.5); the 44.2 station is pinched round
    const s = Math.abs(z - AN225_FUSE_Z);
    if (s > 41.5 && s < 43) {
      tipMinX = Math.min(tipMinX, x); tipMaxX = Math.max(tipMaxX, x);
      tipMinY = Math.min(tipMinY, y); tipMaxY = Math.max(tipMaxY, y);
    }
  }
}
const tipChord = tipMaxX - tipMinX;
const tipThick = tipMaxY - tipMinY;
console.log(`  wing tip chord (last full station): ${tipChord.toFixed(2)} m, tip thickness: ${tipThick.toFixed(2)} m`);
check('tip chord ≈ 5.0 m (taper value at 42.5 m)', near(tipChord, 5.03, 0.3), `${tipChord.toFixed(2)} m`);
check('wing geometry finite', finite);
const rootThick = (() => {
  let mn = Infinity, mx = -Infinity;
  const pos = wings[0].geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i) - AN225_FUSE_Z) < 0.01) {
      mn = Math.min(mn, pos.getY(i)); mx = Math.max(mx, pos.getY(i));
    }
  }
  return mx - mn;
})();
console.log(`  wing root thickness: ${rootThick.toFixed(2)} m (was a 0.9 m plate in v7)`);
check('root thickness ≈ 2.0 m', near(rootThick, 2.04, 0.25), `${rootThick.toFixed(2)} m`);
// wing area from the loft boxes: mean chord × span (trapezoid check)
const wingArea = ((rootChord + tipChord) / 2) * 88.4;
console.log(`  wing area (trapezoid): ${wingArea.toFixed(0)} m² (real 905)`);
check('wing area ≈ 905 m²', near(wingArea, 905, 60), `${wingArea.toFixed(0)} m²`);

// nacelle diameter: a shell's own box (scaled 0.9 → Ø ≈ 3.03 m)
const shellBox = boxOf(an225.shells[0]);
const nacD = Math.max(shellBox.max.y - shellBox.min.y, shellBox.max.z - shellBox.min.z);
console.log(`  nacelle diameter: ${nacD.toFixed(2)} m (real D-18T 2.93 m)`);
check('nacelle Ø ≈ 2.93 m', near(nacD, 2.93, 0.2), `${nacD.toFixed(2)} m`);
check('6 engines (1 hero + 5 shells)', an225.shells.length === 5 && AN225_ENGINE_Z.length === 6, `${an225.shells.length} shells`);

// fin height above ground
const fins = find(g, 'an225-fin');
const finBox = boxOf(fins[0]);
const finTop = finBox.max.y - env.min.y;
console.log(`  fin top above ground: ${finTop.toFixed(2)} m (real 18.1 m)`);
check('fin height ≈ 18.1 m', near(finTop, 18.1, 0.3), `${finTop.toFixed(2)} m`);

// side-view check: from the side the wing is a thin airfoil, not a slab that
// hides the fuselage — wing side area vs fuselage side area
const wingSide = rootChord * rootThick * 0.7; // rough side silhouette, one half
const fuseSide = 84 * fuseD * 0.8;
console.log(`  side silhouette: wing ≈ ${wingSide.toFixed(0)} m² vs fuselage ≈ ${fuseSide.toFixed(0)} m²`);
check('wing does not dominate the side view', wingSide < fuseSide * 0.25, `${(100 * wingSide / fuseSide).toFixed(0)}% of fuselage`);

// camera: the new overview is a longer lens from further back
const ov = AN225_VIEWS.overview;
const camDist = Math.hypot(ov.pos[0] - ov.target[0], ov.pos[1] - ov.target[1], ov.pos[2] - ov.target[2]);
const vertCover = 2 * camDist * Math.tan((ov.fov / 2) * Math.PI / 180);
console.log(`  overview: fov ${ov.fov}°, distance ${camDist.toFixed(0)} m, vertical cover ${vertCover.toFixed(0)} m`);
check('overview fov ≤ 32° (long lens)', ov.fov <= 32, `fov ${ov.fov}°`);
check('overview fits the 84 m plane', vertCover * 1.7 > 84, `covers ${vertCover.toFixed(0)} m vertical`);

// wheels: 16 axles × 2 = 32, sitting on the ground
const axles = find(g, 'an225-axle');
check('32 wheels (16 axles)', axles.length === 16, `${axles.length} axles`);
const gear = find(g, 'an225-gear')[0];
const gearBox = boxOf(gear);
check('wheels on the ground', near(gearBox.min.y, -2.46, 0.05), `lowest wheel ${gearBox.min.y.toFixed(2)} m`);

console.log('── v8 parts ──');
check('Buran pylons present', find(g, 'an225-buran-pylons').length === 1);
const buranBox = boxOf(find(g, 'an225-buran-pylons')[0]);
console.log(`  buran pylons: x ${buranBox.min.x.toFixed(1)}..${buranBox.max.x.toFixed(1)}, top ${buranBox.max.y.toFixed(2)} m`);
// v10: pylons at x=9 and 14 — the rear one moved off the narrowed tail cone
check('two Buran pylons (x ≈ 9 and 14)', near(buranBox.min.x, 7.2, 0.5) && near(buranBox.max.x, 15.8, 0.5));
check('rear door present', find(g, 'an225-rear-door').length === 1);
check('rear ramp present', find(g, 'an225-ramp-rear').length === 1);
check('front ramp present', find(g, 'an225-ramp').length === 1);
check('moving crane present', find(g, 'an225-crane-moving').length === 1);
check('crew rest deck present', find(g, 'an225-rest').length === 1);

console.log('── motion (stepped update, dt = 0.05 s) ──');
const step = (view, n = 120) => { for (let i = 0; i < n; i++) an225.update(view, 0.05); };
const base = { flaps: 0, slats: 0, spoilers: 0, door: 0, rearDoor: 0, crane: 1, an225Running: false, reverse: 0, reverseAll: 0 };

// nose visor (regression)
step({ ...base, door: 1 });
check('nose visor opens', an225.door > 0.98, `doorT ${an225.door.toFixed(3)}`);
check('gear flexes as cargo loads (doors open)', find(g, 'an225-gear')[0].position.y < -0.02,
  `gear y ${find(g, 'an225-gear')[0].position.y.toFixed(3)} m`);
step({ ...base, door: 0 });
check('nose visor closes', an225.door < 0.02, `doorT ${an225.door.toFixed(3)}`);

// rear door + ramp
step({ ...base, rearDoor: 1 });
check('rear door opens', an225.rearDoor > 0.98, `rearDoorT ${an225.rearDoor.toFixed(3)}`);
step({ ...base, rearDoor: 0 });
check('rear door closes', an225.rearDoor < 0.02, `rearDoorT ${an225.rearDoor.toFixed(3)}`);

// crane travel: parked aft (-18) → forward (-38) → back
check('crane parked aft', near(an225.craneX, -18, 0.5), `x ${an225.craneX.toFixed(2)}`);
step({ ...base, crane: 0 });
check('crane travels forward (v12: to the visor hinge -32, was -38 inside the nose)', near(an225.craneX, -32, 0.5), `x ${an225.craneX.toFixed(2)}`);
step({ ...base, crane: 1 });
check('crane returns aft', near(an225.craneX, -18, 0.5), `x ${an225.craneX.toFixed(2)}`);

// flaps / slats / spoilers: v9 eases them at real speed (flaps ~7 s), so the
// step runs 12 s to reach full travel and 12 s to stow again
step({ ...base, flaps: 1, slats: 1, spoilers: 1 }, 240);
console.log(`  flap angle ${an225.flapAngle.toFixed(2)} rad, slat slide ${an225.slatX.toFixed(2)} m, spoiler ${an225.spoilerAngle.toFixed(2)} rad`);
check('flaps deploy (≈ -0.62 rad)', near(an225.flapAngle, -0.62, 0.05), `${an225.flapAngle.toFixed(2)} rad`);
check('slats slide forward (≈ -0.7 m)', near(an225.slatX, -0.7, 0.05), `${an225.slatX.toFixed(2)} m`);
check('spoilers lift (≈ 0.86 rad)', near(an225.spoilerAngle, 0.86, 0.05), `${an225.spoilerAngle.toFixed(2)} rad`);
step({ ...base, flaps: 0, slats: 0, spoilers: 0 }, 240);
check('surfaces stow again', Math.abs(an225.flapAngle) < 0.02 && Math.abs(an225.spoilerAngle) < 0.02);

// engine start: one by one, 0.9 s apart
step({ ...base, an225Running: false }, 40);
check('engines off at rest', an225.startFactors.every((f) => f < 0.02), an225.startFactors.map((f) => f.toFixed(2)).join(', '));
an225.update({ ...base, an225Running: true }, 0.05);
step({ ...base, an225Running: true }, 30); // 1.5 s: engine 2 up, engine 3 starting
const mid = an225.startFactors;
console.log(`  start factors at 1.5 s: ${mid.map((f) => f.toFixed(2)).join(', ')}`);
check('engines start in sequence', mid[0] > 0.7 && mid[1] > 0.2 && mid[4] < 0.05,
  `e2 ${mid[0].toFixed(2)} e3 ${mid[1].toFixed(2)} e6 ${mid[4].toFixed(2)}`);
step({ ...base, an225Running: true }, 120); // ~6 s more: all up
check('all 6 engines running', an225.startFactors.every((f) => f > 0.9),
  an225.startFactors.map((f) => f.toFixed(2)).join(', '));
const r0 = an225.shells[0].userData.rotor.rotation.x;
an225.spin(0.5);
check('fans turn with the start factors', an225.shells[0].userData.rotor.rotation.x > r0, 'rotor advanced');
step({ ...base, an225Running: false }, 120);
check('engines spool down on shut-down', an225.startFactors.every((f) => f < 0.05),
  an225.startFactors.map((f) => f.toFixed(2)).join(', '));

// reverser grilles (the striped ring at x = 3.6 on each shell)
step({ ...base, reverseAll: 1 }, 10);
const grille = an225.shells[0].children.find((c) => c.geometry?.type === 'CylinderGeometry' && c.position.x === 3.6 && c.visible);
check('reverser grille visible on reverse', !!grille);
// reverser spray: one mist material per shell, in front of the intake
// (three sprites share each shell's material, so count materials, not sprites)
const mistMats = new Set();
g.traverse((o) => {
  if (o.isSprite && o.material.opacity > 0.05 && o.material.opacity < 0.4) mistMats.add(o.material);
});
check('reverser spray visible (5 mists)', mistMats.size === 5, `${mistMats.size} mists`);
step({ ...base, reverseAll: 0 }, 10);

console.log('── v9 realism ──');
// PBR skin: fuselage is a clearcoat physical material with colour + roughness maps
const tubeMat = tube.material;
check('fuselage is PBR clearcoat with a skin map',
  tubeMat.isMeshPhysicalMaterial && !!tubeMat.map && tubeMat.clearcoat >= 0.4,
  `clearcoat ${tubeMat.clearcoat}`);
check('fuselage has a roughness map', !!tubeMat.roughnessMap);
check('wing has UVs + skin map',
  wings.every((w) => !!w.geometry.attributes.uv && !!w.material.map),
  `${wings.length} half-wings`);
// reflections: glass and chrome carry a strong environment reflection
let hiEnv = 0, chromeOk = false, tyreOk = false;
g.traverse((o) => {
  const m = o.material;
  if (!m) return;
  if (m.envMapIntensity >= 1.5) hiEnv++;
  if (m.metalness === 1 && m.roughness <= 0.1) chromeOk = true;
  if (m.roughness >= 0.94) tyreOk = true;
});
check('glass/chrome reflect the sky (envMapIntensity ≥ 1.5)', hiEnv >= 2, `${hiEnv} meshes`);
check('polished chrome (metalness 1, roughness ≤ 0.1)', chromeOk);
check('matte tyres (roughness ≥ 0.94)', tyreOk);
// fine detail parts
check('fan-face OGV discs (one per shell)', find(g, 'an225-ogv').length === 5, `${find(g, 'an225-ogv').length}`);
check('nozzle heat rings (one per shell)', find(g, 'an225-heat-ring').length === 5, `${find(g, 'an225-heat-ring').length}`);
check('windshield wipers', find(g, 'an225-wiper').length === 2, `${find(g, 'an225-wiper').length}`);
// apron: hidden in the air, shown on the ground
const apron = find(g, 'an225-apron')[0];
check('apron present', !!apron);
check('apron hidden in the air', apron.visible === false);
an225.update({ ...base, ground: { agl: 0, travel: 0, alpha: 1 } }, 0.05);
check('apron shows on the ground', apron.visible === true && apron.material.opacity > 0.9);
an225.update({ ...base, ground: null }, 0.05);
check('apron hides again', apron.visible === false);
// airframe tremble at full power
step({ ...base, an225Running: true }, 200);
const y1 = g.position.y;
step({ ...base, an225Running: true }, 5);
const y2 = g.position.y;
check('airframe trembles at full power', y1 !== y2 && Math.abs(y2) <= 0.02, `y ${y1.toFixed(4)} → ${y2.toFixed(4)}`);
// budget: meshes, sprites and canvas textures stay reasonable, none over 2048 px
const texSet = new Set();
let meshCount = 0, spriteCount = 0, maxTex = 0;
g.traverse((o) => {
  if (o.isMesh) meshCount++;
  if (o.isSprite) spriteCount++;
  const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
  for (const m of ms) {
    for (const k of ['map', 'roughnessMap', 'bumpMap']) {
      const t = m[k];
      if (t && t.image) { texSet.add(t); maxTex = Math.max(maxTex, t.image.width || 0, t.image.height || 0); }
    }
  }
});
console.log(`  meshes ${meshCount}, sprites ${spriteCount}, canvas textures ${texSet.size}, max texture ${maxTex}px`);
check('mesh count reasonable (< 900)', meshCount < 900, `${meshCount}`);
check('texture count reasonable (< 60)', texSet.size < 60, `${texSet.size}`);
check('no texture over 2048 px', maxTex <= 2048, `${maxTex}px`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
