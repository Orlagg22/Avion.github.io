import * as THREE from 'three';
import { latheX, wallProfile } from './geometry.js';
import { buildNacelleShell } from './engine.js';
import { axle } from './gear.js';

// Antonov An-225 Mriya, procedural, in the same world frame as the quadjet:
// +x aft (nose at x = -42), +y up, +z out along the near wing, 1 unit ≈ 1 m.
// Fuselage axis at y = 4.0, z = -13.5, exactly like the other aircraft, so the
// explored engine (the hero engine at z = 0) is its near inboard engine and the
// five nacelle shells below are the other five D-18T turbofans.
// The An-225 is 84 m long, 88.4 m in span and 18.1 m tall; only one was built.

export const AN225_FUSE_Y = 4.0;
export const AN225_FUSE_Z = -13.5;
export const AN225_LENGTH = 84;
export const AN225_SPAN = 88.4;
// z of each nacelle. The first is the explored (hero) engine; the rest are shells.
export const AN225_ENGINE_Z = [0, 8.5, 17, -27, -35.5, -44];
// x of the nacelle front lip, same as the hero engine
export const AN225_ENGINE_X = -3.2;

const FUSE_KEYS = [
  [-42, 0], [-41.6, 0.9], [-40.5, 1.8], [-38.5, 2.6], [-35, 3.05], [-30, 3.2],
  [28, 3.2], [34, 3.0], [38.5, 2.3], [41, 1.2], [42, 0],
];
const FUSE = new THREE.CatmullRomCurve3(FUSE_KEYS.map(([x, r]) => new THREE.Vector3(x, r, 0)), false, 'centripetal')
  .getPoints(140)
  .map((p) => [p.x, Math.max(0, p.y)]);

function extrudeShape(points, depth, bevel = 0.08) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8,
  });
}

function mat(color, roughness = 0.5, metalness = 0.05, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

/**
 * The Antonov An-225 as a second, complete aircraft: high wing, six engines,
 * twin tail, 32-wheel gear and a nose visor that opens upward.
 * The hero engine is NOT built here: it already hangs at (ENGINE_X, 0, 0),
 * which is this aircraft's near inboard engine station.
 */
export function createAn225() {
  const group = new THREE.Group();

  const white = mat('#e9ebec', 0.42, 0.05); // sober white, like the real Mriya
  const blue = mat('#1f3a6e', 0.4, 0.08); // deep Antonov blue: tail, cheatline, belly stripe
  const yellow = mat('#f2c230', 0.45, 0.05); // a thin Ukrainian-yellow band on each fin
  const grey = mat('#b9bec4', 0.55, 0.05); // wing and tailplane
  const dark = mat('#20242a', 0.6, 0.2); // windows, hold interior
  const steel = mat('#b4b8be', 0.34, 1);
  const chrome = mat('#e2e4e8', 0.12, 1);
  const tyre = mat('#141416', 0.92, 0);
  const hub = mat('#c9ccd1', 0.4, 0.9);
  const gearMat = { steel, chrome, dark: mat('#4a4d54', 0.5, 0.8), tyre, hub };

  // ── fuselage: main tube from the door hinge back; the nose visor is separate ──
  const mainProfile = FUSE.filter(([x]) => x >= -33).map(([x, r]) => [x, r]);
  const inner = mainProfile.map(([x, r]) => [x, Math.max(0, r - 0.12)]);
  const tube = new THREE.Mesh(latheX(wallProfile(mainProfile, inner), 128), white);
  tube.position.set(0, AN225_FUSE_Y, AN225_FUSE_Z);
  group.add(tube);

  // blue cheatline along each side, just under the window line
  for (const side of [1, -1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(58, 0.5, 0.06), blue);
    const y = AN225_FUSE_Y + 1.15;
    // surface z at that height, a touch proud of the skin
    stripe.position.set(-2, y, AN225_FUSE_Z + side * (Math.sqrt(3.2 ** 2 - 1.15 ** 2) + 0.03));
    stripe.rotation.x = side > 0 ? -0.36 : 0.36; // hug the curve: top edge leans in
    group.add(stripe);
  }

  // cockpit hump on the upper deck + its windshield
  const hump = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), white);
  hump.scale.set(5.2, 1.5, 2.7);
  hump.position.set(-36.5, AN225_FUSE_Y + 2.4, AN225_FUSE_Z);
  group.add(hump);
  for (const side of [1, -1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 1.5), dark);
    w.position.set(-40.35, AN225_FUSE_Y + 2.95, AN225_FUSE_Z + side * 1.0);
    w.rotation.z = -0.45;
    w.rotation.y = -side * 0.25;
    group.add(w);
  }

  // ── cargo hold interior, seen when the visor opens ──
  const hold = new THREE.Group();
  const holdTube = new THREE.Mesh(
    latheX([[-41.5, 2.9], [-16, 2.9]], 48),
    new THREE.MeshStandardMaterial({ color: '#17191d', roughness: 0.9, side: THREE.BackSide })
  );
  holdTube.position.set(0, AN225_FUSE_Y, AN225_FUSE_Z);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(26, 0.18, 5.2), mat('#3a3f45', 0.8, 0.1));
  floor.position.set(-28.5, AN225_FUSE_Y - 2.3, AN225_FUSE_Z);
  hold.add(holdTube, floor);
  // a couple of crates already inside the hold
  const crate = mat('#7a6a4f', 0.85, 0);
  const crate2 = mat('#5d6b7a', 0.85, 0);
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 3.4), crate);
  c1.position.set(-24, AN225_FUSE_Y - 0.9, AN225_FUSE_Z - 0.6);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(4, 2.2, 3.0), crate2);
  c2.position.set(-30, AN225_FUSE_Y - 1.1, AN225_FUSE_Z + 0.8);
  hold.add(c1, c2);
  group.add(hold);

  // ── nose visor (the front cargo door): hinged at the top, lifts up ──
  const doorProfile = FUSE.filter(([x]) => x < -33).map(([x, r]) => [x, r]);
  const doorInner = doorProfile.map(([x, r]) => [x, Math.max(0, r - 0.12)]);
  const doorGeo = latheX(wallProfile(doorProfile, doorInner), 96);
  const doorMat = white.clone();
  doorMat.side = THREE.DoubleSide;
  const hinge = new THREE.Group();
  hinge.position.set(-33, AN225_FUSE_Y + 2.9, AN225_FUSE_Z);
  const doorMesh = new THREE.Mesh(doorGeo, doorMat);
  doorMesh.position.set(33, -2.9, 0); // geometry is in world coords; re-centre on the hinge
  hinge.add(doorMesh);
  group.add(hinge);

  // ── high wing: one extruded planform, mounted on the fuselage crown ──
  // shape (x, span offset from the fuselage centreline); tip chord is swept back
  const wingGeo = extrudeShape(
    [[1, -44.2], [5.5, -44.2], [7, 0], [5.5, 44.2], [1, 44.2], [-8, 0]],
    0.9, 0.1
  ).rotateX(Math.PI / 2);
  const wing = new THREE.Mesh(wingGeo, grey);
  wing.position.set(0, AN225_FUSE_Y + 3.2, AN225_FUSE_Z);
  group.add(wing);
  // wingtip navigation lights: red on the far tip, green on the near one
  const tipLight = (z, color) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color }));
    l.position.set(3.2, AN225_FUSE_Y + 2.9, z);
    group.add(l);
  };
  tipLight(AN225_FUSE_Z + 44.2, '#22ff88');
  tipLight(AN225_FUSE_Z - 44.2, '#ff4444');

  // ── pylons + engines: the hero engine is the near inboard one (z = 0) ──
  const pylonGeo = extrudeShape(
    [[-1.5, 6.6], [-3.2, 5.2], [-4.2, 1.8], [-3.4, 1.4], [1.5, 1.5], [3.4, 1.6], [4.6, 2.6], [3.2, 6.4]],
    0.55, 0.1
  );
  const shells = [];
  let heroPylon = null;
  let heroPylonMat = null;
  for (const z of AN225_ENGINE_Z) {
    const pylon = new THREE.Mesh(pylonGeo, white);
    pylon.position.set(0, 0, z - 0.275); // extrude runs 0..0.55 in z: centre it
    group.add(pylon);
    if (z === 0) {
      // the hero engine's pylon: it fades away when the engine is pulled apart,
      // the same way the quadjet's does
      heroPylon = pylon;
      heroPylonMat = white.clone();
      heroPylonMat.transparent = true;
      pylon.material = heroPylonMat;
      continue; // the hero engine hangs here
    }
    const shell = buildNacelleShell();
    shell.position.set(AN225_ENGINE_X, 0, z);
    group.add(shell);
    shells.push(shell);
  }

  // ── twin tail: a high tailplane with a fin on each tip ──
  const tailGeo = extrudeShape(
    [[36.5, -11], [40.5, -11], [41.5, 0], [40.5, 11], [36.5, 11], [33, 0]],
    0.5, 0.08
  ).rotateX(Math.PI / 2);
  const tailplane = new THREE.Mesh(tailGeo, grey);
  tailplane.position.set(0, AN225_FUSE_Y + 2.6, AN225_FUSE_Z);
  group.add(tailplane);
  const finGeo = extrudeShape(
    [[34.5, 6.6], [36, 6.6], [38.5, 15.6], [40.5, 15.6], [41.5, 6.6]],
    0.3, 0.06
  );
  for (const side of [1, -1]) {
    const fin = new THREE.Mesh(finGeo, blue);
    fin.position.set(0, 0, AN225_FUSE_Z + side * 10.5 - 0.15);
    group.add(fin);
    // thin yellow band near the top of each fin
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.34), yellow);
    band.position.set(39.6, 13.9, AN225_FUSE_Z + side * 10.5);
    band.rotation.z = -0.42;
    group.add(band);
  }

  // ── landing gear: 32 wheels — 4 on the nose, 14 on each main tandem bogie ──
  const gear = new THREE.Group();
  const rod = (a, b, r, m) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 12);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
    g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
    return new THREE.Mesh(g, m);
  };
  const GROUND = -2.46;
  const WHEEL_R = 0.53;
  const axleY = GROUND + WHEEL_R;
  // nose gear: two tandem axles
  gear.add(rod([-36, 0.8, AN225_FUSE_Z], [-36, axleY, AN225_FUSE_Z], 0.14, steel));
  for (const x of [-37, -35]) {
    const a = axle(gearMat, [-0.32, 0.32], 0.85);
    a.position.set(x, axleY, AN225_FUSE_Z);
    gear.add(a);
  }
  // main gears: one long tandem bogie per side, 7 axles of 2 wheels each
  for (const side of [1, -1]) {
    const z = AN225_FUSE_Z + side * 4.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.3, 0.5), gearMat.dark);
    beam.position.set(7, axleY + 0.15, z);
    gear.add(beam);
    gear.add(rod([3, 0.8, z], [3, axleY + 0.3, z], 0.16, steel));
    gear.add(rod([11, 0.8, z], [11, axleY + 0.3, z], 0.16, steel));
    gear.add(rod([7, 0.8, z], [7, axleY + 0.3, AN225_FUSE_Z + side * 1.2], 0.1, steel));
    for (let i = 0; i < 7; i++) {
      const a = axle(gearMat, [-0.36, 0.36], 0.85);
      a.position.set(1 + i * 2, axleY, z);
      gear.add(a);
    }
  }
  group.add(gear);

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  let doorT = 0; // 0 shut → 1 fully open
  let doorTarget = 0;
  let lastRev = -1;
  return {
    group,
    shells,
    /** A point that rides with the aircraft (labels and hotspots use these). */
    anchor(at) {
      const o = new THREE.Object3D();
      o.position.set(...at);
      group.add(o);
      return o;
    },
    /** Turn the five shell engines' fans by an angle (rad). */
    spin(da) {
      for (const s of shells) s.userData.rotor.rotation.x += da;
    },
    /** Fade the hero engine's pylon out as the engine is pulled apart (0 assembled → 1 apart). */
    setExplode(ex) {
      const o = 1 - Math.min(1, ex * 3);
      if (heroPylonMat) {
        heroPylonMat.opacity = o;
        heroPylon.visible = o > 0.01;
      }
    },
    /** The nose visor: 0 shut → 1 open (eased in update). */
    setDoor(t) {
      doorTarget = Math.min(1, Math.max(0, t));
    },
    get door() {
      return doorT;
    },
    update(v, dt = 0) {
      const rev = v.reverseAll ?? v.reverse ?? 0;
      if (rev !== lastRev) {
        lastRev = rev;
        for (const s of shells) s.userData.setReverse(rev);
      }
      const want = v.door ?? doorTarget;
      if (Math.abs(want - doorT) > 0.0005) {
        doorT += (want - doorT) * (1 - Math.exp(-dt * 2.2));
        if (Math.abs(want - doorT) <= 0.0005) doorT = want;
      }
      // the visor swings up and back over the fuselage crown (negative z-rotation lifts the nose)
      hinge.rotation.z = -doorT * 1.85;
    },
  };
}
