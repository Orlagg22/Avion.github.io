// Node checks for Noryx Studio v11 (Orla's two screenshots):
//  1. the An-225's six wakes are no longer clipped by the lesson's cutaway
//     plane, so the two near-side engines stop looking dead in Aircraft mode
//  2. all six nacelles the same size (Ø 3.06 m) and all six fans turning at
//     the same speed, with the same Antonov bands on the hero engine
//  3. the nose is not black: visor and rear door sample the light outer
//     skin (not the dark inner wall), the windshield is light glass, the
//     gear-door and windshield frames are mid-grey, and the fill lights
//     lift the nose/belly/wing underside out of the sun's shade
//  4. the wing reads as a wing: soft panel lines, reflective paint, light
//     grey spoiler panels with a gap frame instead of black rectangles
//  5. labels: 0 overlaps in the two screenshot views (front three-quarter
//     and wing from below), cards and hotspot pills alike, plus the phone
// Run with `node verify-an225-v11.mjs`. No browser needed: three.js runs
// headless; only document.createElement('canvas') is stubbed.
import * as THREE from 'three';
import fs from 'node:fs';

const gradientStub = { addColorStop: () => {} };
const ctxStub = new Proxy({}, {
  get: (_t, prop) => {
    if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradientStub;
    return () => ({});
  },
  set: () => true,
});
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctxStub }),
};

const { createAn225, AN225_ENGINE_Z, AN225_ENGINE_SCALE } = await import('./src/scene/an225.js');
const { createAirflow } = await import('./src/scene/airflow.js');
const { clipPlanes } = await import('./src/scene/materials.js');
const { buildEngine, buildNacelleShell } = await import('./src/scene/engine.js');
const { packRailLayout } = await import('./src/ui/labels.js');
const { LABELS } = await import('./src/config.js');
const { AN225_HOTSPOTS, AN225_VIEWS } = await import('./src/data/aircraft.js');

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
// sRGB luminance of a material colour (three stores it linear; read it back as hex)
const srgbLum = (mat) => {
  const hex = mat.color.getHexString();
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const an225 = createAn225();
const g = an225.group;
g.updateMatrixWorld(true);

console.log('── 1. six identical nacelles, Ø 3.06 m ──');
// the shared shell is 3.37 m across; the hero is the lesson engine, whose
// nacelle is the same lathe. Both are scaled by AN225_ENGINE_SCALE.
const shell = buildNacelleShell({ plain: true });
const shellBox = boxOf(shell);
const shellD = Math.max(shellBox.max.y - shellBox.min.y, shellBox.max.z - shellBox.min.z);
const hero = buildEngine();
// the hero nacelle is the engine's widest part (Ø 3.37 m). The whole root's
// box is wider (4.12 m) because offset parts — the thrust arrow, the mounts
// — stick out past the axis, so measure the widest single mesh instead.
let heroD = 0;
{
  const b = new THREE.Box3();
  const sz = new THREE.Vector3();
  hero.root.traverse((o) => {
    if (!o.isMesh) return;
    b.setFromObject(o);
    b.getSize(sz);
    heroD = Math.max(heroD, sz.y, sz.z);
  });
}
console.log(`  shell Ø ${shellD.toFixed(2)} m, hero nacelle Ø ${heroD.toFixed(2)} m, scale ${AN225_ENGINE_SCALE}`);
check('shell Ø 3.37 m before scaling', near(shellD, 3.37, 0.05), `${shellD.toFixed(2)} m`);
check('hero nacelle Ø matches the shell', near(heroD, shellD, 0.06), `${heroD.toFixed(2)} m`);
check('all six nacelles Ø 3.06 m when scaled', near(shellD * AN225_ENGINE_SCALE, 3.06, 0.05), `${(shellD * AN225_ENGINE_SCALE).toFixed(2)} m`);
check('six engine stations', AN225_ENGINE_Z.length === 6, AN225_ENGINE_Z.join(', '));
// the hero's Antonov bands sit at the scaled station, matching the shells'
const heroBandB = find(g, 'an225-hero-band-blue')[0];
const heroBandY = find(g, 'an225-hero-band-yellow')[0];
check('hero wears the Antonov blue band', !!heroBandB, heroBandB ? `x=${heroBandB.position.x.toFixed(2)} r=${heroBandB.geometry.parameters.radiusTop.toFixed(2)}` : '');
check('hero wears the Antonov yellow band', !!heroBandY, heroBandY ? `x=${heroBandY.position.x.toFixed(2)} r=${heroBandY.geometry.parameters.radiusTop.toFixed(2)}` : '');
if (heroBandB) {
  check('blue band radius matches the scaled nacelle', near(heroBandB.geometry.parameters.radiusTop, 1.685 * AN225_ENGINE_SCALE, 0.02));
  check('blue band sits where the shells wear theirs', near(heroBandB.position.x, -3.2 + 2.3 * AN225_ENGINE_SCALE, 0.02));
}

console.log('── 2. six fans, one speed ──');
// spool the five shells up (sequential start, 0.9 s apart; each factor
// approaches 1 at ~1.1/s, so warm up 15 s) then turn them
const v = {
  ground: null, reverseAll: 0, door: 0, rearDoor: 0, crane: 1,
  flaps: 0, slats: 0, spoilers: 0, an225Running: true,
};
for (let i = 0; i < 150; i++) an225.update(v, 0.1);
check('all five shells fully spooled up', an225.startFactors.every((f) => f > 0.98), an225.startFactors.map((f) => f.toFixed(2)).join(', '));
const shellGroups = g.children.filter((o) => o.isGroup && o.userData.rotor && Math.abs(o.position.x + 3.2) < 0.01 && o.position.z !== 0);
check('five shell groups found', shellGroups.length === 5, `${shellGroups.length}`);
const before = shellGroups.map((s) => s.userData.rotor.rotation.x);
an225.spin(0.675);
const deltas = shellGroups.map((s, i) => s.userData.rotor.rotation.x - before[i]);
console.log(`  shell fan deltas: ${deltas.map((d) => d.toFixed(3)).join(', ')} (expect 0.675 each)`);
check('all five shell fans turn the same amount', deltas.every((d) => near(d, 0.675, 0.02)));
// the hero fan turns by the same omega the experience hands both spinners
const s = {
  spin: 1, lpRate: 1, hpRate: 1, lptRate: null, explode: 0, offsets: null, hidden: null,
  xray: 0, focus: null, hover: null, thrustAlpha: 0, hot: 0.16, jet: 0, reverse: 0, stageWeights: {},
};
const fanBefore = hero.fan.rotor.rotation.x;
hero.update(0.5, s);
const heroDelta = hero.fan.rotor.rotation.x - fanBefore;
console.log(`  hero fan delta for dt=0.5 at lpRate 1: ${heroDelta.toFixed(3)} (omega 1.35 rad/s → 0.675)`);
check('hero fan turns at the same rate as the shells', near(heroDelta, 0.675, 0.02));

console.log('── 3. wakes: no cutaway plane on the An-225 ──');
const an225Streams = Array.from({ length: 5 }, () => createAirflow({ clipped: false }));
check('the five shell wakes carry no clipping planes', an225Streams.every((m) => !m.material.clippingPlanes));
const heroStream = createAirflow();
check('the hero wake keeps the shared plane by default (quadjet lesson)', heroStream.material.clippingPlanes === clipPlanes);
const expSrc = fs.readFileSync('./src/experience.js', 'utf8');
check('experience creates the An-225 wakes unclipped', expSrc.includes('createAirflow({ clipped: false, thin: true, halo: 0.65 })')); // v14: thin, still unclipped; v15: halo pulled in
check('experience unclips the hero wake while the Mriya is on screen', expSrc.includes('airflow.material.clippingPlanes = isAn225 ? null : clipPlanes'));
check('experience restores the hero wake on the quadjet', expSrc.includes('airflow.material.clippingPlanes = isAn225 ? null : clipPlanes'));
check('experience scales the hero engine to the An-225 nacelle', expSrc.includes('engine.root.scale.setScalar(isAn225 ? AN225_ENGINE_SCALE : 1)'));

console.log('── 4. nose: no black ──');
// the doors sample the texture: outer skin is v 0..0.5 (canvas bottom
// half, light panels); the inner wall is v 0.5..1 (dark grey). A door
// material whose map offset lands the outer skin in v >= 0.5 is black.
const rearHinge = find(g, 'an225-rear-door')[0];
const rearDoorMesh = rearHinge.children.find((o) => o.isMesh && o.material.map);
const rearMap = rearDoorMesh.material.map;
console.log(`  rear door map: repeat.y=${rearMap.repeat.y} offset.y=${rearMap.offset.y} (outer skin → v' ${rearMap.offset.y.toFixed(2)}..${(rearMap.offset.y + 0.5 * rearMap.repeat.y).toFixed(2)})`);
check('rear door samples the light outer skin, not the dark inner wall', rearMap.offset.y + 0.5 * rearMap.repeat.y < 0.5);
// the visor: find the door mesh by its skin-textured physical material
const doorMats = [];
g.traverse((o) => {
  if (o.isMesh && o.material && o.material.map && o.material.isMeshPhysicalMaterial) doorMats.push(o);
});
const visor = doorMats.find((o) => o.material.map.repeat.y > 0.13 && o.material.map.repeat.y < 0.14);
if (visor) {
  console.log(`  nose visor map: repeat.y=${visor.material.map.repeat.y} offset.y=${visor.material.map.offset.y}`);
  check('nose visor samples the light outer skin', visor.material.map.offset.y + 0.5 * visor.material.map.repeat.y < 0.5);
} else check('nose visor found', false);
// windshield glass and frames, measured where they sit on the nose
const glassMeshes = [];
g.traverse((o) => {
  if (o.isMesh && o.material && o.material.transparent && o.material.isMeshPhysicalMaterial) glassMeshes.push(o);
});
for (const m of glassMeshes) {
  const bb = boxOf(m);
  const cx = (bb.min.x + bb.max.x) / 2;
  if (cx < -30) check(`windshield glass is light, not black (lum ${srgbLum(m.material).toFixed(2)})`, srgbLum(m.material) > 0.05);
}
// no big dark exterior surface on the nose: any mesh whose box is centred
// ahead of x=-30 and bigger than 0.3 m must not wear a near-black material.
// The flight deck, hold and crew deck are interiors (dark by design, only
// seen through glass or an open door), so their subtrees are excluded.
const INTERIOR = new Set(['an225-cockpit', 'an225-hold', 'an225-rest', 'an225-cargo']);
let noseBlack = [];
g.traverse((o) => {
  if (!o.isMesh || !o.material || !o.material.color) return;
  let p = o.parent;
  while (p) { if (INTERIOR.has(p.name)) return; p = p.parent; }
  const bb = boxOf(o);
  const size = new THREE.Vector3();
  bb.getSize(size);
  if (Math.max(size.x, size.y, size.z) < 0.3) return;
  const cx = (bb.min.x + bb.max.x) / 2;
  if (cx < -30 && srgbLum(o.material) < 0.05) noseBlack.push(`${o.name || o.type} lum=${srgbLum(o.material).toFixed(3)}`);
});
check('no large near-black surface on the nose exterior', noseBlack.length === 0, noseBlack.join('; '));
// fill lights: the numbers, and what they do to a nose that faces away from the sun
const envSrc = fs.readFileSync('./src/scene/environment.js', 'utf8');
const hemi = envSrc.match(/HemisphereLight\('([^']*)', '([^']*)', ([\d.]+)\)/);
const fill = envSrc.match(/fillFront = new THREE\.DirectionalLight\('([^']*)', ([\d.]+)\)/);
check('hemisphere fill light present', !!hemi, hemi ? `${hemi[1]} / ${hemi[2]} × ${hemi[3]}` : '');
check('front-below fill light present', !!fill, fill ? `${fill[1]} × ${fill[2]}` : '');
// sun: elevation 12°, azimuth 78.5° → SUN_DIR ≈ (0.20, 0.21, 0.96)
const sunDir = new THREE.Vector3(
  Math.cos(THREE.MathUtils.degToRad(12)) * Math.cos(THREE.MathUtils.degToRad(78.5)),
  Math.sin(THREE.MathUtils.degToRad(12)),
  Math.cos(THREE.MathUtils.degToRad(78.5)) * Math.sin(THREE.MathUtils.degToRad(78.5))
).normalize();
// the fill light sits at (-55, -35, 72): the direction TO it is that vector
const fillDir = new THREE.Vector3(-55, -35, 72).normalize();
const hemiI = hemi ? parseFloat(hemi[3]) : 0;
const fillI = fill ? parseFloat(fill[2]) : 0;
const sunI = 3.0; // the key light's intensity (environment.js: new DirectionalLight(..., 3))
// hemisphere irradiance on a normal: sky colour above, warm concrete bounce
// below (sRGB luminances of the two fill colours, in linear light)
const lumOf = (hex) => {
  const f = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const skyLum = lumOf(hemi[1].slice(1));
const gndLum = lumOf(hemi[2].slice(1));
for (const [name, n] of [['nose underside (0,-1,0)', new THREE.Vector3(0, -1, 0)], ['nose tip (-1,0,0)', new THREE.Vector3(-1, 0, 0)]]) {
  const sun = sunI * Math.max(0, n.dot(sunDir));
  const hemiC = hemiI * (skyLum * (n.y * 0.5 + 0.5) + gndLum * (1 - (n.y * 0.5 + 0.5)));
  const front = fillI * Math.max(0, n.dot(fillDir));
  const total = sun + hemiC + front;
  console.log(`  ${name}: sun ${sun.toFixed(2)} + hemi ${hemiC.toFixed(2)} + fill ${front.toFixed(2)} = ${total.toFixed(2)} (was ${sun.toFixed(2)} before v11)`);
  check(`${name} gets a real lift from the fill (≥ 0.25)`, total >= 0.25);
}

console.log('── 5. wing: volume, not a flat grey plank ──');
const wings = find(g, 'an225-wing');
check('two wing meshes', wings.length === 2);
for (const w of wings) {
  check('wing paint reflects the sky', w.material.envMapIntensity >= 1.1, `envMapIntensity ${w.material.envMapIntensity}`);
  check('wing clearcoat reads as paint', w.material.clearcoat >= 0.45, `clearcoat ${w.material.clearcoat}`);
}
const spoilers = find(g, 'an225-spoiler');
const gaps = find(g, 'an225-spoiler-gap');
check('eight spoiler panels', spoilers.length === 8, `${spoilers.length}`);
check('eight spoiler gap frames', gaps.length === 8, `${gaps.length}`);
if (spoilers.length) {
  const lum = srgbLum(spoilers[0].material);
  console.log(`  spoiler material luminance: ${lum.toFixed(2)} (was 0.02 for #20242a)`);
  check('spoilers are light grey metal, not black rectangles', lum > 0.2);
}
const an225Src = fs.readFileSync('./src/scene/an225.js', 'utf8');
check('wing panel lines softened (chordwise 0.22)', an225Src.includes("rgba(70,76,82,0.22)"));
check('wing panel lines softened (spanwise 0.18)', an225Src.includes("rgba(70,76,82,0.18)"));

console.log('── 6. labels: 0 overlaps in both screenshot views ──');
// project the real anchors through the real cameras, measure the cards
// conservatively (wider/taller than the 10.5 px type ever renders), and run
// the same packer the page runs.
const labelDefs = LABELS.filter((d) => d.set === 'an225');
const subText = (d) => {
  const fake = { cabin: 0, gear: 1, flaps: 0, spoilers: 0, reverse: 0, acView: 'overview' };
  return d.sub ? d.sub(fake) : '';
};
const cardSize = (d, phone = false) => {
  const title = typeof d.title === 'function' ? d.title({}) : d.title;
  const sub = phone ? '' : subText(d);
  const longest = Math.max(title.length, sub.length);
  const w = Math.round(longest * 6.8 + 22); // 10.5 px type renders ≈5.2 px/char
  const h = sub ? 64 : 34;
  return { w, h, title };
};
function projectView(camDef, W, H, acView, phone = false) {
  const camera = new THREE.PerspectiveCamera(camDef.fov, W / H, 0.1, 900);
  camera.position.set(...camDef.pos);
  camera.lookAt(new THREE.Vector3(...camDef.target));
  camera.updateMatrixWorld(true);
  const safe = phone
    ? { left: 6, right: 6, top: 100, bottom: Math.round(H * 0.46) }
    : { left: 272, right: 10, top: 96, bottom: 20 };
  const bounds = { left: safe.left, right: W - safe.right, top: safe.top, bottom: H - safe.bottom, W, H };
  const world = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const cards = [];
  for (const d of labelDefs) {
    const fake = { cabin: 0, gear: 1, flaps: 0, spoilers: 0, reverse: 0, acView, jet: 0 };
    if (d.when && !d.when(fake)) continue;
    world.set(...d.at);
    ndc.copy(world).project(camera);
    if (ndc.z > 1 || ndc.z < -1) continue;
    const sx = (ndc.x * 0.5 + 0.5) * W;
    const sy = (-ndc.y * 0.5 + 0.5) * H;
    if (sx < bounds.left - 60 || sx > bounds.right + 60 || sy < -40 || sy > H + 40) continue;
    const { w, h } = cardSize(d, phone);
    cards.push({ it: d.id, sx, sy, w, h, prio: 0 });
  }
  // hotspot pills, as plane.js places them (raw, before its own de-overlap)
  let pills = [];
  if (acView === 'overview' && !phone) {
    for (const hp of AN225_HOTSPOTS) {
      world.set(...hp.at);
      ndc.copy(world).project(camera);
      if (ndc.z > 1 || ndc.z < -1 || Math.abs(ndc.x) > 0.96 || Math.abs(ndc.y) > 0.94) continue;
      const x = (ndc.x * 0.5 + 0.5) * W;
      const y = (-ndc.y * 0.5 + 0.5) * H;
      const w = Math.round(hp.label.length * 7 + 30);
      const flip = x + w - 14 > W - 6;
      pills.push({ x: flip ? x + 14 - w : x - 14, y: y - 14, w, h: 28 });
    }
  }
  return { cards, pills, bounds };
}
function assertLayout(name, view) {
  const { cards, pills, bounds } = view;
  const placed = packRailLayout(cards, pills, bounds);
  const rects = [...placed.entries()].map(([id, p]) => {
    const c = cards.find((k) => k.it === id);
    return { id, x: p.x, y: p.y, w: c.w, h: c.h };
  });
  let overlaps = 0;
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) overlaps++;
    }
  }
  let pillHits = 0;
  for (const r of rects) {
    for (const p of pills) {
      if (r.x < p.x + p.w && r.x + r.w > p.x && r.y < p.y + p.h && r.y + r.h > p.y) pillHits++;
    }
  }
  const offscreen = rects.filter((r) => r.x < 8 || r.y < 8 || r.x + r.w > bounds.W - 8 || r.y + r.h > bounds.H - 8).length;
  console.log(`  ${name}: ${cards.length} cards, ${pills.length} pills → ${rects.length} placed, ${overlaps} card overlaps, ${pillHits} pill overlaps, ${offscreen} off-screen`);
  check(`${name}: every visible card placed`, rects.length === cards.length, `${rects.length}/${cards.length}`);
  check(`${name}: 0 card-card overlaps`, overlaps === 0);
  check(`${name}: 0 card-pill overlaps`, pillHits === 0);
  check(`${name}: every card inside the viewport`, offscreen === 0);
}
// capture 2: front three-quarter view (the default overview + an orbited
// front-left framing like Orla's screenshot, 1500×800, panel open)
assertLayout('capture 2 · overview (default)', projectView(AN225_VIEWS.overview, 1500, 800, 'overview'));
assertLayout('capture 2 · front-left three-quarter', projectView({ pos: [-70, 9, 55], target: [-8, 4, -13.5], fov: 34 }, 1500, 800, 'overview'));
// capture 1: the wing from below/behind, looking up-forward
assertLayout('capture 1 · wing from below', projectView({ pos: [30, -8, 55], target: [0, 7, -13.5], fov: 36 }, 1500, 800, 'overview'));
assertLayout('capture 1 · wing view (default)', projectView(AN225_VIEWS.wing, 1500, 800, 'wing'));
// the engines view, and a phone (title-only cards)
assertLayout('engines view', projectView(AN225_VIEWS.engines, 1500, 800, 'engines'));
assertLayout('capture 2 · phone', projectView(AN225_VIEWS.overview, 390, 700, 'overview', true));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
