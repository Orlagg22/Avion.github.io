import * as THREE from 'three';
import { latheX, wallProfile, sampleCurve } from './geometry.js';
import { buildNacelleShell } from './engine.js';
import { surfacePoint } from './an225Model.js';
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

// v11: all six D-18T nacelles are the same size. The shared shell is 3.37 m
// across, the real D-18T 2.93 m; 0.908 lands the nacelle at 3.06 m
// (fan Ø 2.52 m). The five shells scale by this, and the hero engine — the
// lesson's engine, shared with the quadjet — is scaled to it by
// experience.js while the Mriya is on screen, then restored to 1.
export const AN225_ENGINE_SCALE = 0.908;
// x of the nacelle front lip, same as the hero engine
export const AN225_ENGINE_X = -3.2;

const FUSE_R = 3.5; // fuselage radius: 7.0 m diameter, the real An-225's.
 // v7 had 3.2 m (6.4 m): too thin for an 84 m tube — length/diameter was 13.1,
 // the real one is 12.0, and the nose read as a stretched pipe.
const FUSE_KEYS = [
  // v10: perfil medido del GLB de FlightGear (HerbyW, GPLv2) y de la foto
  // de Leipzig. El morro se afina mas despacio (radio 1.88 a 5.6 m del
  // morro, no 3.28) y el cono de cola empieza a estrecharse a x=+14, no
  // a +28: el tubo termina en x=+37 y la longitud total (84 m) la dan
  // las derivas, como en el avion real. Radios del GLB reescalados a
  // los 7.0 m de diametro del tubo.
  // v12: morro más romo y redondeado, como el modelo de Sketchfab
  // (KOG_THORNS) y la foto del UR-82060: el radio crece más deprisa en
  // los primeros metros (1.95 a 4.5 m del morro, 2.25 a 5.6 m) en vez de
  // afinar despacio hasta 1.88. La punta y la bisagra del visor no cambian.
  [-42, 0], [-40.5, 0.9], [-39, 1.35], [-37.5, 1.95], [-36.4, 2.25], [-35, 2.85], [-34, 3.2], [-32.3, 3.49], [-30, 3.5],
  [14, 3.5], [17, 3.36], [21, 2.91], [25, 2.28], [29, 1.64], [33, 1.19], [37, 0],
];
const FUSE = new THREE.CatmullRomCurve3(FUSE_KEYS.map(([x, r]) => new THREE.Vector3(x, r, 0)), false, 'centripetal')
  .getPoints(140)
  // the spline can bulge a hair past the keys between stations: clamp it,
  // or the fuselage comes out fatter than the 7.0 m it is meant to be
  .map((p) => [p.x, Math.min(FUSE_R, Math.max(0, p.y))]);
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

/** Painted metal with a clearcoat topcoat: the gloss you see on a real airframe. */
function phys(color, roughness = 0.35, metalness = 0.05, extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness, metalness,
    clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 1.0, ...extra,
  });
}

/** A canvas texture drawn in code — no external images.
 * `linear` leaves the colour space alone: roughness maps are data, not colour. */
function canvasTex(w, h, draw, linear = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (!linear) t.colorSpace = THREE.SRGBColorSpace;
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

/** A livery text drawn to fill its canvas width, so the letters land at the
 * size the decal claims (liveryText's fixed 150 px leaves "ANTONOV 225"
 * at half the decal's width). */
function fittedText(text, w, h) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#1f4fa3';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = h * 0.9;
    g.font = `700 ${px}px Inter, Arial, sans-serif`;
    const tw = g.measureText(text).width;
    px = Math.max(10, Math.floor(px * (w * 0.92) / Math.max(1, tw)));
    g.font = `700 ${px}px Inter, Arial, sans-serif`;
    g.fillText(text, w / 2, h / 2);
  });
}

/** "МРІЯ" + the Ukrainian flag, sized to fill the sheet like the real nose. */
function mpiaText() {
  return canvasTex(2048, 384, (g) => {
    g.clearRect(0, 0, 2048, 384);
    g.fillStyle = '#1f4fa3';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    let px = 340;
    g.font = `700 ${px}px Inter, Arial, sans-serif`;
    const tw = g.measureText('МРІЯ').width;
    px = Math.max(10, Math.floor(px * 1180 / Math.max(1, tw)));
    g.font = `700 ${px}px Inter, Arial, sans-serif`;
    g.fillText('МРІЯ', 40, 200);
    // the flag, right of the name
    g.fillStyle = '#1f4fa3';
    g.fillRect(1380, 84, 560, 100);
    g.fillStyle = '#ffd21f';
    g.fillRect(1380, 184, 560, 100);
  });
}

/** The fin's livery: the Antonov globe + AIRLINES over a swept blue/yellow
 * band, like the model's outer fins. `mirror` flips the sweep for the far fin. */
function finLiveryTex(mirror = false) {
  return canvasTex(512, 640, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const X = (u) => (mirror ? w - u : u);
    g.strokeStyle = '#1f4fa3';
    g.lineWidth = 9;
    g.beginPath();
    g.arc(256, 180, 130, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(256, 180, 130, 45, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(256, 180, 45, 130, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(126, 180);
    g.lineTo(386, 180);
    g.stroke();
    g.fillStyle = '#ffd21f';
    g.font = '700 110px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('A', 256, 180);
    g.fillStyle = '#1f4fa3';
    g.font = '700 58px Inter, Arial, sans-serif';
    g.fillText('ANTONOV', 256, 392);
    g.font = '500 36px Inter, Arial, sans-serif';
    g.fillText('A I R L I N E S', 256, 444);
    // swept blue band below the logo, yellow edge on top, point forward
    g.fillStyle = '#1f4fa3';
    g.beginPath();
    g.moveTo(X(40), 600);
    g.lineTo(X(w - 40), 520);
    g.lineTo(X(w - 40), 580);
    g.lineTo(X(40), 640);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffd21f';
    g.beginPath();
    g.moveTo(X(40), 600);
    g.lineTo(X(w - 40), 520);
    g.lineTo(X(w - 40), 536);
    g.lineTo(X(40), 616);
    g.closePath();
    g.fill();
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

/** Dark slate-blue seat fabric with a woven diamond pattern.
 * v14: was bright red (#8e2f2b) — through the open visor the red pilot
 * seats read as toy pieces inside the black hold. */
function seatTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#33455e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#26374a';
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
    g.fillStyle = '#3d5470';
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

/** Deterministic random, so the skin looks the same on every load. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fuselage skin: white topcoat with a slightly different tone per panel,
 * fine frame rings, longitudinal seams, rivets, light grime and stencils.
 * The tube's lathe UVs put the outer skin in v 0..0.5 (canvas bottom half);
 * the top half is the inner wall, kept plain dark. Returns { map, rough }
 * (rough is linear: its grey level IS the roughness).
 */
function fuselageSkinTexture() {
  const R = rng(225);
  const map = canvasTex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#e9ebec';
    g.fillRect(0, 0, w, h);
    // inner wall: plain dark grey (top half of the canvas)
    g.fillStyle = '#3a3f45';
    g.fillRect(0, 0, w, h / 2);
    const y0 = h / 2, y1 = h;
    // one panel ≈ 1.5 m along the fuselage (67 m over 512 px) × ~1 m around (22 m over 2048 px)
    const px = w / 22, py = (y1 - y0) / 45;
    for (let r = 0; r < 45; r++) {
      for (let c = 0; c < 22; c++) {
        const v = (R() - 0.5) * 0.09;
        g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(120,128,135,${-v})`;
        g.fillRect(c * px, y0 + r * py, px, py);
      }
    }
    // frame rings (every 1.5 m) and longitudinal seams
    g.strokeStyle = 'rgba(70,76,82,0.5)';
    g.lineWidth = 1.2;
    for (let r = 0; r <= 45; r++) {
      const y = y0 + r * py;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    g.strokeStyle = 'rgba(70,76,82,0.35)';
    for (let c = 0; c <= 22; c++) {
      const x = c * px;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
    }
    // rivets along the rings
    g.fillStyle = 'rgba(70,76,82,0.5)';
    for (let r = 0; r < 45; r++) {
      const y = y0 + (r + 0.5) * py;
      for (let x = 7; x < w; x += 14) g.fillRect(x, y - 1, 2, 2);
    }
    // light grime: streaks running aft, heavier on the belly (u 0.25 → x 512)
    for (let i = 0; i < 26; i++) {
      const x = R() * w;
      const y = y0 + R() * (y1 - y0) * 0.7;
      const len = 40 + R() * 110;
      const grad = g.createLinearGradient(0, y, 0, y + len);
      grad.addColorStop(0, `rgba(52,48,42,${0.05 + R() * 0.08})`);
      grad.addColorStop(1, 'rgba(52,48,42,0)');
      g.fillStyle = grad;
      g.fillRect(x, y, 3 + R() * 6, len);
    }
    g.fillStyle = 'rgba(52,48,42,0.06)';
    g.fillRect(430, y0, 170, y1 - y0);
    // stencils: NO STEP on the crown by the wing root, JET A-1 on both sides
    g.fillStyle = 'rgba(31,79,163,0.85)';
    g.font = '700 30px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.save();
    g.translate(1536, 772); g.rotate(-Math.PI / 2);
    g.fillText('NO STEP', 0, 0);
    g.restore();
    g.save();
    g.translate(1741, 757); g.rotate(-Math.PI / 2);
    g.fillText('JET A-1', 0, 0);
    g.restore();
    g.save();
    g.translate(307, 757); g.rotate(-Math.PI / 2);
    g.fillText('JET A-1', 0, 0);
    g.restore();
  });
  // v12: la rugosidad es ruido de baja frecuencia — a mitad de resolución
  // (512×256) no se nota y la textura pesa la cuarta parte
  const rough = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = 'rgb(100,100,100)';
    g.fillRect(0, 0, w, h);
    const y0 = h / 2;
    for (let r = 0; r < 45; r++) {
      for (let c = 0; c < 22; c++) {
        const v = 92 + Math.floor(R() * 22);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(c * (w / 22), y0 + r * ((h - y0) / 45), w / 22, (h - y0) / 45);
      }
    }
    g.strokeStyle = 'rgb(135,135,135)';
    g.lineWidth = 1;
    for (let r = 0; r <= 45; r++) {
      const y = y0 + r * ((h - y0) / 45);
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
  }, true);
  return { map, rough };
}

/**
 * Wing skin: panel variation, chordwise/spanwise lines, rivets, exhaust
 * soot aft of the six engine stations, NO STEP / JET A-1 stencils.
 * The loft's UVs are u = chord fraction (0 LE → 1 TE), v = span fraction
 * (0 root → 1 tip). Returns { map, rough }.
 */
function wingSkinTexture() {
  const R = rng(88);
  const map = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#e6e9ec';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 8; c++) {
        // v11: subtler panel tones — from below, in shade, the old ±0.08
        // patches plus the strong lines made the wing read as a flat grey
        // plank with black seams
        const v = (R() - 0.5) * 0.05;
        g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(110,118,125,${-v})`;
        g.fillRect(c * (w / 8), r * (h / 12), w / 8, h / 12);
      }
    }
    g.strokeStyle = 'rgba(70,76,82,0.22)';
    g.lineWidth = 1.5;
    for (const f of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) {
      g.beginPath(); g.moveTo(f * w, 0); g.lineTo(f * w, h); g.stroke();
    }
    g.strokeStyle = 'rgba(70,76,82,0.18)';
    for (let r = 1; r < 12; r++) {
      g.beginPath(); g.moveTo(0, r * (h / 12)); g.lineTo(w, r * (h / 12)); g.stroke();
    }
    g.fillStyle = 'rgba(70,76,82,0.18)';
    for (const f of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) {
      for (let y = 6; y < h; y += 12) g.fillRect(f * w - 1, y, 2, 2);
    }
    // exhaust soot aft of each engine station (span fractions 0.305 / 0.498 / 0.69)
    for (const v of [0.305, 0.498, 0.69]) {
      const cy = (1 - v) * h;
      const grad = g.createLinearGradient(0.72 * w, 0, w, 0);
      grad.addColorStop(0, 'rgba(26,26,26,0)');
      grad.addColorStop(0.35, 'rgba(26,26,26,0.2)');
      grad.addColorStop(1, 'rgba(26,26,26,0.1)');
      g.fillStyle = grad;
      g.fillRect(0.72 * w, cy - 22, 0.28 * w, 44);
    }
    g.fillStyle = 'rgba(42,77,143,0.8)';
    g.font = '700 34px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('NO STEP', 830, 955);
    g.font = '700 30px Inter, Arial, sans-serif';
    g.fillText('JET A-1', 300, 955);
  });
  // v12: rugosidad a mitad de resolución (256×256), como la del fuselaje
  const rough = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(125,125,125)';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 8; c++) {
        const v = 118 + Math.floor(R() * 18);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(c * (w / 8), r * (h / 12), w / 8, h / 12);
      }
    }
    for (const v of [0.305, 0.498, 0.69]) {
      const cy = (1 - v) * h;
      g.fillStyle = 'rgba(175,175,175,0.7)';
      g.fillRect(0.72 * w, cy - 11, 0.28 * w, 22);
    }
  }, true);
  return { map, rough };
}

/** The ring of outlet guide vanes seen through the fan: depth, not a flat disc. */
function fanFaceTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#26292d';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4a4e54';
    g.lineWidth = 5;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 42, 128 + Math.sin(a) * 42);
      g.lineTo(128 + Math.cos(a) * 122, 128 + Math.sin(a) * 122);
      g.stroke();
    }
    g.fillStyle = '#33373c';
    g.beginPath(); g.arc(128, 128, 40, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#565a60';
    g.lineWidth = 4;
    g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.stroke();
  });
}

/**
 * The concrete stand the An-225 parks on: slabs, oil under the engines,
 * tyre scuffs on the gear tracks, a taxi lead-in line and the stand number.
 * The plane is 170 × 140 m centred on the fuselage (x 0, z FUSE_Z).
 */
function apronTexture() {
  // v14: 2048 px (was 1024 over 170 x 140 m — 6 px/m, so the slabs and
  // stains blurred into clouds) with darker, wider joints, stronger oil
  // and tyre marks and a bigger stand number, so the apron reads as
  // concrete from the air instead of a painted sky.
  const R = rng(2250);
  return canvasTex(2048, 2048, (g, w, h) => {
    g.fillStyle = '#676a6d';
    g.fillRect(0, 0, w, h);
    // patchy concrete
    for (let i = 0; i < 3600; i++) {
      const v = (R() - 0.5) * 0.12;
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(20,22,24,${-v})`;
      const r = 12 + R() * 52;
      g.beginPath(); g.arc(R() * w, R() * h, r, 0, Math.PI * 2); g.fill();
    }
    // slab joints every 8 m (≈ 96 px)
    g.strokeStyle = 'rgba(28,30,32,0.7)';
    g.lineWidth = 4;
    for (let x = 0; x <= w; x += 96) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 96) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const blob = (cx, cy, r, a) => {
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, `rgba(18,18,20,${a})`);
      grad.addColorStop(1, 'rgba(18,18,20,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    };
    // oil under each engine (local z ±13.5 / ±22 / ±30.5 m, x ≈ 3.4 m)
    const cyFor = (lz) => (0.5 - lz / 140) * h;
    const cxFor = (x) => ((x + 85) / 170) * w;
    for (const lz of [13.5, 22, 30.5, -13.5, -22, -30.5]) {
      blob(cxFor(3.4), cyFor(lz), 68, 0.5);
      blob(cxFor(3.4) + 28, cyFor(lz) + 16, 40, 0.35);
    }
    // tyre scuffs on the gear tracks (main ±4.2 m, nose 0, x 1..14 m / -35..-31 m, v12: el tren de morro va en -34/-32)
    g.fillStyle = 'rgba(18,18,20,0.3)';
    for (const lz of [4.2, -4.2]) g.fillRect(cxFor(1), cyFor(lz) - 10, cxFor(14) - cxFor(1), 20);
    g.fillRect(cxFor(-35), cyFor(0) - 10, cxFor(-31) - cxFor(-35), 20);
    // yellow taxi lead-in line along the centreline
    g.strokeStyle = 'rgba(240,200,40,0.85)';
    g.lineWidth = 10;
    g.setLineDash([80, 60]);
    g.beginPath(); g.moveTo(0, cyFor(0)); g.lineTo(w, cyFor(0)); g.stroke();
    g.setLineDash([]);
    // stand number
    g.fillStyle = 'rgba(240,242,244,0.75)';
    g.font = '700 200px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('225', cxFor(-60), cyFor(0) - 80);
  });
}

/** Diamond tread plate for the cargo-hold floor. */
function holdFloorTexture() {
  const R = rng(44);
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#3a3f45';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#464c53';
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        g.save();
        g.translate(x + 8, y + 8);
        g.rotate(Math.PI / 4);
        g.fillRect(-5, -1.5, 10, 3);
        g.restore();
      }
    }
    g.fillStyle = 'rgba(20,22,25,0.25)';
    for (let i = 0; i < 24; i++) g.fillRect(R() * w, 0, 2, h);
  });
}

/** Dark cockpit carpet. */
function carpetTexture() {
  const R = rng(7);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#232a30';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      g.fillRect(R() * w, R() * h, 2, 2);
    }
  });
}

/**
 * The Antonov An-225 as a second, complete aircraft: high wing, six engines,
 * twin tail, 32-wheel gear and a nose visor that opens upward.
 * The hero engine is NOT built here: it already hangs at (ENGINE_X, 0, 0),
 * which is this aircraft's near inboard engine station.
 */
export function createAn225({ model = null } = {}) {
  // v13: `model` is the analysed FlightGear GLB (see scene/an225Model.js).
  // With it, the fuselage, wing, tail, gear and nacelles come from the real
  // model and the procedural sculpt of those parts is skipped; the hold,
  // flight deck, crane, cargo, Buran pylons, apron and both ramps stay
  // procedural, and the same update()/spin() API drives the model's own
  // fans, visor, flaps, slats and spoilers. Without it (the model failed
  // to load) the aircraft builds exactly as in v12.
  const useModel = !!model;
  const group = new THREE.Group();
  if (useModel) group.add(model.root);

  // v9 realism: real PBR — clearcoat paint, polished metal that mirrors the
  // sky, matte tyres, glass with an environment reflection. The white is a
  // touch brighter so it reads white in sunlight, not grey.
  const white = phys('#eceeeb', 0.34, 0.04); // sober white, like the real Mriya
  const blue = phys('#1f4fa3', 0.38, 0.06); // strong Antonov blue: cheatline, fin logo
  const yellow = phys('#ffd21f', 0.42, 0.05); // strong Ukrainian yellow: stripe over the blue
  const grey = mat('#e6e9ec', 0.5, 0.05); // tailplane, flap-track fairings: near-white, like the photo
  const dark = mat('#20242a', 0.6, 0.2); // windows, hold interior
  const steel = mat('#b4b8be', 0.32, 1, { envMapIntensity: 1.15 });
  const chrome = mat('#e8eaee', 0.08, 1, { envMapIntensity: 1.35 });
  const tyre = mat('#17171a', 0.95, 0, { envMapIntensity: 0.25 });
  const hub = mat('#c9ccd1', 0.38, 0.9, { envMapIntensity: 1.1 });
  const gearMat = { steel, chrome, dark: mat('#4a4d54', 0.5, 0.8), tyre, hub };
  const panelLine = mat('#5d646b', 0.7, 0.1, { transparent: true, opacity: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    // v11: the windshield is glass, not a black hole. A lighter blue-grey
    // tint, lower opacity and a stronger sky reflection, so the flight deck
    // shows through it and the panes catch the sky instead of reading black
    // (the old #0e161d at 0.5 over the dark cockpit was the black blob on
    // the nose in the front view).
    color: '#33505f', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.0, side: THREE.DoubleSide,
  });
  // cabin windows: a dark frame with a reflective glass inset, not a flat dark box
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#22384a', roughness: 0.05, metalness: 0.1,
    clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2.0,
  });
  const windowFrameMat = mat('#3a4046', 0.45, 0.6);
  // v11: mid-grey frames for the windshield and the gear doors. The old
  // near-black #20242a read as black holes on the nose (windshield mullions,
  // brow, wipers) and as black squares under it (gear-door frames).
  const glassFrame = mat('#4d5257', 0.5, 0.5);
  const doorFrame = mat('#5a6066', 0.55, 0.4);
  /** Soft round sprite for light halos and exhaust mist. */
  const softTex = canvasTex(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

  // fuselage skin: the tube (and, via a strip of the same texture, the two
  // cargo doors) wears the panel/rivet/grime canvas instead of flat paint
  const fuseSkin = fuselageSkinTexture();
  const skinMat = new THREE.MeshPhysicalMaterial({
    map: fuseSkin.map, roughnessMap: fuseSkin.rough, bumpMap: fuseSkin.map, bumpScale: 0.02,
    color: '#ffffff', roughness: 1.0, metalness: 0.04,
    clearcoat: 0.5, clearcoatRoughness: 0.18, envMapIntensity: 0.9,
  });
  /** Skin-textured paint for a cargo door: its short profile maps onto a
   * strip of the fuselage texture (8–9 m of skin, not the whole 67 m), so
   * the panel rings keep the same 1.5 m spacing as the main tube. */
  const skinDoorMat = (ry, oy) => {
    const t = fuseSkin.map.clone();
    t.repeat.set(1, ry);
    t.offset.set(0, oy);
    t.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      map: t, color: '#ffffff', roughness: 0.38, metalness: 0.04,
      clearcoat: 0.5, clearcoatRoughness: 0.18, envMapIntensity: 0.9, side: THREE.DoubleSide,
    });
  };
  // the fan-face texture, shared by the five shell engines
  const fanFaceTex = fanFaceTexture();

  if (!useModel) {
  // ── fuselage: main tube from the nose hinge back to the rear door hinge;
  // the nose visor (front) and the tail cone (rear door) are separate ──
  // v12: the end rings are pinned to exactly -33 and +34 — the sampled
  // spline points near the ends drifted (33.58) when the nose keys changed,
  // and the tube came up short of the hinges it is meant to meet
  const mainProfile = [[-33, fuseR(-33)], ...FUSE.filter(([x]) => x > -33 && x < 34).map(([x, r]) => [x, r]), [34, fuseR(34)]];
  const inner = mainProfile.map(([x, r]) => [x, Math.max(0, r - 0.12)]);
  const tube = new THREE.Mesh(latheX(wallProfile(mainProfile, inner), 128), skinMat);
  tube.name = 'an225-fuselage';
  tube.position.set(0, AN225_FUSE_Y, AN225_FUSE_Z);
  group.add(tube);

  // panel lines: a thin dark ring every 1.5 m, hugging the skin, plus long seams
  // (v7's rings were every 2 m and the seam list repeated one angle twice)
  for (let x = -30; x <= 33; x += 1.5) {
    const r = fuseR(x);
    if (r < 0.6) continue;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.015, 0.014, 6, 96).rotateY(Math.PI / 2), panelLine);
    ring.position.set(x, AN225_FUSE_Y, AN225_FUSE_Z);
    group.add(ring);
  }
  for (const a of [0.7, 1.35, 2.44, Math.PI + 0.7, Math.PI + 1.35, Math.PI + 2.44]) {
    // seams at 40°, 77° and 140° on each side, where the skin is a full 3.5 m out
    const seam = new THREE.Mesh(new THREE.BoxGeometry(66, 0.025, 0.025), panelLine);
    seam.position.set(1, AN225_FUSE_Y + 3.51 * Math.cos(a), AN225_FUSE_Z + 3.51 * Math.sin(a));
    group.add(seam);
  }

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
  const cheatYellow = phys('#ffd21f', 0.38, 0.05, { side: THREE.DoubleSide });
  const cheatBlue = phys('#1f4fa3', 0.36, 0.06, { side: THREE.DoubleSide });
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
  if (!useModel) {
  const id3 = (p) => p;
  // main fuselage: yellow stripe on top, blue band below it, nose hinge → rear door hinge (v10: hinge at +28.5)
  cheatlineRibbon(group, id3, -33, 28.5, 0.22, -0.22, cheatYellow);
  cheatlineRibbon(group, id3, -33, 28.5, -0.22, -1.12, cheatBlue);
  // pale-grey belly panel
  // v10: el cono de cola se estrecha desde x=+14, asi que el panel del
  // vientre solo llega hasta ahi (antes, hasta +28, flotaba bajo el cono)
  const belly = new THREE.Mesh(new THREE.BoxGeometry(44, 0.06, 1.3), mat('#c9ced4', 0.6, 0.05));
  belly.position.set(-8, AN225_FUSE_Y - 3.46, AN225_FUSE_Z);
  group.add(belly);
  }

  // ── rear cargo door: the tail cone (v10: x 28.5 → 37, the GLB's cone
  // ends at +37 and the fins, not the cone, reach the 84 m tip) hinges
  // at the top and swings up, like the An-124's aft door the Mriya kept
  // — it loaded from behind too. Same pattern as the nose visor: hinge
  // group + eased animation + own ramp.
  const rearHingeY = AN225_FUSE_Y + fuseR(28.5) - 0.57; // just under the crown at the hinge
  const rearProfile = FUSE.filter(([x]) => x >= 28.5).map(([x, r]) => [x, r]);
  const rearInner = rearProfile.map(([x, r]) => [x, Math.max(0, r - 0.12)]);
  const rearDoorGeo = latheX(wallProfile(rearProfile, rearInner), 96);
  if (useModel) {
    // v13: the model's own tail cone is the skin here, so the procedural
    // rear door rides 2% proud of it instead of z-fighting on the same
    // surface. (Opening it still shows the model's solid cone behind —
    // the GLB's fuselage is one closed mesh, so there is no rear opening
    // to look into.)
    const rp = rearDoorGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      rp.setY(i, rp.getY(i) * 1.02);
      rp.setZ(i, rp.getZ(i) * 1.02);
    }
    rearDoorGeo.computeVertexNormals();
  }
  // v11: the offset was 0.5, which samples the texture's top half — the dark
  // inner-wall grey (#3a3f45) — so the whole tail cone rendered dark grey.
  // The outer skin lives in v 0..0.5 (canvas bottom half), like the nose
  // visor's offset 0; 0 keeps the panel rings at the same 1.5 m spacing.
  const rearDoorMat = skinDoorMat(0.12, 0);
  const rearHinge = new THREE.Group();
  rearHinge.name = 'an225-rear-door';
  rearHinge.position.set(28.5, rearHingeY, AN225_FUSE_Z);
  const rearDoorMesh = new THREE.Mesh(rearDoorGeo, rearDoorMat);
  rearDoorMesh.position.set(-28.5, -(rearHingeY - AN225_FUSE_Y), 0); // geometry is in world coords; re-centre on the hinge
  rearHinge.add(rearDoorMesh);
  // the tail cone carries its own piece of the cheatline, so the stripe runs
  // unbroken to the tail tip and lifts with the door when it opens
  const rearLocal = (p) => [p[0] - 28.5, p[1] - rearHingeY, p[2] - AN225_FUSE_Z];
  cheatlineRibbon(rearHinge, rearLocal, 28.5, 37, 0.22, -0.22, cheatYellow);
  cheatlineRibbon(rearHinge, rearLocal, 28.5, 37, -0.22, -1.12, cheatBlue);
  group.add(rearHinge);

  // loading ramp for the rear door: stowed under the aft floor, slides out aft
  // and tilts down to the ground as the door opens
  const rearRamp = new THREE.Group();
  rearRamp.name = 'an225-ramp-rear';
  const rearRampMesh = new THREE.Mesh(new THREE.BoxGeometry(7, 0.14, 4.4), mat('#8a8f96', 0.7, 0.2));
  rearRampMesh.position.set(3.5, 0.15, 0);
  rearRamp.add(rearRampMesh);
  for (const side of [1, -1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(7, 0.22, 0.12), yellow);
    edge.position.set(3.5, 0.15, side * 2.2);
    rearRamp.add(edge);
  }
  // v14: stowed INSIDE the tail cone (x 16..23, where the cone is still
  // 2.9–3.5 m in radius) and hidden — v13 parked it at x=34, spanning
  // 34..41, four metres past the cone tip (x=37), floating in the air.
  rearRamp.position.set(16, AN225_FUSE_Y - 2.2, AN225_FUSE_Z);
  rearRamp.visible = false;
  group.add(rearRamp);

  if (!useModel) {
  // ── livery decals (canvas textures, no external images) ──
  const sideDecal = (tex, w, h, x, y, side, parent = group, offset = [0, 0, 0]) => {
    const wrap = new THREE.Group();
    const m = decal(tex, w, h);
    if (side < 0) m.rotation.y = Math.PI;
    wrap.add(m);
    const dy = y - AN225_FUSE_Y;
    const surf = Math.sqrt(Math.max(0.1, fuseR(x) ** 2 - dy ** 2)) + 0.04;
    wrap.position.set(x + offset[0], y + offset[1], AN225_FUSE_Z + side * surf + offset[2]);
    wrap.rotation.x = -side * Math.atan2(dy, surf);
    parent.add(wrap);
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
  // the registration rides on the tail cone, so it lifts with the rear door (v10: x=30, on the new cone)
  for (const side of [1, -1]) sideDecal(regTex, 3.6, 0.9, 30, AN225_FUSE_Y + 1.2, side, rearHinge, [-28.5, -rearHingeY, 0]);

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

  // small upper-deck windows on the hump (crew deck, not passengers) + two on the fuselage:
  // a dark frame with a reflective glass inset, so they catch the sky like real windows
  const win = (x, y, z, w = 0.55, h = 0.38, rx = 0) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.05), windowFrameMat);
    frame.position.set(x, y, z);
    frame.rotation.x = rx;
    group.add(frame);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), windowGlassMat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    group.add(m);
    return m;
  };
  for (const side of [1, -1]) {
    for (const x of [-38.6, -37.2, -35.8]) win(x, AN225_FUSE_Y + 2.95, AN225_FUSE_Z + side * 2.48, 0.55, 0.38, -side * 0.3);
    win(-31, AN225_FUSE_Y + 1.6, AN225_FUSE_Z + side * 3.13, 0.5, 0.36, -side * 0.5);
    win(-29.2, AN225_FUSE_Y + 1.6, AN225_FUSE_Z + side * 3.13, 0.5, 0.36, -side * 0.5);
  }

  // antennas: small fins on the crown and the belly
  const antenna = (x, y, z, flip = 1) => {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.07), white);
    a.position.set(x, y, z);
    a.rotation.z = -0.45 * flip;
    group.add(a);
  };
  antenna(-12, AN225_FUSE_Y + 3.6, AN225_FUSE_Z);
  antenna(8, AN225_FUSE_Y + 3.6, AN225_FUSE_Z);
  // v10: la antena de x=26 quedaba flotando 1.5 m sobre el cono estrecho
  antenna(12, AN225_FUSE_Y + 3.6, AN225_FUSE_Z);
  antenna(0, AN225_FUSE_Y - 3.6, AN225_FUSE_Z, -1);
  // v10: la de x=20 quedaba bajo el vientre del cono estrecho
  antenna(10, AN225_FUSE_Y - 3.6, AN225_FUSE_Z, -1);
  // GPS dome on the crown
  const gps = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), white);
  gps.position.set(-20, AN225_FUSE_Y + 3.48, AN225_FUSE_Z);
  group.add(gps);
  // pitot tubes on the nose, one each side
  for (const side of [1, -1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8).rotateZ(Math.PI / 2), chrome);
    p.position.set(-41.3, AN225_FUSE_Y + 0.35, AN225_FUSE_Z + side * 1.15);
    group.add(p);
  }
  // APU exhaust: a small pipe on the rear fuselage, left side, angled aft and out
  // v10: de x=32 a x=20 — en 32 el cono ya es tan estrecho que el tubo flotaba en el aire
  const apuDir = new THREE.Vector3(0.85, 0.1, 0.5).normalize();
  const apu = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 12), dark);
  apu.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), apuDir);
  apu.position.set(20, AN225_FUSE_Y + 1.2, AN225_FUSE_Z + 2.75);
  group.add(apu);
  // the APU's soot streak on the skin behind the pipe, darkest at the pipe
  const sootTex = canvasTex(256, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(20,20,20,0.5)');
    grad.addColorStop(1, 'rgba(20,20,20,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  sideDecal(sootTex, 3.4, 1.1, 21.5, AN225_FUSE_Y + 1.0, 1); // v10: con el tubo de la APU en x=20

  }
  if (!useModel) {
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
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), glassFrame);
    mullion.position.set(-41.1, AN225_FUSE_Y + 3.0, AN225_FUSE_Z + side * 1.2);
    mullion.rotation.y = side * 0.6;
    group.add(mullion);
  }
  const centrePost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), glassFrame);
  centrePost.position.set(-41.35, AN225_FUSE_Y + 3.1, AN225_FUSE_Z);
  centrePost.rotation.z = -0.3;
  group.add(centrePost);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.4), glassFrame);
  brow.position.set(-41.2, AN225_FUSE_Y + 3.75, AN225_FUSE_Z);
  brow.rotation.z = -0.3;
  group.add(brow);
  // windshield wipers, parked at an angle on the glass
  for (const side of [1, -1]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), glassFrame);
    wiper.name = 'an225-wiper';
    wiper.position.set(-41.45, AN225_FUSE_Y + 2.95, AN225_FUSE_Z + side * 0.95);
    wiper.rotation.set(side * 0.5, 0, 0.5);
    group.add(wiper);
  }

  }
  // ── flight deck, inside the hump (seen through the glass, and from the cockpit view) ──
  const cockpit = new THREE.Group();
  cockpit.name = 'an225-cockpit';
  const ckDark = mat('#2a2f34', 0.7, 0.1);
  // v11: the instrument panel glows softly on its own, so the flight deck
  // reads through the windshield from outside instead of a dark void
  const panelTex = panelTexture();
  const ckTeal = new THREE.MeshStandardMaterial({
    map: panelTex, roughness: 0.55, metalness: 0.05,
    emissive: '#ffffff', emissiveMap: panelTex, emissiveIntensity: 0.45,
  });
  const seatTex = seatTexture();
  const seatMat = new THREE.MeshStandardMaterial({ map: seatTex, bumpMap: seatTex, bumpScale: 0.02, roughness: 0.9, metalness: 0 });
  const swMat = new THREE.MeshStandardMaterial({ map: switchTexture(), roughness: 0.6, metalness: 0.05 });
  const carpetTex = carpetTexture();
  const ckFloor = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.12, 3.0),
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.95, metalness: 0 })
  );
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
    // seat belts: lap belt with a buckle, and two shoulder straps on the backrest
    const beltMat = mat('#2e3338', 0.9, 0);
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.1), beltMat);
    lap.position.set(-37.6, AN225_FUSE_Y + 2.08, z);
    cockpit.add(lap);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.14), steel);
    buckle.position.set(-37.6, AN225_FUSE_Y + 2.1, z + 0.12);
    cockpit.add(buckle);
    for (const dz of [-0.18, 0.18]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.09), beltMat);
      strap.position.set(-37.28, AN225_FUSE_Y + 2.55, z + dz);
      strap.rotation.z = 0.18;
      cockpit.add(strap);
    }
    // side consoles
    const console = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.35), ckDark);
    console.position.set(-38.2, AN225_FUSE_Y + 2.0, AN225_FUSE_Z + side * 1.65);
    cockpit.add(console);
    // switch panel on top of each console
    const consoleFace = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.3), swMat);
    consoleFace.position.set(-38.2, AN225_FUSE_Y + 2.26, AN225_FUSE_Z + side * 1.65);
    consoleFace.rotation.x = -Math.PI / 2;
    cockpit.add(consoleFace);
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
  // warm cabin light so the deck reads from outside the glass (v11: brighter,
  // so the windshield shows the panel and seats instead of a black hole)
  const ckLight = new THREE.PointLight('#fff2d8', 10, 7, 1.5);
  ckLight.position.set(-37, AN225_FUSE_Y + 3.3, AN225_FUSE_Z);
  cockpit.add(ckLight);
  // (v16) REMOVED from the model Mriya: the whole procedural flight deck
  // poked ~1-1.8 m out of the real model's nose skin — the deck is taller
  // than the nose crown (its overhead panel reaches y=7.72 m while the
  // skin crowns at ~7.4 m there), so with the visor open it read as a big
  // black cabin box sitting on the nose, with the yellow/black switch
  // panel beside it. The deck (and its light) only survives in the
  // procedural fallback (!useModel), where the hump still covers it. The
  // flight deck is now seen only through the model's glass windows.
  if (!useModel) group.add(cockpit);

  // ── crew rest deck: the upper deck behind the flight deck, with bunks and
  // seats for the six-strong crew on long flights. It sits above the hold,
  // under the crown — visible from the cockpit tour stop, not from the front.
  const rest = new THREE.Group();
  rest.name = 'an225-rest';
  const restFloor = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.12, 4.0),
    new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.95, metalness: 0 })
  );
  restFloor.position.set(-30, AN225_FUSE_Y + 1.9, AN225_FUSE_Z);
  rest.add(restFloor);
  const bunkMat = mat('#5d6b7a', 0.85, 0);
  const blanketMat = mat('#2a4d8f', 0.85, 0);
  const pillowMat = mat('#dfe4e6', 0.9, 0);
  for (const side of [1, -1]) {
    const z = AN225_FUSE_Z + side * 1.35;
    // one bunk on each side, with pillow and blanket (a second level would
    // poke through the hold liner at this radius)
    const bunk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.85), bunkMat);
    bunk.position.set(-30, AN225_FUSE_Y + 2.15, z);
    rest.add(bunk);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.6), pillowMat);
    pillow.position.set(-31.1, AN225_FUSE_Y + 2.28, z);
    rest.add(pillow);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.8), blanketMat);
    blanket.position.set(-29.6, AN225_FUSE_Y + 2.26, z);
    rest.add(blanket);
    // a seat and a small table facing the bunks
    const rSeat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.6), seatMat);
    rSeat.position.set(-27.8, AN225_FUSE_Y + 2.1, z);
    rest.add(rSeat);
    const rBack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.6), seatMat);
    rBack.position.set(-27.45, AN225_FUSE_Y + 2.5, z);
    rest.add(rBack);
  }
  const rTable = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.4), mat('#6b5a3e', 0.85, 0));
  rTable.position.set(-28.6, AN225_FUSE_Y + 2.5, AN225_FUSE_Z);
  rest.add(rTable);
  // curtain separating the rest deck from the flight deck
  const curtain = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 1.6),
    new THREE.MeshStandardMaterial({ color: '#2a4d8f', roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  curtain.position.set(-33.2, AN225_FUSE_Y + 2.7, AN225_FUSE_Z);
  curtain.rotation.y = Math.PI / 2;
  rest.add(curtain);
  const restLight = new THREE.PointLight('#ffe9b8', 4, 8, 1.5);
  restLight.position.set(-30, AN225_FUSE_Y + 3.2, AN225_FUSE_Z);
  rest.add(restLight);
  // (v16) REMOVED from the model Mriya, same reason as the flight deck:
  // its curtain top and seat backs poked up to 0.24 m out of the nose
  // crown. Only the procedural fallback keeps it.
  if (!useModel) group.add(rest);

  // ── cargo hold interior, seen when the visor opens ──
  const hold = new THREE.Group();
  hold.name = 'an225-hold';
  // (v16) the GLB's skin, measured by raycast from the fuselage axis.
  // The hold was built against the PROCEDURAL fuseR (a smooth 3.5 m
  // circle), but the real model is faceted and narrower: r≈2.55 m at the
  // upper diagonals of the nose (vs 3.5), 3.2 m at the sides, and the tail
  // cone narrows from x=+14. So the old circular tube poked 0.1 m out of
  // the sides, the ribs up to 0.77 m out of the crown, and the aft floor
  // 1.1 m out of the tail cone — dark bars/bumps on the white fuselage.
  // In model mode the interior is fitted to the MEASURED skin instead.
  const skinTargets = useModel && model
    ? [model.scene.getObjectByName('Fuselage'), model.door?.mesh].filter(Boolean) : [];
  const skinRay = new THREE.Raycaster();
  const skinRadius = (x, deg) => {
    if (!skinTargets.length) return null;
    const a = deg * Math.PI / 180;
    skinRay.set(new THREE.Vector3(x, AN225_FUSE_Y, AN225_FUSE_Z),
      new THREE.Vector3(0, Math.sin(a), Math.cos(a)));
    skinRay.far = 12;
    const hits = skinRay.intersectObjects(skinTargets, false);
    return hits.length ? hits[0].distance : null;
  };
  // the skin's cross-section ring at x, shrunk 0.15 m inside it (16
  // angles). Rays that miss (visor mouth, wing-root gaps) fall back to
  // the ring's smallest measured radius, so the loft never leaves the skin.
  const skinRing = (x, n = 16) => {
    const raw = [];
    for (let i = 0; i < n; i++) raw.push(skinRadius(x, (i * 360) / n));
    const have = raw.filter((r) => r != null);
    const fallback = have.length ? Math.min(...have) : fuseR(x);
    return raw.map((r) => (r ?? fallback) - 0.15);
  };
  const holdTubeMat = new THREE.MeshStandardMaterial({ color: '#454a51', roughness: 0.85, metalness: 0.05, envMapIntensity: 0.4, side: THREE.BackSide });
  let holdTube;
  if (useModel && model) {
    // (v16) the tube is a LOFT of the measured skin rings, not a lathe:
    // a circular tube cannot both contain the 4.2 m floor and stay inside
    // a skin that is 3.2 m at the sides but 2.55 m at the diagonals. The
    // loft starts at the visor hinge (x=-33) — the visor itself is the
    // front wall while shut, and the hold's mouth once it opens — and runs
    // to x=-16, like the old tube.
    group.updateMatrixWorld(true);
    const loftAngles = 16;
    const xs = [];
    for (let x = -33; x <= -16; x += 1) xs.push(x);
    const rings = xs.map((x) => skinRing(x, loftAngles));
    const verts = [];
    const idx = [];
    xs.forEach((x, ri) => {
      for (let j = 0; j < loftAngles; j++) {
        const a = (j * 360) / loftAngles * Math.PI / 180;
        const r = Math.max(0.1, rings[ri][j]);
        verts.push(x, AN225_FUSE_Y + r * Math.sin(a), AN225_FUSE_Z + r * Math.cos(a));
      }
    });
    for (let ri = 0; ri < xs.length - 1; ri++) {
      for (let j = 0; j < loftAngles; j++) {
        const j2 = (j + 1) % loftAngles;
        const a = ri * loftAngles + j, b = ri * loftAngles + j2;
        const c = (ri + 1) * loftAngles + j, d = (ri + 1) * loftAngles + j2;
        idx.push(a, c, b, b, c, d);
      }
    }
    const loftGeo = new THREE.BufferGeometry();
    loftGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    loftGeo.setIndex(idx);
    loftGeo.computeVertexNormals();
    holdTube = new THREE.Mesh(loftGeo, holdTubeMat);
    // v14: was near-black #23262b — through the open visor the whole nose
    // read as a black toy box. A mid-grey tube with some sky reflection,
    // lit by the new nose light, reads as a painted hold.
  } else {
    // v12: the tube follows the fuselage's INNER profile instead of being a
    // straight r=3.2 cylinder. The old tube stuck out past the tapered nose
    // visor (r≈0.3 at x=-41.5): from a head-on camera you looked straight
    // into its open front end — a giant dark disc with the white visor tip
    // in the middle and the hold ribs as black bars. Now the tube is always
    // just inside the visor/fuselage skin (0.2 m in, so no z-fighting with
    // the visor's inner wall), so the nose reads as solid white from the
    // front, and the hold interior is only visible when the visor opens.
    const holdProfile = [];
    for (let x = -41.5; x <= -16; x += 1) holdProfile.push([x, Math.max(0.06, fuseR(x) - 0.2)]);
    holdTube = new THREE.Mesh(
      latheX(holdProfile, 48),
      // v14: was near-black #23262b — through the open visor the whole nose
      // read as a black toy box. A mid-grey tube with some sky reflection,
      // lit by the new nose light, reads as a painted hold.
      holdTubeMat
    );
    holdTube.position.set(0, AN225_FUSE_Y, AN225_FUSE_Z);
  }
  holdTube.name = 'an225-hold-tube';
  // tread-plate floor (the texture repeats along the hold)
  // v12: the floor starts at the visor hinge (x=-33), not at x=-36 — its
  // front end used to poke out through the visor's belly (the visor is only
  // r≈1.9 there, its belly at y≈2.1, the floor at y≈1.8)
  const floorTex = holdFloorTexture();
  floorTex.repeat.set(6, 1);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, bumpMap: floorTex, bumpScale: 0.01, roughness: 0.85, metalness: 0.15 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.18, 4.2), floorMat);
  floor.position.set(-24.5, AN225_FUSE_Y - 2.2, AN225_FUSE_Z);
  hold.add(holdTube, floor);
  const ribMat = mat('#4a5058', 0.8, 0.1); // v14: was #2c3138 — black bars across the nose
  // the aft floor continues to the rear door, so the back of the hold is a
  // floor you can walk (and see) when the rear door opens
  // v10: el cono se estrecha desde +14 — el suelo trasero solo llega a +24,
  // o su borde atravesaria el vientre del cono
  const aftFloorTex = floorTex.clone();
  aftFloorTex.repeat.set(10, 1);
  aftFloorTex.needsUpdate = true;
  const aftFloorMat = new THREE.MeshStandardMaterial({ map: aftFloorTex, bumpMap: aftFloorTex, bumpScale: 0.01, roughness: 0.85, metalness: 0.15 });
  const aftFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.18, 4.2), aftFloorMat);
  aftFloor.position.set(9, AN225_FUSE_Y - 2.2, AN225_FUSE_Z); // (v16) was 24 m to x=+24: the tail cone narrows from x=+14 and the floor's far corners poked 1.1 m out of the GLB skin; it now ends at x=+18
  hold.add(aftFloor);
  // frames (ribs) along the walls and roof, every ~2 m
  // (v16) in model mode each rib is an ARCH fitted to the measured skin
  // ring at its x (0.25 m inside the skin, feet on the floor edges): the
  // old rectangular frames (2.6 m posts + a 4.6 m beam) were sized for the
  // procedural 3.5 m circle and poked up to 0.77 m out of the model's
  // pinched crown. The procedural fallback keeps the rectangles.
  const ribArch = (x) => {
    const ring = skinRing(x, 16);
    const pts = [new THREE.Vector3(x, AN225_FUSE_Y - 2.1, AN225_FUSE_Z + 2.05)];
    for (let j = 0; j <= 8; j++) {
      const a = (j * 22.5) * Math.PI / 180;
      // 0.25 m inside the loft wall (0.4 inside the skin): the CatmullRom
      // curve overshoots the ring points a little and the tube adds 0.07 m,
      // so a tighter fit grazes the faceted skin.
      const r = Math.max(0.3, ring[j] - 0.25);
      pts.push(new THREE.Vector3(x, AN225_FUSE_Y + r * Math.sin(a), AN225_FUSE_Z + r * Math.cos(a)));
    }
    pts.push(new THREE.Vector3(x, AN225_FUSE_Y - 2.1, AN225_FUSE_Z - 2.05));
    // a polyline, not a CatmullRom: the spline overshot the ring by up to
    // 0.3 m where the faceted skin jumps (e.g. r 2.20 -> 2.81 between
    // 157.5° and 180° at x=-26) and poked through the skin. The polyline
    // follows the measured ring exactly, so the tube (0.07 m) stays 0.33 m
    // inside the skin everywhere.
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    return new THREE.Mesh(
      new THREE.TubeGeometry(path, 64, 0.07, 8), ribMat);
  };
  if (useModel && model) {
    for (let x = -32; x <= 18; x += 2) {
      if (x > -18 && x < 0) continue; // forward ribs stop at -18, aft start at 0
      hold.add(ribArch(x));
    }
  } else {
    for (let x = 0; x <= 18; x += 2) {
      for (const side of [1, -1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), ribMat);
        post.position.set(x, AN225_FUSE_Y, AN225_FUSE_Z + side * 2.6);
        hold.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 4.6), ribMat);
      beam.position.set(x, AN225_FUSE_Y + 2.2, AN225_FUSE_Z);
      hold.add(beam);
    }
    // frames (ribs) along the walls and roof, every ~2 m
    // v12: they start at x=-32 (behind the visor hinge), not x=-40 — the
    // forward ribs used to stand OUTSIDE the tapered visor (r≈1.4–1.9 there,
    // the ribs at 2.6 m from the axis) and showed from the front as the
    // black vertical bars across the nose
    for (let x = -32; x <= -18; x += 2) {
      for (const side of [1, -1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), ribMat);
        post.position.set(x, AN225_FUSE_Y, AN225_FUSE_Z + side * 2.6);
        hold.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 4.6), ribMat);
      beam.position.set(x, AN225_FUSE_Y + 2.2, AN225_FUSE_Z);
      hold.add(beam);
    }
  }
  // blue cargo rails and tie-down anchors on the floor
  // v12: rails and anchors start at the visor hinge (x=-33), like the floor
  const railMat = mat('#2456a8', 0.5, 0.2);
  for (const side of [1, -1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(17, 0.07, 0.28), railMat);
    rail.position.set(-24.5, AN225_FUSE_Y - 2.08, AN225_FUSE_Z + side * 1.6);
    hold.add(rail);
    for (let x = -32; x <= -17; x += 3) {
      const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), dark);
      anchor.position.set(x, AN225_FUSE_Y - 2.06, AN225_FUSE_Z + side * 1.6);
      hold.add(anchor);
    }
    // the rails continue down the aft floor to the rear door (v10: hasta +24)
    const aftRail = new THREE.Mesh(new THREE.BoxGeometry(18, 0.07, 0.28), railMat);
    aftRail.position.set(9, AN225_FUSE_Y - 2.08, AN225_FUSE_Z + side * 1.6); // (v16) was 24 m: same tail-cone reason as the aft floor
    hold.add(aftRail);
    for (let x = 2; x <= 18; x += 3) { // (v16) was x <= 24: the anchors past x=+18 poked out of the tail cone
      const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), dark);
      anchor.position.set(x, AN225_FUSE_Y - 2.06, AN225_FUSE_Z + side * 1.6);
      hold.add(anchor);
    }
  }
  // ceiling light strips + a warm light so the hold is never a black hole
  // v12: strips start at the visor hinge (x=-33), like the floor
  const stripMat = new THREE.MeshBasicMaterial({ color: '#fff2cf' });
  for (const side of [1, -1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(17, 0.08, 0.3), stripMat);
    // (v16) model mode: the strips sat at y=+2.6, r=2.87 at 62°, just
    // outside the pinched crown (skin 2.83 there) — lowered 0.3 m.
    strip.position.set(-24.5, AN225_FUSE_Y + (useModel ? 2.3 : 2.6), AN225_FUSE_Z + side * 1.2);
    hold.add(strip);
  }
  const holdLight = new THREE.PointLight('#ffe9b8', 30, 34, 1.6);
  holdLight.position.set(-28, AN225_FUSE_Y + 1.8, AN225_FUSE_Z);
  hold.add(holdLight);
  // v14: a light at the nose mouth, ramping up with the visor (see
  // update()) — the old light sat 13 m back, so the open nose was dark.
  const noseLight = new THREE.PointLight('#ffe9b8', 0, 20, 1.4);
  noseLight.position.set(-36, AN225_FUSE_Y + 1.5, AN225_FUSE_Z);
  hold.add(noseLight);
  // a second light for the aft hold, lit when the rear door opens
  const rearHoldLight = new THREE.PointLight('#ffe9b8', 4, 26, 1.6);
  rearHoldLight.position.set(20, AN225_FUSE_Y + 1.5, AN225_FUSE_Z);
  hold.add(rearHoldLight);
  // overhead crane: fixed rails along the hold, and a bridge that TRAVELS on
  // them (the "Mover la grúa" button slides it from the nose to the tail)
  // v12: the rails stop at the visor hinge (x=-33) — they used to run to
  // x=-40, above the visor's crown (r≈1.4 there), poking out of the nose
  const crane = new THREE.Group();
  crane.name = 'an225-crane';
  const craneYellow = mat('#e8b93a', 0.5, 0.2);
  // (v16) model mode: the crane hung at y=+2.4 on rails at z=±2.0 — its
  // corners (r=3.12 at 50°) poked ~0.5 m out of the pinched crown (skin
  // 2.55-2.8 there). Lowered 0.8 m and narrowed to z=±1.6, so it fits the
  // measured skin at every x of its travel (-32..-18). The procedural
  // fallback keeps the original height (its fuselage is a full 3.5 m circle).
  const craneDrop = useModel ? 0.8 : 0;
  const craneRailZ = useModel ? 1.6 : 2.0;
  for (const side of [1, -1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(16, 0.12, 0.18), craneYellow);
    rail.position.set(-25, AN225_FUSE_Y + 2.4 - craneDrop, AN225_FUSE_Z + side * craneRailZ);
    crane.add(rail);
  }
  const craneMoving = new THREE.Group();
  craneMoving.name = 'an225-crane-moving';
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, useModel ? 3.6 : 4.4), craneYellow);
  bridge.position.set(0, AN225_FUSE_Y + 2.1 - craneDrop, AN225_FUSE_Z);
  craneMoving.add(bridge);
  const hoist = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 1.0), mat('#3a3f45', 0.6, 0.3));
  hoist.position.set(0, AN225_FUSE_Y + 1.5 - craneDrop, AN225_FUSE_Z);
  craneMoving.add(hoist);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), dark);
  cable.position.set(0, AN225_FUSE_Y + 0.3 - craneDrop, AN225_FUSE_Z);
  craneMoving.add(cable);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), steel);
  hook.position.set(0, AN225_FUSE_Y - 0.6 - craneDrop, AN225_FUSE_Z);
  craneMoving.add(hook);
  craneMoving.position.x = -18; // parked at the back of the hold
  crane.add(craneMoving);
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
  cargo.add(mkCrate(-24, AN225_FUSE_Y - 0.9, AN225_FUSE_Z - 0.9, 5, 2.6, 3.4, crate, 'TURBINA · 85 t')); // (v16) was z -1.2: the far top corner (-26.5, 4.4, -16.4) poked 0.02 m out of the pinched skin at x=-26.5; centred 0.3 m closer to the axis it clears by 0.27 m
  cargo.add(mkCrate(-33.5, AN225_FUSE_Y - 1.1, AN225_FUSE_Z + 1.0, 4, 2.2, 3.0, crate2, 'REPUESTOS'));
  // v8: more varied cargo, packed tight like a real load
  // a blue ribbed container by the aft end of the hold
  const containerTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2456a8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d4486';
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 10, h);
    g.fillStyle = '#e8ecec';
    g.font = '700 44px Inter, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('ANTONOV AIRLINES', w / 2, 120);
    g.font = '500 34px Inter, Arial, sans-serif';
    g.fillText('20 t · CARGA GENERAL', w / 2, 170);
  });
  const containerMat = new THREE.MeshStandardMaterial({ map: containerTex, roughness: 0.6, metalness: 0.15 });
  const container = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.6, 2.4), containerMat);
  container.position.set(-18.25, AN225_FUSE_Y - 0.81, AN225_FUSE_Z + 0.9);
  cargo.add(container);
  for (const x of [-19.8, -18.25, -16.7]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.5), strapMat);
    strap.position.set(x, AN225_FUSE_Y + 0.52, AN225_FUSE_Z + 0.9);
    cargo.add(strap);
  }
  // a transformer with cooling fins and bushings on top
  const transformer = new THREE.Group();
  const trBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.2), mat('#5d6b7a', 0.7, 0.2));
  transformer.add(trBody);
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 0.06), mat('#4a5866', 0.7, 0.2));
      fin.position.set(-0.8 + i * 0.4, 0, side * 1.14);
      transformer.add(fin);
    }
  }
  for (const dz of [-0.6, 0, 0.6]) {
    const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 10), mat('#8e2f2b', 0.6, 0.1));
    bush.position.set(0, 1.35, dz);
    transformer.add(bush);
  }
  const trLabel = decal(crateLabel('TRANSFORMADOR · 60 t'), 2.0, 0.75);
  trLabel.position.set(0, 0.2, 1.13);
  transformer.add(trLabel);
  transformer.position.set(-31, AN225_FUSE_Y - 1.0, AN225_FUSE_Z - 1.4);
  cargo.add(transformer);
  // two pallets with netted loads
  const netMat = new THREE.MeshStandardMaterial({ color: '#3d4a3a', roughness: 0.95, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  const mkPallet = (x, z, label) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 2), mat('#6b5a3e', 0.85, 0));
    base.position.y = 0.06;
    g.add(base);
    const load = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.6), crate2);
    load.position.y = 0.57;
    g.add(load);
    const net = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.02, 1.72), netMat);
    net.position.y = 0.57;
    g.add(net);
    const plate = decal(crateLabel(label), 1.2, 0.45);
    plate.position.set(0, 0.57, 0.83);
    g.add(plate);
    g.position.set(x, AN225_FUSE_Y - 2.11, z);
    return g;
  };
  cargo.add(mkPallet(-22, AN225_FUSE_Z + 1.3, 'PALET · 4 t'));
  cargo.add(mkPallet(-34, AN225_FUSE_Z - 1.4, 'PALET · 3 t'));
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
  // v13: in model mode the hinge carries the GLB's own FrontCargoDoor,
  // pivoted on its measured top rear edge; the procedural visor is skipped.
  let hinge = null;
  if (!useModel) {
    const doorProfile = FUSE.filter(([x]) => x < -33).map(([x, r]) => [x, r]);
    const doorInner = doorProfile.map(([x, r]) => [x, Math.max(0, r - 0.12)]);
    const doorGeo = latheX(wallProfile(doorProfile, doorInner), 96);
    const doorMat = skinDoorMat(0.134, 0);
    hinge = new THREE.Group();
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
  } else {
    hinge = new THREE.Group();
    hinge.name = 'an225-visor';
    hinge.position.set(model.door.hinge.x, model.door.hinge.y, model.door.hinge.z);
    group.add(hinge);
    hinge.attach(model.door.mesh);
  }

  // Wing helpers at function scope: the procedural wing mesh is skipped in
  // model mode, but the slats/flaps/spoilers section below uses chordAt,
  // wingY and wingYC in both modes, so these may not live inside the wing's
  // if (!useModel) block.
  const chordAt = (z) => {
    const t = Math.min(1, Math.abs(z) / 44.2);
    return [-8.5 + 9.5 * t, 7.2 - 1.6 * t]; // [leading edge, trailing edge]
  };
  const wingChord = (z) => { const [le, te] = chordAt(z); return te - le; };
  const wingThick = (z) => wingChord(z) * (0.13 - 0.03 * Math.min(1, Math.abs(z) / 44.2));
  const WING_TOP_Y = AN225_FUSE_Y + FUSE_R + 2.04; // wing top at the root: crown + root thickness
  const wingTopY = (z) => WING_TOP_Y - 0.045 * Math.abs(z); // anhedral
  const wingBotY = (z) => wingTopY(z) - wingThick(z);
  const wingY = (z) => wingTopY(z); // top surface at mid-chord (pylons, lights, labels use this)
  const wingYC = (z) => wingTopY(z) - wingThick(z) / 2; // section centre line
  // NACA 4-digit half-thickness (× full thickness) and the upper/lower skin
  // height at chord fraction f, so strips and lines sit ON the curved skin
  const yt5 = (x) => 5 * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const wingSurfY = (z, f) => wingYC(z) + wingThick(z) * yt5(f) + 0.02 * wingChord(z) * 4 * f * (1 - f);
  const wingSurfYBot = (z, f) => wingYC(z) - wingThick(z) * yt5(f) + 0.02 * wingChord(z) * 4 * f * (1 - f);

  if (!useModel) {
  // ── high wing, v8: a real airfoil, not a flat slab ──
  // v7 extruded a 0.9 m plate: constant thickness, sharp edges, no camber —
  // from a low camera it read as a huge grey plank that hid the fuselage.
  // The real wing is 905 m²: root chord ≈ 15.7 m, tip ≈ 4.6 m, thickness
  // 13% of chord at the root tapering to 10% at the tip, rounded leading
  // edge, anhedral (the tip sits ~2 m below the root). It sits ON TOP of the
  // fuselage: its lower surface at the root IS the fuselage crown, not buried
  // in it — the old wing's top was flush with the crown, so the wing looked
  // like a lid on a tube.
  /** One half-wing as a lofted airfoil: 9 stations, NACA thickness, 2% camber,
   * rounded leading edge, sharp trailing edge, pinched round tip. */
  function wingLoft(side) {
    const spans = [0, 7, 14, 21, 28, 35, 40, 42.5, 44.2];
    const stations = spans.map((s, i) => {
      const [le, te] = chordAt(s);
      const pinch = i === spans.length - 1;
      return {
        z: AN225_FUSE_Z + side * s,
        le: pinch ? le + 0.8 : le,
        c: pinch ? (te - le) * 0.45 : te - le,
        t: pinch ? wingThick(s) * 0.45 : wingThick(s),
        yc: wingYC(s),
      };
    });
    const ringPts = (st) => {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const f = i / 8;
        pts.push([st.le + f * st.c, st.yc + st.t * yt5(f) + 0.02 * st.c * 4 * f * (1 - f)]);
      }
      for (let i = 7; i >= 1; i--) {
        const f = i / 8;
        pts.push([st.le + f * st.c, st.yc - st.t * yt5(f) + 0.02 * st.c * 4 * f * (1 - f)]);
      }
      return pts;
    };
    const rings = stations.map(ringPts);
    const positions = [];
    const uvs = [];
    const indices = [];
    for (const [k, ring] of rings.entries()) {
      for (const [j, [x, y]] of ring.entries()) {
        positions.push(x, y, stations[k].z);
        // u = chord fraction (0 leading edge → 1 trailing edge),
        // v = span fraction (0 root → 1 tip), for the wing skin texture
        const f = j <= 8 ? j / 8 : (16 - j) / 8;
        uvs.push(f, spans[k] / 44.2);
      }
    }
    const NP = rings[0].length;
    for (let k = 0; k < rings.length - 1; k++) {
      for (let j = 0; j < NP; j++) {
        const a = k * NP + j, b = k * NP + (j + 1) % NP;
        const c = (k + 1) * NP + j, d = (k + 1) * NP + (j + 1) % NP;
        indices.push(a, c, b, b, c, d);
      }
    }
    // end caps: fan each end ring to its centroid
    const cap = (k) => {
      const ring = rings[k];
      const cx = ring.reduce((s, p) => s + p[0], 0) / NP;
      const cy = ring.reduce((s, p) => s + p[1], 0) / NP;
      const ci = positions.length / 3;
      positions.push(cx, cy, stations[k].z);
      uvs.push(0.5, spans[k] / 44.2);
      for (let j = 0; j < NP; j++) {
        const a = k * NP + j, b = k * NP + (j + 1) % NP;
        if (k === 0) indices.push(ci, b, a);
        else indices.push(ci, a, b);
      }
    };
    cap(0);
    cap(rings.length - 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  // the wing wears its own skin canvas: panel tones, rivets, exhaust soot
  const wingSkin = wingSkinTexture();
  const wingMat = new THREE.MeshPhysicalMaterial({
    map: wingSkin.map, roughnessMap: wingSkin.rough, bumpMap: wingSkin.map, bumpScale: 0.015,
    color: '#ffffff', roughness: 1.0, metalness: 0.05,
    // v11: more sky in the paint, so the underside picks up reflection
    // instead of reading as flat grey in the sun's shade
    clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.15, side: THREE.DoubleSide,
  });
  for (const side of [1, -1]) {
    const wing = new THREE.Mesh(wingLoft(side), wingMat);
    wing.name = 'an225-wing';
    group.add(wing);
  }
  // centre-section fairing: a shallow dome that blends the wing into the crown
  const rootFairing = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 14, 24).rotateZ(Math.PI / 2), white);
  rootFairing.scale.set(1, 0.32, 1.15);
  rootFairing.position.set(0, AN225_FUSE_Y + 3.3, AN225_FUSE_Z);
  group.add(rootFairing);

  }
  // ── slats, flaps and spoilers, hinged and animated (update() drives them) ──
  // v13: these groups and the nav-light materials are declared outside the
  // procedural/model branch — update() drives them in both modes.
  const slatGroups = []; // { g, baseX }
  const flapGroups = []; // { g, baseX, baseY }
  const spoilerGroups = []; // { g }
  const fairingGroups = []; // flap-track fairings, which droop with the flaps
  const navRedMat = new THREE.MeshBasicMaterial({ color: '#ff4444', transparent: true, opacity: 0.95 });
  const navGreenMat = new THREE.MeshBasicMaterial({ color: '#22ff88', transparent: true, opacity: 0.95 });
  const navWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.15 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff2222', transparent: true, opacity: 0.15 });
  if (!useModel) {
  // slats: bare polished metal on the leading edge, like the real wing's
  const slatMat = mat('#c9cdd2', 0.28, 1, { envMapIntensity: 1.2 });
  // v11: spoilers are light grey metal panels, not black holes. The old
  // #20242a slabs read as black rectangles glued onto the wing; a thin
  // darker gap frame underneath makes each panel read as a panel
  const spoilerMat = mat('#7d838a', 0.45, 0.7, { envMapIntensity: 1.0 });
  const spoilerGapMat = mat('#3a3e43', 0.6, 0.3);
  for (const side of [1, -1]) {
    const sgn = side;
    const tilt = sgn * 0.045; // anhedral: the strip's far end sits lower
    // slats: three segments on the leading edge, sliding forward and down
    for (const zc of [7, 21, 35]) {
      const [le] = chordAt(zc);
      const g = new THREE.Group();
      g.position.set(le + 0.5, wingYC(zc) + 0.1, AN225_FUSE_Z + sgn * zc);
      g.rotation.x = tilt;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 13.5), slatMat);
      strip.position.set(-0.55, 0, 0);
      g.add(strip);
      group.add(g);
      slatGroups.push({ g, baseX: le + 0.5 });
    }
    // flaps: v12 — four segments per side, like the real wing and the
    // Sketchfab model (GLB: 3.3–10.8, 10.8–18, 18–26.5, 26.5–34 m from
    // the centreline), not two long slabs; each slides aft and down
    for (const [zc, len] of [[7, 7.2], [14.4, 7.0], [22.25, 8.2], [30.25, 7.2]]) {
      const [, te] = chordAt(zc);
      const g = new THREE.Group();
      g.position.set(te - 2.2, wingYC(zc) - 0.1, AN225_FUSE_Z + sgn * zc);
      g.rotation.x = tilt;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, len), slatMat);
      strip.position.set(1.1, 0, 0);
      g.add(strip);
      group.add(g);
      flapGroups.push({ g, baseX: te - 2.2, baseY: wingYC(zc) - 0.1 });
      // dark hinge line on the wing top, just ahead of the flap: the
      // prominent black flap-hinge line of the Sketchfab model
      const [le] = chordAt(zc);
      const f = (te - 2.2 - le) / (te - le);
      const hingeLine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, len), spoilerGapMat);
      hingeLine.position.set(te - 2.2, wingSurfY(zc, f) + 0.02, AN225_FUSE_Z + sgn * zc);
      hingeLine.rotation.x = tilt;
      group.add(hingeLine);
    }
    // outboard aileron (GLB: 34–41.8 m): a static strip past the flaps,
    // with its own hinge line, so the trailing edge reads in three parts
    {
      const zc = 38;
      const [le, te] = chordAt(zc);
      const f = (te - 2.2 - le) / (te - le);
      const ail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 7), slatMat);
      ail.position.set(te - 1.2, wingYC(zc) - 0.05, AN225_FUSE_Z + sgn * zc);
      ail.rotation.x = tilt;
      group.add(ail);
      const hingeLine = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 7), spoilerGapMat);
      hingeLine.position.set(te - 2.2, wingSurfY(zc, f) + 0.02, AN225_FUSE_Z + sgn * zc);
      hingeLine.rotation.x = tilt;
      group.add(hingeLine);
    }
    // spoilers: four panels on top, hinged at their front edge, lifting up
    for (const zc of [8, 14, 20, 26]) {
      const [le, te] = chordAt(zc);
      const c = te - le;
      const hx = le + 0.62 * c;
      const g = new THREE.Group();
      g.position.set(hx, wingSurfY(zc, 0.62) + 0.03, AN225_FUSE_Z + sgn * zc);
      g.rotation.x = tilt;
      const gap = new THREE.Mesh(new THREE.BoxGeometry(0.12 * c + 0.1, 0.02, 2.3), spoilerGapMat);
      gap.name = 'an225-spoiler-gap';
      gap.position.set(0.06 * c, -0.02, 0);
      g.add(gap);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.12 * c, 0.05, 2.2), spoilerMat);
      panel.name = 'an225-spoiler';
      panel.position.set(0.06 * c, 0, 0);
      g.add(panel);
      group.add(g);
      spoilerGroups.push({ g });
    }
    // panel lines on the wing top, following the curved skin
    for (const f of [0.25, 0.5, 0.75]) {
      for (const zc of [7.5, 22.5, 37]) {
        const [le] = chordAt(zc);
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 14.5), panelLine);
        line.position.set(le + f * wingChord(zc), wingSurfY(zc, f) + 0.02, AN225_FUSE_Z + sgn * zc);
        line.rotation.x = tilt;
        group.add(line);
      }
    }
    for (const zc of [14, 28]) {
      const [le, te] = chordAt(zc);
      const line = new THREE.Mesh(new THREE.BoxGeometry(te - le, 0.03, 0.06), panelLine);
      line.position.set((le + te) / 2, wingSurfY(zc, 0.5) + 0.02, AN225_FUSE_Z + sgn * zc);
      line.rotation.x = tilt;
      group.add(line);
    }
    // flap-track fairings under the wing, drooping with the flaps
    for (const zc of [10, 20, 28]) {
      const fair = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), grey);
      fair.scale.set(1.4, 0.32, 0.5);
      fair.position.set(2, wingBotY(zc) - 0.15, AN225_FUSE_Z + sgn * zc);
      group.add(fair);
      fairingGroups.push(fair);
    }
    // fuel cap on the tip
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16), dark);
    cap.position.set(3.2, wingY(44.2) + 0.05, AN225_FUSE_Z + sgn * 44.2);
    group.add(cap);
    // landing light under the leading edge, with a soft halo
    const landMat = new THREE.MeshBasicMaterial({ color: '#fff6c8' });
    const land = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), landMat);
    land.position.set(chordAt(18)[0] + 0.2, wingSurfYBot(18, 0.05) + 0.05, AN225_FUSE_Z + sgn * 18);
    group.add(land);
    const landHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#fff6c8', transparent: true, opacity: 0.5, depthWrite: false }));
    landHalo.position.copy(land.position);
    landHalo.scale.setScalar(1.4);
    group.add(landHalo);
  }
  // vortex generators: small fins on the upper surface, two rows of angled tabs
  const vgGeo = new THREE.BoxGeometry(0.22, 0.14, 0.03);
  const vgMat = mat('#9aa0a6', 0.55, 0.1);
  const vgs = new THREE.InstancedMesh(vgGeo, vgMat, 42);
  const vgDummy = new THREE.Object3D();
  let vi = 0;
  for (const side of [1, -1]) {
    for (let z = 12; z <= 40; z += 1.4) {
      const [le] = chordAt(z);
      vgDummy.position.set(le + 1.0, wingSurfY(z, 0.07) + 0.07, AN225_FUSE_Z + side * z);
      vgDummy.rotation.set(side * 0.045, (vi % 2 === 0 ? 0.35 : -0.35), 0);
      vgDummy.updateMatrix();
      vgs.setMatrixAt(vi++, vgDummy.matrix);
    }
  }
  vgs.count = vi;
  group.add(vgs);

  // navigation lights: red far tip, green near tip, white strobe on the tail
  const tipLight = (z, m) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), m);
    l.position.set(3.4, wingY(44.2) + 0.1, z);
    group.add(l);
  };
  tipLight(AN225_FUSE_Z + 44.2, navGreenMat);
  tipLight(AN225_FUSE_Z - 44.2, navRedMat);
  // the tail strobe rides on the tail cone, so it lifts with the rear door
  // v10: en la punta del cono nuevo (x=36.5), no en la punta antigua (41.2)
  const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), navWhiteMat);
  tailLight.position.set(8.0, -0.8, 0);
  rearHinge.add(tailLight);
  for (const [x, y] of [[6, AN225_FUSE_Y + 3.28], [6, AN225_FUSE_Y - 3.28]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), beaconMat);
    b.position.set(x, y, AN225_FUSE_Z);
    group.add(b);
  }

  } else {
    // v13: the model's own slats, flaps and spoilers, each on a pivot at
    // its measured hinge, so update()'s flap/slat/spoiler easing drives
    // them exactly like the procedural ones.
    for (const s of model.slats) {
      const g = new THREE.Group();
      g.name = 'an225-model-slat';
      // centre is a [x, y, z] array from toNoryx(), not {x, y, z}
      g.position.set(s.centre[0], s.centre[1], s.centre[2]);
      group.add(g);
      g.attach(s.mesh);
      slatGroups.push({ g, baseX: s.centre[0] });
    }
    for (const f of model.flaps) {
      const g = new THREE.Group();
      g.name = 'an225-model-flap';
      g.position.set(f.hinge.x, f.hinge.y, f.hinge.z);
      group.add(g);
      g.attach(f.mesh);
      flapGroups.push({ g, baseX: f.hinge.x, baseY: f.hinge.y });
    }
    for (const s of model.spoilers) {
      const g = new THREE.Group();
      g.name = 'an225-model-spoiler';
      g.position.set(s.hinge.x, s.hinge.y, s.hinge.z);
      group.add(g);
      g.attach(s.mesh);
      spoilerGroups.push({ g });
    }
    // navigation lights on the model's own wingtips and fuselage; the tail
    // strobe rides the rear door hinge, like the procedural one did
    const tipLight = (x, y, z, m) => {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), m);
      l.position.set(x, y, z);
      group.add(l);
    };
    tipLight(6.5, 4.2, 30.7, navGreenMat);
    tipLight(6.5, 4.2, -57.7, navRedMat);
    const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), navWhiteMat);
    tailLight.position.set(8.0, -0.8, 0);
    rearHinge.add(tailLight);
    for (const [x, y] of [[6, AN225_FUSE_Y + 3.28], [6, AN225_FUSE_Y - 3.28]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), beaconMat);
      b.position.set(x, y, AN225_FUSE_Z);
      group.add(b);
    }
  }

  // ── pylons + engines: the hero engine is the near inboard one (z = 0) ──
  // v13: the shell state and the reverser grille texture are declared
  // outside the branch — update() drives them in both modes.
  const shells = [];
  const reverserGrilles = []; // one per shell: shown when the reverser opens
  const smokePuffs = []; // one per shell: a puff of exhaust smoke on start-up
  const reverseMists = []; // one per shell: forward spray while the reverser is open
  // v14: the hero's chevron decals (hidden while the engine is exploded)
  // and the fuselage "ANTONOV 225" title texts (shown only while the visor
  // is open — see update()).
  const heroChevrons = [];
  const fuselageTitleTexts = [];
  let heroPylon = null;
  let heroPylonMat = null;
  // v12: a mitad de resolución (256×64): es una rejilla de rayas, no se nota
  const grilleTex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#24272b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9aa0a6';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h);
    g.fillStyle = '#5a6066';
    g.fillRect(0, 8, w, 5);
    g.fillRect(0, h - 13, w, 5);
  });
  if (!useModel) {

  // the pylon's top meets the wing underside (now a real airfoil, 2 m thick
  // at the root), so the pylons are long — as on the real Mriya, the nacelles
  // hang well below the high wing, roughly at fuselage-bottom level
  const pylonGeo = (topY) => extrudeShape(
    [[-1.2, topY], [-2.4, topY - 0.15], [-3.3, topY - 0.9], [-3.9, topY - 2.3], [-4.15, 1.8], [-3.9, 1.55], [-3.2, 1.35], [0.5, 1.45], [2.8, 1.6], [4.2, 2.4], [4.5, 3.8], [3.6, topY - 0.9], [2.6, topY - 0.15]],
    0.55, 0.1
  );
  /** White spiral for the spinner nose: the swirl you see on a turning fan. */
  const spiralTex = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#f2f3f4';
    g.lineWidth = 15;
    g.lineCap = 'round';
    g.beginPath();
    for (let a = 0; a <= Math.PI * 5; a += 0.08) {
      const r = 10 + (a / (Math.PI * 5)) * 108;
      const x = w / 2 + Math.cos(a) * r;
      const y = h / 2 + Math.sin(a) * r;
      if (a === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  });
  /** The reverser's cascade vanes as a striped ring, uncovered when it opens. */
  for (const z of AN225_ENGINE_Z) {
    const rel = Math.abs(z - AN225_FUSE_Z);
    const topY = wingBotY(rel) + 0.1;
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
      // v11: the hero nacelle wears the same Antonov bands as the five
      // shells, so it reads as one of the six. They sit in group coords,
      // so the 0.908 scale is baked in (local x × scale, radius × scale);
      // the hero engine itself is scaled to match by experience.js.
      const bandX = (lx) => AN225_ENGINE_X + lx * AN225_ENGINE_SCALE;
      const heroBandB = new THREE.Mesh(
        new THREE.CylinderGeometry(1.69 * AN225_ENGINE_SCALE, 1.69 * AN225_ENGINE_SCALE, 0.55 * AN225_ENGINE_SCALE, 48, 1, true).rotateZ(Math.PI / 2), blue);
      heroBandB.name = 'an225-hero-band-blue';
      heroBandB.position.set(bandX(2.3), 0, 0);
      group.add(heroBandB);
      const heroBandY = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7 * AN225_ENGINE_SCALE, 1.7 * AN225_ENGINE_SCALE, 0.14 * AN225_ENGINE_SCALE, 48, 1, true).rotateZ(Math.PI / 2), yellow);
      heroBandY.name = 'an225-hero-band-yellow';
      heroBandY.position.set(bandX(2.68), 0, 0);
      group.add(heroBandY);
      continue; // the hero engine hangs here
    }
    // v11: the five shells scale by AN225_ENGINE_SCALE (nacelle Ø 3.06 m,
    // fan Ø 2.52 m), exactly like the hero engine does while the Mriya is
    // on screen — all six nacelles identical.
    const shell = buildNacelleShell({ plain: true });
    shell.scale.setScalar(AN225_ENGINE_SCALE);
    shell.position.set(AN225_ENGINE_X, 0, z);
    shell.userData.baseX = AN225_ENGINE_X;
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
    // spiral on the spinner nose, spinning with the fan
    const spiral = new THREE.Mesh(
      new THREE.CircleGeometry(0.17, 24),
      new THREE.MeshStandardMaterial({ map: spiralTex, transparent: true, roughness: 0.35, metalness: 0.1 })
    );
    spiral.position.set(0.3, 0, 0);
    spiral.rotation.y = -Math.PI / 2;
    shell.userData.rotor.add(spiral);
    // nozzle petals: a 12-sided flared ring at the exhaust
    const petals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.68, 0.55, 12, 1, true).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#4a4d54', roughness: 0.45, metalness: 0.8, flatShading: true, side: THREE.DoubleSide })
    );
    petals.position.set(6.9, 0, 0);
    shell.add(petals);
    // fan face: the ring of outlet guide vanes behind the fan, so looking
    // into the intake you see depth, not a flat grey disc
    const ogv = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 48),
      new THREE.MeshStandardMaterial({ map: fanFaceTex, roughness: 0.6, metalness: 0.4 })
    );
    ogv.name = 'an225-ogv';
    ogv.position.set(1.3, 0, 0);
    ogv.rotation.y = -Math.PI / 2;
    shell.add(ogv);
    // heat-tinted ring at the nozzle exit: blued steel where the exhaust has cooked it
    const heat = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.045, 10, 32).rotateY(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#6f6488', roughness: 0.32, metalness: 1, envMapIntensity: 1.2 })
    );
    heat.name = 'an225-heat-ring';
    heat.position.set(7.02, 0, 0);
    shell.add(heat);
    // reverser cascade grille: hidden until the sleeve slides back
    const grille = new THREE.Mesh(
      new THREE.CylinderGeometry(1.56, 1.56, 0.7, 48, 1, true).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide })
    );
    grille.position.set(3.6, 0, 0);
    grille.visible = false;
    shell.add(grille);
    reverserGrilles.push(grille);
    // exhaust smoke puff, fired once when this engine starts: six balls
    // that swell, drift aft and up, and fade over ~2 s
    const puffMat = new THREE.MeshBasicMaterial({ color: '#cfd4d8', transparent: true, opacity: 0, depthWrite: false });
    const puff = new THREE.Group();
    const puffBalls = [];
    const puffBases = [[0, 0, 0], [0.4, 0.25, 0.2], [0.3, -0.3, -0.25], [0.7, 0.1, -0.1], [0.5, 0.45, 0.35], [0.9, -0.2, 0.3]];
    for (const [dx, dy, dz] of puffBases) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), puffMat);
      ball.position.set(dx, dy, dz);
      puff.add(ball);
      puffBalls.push(ball);
    }
    puff.position.set(7.6, 0, 0);
    shell.add(puff);
    smokePuffs.push({ g: puff, mat: puffMat, balls: puffBalls, bases: puffBases, t: -1 });
    // forward spray in front of the intake while the reverser is open
    const mistMat = new THREE.SpriteMaterial({ map: softTex, color: '#dfe6ea', transparent: true, opacity: 0, depthWrite: false });
    const mist = new THREE.Group();
    for (const [dx, dy, dz] of [[-1.4, 0, 0], [-1.9, 0.4, 0.3], [-1.9, -0.35, -0.3]]) {
      const sp = new THREE.Sprite(mistMat);
      sp.position.set(dx, dy, dz);
      sp.scale.setScalar(1.4);
      mist.add(sp);
    }
    shell.add(mist);
    reverseMists.push({ mat: mistMat });
    group.add(shell);
    shells.push(shell);
  }

  } else {
    // v13: the model's own nacelles. Every engine becomes a shell group
    // at its measured station (Noryx frame, so update()'s vibration and
    // the airflow anchors line up); the fan mesh rides a spinner group
    // so spin() turns it about the engine axis, and the reverser grille,
    // start-up smoke and reverse mist are the same procedural add-ons the
    // old shells wore.
    // v15: ALL SIX, including the near inboard one (i = 0). Until v14 the
    // model's RI nacelle was hidden and the lesson engine hung there
    // instead — but that parking only applied when the model happened to
    // be loaded before the aircraft was built, so in Orla's session the
    // hero stayed at the quadjet's (ENGINE_X, 0, 0): a full nacelle
    // diameter below the other five, wearing the lesson's red livery,
    // with its own wake hanging under the wing. Now the model's own RI
    // nacelle is the sixth engine, built exactly like the other five,
    // and the lesson engine simply hides on the model Mriya
    // (experience.js). The six nacelles, fans, grilles, smoke and mist
    // are now literally the same construction.
    const grilleMat = new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
    for (let i = 0; i < model.stations.length; i++) {
      const st = model.stations[i];
      const shell = new THREE.Group();
      shell.name = `an225-model-shell-${st.code}`;
      // v14: the shell rides at its measured fan-axis height (3.21 / 2.85 /
      // 2.57 m) — v13 parked it at y=0, so the fan, smoke and reverse mist
      // all hung a full nacelle diameter below the engine, and update()'s
      // vibration overwrote y to ~0 every frame.
      shell.position.set(st.x, st.fan.y, st.z);
      shell.userData.baseX = st.x;
      shell.userData.baseY = st.fan.y;
      group.add(shell);
      // the engine's own meshes ride the shell, so the start-up shudder
      // moves the whole nacelle together
      for (const m of st.parts) shell.attach(m);
      // the fan spins on its own spinner, centred on the fan
      const rotor = new THREE.Group();
      rotor.name = `an225-model-rotor-${st.code}`;
      rotor.position.set(st.fan.x - st.x, 0, 0);
      shell.add(rotor);
      rotor.attach(st.parts.find((m) => m.name.endsWith('-Fan')));
      shell.userData.rotor = rotor;
      // reverser cascade grille: hidden until the sleeve slides back
      const grille = new THREE.Mesh(
        // v14: rotateZ, not rotateX — the v13 grille was a ring around the
        // Z axis (a disc across the nacelle) instead of around the engine
        new THREE.CylinderGeometry(st.radius, st.radius, 0.7, 48, 1, true).rotateZ(Math.PI / 2),
        grilleMat
      );
      grille.position.set((st.exhaustX - st.x) * 0.5, 0, 0);
      grille.visible = false;
      shell.add(grille);
      reverserGrilles.push(grille);
      shell.userData.setReverse = (rev) => { grille.visible = rev > 0.02; };
      // exhaust smoke puff, fired once when this engine starts
      const puffMat = new THREE.MeshBasicMaterial({ color: '#cfd4d8', transparent: true, opacity: 0, depthWrite: false });
      const puff = new THREE.Group();
      const puffBalls = [];
      const puffBases = [[0, 0, 0], [0.4, 0.25, 0.2], [0.3, -0.3, -0.25], [0.7, 0.1, -0.1], [0.5, 0.45, 0.35], [0.9, -0.2, 0.3]];
      for (const [dx, dy, dz] of puffBases) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), puffMat);
        ball.position.set(dx, dy, dz);
        puff.add(ball);
        puffBalls.push(ball);
      }
      puff.position.set(st.exhaustX - st.x + 0.6, 0, 0);
      shell.add(puff);
      smokePuffs.push({ g: puff, mat: puffMat, balls: puffBalls, bases: puffBases, t: -1 });
      // forward spray in front of the intake while the reverser is open
      const mistMat = new THREE.SpriteMaterial({ map: softTex, color: '#dfe6ea', transparent: true, opacity: 0, depthWrite: false });
      const mist = new THREE.Group();
      for (const [dx, dy, dz] of [[-1.4, 0, 0], [-1.9, 0.4, 0.3], [-1.9, -0.35, -0.3]]) {
        const sp = new THREE.Sprite(mistMat);
        sp.position.set(dx, dy, dz);
        sp.scale.setScalar(1.4);
        mist.add(sp);
      }
      shell.add(mist);
      reverseMists.push({ mat: mistMat });
      shells.push(shell);
    }
    // v15: the model's own near-inboard nacelle is NOT hidden any more —
    // it is the sixth shell (built above, i = 0). Its pylon rides the
    // shell like the other five. The lesson engine no longer hangs here.
    // (v13/v14 hid these 11 meshes and parked the hero on the station;
    // see experience.js for why that parking could never be trusted.)

    // v14 — ERROR 1: the GLB's fuselage texture is MIRRORED on both sides
    // (verified from the atlas: strip A reads tail-to-nose, strip B
    // nose-to-tail, so "UR-82060" reads "0A058-RU" and "ANTONOV 225"
    // reads "222 VONOTNA"). Fixing the UVs would mirror the cheatline
    // too, so the mirrored texts are covered with opaque white patches
    // and re-applied as readable canvas decals on both sides. The patch
    // sits on the real skin (raycast against the GLB, falling back to
    // the procedural profile); the text rides 0.03 m proud of the patch.
    // Text centres (x, y) come from the atlas's letter bounds mapped
    // onto the model: REG x 12.0..16.2, TITLE x -36.3..-33.7, MPIA
    // x -31.8..-27.1, all on the livery band at y ≈ 4.4.
    group.updateMatrixWorld(true);
    const fuselageMesh = model.scene.getObjectByName('Fuselage');
    const modelDecal = (tex, w, h, x, y, side, mesh, parent = group, proud = 0.06, orient = 'radial') => {
      const wrap = new THREE.Group();
      // subdivided, so conform() below can bend the sheet to the skin
      // (v16) The patch is opaque white AND DoubleSide: in v14 the far-side
      // patch faced inward (FrontSide), so from outside that side it was
      // backface-culled and the old mirrored atlas text showed straight
      // through. The patch also gets a wider margin (0.5 m) so no old letter
      // peeks out around any edge.
      const patch = new THREE.Mesh(
        new THREE.PlaneGeometry(w + 0.5, h + 0.5, 8, 4),
        new THREE.MeshStandardMaterial({ color: '#eceeeb', roughness: 0.4, metalness: 0.05, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })
      );
      patch.position.z = -0.03;
      wrap.add(patch);
      const m = decal(tex, w, h);
      // rebuild the decal on a subdivided plane (decal() makes a 1x1 plane)
      m.geometry.dispose();
      m.geometry = new THREE.PlaneGeometry(w, h, 8, 4);
      if (side < 0) m.rotation.y = Math.PI;
      wrap.add(m);
      const surf = mesh
        // the ray starts outside the airframe; the fins sit ~16 m off the
        // centreline, so a 12 m start is still inside — retry further out
        ? surfacePoint(mesh, x, y, side, AN225_FUSE_Z, 12)
          ?? surfacePoint(mesh, x, y, side, AN225_FUSE_Z, 20)
          ?? surfacePoint(mesh, x, y, side, AN225_FUSE_Z, 30)
        : null;
      if (surf) {
        // v14: orient by the RADIAL direction from the fuselage axis, not
        // by the hit face's normal — the GLB is faceted, so a face normal
        // can sit 19° off the smooth surface and tilt the decal into the
        // skin. (The fins are flat plates, so they use the face normal.)
        const dir = orient === 'normal'
          ? surf.normal.clone()
          : new THREE.Vector3(0, surf.point.y - AN225_FUSE_Y, surf.point.z - AN225_FUSE_Z).normalize();
        wrap.position.copy(surf.point).addScaledVector(dir, proud);
        wrap.rotation.x = -side * Math.atan2(dir.y, Math.abs(dir.z));
      } else {
        const dy = y - AN225_FUSE_Y;
        const s = Math.sqrt(Math.max(0.1, fuseR(x) ** 2 - dy ** 2)) + proud;
        wrap.position.set(x, y, AN225_FUSE_Z + side * s);
        wrap.rotation.x = -side * Math.atan2(dy, s);
      }
      parent.add(wrap);
      // v14: hug the skin — the GLB's fuselage radius varies along x (a
      // waist near x=14), so a flat sheet sinks at its corners. Push every
      // vertex out to sit `proud` above the raycast skin at its own (x, y).
      const conform = (target, p) => {
        const geo = target.geometry;
        const attr = geo.attributes.position;
        target.updateWorldMatrix(true, false);
        const v = new THREE.Vector3();
        for (let i = 0; i < attr.count; i++) {
          v.fromBufferAttribute(attr, i);
          const world = v.clone().applyMatrix4(target.matrixWorld);
          const hit = surfacePoint(mesh, world.x, world.y, side, AN225_FUSE_Z, 12)
            ?? surfacePoint(mesh, world.x, world.y, side, AN225_FUSE_Z, 20)
            ?? surfacePoint(mesh, world.x, world.y, side, AN225_FUSE_Z, 30);
          if (!hit) continue;
          const dir = orient === 'normal' ? hit.normal.clone()
            : new THREE.Vector3(0, hit.point.y - AN225_FUSE_Y, hit.point.z - AN225_FUSE_Z).normalize();
          const desired = hit.point.clone().addScaledVector(dir, p);
          const local = target.worldToLocal(desired);
          attr.setXYZ(i, local.x, local.y, local.z);
        }
        attr.needsUpdate = true;
        geo.computeVertexNormals();
      };
      if (mesh) {
        conform(m, proud);
        conform(patch, proud - 0.03);
      }
      return { wrap, text: m, patch };
    };
    const regTex = fittedText('UR-82060', 2048, 512);
    const titleTex = fittedText('ANTONOV 225', 2048, 384);
    const mpiaTex = mpiaText();
    // (v16) the tiny atlas lines 'INTERNATIONAL CARGO / TRANSPORTER' on
    // the nose get their own cover patch + readable decal, like the rest.
    const smallTex = canvasTex(2048, 256, (g) => {
      g.clearRect(0, 0, 2048, 256);
      g.fillStyle = '#1f4fa3';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      // (v16) spread to fill the decal like the old text does (the old
      // lines span ~6 m); without letter-spacing the 110 px font only
      // fills ~half the decal and reads tiny next to the old text.
      g.letterSpacing = '30px';
      g.font = '700 110px Inter, Arial, sans-serif';
      g.fillText('INTERNATIONAL CARGO', 1024, 66);
      g.fillText('TRANSPORTER', 1024, 186);
    });
    // (v16) every decal was re-centred on the OLD atlas text's measured
    // world bounds (UV -> world barycentric map, probe-uv.mjs) and sized so
    // its letters match the old ones (~0.5-0.6 m tall) and its patch covers
    // the old text with >= 0.25 m to spare on every side:
    //   UR-82060  old x 11.83..16.16 y 4.42..5.00 -> centre (14.09, 4.71)
    //   ANTONOV 225 old x -36.34..-33.65 y 3.82..4.96 -> centre (-35.0, 4.45)
    //   МРІЯ+flag old x -31.75..-26.54 y 3.55..4.09 -> centre (-29.15, 3.82)
    //   INTERNATIONAL CARGO TRANSPORTER old x -32.66..-25.48 y 5.15..5.95
    //     -> centre (-29.1, 5.55).  The patches (decal + 0.5 m margin, both
    //     sides) now cover those bounds.
    for (const side of [1, -1]) {
      const sfx = side > 0 ? 'near' : 'far';
      const reg = modelDecal(regTex, 4.3, 1.1, 14.05, 4.71, side, fuselageMesh);
      reg.wrap.name = `an225-decal-reg-${sfx}`;
      const mpia = modelDecal(mpiaTex, 5.4, 0.9, -29.1, 3.8, side, fuselageMesh);
      mpia.wrap.name = `an225-decal-mpia-${sfx}`;
      const small = modelDecal(smallTex, 7.2, 0.8, -29.1, 5.55, side, fuselageMesh);
      small.wrap.name = `an225-decal-small-${sfx}`;
      // the nose title lives on BOTH the fuselage and the visor (they
      // overlap in x -36.3..-34.4): the door's own title shows while the
      // visor is shut, and the fuselage's shows once it swings up — so the
      // fuselage text only appears with the door open, and its patch stays
      // put (hidden behind the door while shut, covering the mirrored
      // title once the nose is revealed).  The title is 0.95 m tall now
      // (was 0.55): its letters were half the size of the old ones.
      const title = modelDecal(titleTex, 2.85, 0.95, -35.0, 4.45, side, fuselageMesh);
      title.wrap.name = `an225-decal-title-fuselage-${sfx}`;
      title.text.visible = false;
      fuselageTitleTexts.push(title.text);
      const door = modelDecal(titleTex, 3.85, 0.95, -36.3, 4.45, side, model.door.mesh, group);
      door.wrap.name = `an225-decal-title-door-${sfx}`;
      hinge.attach(door.wrap); // rides the visor when it opens
    }
    // the twin fins: the atlas's globe logos are small and pale, so the
    // outer faces get a white patch + a full globe-and-chevron decal,
    // raycast onto the real fin skin. 0.12 m proud (not 0.06): the fin
    // tapers toward the tip, so a flat decal on the centre tangent would
    // sink into the thicker lower half.
    const finTex = (mirror) => finLiveryTex(mirror);
    for (const [meshName, side] of [['R-TailFin-OS', 1], ['L-TailFin-OS', -1]]) {
      const finMesh = model.scene.getObjectByName(meshName);
      if (!finMesh) continue;
      const fin = modelDecal(finTex(side < 0), 3.0, 3.75, 36.2, 10.1, side, finMesh, group, 0.12, 'normal');
      fin.wrap.name = `an225-decal-fin-${side > 0 ? 'near' : 'far'}`;
    }
  }

  // ── Buran pylons: two streamlined mounts on the crown, aft of the wing,
  // where the space shuttle Buran was bolted on for its piggyback flights.
  // (Only the mounts — the shuttle itself is not modelled.) The front one
  // sits just behind the wing trailing edge, the rear one mid-fuselage.
  const buranPylons = new THREE.Group();
  buranPylons.name = 'an225-buran-pylons';
  const buranProfile = [
    [-1.8, 0], [-1.8, 0.5], [-1.2, 1.05], [-0.6, 1.25], [0.6, 1.25], [1.2, 1.05], [1.8, 0.5], [1.8, 0],
  ];
  // v10: the rear pylon moves from x=22 to x=14 — the cone now tapers
  // from +14, so a pylon at 22 would stand on the narrow tail cone
  for (const px of [9, 14]) {
    const pylon = new THREE.Mesh(extrudeShape(buranProfile, 0.7, 0.06), white);
    pylon.position.set(px, AN225_FUSE_Y + fuseR(px) - 0.15, AN225_FUSE_Z - 0.35);
    buranPylons.add(pylon);
    // flat mounting pad with two attachment lugs on top
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.9), dark);
    pad.position.set(px, AN225_FUSE_Y + fuseR(px) + 1.15, AN225_FUSE_Z);
    buranPylons.add(pad);
    for (const dx of [-0.4, 0.4]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.5), steel);
      lug.position.set(px + dx, AN225_FUSE_Y + fuseR(px) + 1.3, AN225_FUSE_Z);
      buranPylons.add(lug);
    }
    // yellow band at the base, like the cheatline below
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 0.74), yellow);
    band.position.set(px, AN225_FUSE_Y + fuseR(px) + 0.1, AN225_FUSE_Z);
    buranPylons.add(band);
  }
  group.add(buranPylons);

  if (!useModel) {
  // ── twin tail: a high tailplane with a fin on each tip ──
  // v10: medidas del GLB — estabilizador de 30 m de envergadura (antes 22 m),
  // borde de ataque 22.9 en el centro y 33.2 en las puntas, borde de salida
  // 33.2 en el centro y 37.3 en las puntas
  const tailGeo = extrudeShape(
    [[33.2, -15], [37.3, -15], [33.15, 0], [37.3, 15], [33.2, 15], [22.9, 0]],
    0.5, 0.08
  ).rotateX(Math.PI / 2);
  const tailplane = new THREE.Mesh(tailGeo, grey);
  // v12: el estabilizador sube a y=7.0 (antes 6.6), como en el GLB, donde
  // va ~3.6 m por encima del eje del fuselaje
  tailplane.position.set(0, AN225_FUSE_Y + 3.0, AN225_FUSE_Z);
  group.add(tailplane);
  const elevLine = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 30), panelLine);
  elevLine.position.set(32, AN225_FUSE_Y + 3.35, AN225_FUSE_Z);
  group.add(elevLine);
  // stabiliser tip lights: green near, red far, like the wingtips
  for (const side of [1, -1]) {
    const tl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), side > 0 ? navGreenMat : navRedMat);
    tl.position.set(35, AN225_FUSE_Y + 3.15, AN225_FUSE_Z + side * 14.8);
    group.add(tl);
  }
  // v10: deriva del GLB — cuerda 30.2 → 42.0 en la base (antes 34.5 → 41.5),
  // borde de ataque hasta 37.0 en la punta; sigue en las puntas del
  // estabilizador, ahora a ±15.0 del eje (antes ±10.5)
  // v12: la base baja a y=5.0 (antes 6.6) — en el GLB la deriva se prolonga
  // ~2.3 m por debajo del estabilizador, no nace sobre él
  const finGeo = extrudeShape(
    [[30.2, 5.0], [32, 5.0], [37.0, 15.6], [40.5, 15.6], [42.0, 5.0]],
    0.3, 0.06
  );
  const logoTex = finLogo();
  for (const side of [1, -1]) {
    // fins are WHITE in the photo, with the blue logo and a yellow band
    const fin = new THREE.Mesh(finGeo, white);
    fin.name = 'an225-fin';
    fin.position.set(0, 0, AN225_FUSE_Z + side * 15.0 - 0.15);
    group.add(fin);
    // thin yellow band near the top of each fin
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.34), yellow);
    band.position.set(39.6, 13.9, AN225_FUSE_Z + side * 15.0);
    band.rotation.z = -0.42;
    group.add(band);
    // rudder separation line on the outer face
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 7.2, 0.05), panelLine);
    rudder.position.set(39.9, 11.0, AN225_FUSE_Z + side * 15.18);
    rudder.rotation.z = -0.18;
    group.add(rudder);
    // Antonov Airlines globe logo on the outer face
    const logo = decal(logoTex, 3.0, 3.75);
    if (side < 0) logo.rotation.y = Math.PI;
    logo.position.set(38.0, 10.6, AN225_FUSE_Z + side * 15.18);
    group.add(logo);
    // fin tip cap, flat on the fin's flat top (v7's tilted cap stuck 0.4 m
    // above the real 18.1 m height)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.34), white);
    cap.position.set(39.5, 15.62, AN225_FUSE_Z + side * 15.0);
    group.add(cap);
  }

  }
  // ── landing gear: 32 wheels — 4 on the nose, 14 on each main tandem bogie ──
  // v13: declared outside the branch — update() flexes the gear as cargo loads.
  let gear = null;
  if (!useModel) {
  gear = new THREE.Group();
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
  // brake disc between the two wheels of an axle, visible from the front/rear
  const brakeMat = mat('#2a2d31', 0.5, 0.8);
  const addBrake = (a) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 24).rotateX(Math.PI / 2), brakeMat);
    a.add(disc);
  };
  // tyre tread rings: one torus per wheel, drawn as a single instanced mesh
  const treadSpots = [];
  const GROUND = -2.46;
  // v10: rueda del GLB: 1.31 m de diametro (antes 1.06 m) y 0.54 m de ancho
  const WHEEL_R = 0.655;
  const axleY = GROUND + WHEEL_R;
  // nose gear: two tandem axles, chrome piston, taxi lights on the leg
  // v12: el morro va en x=-33 (GLB: puertas del tren a -34.4…-31.75 m,
  // centradas en -33), no en -31.5 — el tren quedaba 1.5 m por detrás
  gear.add(rod([-33, 0.8, AN225_FUSE_Z], [-33, axleY + 0.6, AN225_FUSE_Z], 0.14, steel));
  gear.add(rod([-33, axleY + 0.75, AN225_FUSE_Z], [-33, axleY + 0.05, AN225_FUSE_Z], 0.09, chrome));
  gear.add(rod([-33, axleY + 0.5, AN225_FUSE_Z], [-31.6, 0.6, AN225_FUSE_Z], 0.05, steel)); // drag brace
  for (const x of [-34, -32]) {
    const a = axle(gearMat, [-0.32, 0.32], 1.06);
    a.position.set(x, axleY, AN225_FUSE_Z);
    addCaps(a, 0.56);
    addBrake(a);
    treadSpots.push([x, axleY, AN225_FUSE_Z - 0.32], [x, axleY, AN225_FUSE_Z + 0.32]);
    gear.add(a);
  }
  // nose gear doors, open alongside the leg, with a dark frame peeking
  // around each panel so it reads as a separate door
  for (const side of [1, -1]) {
    const ndf = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.66, 0.04), doorFrame);
    ndf.position.set(-33, axleY + 1.3, AN225_FUSE_Z + side * 0.52);
    ndf.rotation.y = side * 0.15;
    gear.add(ndf);
    const nd = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 0.06), white);
    nd.position.set(-33, axleY + 1.3, AN225_FUSE_Z + side * 0.55);
    nd.rotation.y = side * 0.15;
    gear.add(nd);
  }
  const taxiMat = new THREE.MeshBasicMaterial({ color: '#fff6c8' });
  for (const side of [1, -1]) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), taxiMat);
    t.position.set(-33.7, axleY + 1.15, AN225_FUSE_Z + side * 0.22);
    gear.add(t);
    // halo around each taxi light: they are ON, not just bright dots
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#fff6c8', transparent: true, opacity: 0.55, depthWrite: false }));
    halo.position.set(-33.7, axleY + 1.15, AN225_FUSE_Z + side * 0.22);
    halo.scale.setScalar(1.1);
    gear.add(halo);
  }
  // the taxi lights throw a real pool of warm light ahead of the nose gear
  const taxiSpot = new THREE.SpotLight('#fff3c4', 40, 55, 0.42, 0.55, 1.4);
  taxiSpot.position.set(-33.6, axleY + 1.1, AN225_FUSE_Z);
  taxiSpot.target.position.set(-62, -2.4, AN225_FUSE_Z);
  gear.add(taxiSpot, taxiSpot.target);
  // main gears: one long tandem bogie per side, 7 axles of 2 wheels each
  // v10: medidas del GLB — bogie de x=-7.6 a +2.4 (antes 1 a 13, se salia
  // por detras del ala), paso 1.67 m (antes 2.0 m), bogies a ±3.1 del eje
  // (antes ±4.2), ruedas de 1.31 m
  for (const side of [1, -1]) {
    const z = AN225_FUSE_Z + side * 3.1;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 0.5), gearMat.dark);
    beam.position.set(-2.6, axleY + 0.15, z);
    gear.add(beam);
    gear.add(rod([-5.4, 0.8, z], [-5.4, axleY + 0.3, z], 0.16, steel));
    gear.add(rod([0.4, 0.8, z], [0.4, axleY + 0.3, z], 0.16, steel));
    gear.add(rod([-5.4, axleY + 0.75, z], [-5.4, axleY + 0.05, z], 0.1, chrome));
    gear.add(rod([0.4, axleY + 0.75, z], [0.4, axleY + 0.05, z], 0.1, chrome));
    gear.add(rod([-2.6, 0.8, z], [-2.6, axleY + 0.3, AN225_FUSE_Z + side * 1.2], 0.1, steel));
    gear.add(rod([-7.6, axleY + 0.15, z], [-5.4, axleY + 0.9, z], 0.05, steel)); // torque links
    gear.add(rod([2.4, axleY + 0.15, z], [0.4, axleY + 0.9, z], 0.05, steel));
    for (let i = 0; i < 7; i++) {
      const a = axle(gearMat, [-0.36, 0.36], 1.06);
      a.position.set(-7.6 + i * 1.67, axleY, z);
      addCaps(a, 0.6);
      addBrake(a);
      treadSpots.push([-7.6 + i * 1.67, axleY, z - 0.36], [-7.6 + i * 1.67, axleY, z + 0.36]);
      gear.add(a);
    }
    // main gear door: a long panel hanging alongside the bogie, open, with its dark frame
    const mdf = new THREE.Mesh(new THREE.BoxGeometry(10.1, 2.26, 0.04), doorFrame);
    mdf.position.set(-2.6, axleY + 1.4, z + side * 0.92);
    gear.add(mdf);
    const md = new THREE.Mesh(new THREE.BoxGeometry(10.0, 2.2, 0.06), white);
    md.position.set(-2.6, axleY + 1.4, z + side * 0.95);
    gear.add(md);
  }
  // tyre treads: one instanced torus per wheel
  const treadGeo = new THREE.TorusGeometry(0.655, 0.03, 6, 24);
  const treads = new THREE.InstancedMesh(treadGeo, tyre, treadSpots.length);
  const treadDummy = new THREE.Object3D();
  treadSpots.forEach(([x, y, zz], i) => {
    treadDummy.position.set(x, y, zz);
    treadDummy.rotation.set(0, 0, 0);
    treadDummy.updateMatrix();
    treads.setMatrixAt(i, treadDummy.matrix);
  });
  gear.add(treads);
  group.add(gear);
  } else {
    // v13: the model's own 32-wheel gear, riding one group so update()'s
    // load flex can settle it.
    gear = new THREE.Group();
    gear.name = 'an225-gear';
    group.add(gear);
    for (const m of model.gearMeshes) gear.attach(m);
  }

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // ── apron: a concrete stand under the An-225, with oil, tyre scuffs and
  // a taxi line — only while the aircraft is on the ground (update() shows
  // it with the runway, and fades it with the runway's own alpha) ──
  const apronTex = apronTexture();
  const apronMat = new THREE.MeshStandardMaterial({
    map: apronTex, roughness: 0.94, metalness: 0,
    transparent: true, opacity: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(170, 140).rotateX(-Math.PI / 2), apronMat);
  apron.name = 'an225-apron';
  apron.position.set(0, -2.40, AN225_FUSE_Z);
  apron.receiveShadow = true;
  apron.visible = false;
  group.add(apron);

  let doorT = 0; // 0 shut → 1 fully open
  let doorTarget = 0;
  let rearDoorT = 0; // the rear cargo door, same pattern
  let rearDoorTarget = 0;
  let craneT = 1; // 1 parked at the back of the hold → 0 at the front
  let craneTarget = 1;
  // v9 motion: flaps/slats/spoilers ease inside the aircraft (real flaps take
  // ~7 s, not half a second), and the gear flexes as cargo loads
  let flT = 0;
  let slT = 0;
  let spT = 0;
  let loadFlex = 0;
  const startFactor = shells.map(() => 0); // one spool-up factor per shell engine (6 on the model, 5 procedural)
  let startClock = 0;
  let lastRev = -1;
  let clock = 0;
  return {
    group,
    shells,
    /** true while the exterior is the real 3D model (v13), false for the procedural sculpt. */
    model: useModel,
    /** The lesson engine's station on the model (front-lip x, span z), or null. */
    heroStation: useModel ? model.heroStation : null,
    /** The six engine stations on the model (AN225_ENGINE_Z order), or null. */
    modelStations: useModel ? model.stations : null,
    /** A point that rides with the aircraft (labels and hotspots use these). */
    anchor(at) {
      const o = new THREE.Object3D();
      o.position.set(...at);
      group.add(o);
      return o;
    },
    /** Turn the five shell engines' fans by an angle (rad), each at its own spool-up. */
    spin(da) {
      for (let i = 0; i < shells.length; i++) {
        shells[i].userData.rotor.rotation.x += da * startFactor[i];
      }
    },
    /** Fade the hero engine's pylon out as the engine is pulled apart (0 assembled → 1 apart). */
    setExplode(ex) {
      const o = 1 - Math.min(1, ex * 3);
      if (heroPylonMat) {
        heroPylonMat.opacity = o;
        heroPylon.visible = o > 0.01;
      }
      // v14: the hero's chevron decals are painted on the assembled cowl —
      // hide them while the engine is apart, or they float where it was.
      for (const c of heroChevrons) c.visible = ex < 0.05;
    },
    /** The nose visor: 0 shut → 1 open (eased in update). */
    setDoor(t) {
      doorTarget = Math.min(1, Math.max(0, t));
    },
    get door() {
      return doorT;
    },
    /** The rear cargo door: 0 shut → 1 open (eased in update). */
    setRearDoor(t) {
      rearDoorTarget = Math.min(1, Math.max(0, t));
    },
    get rearDoor() {
      return rearDoorT;
    },
    /** The overhead crane: 1 parked at the back → 0 at the front of the hold. */
    setCrane(t) {
      craneTarget = Math.min(1, Math.max(0, t));
    },
    get craneX() {
      return craneMoving.position.x;
    },
    /** Read-outs for the geometry checks (flaps in radians, slats in metres). */
    get flapAngle() {
      return flapGroups[0] ? flapGroups[0].g.rotation.z : 0;
    },
    get slatX() {
      return slatGroups[0] ? slatGroups[0].g.position.x - slatGroups[0].baseX : 0;
    },
    get spoilerAngle() {
      return spoilerGroups[0] ? spoilerGroups[0].g.rotation.z : 0;
    },
    get startFactors() {
      return [...startFactor];
    },
    update(v, dt = 0) {
      clock += dt;
      // the apron only exists while the aircraft is on the ground
      apron.visible = !!v.ground;
      if (apron.visible) apronMat.opacity = Math.min(1, v.ground.alpha ?? 1);
      const rev = v.reverseAll ?? v.reverse ?? 0;
      if (rev !== lastRev) {
        lastRev = rev;
        for (const s of shells) s.userData.setReverse(rev);
      }
      for (const g of reverserGrilles) g.visible = rev > 0.02;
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
      const wantRear = v.rearDoor ?? rearDoorTarget;
      if (Math.abs(wantRear - rearDoorT) > 0.0005) {
        rearDoorT += (wantRear - rearDoorT) * (1 - Math.exp(-dt * 2.2));
        if (Math.abs(wantRear - rearDoorT) <= 0.0005) rearDoorT = wantRear;
      }
      // the tail cone swings up; the rear ramp slides out from under it and
      // tilts down to the ground — stowed inside the cone while shut (x 16),
      // so it can never float in the air like v13's (x 34, past the tip).
      rearHinge.rotation.z = rearDoorT * 1.15;
      rearRamp.position.x = 16 + 12.5 * rearDoorT;
      rearRamp.rotation.z = -0.65 * rearDoorT;
      rearRamp.visible = rearDoorT > 0.02;
      // the hold lights come up when a door opens
      // v14: the hold base is brighter (8 → 12) and the nose light ramps
      // with the visor, so the open nose is lit instead of black; the
      // flight-deck light comes up too, so the cabin reads through the glass.
      holdLight.intensity = 12 + 30 * Math.max(doorT, rearDoorT);
      rearHoldLight.intensity = 4 + 26 * rearDoorT;
      noseLight.intensity = 25 * doorT;
      ckLight.intensity = 10 + 8 * doorT;
      // the fuselage's nose title only shows once the visor swings up and
      // reveals it — while shut, the door's own title is the one you see.
      for (const t of fuselageTitleTexts) t.visible = doorT > 0.3;
      // the crane travels along its rails
      const craneWant = v.crane ?? craneTarget;
      if (Math.abs(craneWant - craneT) > 0.0005) {
        craneT += (craneWant - craneT) * (1 - Math.exp(-dt * 1.5));
        if (Math.abs(craneWant - craneT) <= 0.0005) craneT = craneWant;
      }
      craneMoving.position.x = -32 + 14 * craneT; // v12: forward stop at the visor hinge, not x=-38 (inside the tapered nose)
      // flaps, slats and spoilers: eased HERE, slowly, like the real thing —
      // flaps take ~7 s to travel, slats ~3 s, spoilers snap up in ~1 s
      const fl = v.flaps ?? 0;
      const sl = v.slats ?? fl;
      const sp = v.spoilers ?? 0;
      const easeTo = (cur, target, rate) => cur + THREE.MathUtils.clamp(target - cur, -rate * dt, rate * dt);
      flT = easeTo(flT, fl, 0.14);
      slT = easeTo(slT, sl, 0.3);
      spT = easeTo(spT, sp, 1.0);
      for (const s of slatGroups) {
        s.g.position.x = s.baseX - 0.7 * slT;
        s.g.rotation.z = 0.32 * slT;
      }
      for (const f of flapGroups) {
        f.g.position.x = f.baseX + 0.4 * flT;
        f.g.position.y = f.baseY - 0.15 * flT;
        f.g.rotation.z = -0.62 * flT;
      }
      for (const s of spoilerGroups) s.g.rotation.z = 0.86 * spT;
      for (const f of fairingGroups) f.rotation.z = -0.28 * flT;
      // engine start: the five shells spool up one by one, 0.9 s apart, with
      // a puff of smoke and a shudder as each one catches
      const running = v.an225Running ?? true;
      startClock = running ? startClock + dt : 0;
      for (let i = 0; i < shells.length; i++) {
        const delay = running ? i * 0.9 : 0;
        const target = running && startClock > delay ? 1 : 0;
        const prev = startFactor[i];
        startFactor[i] += (target - startFactor[i]) * (1 - Math.exp(-dt * (target > 0 ? 1.1 : 2.0)));
        if (prev < 0.12 && startFactor[i] >= 0.12) smokePuffs[i].t = 0;
        const f = startFactor[i];
        const vib = 4 * f * (1 - f);
        // v14: vibrate around the shell's own axis height (the model's
        // shells sit at fan.y, not y=0) — v13 reset y to ~0 every frame.
        shells[i].position.y = (shells[i].userData.baseY ?? 0) + 0.02 * Math.sin(clock * 43 + i * 1.7) * vib;
        shells[i].position.x = (shells[i].userData.baseX ?? AN225_ENGINE_X) + 0.008 * Math.sin(clock * 57 + i * 2.3) * vib;
        const puff = smokePuffs[i];
        if (puff.t >= 0) {
          puff.t += dt;
          const k = puff.t / 2.2;
          if (k >= 1) {
            puff.t = -1;
            puff.mat.opacity = 0;
          } else {
            puff.mat.opacity = 0.5 * (1 - k);
            for (let b = 0; b < puff.balls.length; b++) {
              const ball = puff.balls[b];
              const base = puff.bases[b];
              ball.position.set(base[0] + 3.5 * k, base[1] + 0.6 * k, base[2]);
              ball.scale.setScalar(0.5 + 3 * k);
            }
          }
        }
      }
      // reverser spray in front of the intakes, and the airframe's shudder:
      // a tremble while spooling up, a fine tremble at full power, and the
      // gear settling a few centimetres as cargo comes aboard
      for (let i = 0; i < reverseMists.length; i++) {
        reverseMists[i].mat.opacity = rev > 0.02 ? rev * 0.28 * (0.75 + 0.25 * Math.sin(clock * 8 + i * 2.1)) : 0;
      }
      const meanStart = startFactor.reduce((a, b) => a + b, 0) / startFactor.length;
      const transient = meanStart * (1 - meanStart);
      group.position.y = 0.006 * Math.sin(clock * 53) * meanStart + 0.012 * Math.sin(clock * 43 + 1.2) * transient;
      group.position.z = 0.004 * Math.sin(clock * 47 + 2.0) * (meanStart * 0.5 + transient);
      const loadTarget = Math.max(doorT, rearDoorT);
      loadFlex += THREE.MathUtils.clamp(loadTarget - loadFlex, -0.8 * dt, 0.8 * dt);
      gear.position.y = -0.05 * loadFlex + 0.004 * Math.sin(clock * 53 + 0.6) * meanStart;
      // lights: white tail strobe double-flashes, red beacons pulse, nav lights stay on
      const ph = clock % 1.5;
      navWhiteMat.opacity = ph < 0.08 || (ph > 0.2 && ph < 0.28) ? 1 : 0.1;
      beaconMat.opacity = Math.sin(clock * 5) > 0 ? 1 : 0.15;
      navRedMat.opacity = 0.95;
      navGreenMat.opacity = 0.95;
    },
  };
}
