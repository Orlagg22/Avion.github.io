import * as THREE from 'three';
import { latheX, wallProfile, sampleCurve } from './geometry.js';
import { buildNacelleShell } from './engine.js';
import { axle } from './gear.js';

// Antonov An-225 Mriya, procedural, in the same world frame as the quadjet:
// +x aft (nose at x = -42), +y up, +z out along the near wing, 1 unit ≈ 1 m.
// Fuselage axis at y = 4.0, z = -13.5, exactly like the other aircraft, so the
// explored engine (the hero engine at z = 0) is its near inboard engine and the
// five nacelle shells below are the other five D-18T turbofans.
// The An-225 is 84 m long, 88.4 m in span and 18.1 m tall; only one was built.
// Colours follow photos of the real UR-82060 (Antonov Airlines): white fuselage,
// a vivid YELLOW stripe over a strong BLUE cheatline sweeping the whole side,
// WHITE twin fins with the blue globe logo, white D-18T nacelles with a blue
// stripe, light-grey wing tops, dark intakes.

export const AN225_FUSE_Y = 4.0;
export const AN225_FUSE_Z = -13.5;
export const AN225_LENGTH = 84;
export const AN225_SPAN = 88.4;
// z of each nacelle. The first is the explored (hero) engine; the rest are shells.
export const AN225_ENGINE_Z = [0, 8.5, 17, -27, -35.5, -44];
// x of the nacelle front lip, same as the hero engine
export const AN225_ENGINE_X = -3.2;

const FUSE_KEYS = [
  [-42, 0], [-41.7, 1.25], [-40.8, 2.05], [-39.3, 2.65], [-37.5, 3.0], [-35, 3.1], [-30, 3.2],
  [28, 3.2], [34, 3.0], [38.5, 2.3], [41, 1.2], [42, 0],
];
const FUSE = new THREE.CatmullRomCurve3(FUSE_KEYS.map(([x, r]) => new THREE.Vector3(x, r, 0)), false, 'centripetal')
  .getPoints(140)
  .map((p) => [p.x, Math.max(0, p.y)]);
const fuseR = (x) => sampleCurve(FUSE, x);

function extrudeShape(points, depth, bevel = 0.08) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8,
  });
}

function mat(color, roughness = 0.5, metalness = 0.05, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

/** A canvas texture drawn in code — no external images. */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function decal(tex, w, h) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -1 })
  );
}

/** Livery text in Antonov blue on a transparent sheet. */
function liveryText(lines) {
  // lines: [[text, px, weight, spacing], ...]
  return canvasTex(2048, 512, (g) => {
    g.clearRect(0, 0, 2048, 512);
    g.fillStyle = '#1f4fa3';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let y = 110;
    for (const [text, px, weight] of lines) {
      g.font = `${weight} ${px}px Inter, Arial, sans-serif`;
      g.fillText(text, 1024, y);
      y += px + 70;
    }
  });
}

/** Ukrainian flag (blue over yellow) + "МРІЯ" for the nose. */
function noseText() {
  return canvasTex(1024, 256, (g) => {
    g.clearRect(0, 0, 1024, 256);
    g.fillStyle = '#1f4fa3';
    g.font = '700 150px Inter, Arial, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('МРІЯ', 20, 135);
    // the flag, right of the name
    g.fillStyle = '#1f4fa3';
    g.fillRect(700, 55, 260, 70);
    g.fillStyle = '#ffd21f';
    g.fillRect(700, 125, 260, 70);
  });
}

/** Antonov Airlines globe logo for the outer face of each fin.
 * The fins are WHITE in the photo, so the globe and the text are Antonov blue. */
function finLogo() {
  return canvasTex(512, 640, (g) => {
    g.clearRect(0, 0, 512, 640);
    g.strokeStyle = '#1f4fa3';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(256, 210, 150, 0, Math.PI * 2);
    g.stroke();
    // latitude lines and one meridian, like a globe
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(256, 210, 150, 52, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(256, 210, 52, 150, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(106, 210);
    g.lineTo(406, 210);
    g.stroke();
    // stylised "A" rising out of the globe
    g.fillStyle = '#ffd21f';
    g.font = '700 120px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('A', 256, 210);
    g.fillStyle = '#1f4fa3';
    g.font = '700 62px Inter, Arial, sans-serif';
    g.fillText('ANTONOV', 256, 452);
    g.font = '500 40px Inter, Arial, sans-serif';
    g.fillText('A I R L I N E S', 256, 512);
  });
}

/** The flight deck's main panel: teal, with analogue dials and dark screens. */
function panelTexture() {
  return canvasTex(1024, 448, (g, w, h) => {
    g.fillStyle = '#2b7a72';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#256b64';
    g.fillRect(0, 0, w, 26);
    const gauge = (cx, cy, r, label, needle) => {
      g.fillStyle = '#e8ecec';
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#16211f';
      g.beginPath();
      g.arc(cx, cy, r - 5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#e8ecec';
      g.lineWidth = 3;
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
        g.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20));
        g.stroke();
      }
      const a = Math.PI * 0.75 + needle * Math.PI * 1.5;
      g.strokeStyle = '#ff5a3c';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
      g.stroke();
      g.fillStyle = '#e8ecec';
      g.font = '600 22px Inter, Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText(label, cx, cy + r + 26);
    };
    const labels = ['N1', 'EGT', 'N2', 'FF', 'N1', 'EGT', 'N2', 'FF', 'N1', 'EGT', 'N2', 'FF'];
    for (let i = 0; i < 12; i++) {
      const cx = 70 + (i % 6) * 92;
      const cy = i < 6 ? 108 : 300;
      gauge(cx, cy, 36, labels[i], (i * 0.37 + 0.25) % 0.9);
    }
    // centre screens with green engine data
    for (const sx of [560, 760]) {
      g.fillStyle = '#0d2b26';
      g.fillRect(sx, 60, 170, 130);
      g.fillStyle = '#7dffa8';
      g.font = '600 26px monospace';
      g.textAlign = 'left';
      g.fillText('N1  78.4', sx + 14, 100);
      g.fillText('EGT 612°', sx + 14, 135);
      g.fillText('N2  91.2', sx + 14, 170);
    }
    // a row of small square push-buttons along the bottom
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 4 === 0 ? '#f6c945' : '#dfe4e6';
      g.fillRect(40 + i * 60, 390, 34, 34);
    }
  });
}

/** Red seat fabric with a woven diamond pattern. */
function seatTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8e2f2b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#6e201d';
    g.lineWidth = 3;
    for (let i = -8; i < 16; i++) {
      g.beginPath();
      g.moveTo(i * 32, 0);
      g.lineTo(i * 32 + 256, 256);
      g.stroke();
      g.beginPath();
      g.moveTo(i * 32 + 256, 0);
      g.lineTo(i * 32, 256);
      g.stroke();
    }
    g.fillStyle = '#a83a34';
    for (let x = 16; x < w; x += 32) for (let y = 16; y < h; y += 32) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** Overhead / flight-engineer switch panel: dark, dense with toggles. */
function switchTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#1c2126';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 10; c++) {
        const x = 24 + c * 48;
        const y = 30 + r * 52;
        g.fillStyle = (r + c) % 5 === 0 ? '#f6c945' : '#e8ecec';
        g.fillRect(x, y, 10, 26);
        g.fillStyle = '#5a636b';
        g.fillRect(x - 4, y + 10, 18, 5);
      }
    }
    g.fillStyle = '#9aa4ab';
    g.font = '500 15px Inter, Arial, sans-serif';
    g.fillText('HYD · ELEC · FUEL · AIR', 24, 232);
  });
}

/** A stencilled plate for a crate. */
function crateLabel(text) {
  return canvasTex(512, 192, (g, w, h) => {
    g.fillStyle = '#d8d2c4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a3f45';
    g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#2b2f33';
    g.font = '700 52px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(text, w / 2, 82);
    g.font = '500 34px Inter, Arial, sans-serif';
    g.fillText('ANTONOV AIRLINES', w / 2, 140);
  });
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
  const blue = mat('#1f4fa3', 0.4, 0.08); // strong Antonov blue: cheatline, fin logo
  const yellow = mat('#ffd21f', 0.45, 0.05); // strong Ukrainian yellow: stripe over the blue
  const grey = mat('#e6e9ec', 0.5, 0.05); // wing and tailplane: near-white, like the photo
  const dark = mat('#20242a', 0.6, 0.2); // windows, hold interior
  const steel = mat('#b4b8be', 0.34, 1);
  const chrome = mat('#e2e4e8', 0.12, 1);
  const tyre = mat('#141416', 0.92, 0);
  const hub = mat('#c9ccd1', 0.4, 0.9);
  const gearMat = { steel, chrome, dark: mat('#4a4d54', 0.5, 0.8), tyre, hub };
  const panelLine = mat('#5d646b', 0.7, 0.1, { transparent: true, opacity: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#10181f', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.45, side: THREE.DoubleSide,
  });

  // ── fuselage: main tube from the door hinge back; the nose visor is separate ──
  const mainProfile = FUSE.filter(([x]) => x >= -33).map(([x, r]) => [x, r]);
  const inner = mainProfile.map(([x, r]) => [x, Math.max(0, r - 0.12)]);
  const tube = new THREE.Mesh(latheX(wallProfile(mainProfile, inner), 128), white);
  tube.position.set(0, AN225_FUSE_Y, AN225_FUSE_Z);
  group.add(tube);

  // panel lines: a thin dark ring every ~2 m, hugging the skin, plus two long seams
  for (let x = -30; x <= 40; x += 2) {
    const r = fuseR(x);
    if (r < 0.6) continue;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.015, 0.018, 6, 96).rotateY(Math.PI / 2), panelLine);
    ring.position.set(x, AN225_FUSE_Y, AN225_FUSE_Z);
    group.add(ring);
  }
  for (const a of [0.7, 2.44, Math.PI - 0.7, Math.PI + 0.7]) {
    // seams at 40° and 140° on each side, where the skin is a full 3.2 m out
    const seam = new THREE.Mesh(new THREE.BoxGeometry(58, 0.025, 0.025), panelLine);
    seam.position.set(-1, AN225_FUSE_Y + 3.21 * Math.cos(a), AN225_FUSE_Z + 3.21 * Math.sin(a));
    group.add(seam);
  }

  // ── cheatline as GEOMETRY, hugging the fuselage skin ───────────────────────
  // v6 drew it as flat boxes: they sat ~0.03 off a curved surface, only 0.5 m
  // tall, blue ABOVE yellow (backwards vs the photo) and never followed the
  // fuselage curve, so from any angle they read as a smudge or vanished.
  // These ribbons follow the fuselage profile at every station, yellow OVER
  // blue, and sweep up over the nose and down toward the tail, like the photo.
  const CHEAT_Y = [
    [-41, 1.15], [-38, 1.05], [-33, 0.85], [-20, 0.6], [0, 0.55], [15, 0.5],
    [25, 0.15], [32, -0.35], [38, -0.9], [40.5, -1.15],
  ];
  const cheatY = (x) => sampleCurve(CHEAT_Y, x);
  const cheatYellow = mat('#ffd21f', 0.4, 0.05, { side: THREE.DoubleSide });
  const cheatBlue = mat('#1f4fa3', 0.4, 0.05, { side: THREE.DoubleSide });
  /** A band on both fuselage sides, from x0 to x1, between the two height curves
   * (given as offsets from the cheatline centre). `toLocal` maps world coords
   * into the parent's frame (identity for the main fuselage, hinge-relative
   * for the nose visor, which carries its own piece of the stripe). */
  function cheatlineRibbon(parent, toLocal, x0, x1, topOff, botOff, material) {
    const positions = [];
    const indices = [];
    const stations = [];
    for (let x = x0; x <= x1 + 0.001; x += 1.5) stations.push(Math.min(x, x1));
    for (const side of [1, -1]) {
      const base = positions.length / 3;
      for (const x of stations) {
        const r = Math.max(0.4, fuseR(x));
        const yt = Math.min(cheatY(x) + topOff, r * 0.92);
        const yb = Math.max(cheatY(x) + botOff, -r * 0.92);
        const zt = Math.sqrt(Math.max(0.05, r * r - yt * yt)) + 0.08;
        const zb = Math.sqrt(Math.max(0.05, r * r - yb * yb)) + 0.08;
        positions.push(...toLocal([x, AN225_FUSE_Y + yt, AN225_FUSE_Z + side * zt]));
        positions.push(...toLocal([x, AN225_FUSE_Y + yb, AN225_FUSE_Z + side * zb]));
      }
      for (let i = 0; i < stations.length - 1; i++) {
        const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    parent.add(mesh);
    return mesh;
  }
  const id3 = (p) => p;
  // main fuselage: yellow stripe on top, blue band below it, nose hinge → tail tip
  cheatlineRibbon(group, id3, -33, 40.5, 0.22, -0.22, cheatYellow);
  cheatlineRibbon(group, id3, -33, 40.5, -0.22, -1.12, cheatBlue);
  // pale-grey belly panel
  const belly = new THREE.Mesh(new THREE.BoxGeometry(58, 0.06, 1.3), mat('#c9ced4', 0.6, 0.05));
  belly.position.set(-1, AN225_FUSE_Y - 3.16, AN225_FUSE_Z);
  group.add(belly);

  // ── livery decals (canvas textures, no external images) ──
  const sideDecal = (tex, w, h, x, y, side) => {
    const wrap = new THREE.Group();
    const m = decal(tex, w, h);
    if (side < 0) m.rotation.y = Math.PI;
    wrap.add(m);
    const dy = y - AN225_FUSE_Y;
    const surf = Math.sqrt(Math.max(0.1, fuseR(x) ** 2 - dy ** 2)) + 0.04;
    wrap.position.set(x, y, AN225_FUSE_Z + side * surf);
    wrap.rotation.x = -side * Math.atan2(dy, surf);
    group.add(wrap);
    return wrap;
  };
  const titlesTex = liveryText([
    ['ANTONOV 225', 150, 700],
    ['INTERNATIONAL CARGO TRANSPORTER', 58, 600],
  ]);
  for (const side of [1, -1]) sideDecal(titlesTex, 10, 1.7, -24, AN225_FUSE_Y + 1.3, side);
  const noseTex = noseText();
  for (const side of [1, -1]) sideDecal(noseTex, 2.4, 0.6, -39.3, AN225_FUSE_Y + 1.55, side);
  const regTex = liveryText([['UR-82060', 170, 700]]);
  for (const side of [1, -1]) sideDecal(regTex, 3.6, 0.9, 36, AN225_FUSE_Y + 1.2, side);

  // crew doors (outline + handle, canvas) on each side, just behind the visor
  const doorTex = canvasTex(256, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#3a3f45';
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(14, 14, w - 28, h - 28, 26);
    g.stroke();
    g.fillStyle = '#2a4d8f';
    g.beginPath();
    g.roundRect(w - 62, h / 2 - 14, 34, 28, 6);
    g.fill();
    g.fillStyle = '#2a4d8f';
    g.font = '600 26px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('CREW', w / 2, 52);
  });
  for (const side of [1, -1]) sideDecal(doorTex, 1.15, 1.7, -31.5, AN225_FUSE_Y + 0.6, side);

  // small upper-deck windows on the hump (crew deck, not passengers) + two on the fuselage
  const win = (x, y, z, w = 0.55, h = 0.38, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), dark);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    group.add(m);
    return m;
  };
  for (const side of [1, -1]) {
    for (const x of [-38.6, -37.2, -35.8]) win(x, AN225_FUSE_Y + 2.95, AN225_FUSE_Z + side * 2.48, 0.55, 0.38, -side * 0.3);
    win(-31, AN225_FUSE_Y + 1.6, AN225_FUSE_Z + side * 2.79, 0.5, 0.36, -side * 0.5);
    win(-29.2, AN225_FUSE_Y + 1.6, AN225_FUSE_Z + side * 2.79, 0.5, 0.36, -side * 0.5);
  }

  // antennas: small fins on the crown and the belly
  const antenna = (x, y, z, flip = 1) => {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.07), white);
    a.position.set(x, y, z);
    a.rotation.z = -0.45 * flip;
    group.add(a);
  };
  antenna(-12, AN225_FUSE_Y + 3.3, AN225_FUSE_Z);
  antenna(8, AN225_FUSE_Y + 3.3, AN225_FUSE_Z);
  antenna(26, AN225_FUSE_Y + 3.25, AN225_FUSE_Z);
  antenna(0, AN225_FUSE_Y - 3.3, AN225_FUSE_Z, -1);
  antenna(20, AN225_FUSE_Y - 3.25, AN225_FUSE_Z, -1);
  // pitot tubes on the nose, one each side
  for (const side of [1, -1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8).rotateZ(Math.PI / 2), chrome);
    p.position.set(-41.3, AN225_FUSE_Y + 0.4, AN225_FUSE_Z + side * 1.35);
    group.add(p);
  }

  // ── cockpit hump: the top cap leaves a wedge open at the front, glazed over,
  // so the flight deck inside can be seen from outside ──
  const humpLower = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 1.23, Math.PI - 1.23), white);
  humpLower.scale.set(5.6, 1.65, 2.85);
  humpLower.position.set(-36.5, AN225_FUSE_Y + 2.4, AN225_FUSE_Z);
  group.add(humpLower);
  const humpUpper = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 16, 0.42, Math.PI * 2 - 0.84, 0, 1.23), white);
  humpUpper.scale.copy(humpLower.scale);
  humpUpper.position.copy(humpLower.position);
  group.add(humpUpper);
  // glazed windshield: a curved glass wedge that exactly fills the opening in
  // the hump's top cap, so the flight deck shows through from outside
  const glassWedge = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 16, -0.42, 0.84, 0, 1.23), glassMat);
  glassWedge.scale.set(5.62, 1.67, 2.87);
  glassWedge.position.copy(humpLower.position);
  group.add(glassWedge);
  // dark frames over the glass, suggesting the separate panes
  for (const side of [1, -1]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), dark);
    mullion.position.set(-41.1, AN225_FUSE_Y + 3.0, AN225_FUSE_Z + side * 1.2);
    mullion.rotation.y = side * 0.6;
    group.add(mullion);
  }
  const centrePost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), dark);
  centrePost.position.set(-41.35, AN225_FUSE_Y + 3.1, AN225_FUSE_Z);
  centrePost.rotation.z = -0.3;
  group.add(centrePost);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.4), dark);
  brow.position.set(-41.2, AN225_FUSE_Y + 3.75, AN225_FUSE_Z);
  brow.rotation.z = -0.3;
  group.add(brow);

  // ── flight deck, inside the hump (seen through the glass, and from the cockpit view) ──
  const cockpit = new THREE.Group();
  cockpit.name = 'an225-cockpit';
  const ckDark = mat('#2a2f34', 0.7, 0.1);
  const ckTeal = new THREE.MeshStandardMaterial({ map: panelTexture(), roughness: 0.55, metalness: 0.05 });
  const seatMat = new THREE.MeshStandardMaterial({ map: seatTexture(), roughness: 0.85, metalness: 0 });
  const swMat = new THREE.MeshStandardMaterial({ map: switchTexture(), roughness: 0.6, metalness: 0.05 });
  const ckFloor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 3.0), mat('#3a3f45', 0.85, 0.05));
  ckFloor.position.set(-36.5, AN225_FUSE_Y + 1.65, AN225_FUSE_Z);
  cockpit.add(ckFloor);
  // main instrument panel (teal, analogue dials) + glareshield
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.3, 3.0), ckDark);
  panel.position.set(-40.0, AN225_FUSE_Y + 2.35, AN225_FUSE_Z);
  cockpit.add(panel);
  const panelFace = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.25), ckTeal);
  panelFace.position.set(-39.88, AN225_FUSE_Y + 2.35, AN225_FUSE_Z);
  panelFace.rotation.y = Math.PI / 2;
  cockpit.add(panelFace);
  const glare = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 3.2), ckDark);
  glare.position.set(-39.9, AN225_FUSE_Y + 3.0, AN225_FUSE_Z);
  cockpit.add(glare);
  // centre pedestal with SIX thrust levers
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.95), ckDark);
  pedestal.position.set(-39.0, AN225_FUSE_Y + 2.1, AN225_FUSE_Z);
  cockpit.add(pedestal);
  for (let i = 0; i < 6; i++) {
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.13), steel);
    lever.position.set(-39.15, AN225_FUSE_Y + 2.85, AN225_FUSE_Z - 0.35 + i * 0.14);
    lever.rotation.z = -0.35;
    cockpit.add(lever);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), dark);
    knob.position.set(-39.28, AN225_FUSE_Y + 3.18, AN225_FUSE_Z - 0.35 + i * 0.14);
    cockpit.add(knob);
  }
  // two yokes + two red pilot seats
  for (const side of [1, -1]) {
    const z = AN225_FUSE_Z + side * 0.95;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 10), ckDark);
    column.position.set(-38.6, AN225_FUSE_Y + 2.4, z);
    column.rotation.z = 0.5;
    cockpit.add(column);
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 8, 20, Math.PI), ckDark);
    yoke.position.set(-38.85, AN225_FUSE_Y + 2.75, z);
    yoke.rotation.set(0, Math.PI / 2, 0);
    cockpit.add(yoke);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.72), seatMat);
    base.position.set(-37.6, AN225_FUSE_Y + 1.95, z);
    cockpit.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.72), seatMat);
    back.position.set(-37.2, AN225_FUSE_Y + 2.5, z);
    back.rotation.z = 0.18;
    cockpit.add(back);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.5), seatMat);
    head.position.set(-37.1, AN225_FUSE_Y + 3.15, z);
    cockpit.add(head);
    // side consoles
    const console = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.35), ckDark);
    console.position.set(-38.2, AN225_FUSE_Y + 2.0, AN225_FUSE_Z + side * 1.65);
    cockpit.add(console);
  }
  // overhead panel with rows of switches
  const overhead = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.7), ckDark);
  overhead.position.set(-37.6, AN225_FUSE_Y + 3.72, AN225_FUSE_Z);
  cockpit.add(overhead);
  const overheadFace = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.6), swMat);
  overheadFace.position.set(-37.6, AN225_FUSE_Y + 3.66, AN225_FUSE_Z);
  overheadFace.rotation.x = Math.PI / 2;
  cockpit.add(overheadFace);
  // flight-engineer station behind the pilots, on the starboard wall
  const fePanel = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 0.16), ckDark);
  fePanel.position.set(-34.6, AN225_FUSE_Y + 2.6, AN225_FUSE_Z - 1.35);
  cockpit.add(fePanel);
  const feFace = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.4), swMat);
  feFace.position.set(-34.6, AN225_FUSE_Y + 2.6, AN225_FUSE_Z - 1.26);
  cockpit.add(feFace);
  const feSeat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 0.6), seatMat);
  feSeat.position.set(-34.6, AN225_FUSE_Y + 1.95, AN225_FUSE_Z - 1.1);
  cockpit.add(feSeat);
  const feBack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.18), seatMat);
  feBack.position.set(-34.3, AN225_FUSE_Y + 2.45, AN225_FUSE_Z - 1.1);
  cockpit.add(feBack);
  // warm cabin light so the deck reads from outside the glass
  const ckLight = new THREE.PointLight('#fff2d8', 6, 7, 1.5);
  ckLight.position.set(-37, AN225_FUSE_Y + 3.3, AN225_FUSE_Z);
  cockpit.add(ckLight);
  group.add(cockpit);

  // ── cargo hold interior, seen when the visor opens ──
  const hold = new THREE.Group();
  hold.name = 'an225-hold';
  const holdTube = new THREE.Mesh(
    latheX([[-41.5, 2.9], [-16, 2.9]], 48),
    new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.9, side: THREE.BackSide })
  );
  holdTube.position.set(0, AN225_FUSE_Y, AN225_FUSE_Z);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.18, 4.2), mat('#3a3f45', 0.8, 0.1));
  floor.position.set(-26, AN225_FUSE_Y - 2.25, AN225_FUSE_Z);
  hold.add(holdTube, floor);
  // frames (ribs) along the walls and roof, every ~2 m
  const ribMat = mat('#2c3138', 0.8, 0.1);
  for (let x = -40; x <= -18; x += 2) {
    for (const side of [1, -1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), ribMat);
      post.position.set(x, AN225_FUSE_Y, AN225_FUSE_Z + side * 2.6);
      hold.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 4.6), ribMat);
    beam.position.set(x, AN225_FUSE_Y + 2.2, AN225_FUSE_Z);
    hold.add(beam);
  }
  // blue cargo rails and tie-down anchors on the floor
  const railMat = mat('#2456a8', 0.5, 0.2);
  for (const side of [1, -1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.07, 0.28), railMat);
    rail.position.set(-26, AN225_FUSE_Y - 2.12, AN225_FUSE_Z + side * 1.6);
    hold.add(rail);
    for (let x = -35; x <= -17; x += 3) {
      const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), dark);
      anchor.position.set(x, AN225_FUSE_Y - 2.1, AN225_FUSE_Z + side * 1.6);
      hold.add(anchor);
    }
  }
  // ceiling light strips + a warm light so the hold is never a black hole
  const stripMat = new THREE.MeshBasicMaterial({ color: '#fff2cf' });
  for (const side of [1, -1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(24, 0.08, 0.3), stripMat);
    strip.position.set(-28.5, AN225_FUSE_Y + 2.5, AN225_FUSE_Z + side * 1.2);
    hold.add(strip);
  }
  const holdLight = new THREE.PointLight('#ffe9b8', 30, 34, 1.6);
  holdLight.position.set(-28, AN225_FUSE_Y + 1.8, AN225_FUSE_Z);
  hold.add(holdLight);
  // overhead crane at the back of the hold: bridge, hoist, cable and hook
  const crane = new THREE.Group();
  crane.name = 'an225-crane';
  const craneYellow = mat('#e8b93a', 0.5, 0.2);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 4.4), craneYellow);
  bridge.position.set(-18, AN225_FUSE_Y + 2.0, AN225_FUSE_Z);
  crane.add(bridge);
  const hoist = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.0), mat('#3a3f45', 0.6, 0.3));
  hoist.position.set(-18, AN225_FUSE_Y + 1.5, AN225_FUSE_Z);
  crane.add(hoist);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), dark);
  cable.position.set(-18, AN225_FUSE_Y + 0.3, AN225_FUSE_Z);
  crane.add(cable);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), steel);
  hook.position.set(-18, AN225_FUSE_Y - 0.6, AN225_FUSE_Z);
  crane.add(hook);
  for (const side of [1, -1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(23, 0.12, 0.18), craneYellow);
    rail.position.set(-28.5, AN225_FUSE_Y + 2.3, AN225_FUSE_Z + side * 2.0);
    crane.add(rail);
  }
  hold.add(crane);
  // cargo: a big finned generator on skids, strapped down, plus two crated loads
  const cargo = new THREE.Group();
  cargo.name = 'an225-cargo';
  const genBody = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 6, 24).rotateZ(Math.PI / 2), mat('#4a5a52', 0.5, 0.6));
  genBody.position.set(-27, AN225_FUSE_Y - 0.9, AN225_FUSE_Z + 0.4);
  cargo.add(genBody);
  for (let i = 0; i < 8; i++) {
    const fin = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.045, 8, 32).rotateY(Math.PI / 2), mat('#3c4a43', 0.5, 0.6));
    fin.position.set(-29.5 + i * 0.72, AN225_FUSE_Y - 0.9, AN225_FUSE_Z + 0.4);
    cargo.add(fin);
  }
  const genBox = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 1.8), mat('#5d6b7a', 0.8, 0.1));
  genBox.position.set(-23.6, AN225_FUSE_Y - 1.1, AN225_FUSE_Z + 0.4);
  cargo.add(genBox);
  const skid = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 2.6), mat('#6b5a3e', 0.85, 0));
  skid.position.set(-27, AN225_FUSE_Y - 2.05, AN225_FUSE_Z + 0.4);
  cargo.add(skid);
  // straps over the generator
  const strapMat = mat('#1e2124', 0.9, 0);
  for (const x of [-29.5, -27, -24.5]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.7), strapMat);
    strap.position.set(x, AN225_FUSE_Y + 0.28, AN225_FUSE_Z + 0.4);
    cargo.add(strap);
    const strapSide = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.06), strapMat);
    strapSide.position.set(x, AN225_FUSE_Y - 0.85, AN225_FUSE_Z + 1.78);
    cargo.add(strapSide);
  }
  const genLabel = decal(crateLabel('GENERADOR · 120 t'), 2.4, 0.9);
  genLabel.position.set(-23.6, AN225_FUSE_Y - 1.1, AN225_FUSE_Z + 1.32);
  cargo.add(genLabel);
  // crates with corner posts and stencilled plates
  const crate = mat('#7a6a4f', 0.85, 0);
  const crate2 = mat('#5d6b7a', 0.85, 0);
  const mkCrate = (x, y, z, w, h, d, m, label) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    g.add(box);
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, h + 0.06, 0.12), dark);
      post.position.set(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06));
      g.add(post);
    }
    const plate = decal(crateLabel(label), 1.8, 0.68);
    plate.position.set(0, 0.2, d / 2 + 0.02);
    g.add(plate);
    g.position.set(x, y, z);
    return g;
  };
  cargo.add(mkCrate(-24, AN225_FUSE_Y - 0.9, AN225_FUSE_Z - 1.2, 5, 2.6, 3.4, crate, 'TURBINA · 85 t'));
  cargo.add(mkCrate(-33.5, AN225_FUSE_Y - 1.1, AN225_FUSE_Z + 1.0, 4, 2.2, 3.0, crate2, 'REPUESTOS'));
  hold.add(cargo);
  group.add(hold);

  // loading ramp: stowed flat on the hold floor, slides out and tilts down as the door opens
  const ramp = new THREE.Group();
  ramp.name = 'an225-ramp';
  const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(8, 0.14, 4.4), mat('#8a8f96', 0.7, 0.2));
  rampMesh.position.set(-4, 0.15, 0);
  ramp.add(rampMesh);
  for (const side of [1, -1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(8, 0.22, 0.12), yellow);
    edge.position.set(-4, 0.15, side * 2.2);
    ramp.add(edge);
  }
  ramp.position.set(-27, AN225_FUSE_Y - 2.2, AN225_FUSE_Z);
  group.add(ramp);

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
  // the visor carries its own piece of the cheatline, so the stripe runs
  // unbroken over the nose and lifts with the door when it opens
  const hingeLocal = (p) => [p[0] + 33, p[1] - (AN225_FUSE_Y + 2.9), p[2] - AN225_FUSE_Z];
  cheatlineRibbon(hinge, hingeLocal, -41, -33, 0.22, -0.22, cheatYellow);
  cheatlineRibbon(hinge, hingeLocal, -41, -33, -0.22, -1.12, cheatBlue);
  group.add(hinge);

  // ── high wing: inner panels with slight dihedral, outer panels with anhedral ──
  const chordAt = (z) => {
    const t = Math.min(1, Math.abs(z) / 44.2);
    return [-8 + 9 * t, 7 - 1.5 * t]; // [leading edge, trailing edge] at this span station
  };
  const wingY = (z) => {
    const a = Math.abs(z);
    return AN225_FUSE_Y + 3.2 + (a <= 30 ? 0.05 * a : 1.5 - 0.07 * (a - 30));
  };
  const wingPanel = (z0, z1, tilt, yBase) => {
    const [le0, te0] = chordAt(z0);
    const [le1, te1] = chordAt(z1);
    const geo = extrudeShape([[le0, z0], [te0, z0], [te1, z1], [le1, z1]], 0.9, 0.08).rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, grey);
    m.position.set(0, yBase, AN225_FUSE_Z);
    m.rotation.x = tilt;
    group.add(m);
    return m;
  };
  const WING_TOP = AN225_FUSE_Y + 3.2;
  wingPanel(0, 30, -0.05, WING_TOP);
  wingPanel(-30, 0, 0.05, WING_TOP);
  wingPanel(30, 44.2, 0.07, WING_TOP + 1.5);
  wingPanel(-44.2, -30, -0.07, WING_TOP + 1.5);
  // slats (leading edge), flaps (trailing edge, in two segments), spoilers, track fairings
  const wingStrip = (x, y, z, w, h, d, m, rx = 0) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    s.position.set(x, y, z);
    s.rotation.x = rx;
    group.add(s);
    return s;
  };
  for (const side of [1, -1]) {
    const sgn = side;
    const tiltAt = (z) => (Math.abs(z) <= 30 ? -sgn * 0.05 : sgn * 0.07);
    for (const zc of [7, 21, 35]) {
      const [le] = chordAt(zc);
      wingStrip(le - 0.45, wingY(zc) + 0.05, AN225_FUSE_Z + sgn * zc, 1.0, 0.22, 13.5, mat('#aab0b6', 0.55, 0.05), tiltAt(zc));
    }
    for (const zc of [7.5, 22.5]) {
      const [, te] = chordAt(zc);
      wingStrip(te - 0.7, wingY(zc) - 0.28, AN225_FUSE_Z + sgn * zc, 1.7, 0.16, 14.5, mat('#aab0b6', 0.55, 0.05), tiltAt(zc));
    }
    wingStrip(chordAt(15)[1] - 0.7, wingY(15) - 0.28, AN225_FUSE_Z + sgn * 15, 1.7, 0.18, 0.2, dark);
    for (const zc of [8, 14, 20, 26]) {
      wingStrip(3, wingY(zc) + 0.03, AN225_FUSE_Z + sgn * zc, 1.2, 0.05, 2.2, dark, tiltAt(zc));
    }
    // panel lines on the wing top, so it reads as a wing and not a flat slab
    for (const xs of [-3.5, 2.5]) {
      for (const zc of [7.5, 22.5, 37]) {
        wingStrip(xs, wingY(zc) + 0.05, AN225_FUSE_Z + sgn * zc, 0.05, 0.03, 14.5, panelLine, tiltAt(zc));
      }
    }
    for (const zc of [14, 28]) {
      const [le, te] = chordAt(zc);
      wingStrip((le + te) / 2, wingY(zc) + 0.05, AN225_FUSE_Z + sgn * zc, te - le, 0.03, 0.06, panelLine, tiltAt(zc));
    }
    for (const zc of [10, 20, 28]) {
      const fair = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), grey);
      fair.scale.set(1.4, 0.32, 0.5);
      fair.position.set(2, wingY(zc) - 0.95, AN225_FUSE_Z + sgn * zc);
      group.add(fair);
    }
    // fuel cap on the tip
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16), dark);
    cap.position.set(3.2, wingY(44.2) + 0.05, AN225_FUSE_Z + sgn * 44.2);
    group.add(cap);
  }

  // navigation lights: red far tip, green near tip, white strobe on the tail
  const navRedMat = new THREE.MeshBasicMaterial({ color: '#ff4444', transparent: true, opacity: 0.95 });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: '#22ff88', transparent: true, opacity: 0.95 });
  const navWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.15 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff2222', transparent: true, opacity: 0.15 });
  const tipLight = (z, m) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), m);
    l.position.set(3.4, wingY(44.2) + 0.1, z);
    group.add(l);
  };
  tipLight(AN225_FUSE_Z + 44.2, navGreenMat);
  tipLight(AN225_FUSE_Z - 44.2, navRedMat);
  const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), navWhiteMat);
  tailLight.position.set(41.2, AN225_FUSE_Y + 1.15, AN225_FUSE_Z);
  group.add(tailLight);
  for (const [x, y] of [[6, AN225_FUSE_Y + 3.28], [6, AN225_FUSE_Y - 3.28]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), beaconMat);
    b.position.set(x, y, AN225_FUSE_Z);
    group.add(b);
  }

  // ── pylons + engines: the hero engine is the near inboard one (z = 0) ──
  // the pylon's top meets the wing underside, which rises with span, so each
  // station gets its own pylon with a rounded leading edge
  const pylonGeo = (topY) => extrudeShape(
    [[-1.2, topY], [-2.4, topY - 0.15], [-3.3, topY - 0.9], [-3.9, topY - 2.3], [-4.15, 1.8], [-3.9, 1.55], [-3.2, 1.35], [0.5, 1.45], [2.8, 1.6], [4.2, 2.4], [4.5, 3.8], [3.6, topY - 0.9], [2.6, topY - 0.15]],
    0.55, 0.1
  );
  const shells = [];
  let heroPylon = null;
  let heroPylonMat = null;
  for (const z of AN225_ENGINE_Z) {
    const rel = Math.abs(z - AN225_FUSE_Z);
    const topY = wingY(rel) - 0.95;
    const pylon = new THREE.Mesh(pylonGeo(topY), white);
    pylon.position.set(0, 0, z - 0.275); // extrude runs 0..0.55 in z: centre it
    group.add(pylon);
    // fairing where the pylon meets the wing
    const fair = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), white);
    fair.scale.set(2.2, 0.4, 0.45);
    fair.position.set(0.5, topY + 0.05, z);
    group.add(fair);
    if (z === 0) {
      // the hero engine's pylon: it fades away when the engine is pulled apart,
      // the same way the quadjet's does
      heroPylon = pylon;
      heroPylonMat = white.clone();
      heroPylonMat.transparent = true;
      pylon.material = heroPylonMat;
      continue; // the hero engine hangs here
    }
    // v7: plain white nacelles (the quadjet's indigo/red livery used to bleed
    // onto these shells) with the An-225's own blue band and yellow stripe
    const shell = buildNacelleShell({ plain: true });
    shell.position.set(AN225_ENGINE_X, 0, z);
    const bandB = new THREE.Mesh(new THREE.CylinderGeometry(1.69, 1.69, 0.55, 48, 1, true).rotateZ(Math.PI / 2), blue);
    bandB.position.set(2.3, 0, 0);
    shell.add(bandB);
    const bandY = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 48, 1, true).rotateZ(Math.PI / 2), yellow);
    bandY.position.set(2.68, 0, 0);
    shell.add(bandY);
    // spinner tip cone + a dark intake ring, so the fan face reads from the front
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 16).rotateZ(Math.PI / 2), chrome);
    tip.position.set(-0.15, 0, 0);
    shell.add(tip);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.05, 10, 64).rotateY(Math.PI / 2), steel);
    ring.position.set(0.06, 0, 0);
    shell.add(ring);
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
  const elevLine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 21), panelLine);
  elevLine.position.set(40.2, AN225_FUSE_Y + 2.95, AN225_FUSE_Z);
  group.add(elevLine);
  const finGeo = extrudeShape(
    [[34.5, 6.6], [36, 6.6], [38.5, 15.6], [40.5, 15.6], [41.5, 6.6]],
    0.3, 0.06
  );
  const logoTex = finLogo();
  for (const side of [1, -1]) {
    // fins are WHITE in the photo, with the blue logo and a yellow band
    const fin = new THREE.Mesh(finGeo, white);
    fin.position.set(0, 0, AN225_FUSE_Z + side * 10.5 - 0.15);
    group.add(fin);
    // thin yellow band near the top of each fin
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.34), yellow);
    band.position.set(39.6, 13.9, AN225_FUSE_Z + side * 10.5);
    band.rotation.z = -0.42;
    group.add(band);
    // rudder separation line on the outer face
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 7.2, 0.05), panelLine);
    rudder.position.set(39.9, 11.0, AN225_FUSE_Z + side * 10.68);
    rudder.rotation.z = -0.18;
    group.add(rudder);
    // Antonov Airlines globe logo on the outer face
    const logo = decal(logoTex, 3.0, 3.75);
    if (side < 0) logo.rotation.y = Math.PI;
    logo.position.set(38.0, 10.6, AN225_FUSE_Z + side * 10.68);
    group.add(logo);
    // fin tip cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.34), white);
    cap.position.set(39.5, 15.65, AN225_FUSE_Z + side * 10.5);
    cap.rotation.z = -0.42;
    group.add(cap);
  }

  // ── landing gear: 32 wheels — 4 on the nose, 14 on each main tandem bogie ──
  const gear = new THREE.Group();
  gear.name = 'an225-gear';
  const rod = (a, b, r, m) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 12);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()));
    g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
    return new THREE.Mesh(g, m);
  };
  const addCaps = (a, z0) => {
    for (const s of [1, -1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 16).rotateX(Math.PI / 2), hub);
      cap.position.set(0, 0, s * z0);
      a.add(cap);
    }
    a.name = 'an225-axle';
  };
  const GROUND = -2.46;
  const WHEEL_R = 0.53;
  const axleY = GROUND + WHEEL_R;
  // nose gear: two tandem axles, chrome piston, taxi lights on the leg
  gear.add(rod([-36, 0.8, AN225_FUSE_Z], [-36, axleY + 0.6, AN225_FUSE_Z], 0.14, steel));
  gear.add(rod([-36, axleY + 0.75, AN225_FUSE_Z], [-36, axleY + 0.05, AN225_FUSE_Z], 0.09, chrome));
  gear.add(rod([-36, axleY + 0.5, AN225_FUSE_Z], [-34.6, 0.6, AN225_FUSE_Z], 0.05, steel)); // drag brace
  for (const x of [-37, -35]) {
    const a = axle(gearMat, [-0.32, 0.32], 0.85);
    a.position.set(x, axleY, AN225_FUSE_Z);
    addCaps(a, 0.5);
    gear.add(a);
  }
  const taxiMat = new THREE.MeshBasicMaterial({ color: '#fff6c8' });
  for (const side of [1, -1]) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), taxiMat);
    t.position.set(-36.7, axleY + 1.15, AN225_FUSE_Z + side * 0.22);
    gear.add(t);
  }
  // main gears: one long tandem bogie per side, 7 axles of 2 wheels each
  for (const side of [1, -1]) {
    const z = AN225_FUSE_Z + side * 4.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.3, 0.5), gearMat.dark);
    beam.position.set(7, axleY + 0.15, z);
    gear.add(beam);
    gear.add(rod([3, 0.8, z], [3, axleY + 0.3, z], 0.16, steel));
    gear.add(rod([11, 0.8, z], [11, axleY + 0.3, z], 0.16, steel));
    gear.add(rod([3, axleY + 0.75, z], [3, axleY + 0.05, z], 0.1, chrome));
    gear.add(rod([11, axleY + 0.75, z], [11, axleY + 0.05, z], 0.1, chrome));
    gear.add(rod([7, 0.8, z], [7, axleY + 0.3, AN225_FUSE_Z + side * 1.2], 0.1, steel));
    gear.add(rod([1, axleY + 0.15, z], [3, axleY + 0.9, z], 0.05, steel)); // torque links
    gear.add(rod([13, axleY + 0.15, z], [11, axleY + 0.9, z], 0.05, steel));
    for (let i = 0; i < 7; i++) {
      const a = axle(gearMat, [-0.36, 0.36], 0.85);
      a.position.set(1 + i * 2, axleY, z);
      addCaps(a, 0.53);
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
  let clock = 0;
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
      clock += dt;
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
      // the ramp slides out of the hold and tilts down to the ground as the door opens
      ramp.position.x = -27 - 14.5 * doorT;
      ramp.rotation.z = 0.42 * doorT;
      // lights: white tail strobe double-flashes, red beacons pulse, nav lights stay on
      const ph = clock % 1.5;
      navWhiteMat.opacity = ph < 0.08 || (ph > 0.2 && ph < 0.28) ? 1 : 0.1;
      beaconMat.opacity = Math.sin(clock * 5) > 0 ? 1 : 0.15;
      navRedMat.opacity = 0.95;
      navGreenMat.opacity = 0.95;
    },
  };
}
