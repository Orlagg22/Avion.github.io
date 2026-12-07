// Node geometry check for the An-225 (v10): GLB-measured corrections —
// fuselage profile (nose taper + tail cone from +14, tip at +37), rear door
// hinge at +28.5, tailplane 30 m span, fins at ±15.0 with chord 30.2→42,
// 1.31 m wheels, nose gear at -31.5, main bogies -7.6…+2.4.
// Run with `node verify-an225-v10.mjs`. No browser needed: three.js geometry
// runs headless; only document.createElement('canvas') is stubbed.
import * as THREE from 'three';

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

const tube = find(g, 'an225-fuselage')[0];
const tubeBox = boxOf(tube);
const fuseD = tubeBox.max.y - tubeBox.min.y;
console.log(`  fuselage (centre section): Ø ${fuseD.toFixed(2)} m, x ${tubeBox.min.x.toFixed(2)}..${tubeBox.max.x.toFixed(2)}`);
check('fuselage Ø 7.0 m', near(fuseD, 7.0, 0.15), `${fuseD.toFixed(2)} m`);
check('centre section runs nose hinge → rear hinge', near(tubeBox.min.x, -33, 0.3) && near(tubeBox.max.x, 34, 0.3), `x ${tubeBox.min.x.toFixed(2)}..${tubeBox.max.x.toFixed(2)}`);
// the tail cone tip is the rear door mesh, not the centre tube
const rearDoorG = find(g, 'an225-rear-door')[0];
const rearBox = boxOf(rearDoorG);
console.log(`  rear door: x ${rearBox.min.x.toFixed(2)}..${rearBox.max.x.toFixed(2)}`);
check('tail cone ends at +37 (fins give the 84 m)', near(rearBox.max.x, 37, 0.6), `x max ${rearBox.max.x.toFixed(2)}`);

console.log('── tail ──');
const fins = find(g, 'an225-fin');
check('two fins', fins.length === 2, `${fins.length}`);
if (fins.length === 2) {
  for (const f of fins) {
    const b = boxOf(f);
    console.log(`  fin: x ${b.min.x.toFixed(1)}..${b.max.x.toFixed(1)} y ${b.min.y.toFixed(1)}..${b.max.y.toFixed(1)} z ${b.min.z.toFixed(1)}..${b.max.z.toFixed(1)}`);
    check('fin chord 30.2 → 42.0', near(b.min.x, 30.2, 0.4) && near(b.max.x, 42.0, 0.4), `x ${b.min.x.toFixed(1)}..${b.max.x.toFixed(1)}`);
    check('fin top 15.6 m (18.1 m overall)', near(b.max.y, 15.6, 0.3), `top ${b.max.y.toFixed(2)}`);
    check('fin at ±15.0 from centreline', near(Math.abs((b.min.z + b.max.z) / 2 - AN225_FUSE_Z), 15.0, 0.4), `z centre ${(b.min.z + b.max.z) / 2 - AN225_FUSE_Z > 0 ? '+' : ''}${((b.min.z + b.max.z) / 2 - AN225_FUSE_Z).toFixed(1)}`);
  }
}
// tailplane: the extruded mesh ~14.4 m chord × 0.5 thick × 30 m span
let tailplane = null;
g.traverse((o) => {
  if (!o.isMesh || tailplane) return;
  const b = boxOf(o);
  const s = new THREE.Vector3(); b.getSize(s);
  if (near(s.z, 30, 0.6) && near(s.x, 14.4, 0.8) && near(s.y, 0.5, 0.3)) tailplane = o;
});
check('tailplane found (30 m span)', !!tailplane);
if (tailplane) {
  const b = boxOf(tailplane);
  console.log(`  tailplane: x ${b.min.x.toFixed(1)}..${b.max.x.toFixed(1)} z ${b.min.z.toFixed(1)}..${b.max.z.toFixed(1)}`);
  check('tailplane LE 22.9 / TE 37.3', near(b.min.x, 22.9, 0.5) && near(b.max.x, 37.3, 0.5), `x ${b.min.x.toFixed(1)}..${b.max.x.toFixed(1)}`);
}

console.log('── rear door ──');
const rearDoor = find(g, 'an225-rear-door')[0];
check('rear door hinge at x=28.5', !!rearDoor && near(rearDoor.position.x, 28.5, 0.1), rearDoor ? `x=${rearDoor.position.x.toFixed(1)}` : 'missing');

console.log('── engines ──');
check('6 engines in AN225_ENGINE_Z', AN225_ENGINE_Z.length === 6, `${AN225_ENGINE_Z.length}`);
const shells = [];
g.traverse((o) => { if (o.userData && o.userData.rotor) shells.push(o); });
console.log(`  nacelle shells in group: ${shells.length} (hero engine is the shared quadjet engine)`);
check('5 shells + hero = 6', shells.length === 5, `${shells.length}`);

console.log('── landing gear ──');
const axles = find(g, 'an225-axle');
console.log(`  axles: ${axles.length} (2 nose + 14 main)`);
check('16 axles', axles.length === 16, `${axles.length}`);
let wheels = 0;
let wheelD = 0;
for (const a of axles) {
  const b = boxOf(a);
  wheelD = Math.max(wheelD, b.max.y - b.min.y);
  wheels += 2; // two wheels per axle
}
console.log(`  wheels: ${wheels}, diameter ${wheelD.toFixed(2)} m`);
check('32 wheels', wheels === 32, `${wheels}`);
check('wheel Ø 1.31 m', near(wheelD, 1.31, 0.05), `${wheelD.toFixed(2)} m`);
const noseAxles = axles.filter((a) => Math.abs(a.position.z - AN225_FUSE_Z) < 0.1)
  .map((a) => a.position.x).sort((p, q) => p - q);
console.log(`  nose axles x: ${noseAxles.map((x) => x.toFixed(1)).join(', ')}`);
check('nose gear at -34 / -32 (v12: GLB door position, was -32.5 / -30.5)', noseAxles.length === 2 && near(noseAxles[0], -34, 0.2) && near(noseAxles[1], -32, 0.2));
const mainAxles = axles.filter((a) => Math.abs(a.position.z - AN225_FUSE_Z) > 0.1)
  .map((a) => a.position.x).sort((p, q) => p - q);
const uniqMain = [...new Set(mainAxles.map((x) => x.toFixed(2)))].map(Number);
console.log(`  main axle stations x: ${uniqMain.map((x) => x.toFixed(1)).join(', ')}`);
check('main bogies -7.6 … +2.4', uniqMain.length === 7 && near(uniqMain[0], -7.6, 0.2) && near(uniqMain[6], 2.4, 0.2), `${uniqMain.length} stations`);
check('main axle spacing 1.67 m', uniqMain.length === 7 && near(uniqMain[1] - uniqMain[0], 1.67, 0.05), uniqMain.length > 1 ? `${(uniqMain[1] - uniqMain[0]).toFixed(2)} m` : '');
// wheels on the ground: axle y + radius == ground (-2.46)
const groundY = -2.46;
const axleYs = [...new Set(axles.map((a) => a.position.y.toFixed(3)))];
console.log(`  axle heights y: ${axleYs.join(', ')} (ground ${groundY}, wheel R 0.655)`);
check('all wheels touch the ground', axleYs.length === 1 && near(Number(axleYs[0]), groundY + 0.655, 0.01), `y=${axleYs[0]}`);

console.log('── buran pylons ──');
const pylons = find(g, 'an225-buran-pylons')[0];
let pxs = [];
if (pylons) pylons.children.forEach((c) => { if (c.geometry && c.geometry.type === 'ExtrudeGeometry') pxs.push(c.position.x); });
console.log(`  pylon x: ${pxs.map((x) => x.toFixed(1)).join(', ')}`);
check('pylons at x=9 and 14 (on the full-diameter section)', pxs.length >= 2 && near(Math.min(...pxs), 9, 0.3) && near(Math.max(...pxs), 14, 0.3), pxs.join(', '));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
