// Node checks for Noryx Studio v12 (Orla's 'Las 6 turbinas' screenshot):
//  1. the giant dark disc is gone: from a close head-on camera the disc
//     centre and the three black-bar positions hit sky or white skin, never
//     the dark hold tube (#23262b) or its ribs (#2c3138) as first impact
//  2. the engines view shows all six nacelles: with the camera from
//     AN225_VIEWS.engines every engine centre raycasts clear of the fuselage
//     (v11's camera hid the far three behind it)
//  3. the 'SEIS MOTORES D-18T' label fits: the sub text is short, and the
//     rail packer keeps a card of that width inside the viewport
//  4. the nacelles read as engines, not flat white blobs: the intake duct
//     and liner are dark, the fan is light, and all six spinners are the
//     same dark graphite as the hero's
//  5. sculpting from the Sketchfab model: blunter nose, 4 flap segments per
//     side + outboard aileron + dark hinge line, fin bases down to y=5.0,
//     tailplane at y=7.0, nose gear at x=-33
//  6. loading: the An-225 is not built at startup (createAn225 only inside
//     ensureAn225), the roughness/grille textures are halved, the 4K shadow
//     map is only for the An-225 overview
//  7. dist/: 33 MP3s, 0 model files
// Run with `node verify-an225-v12.mjs`. No browser needed: three.js runs
// headless; only document.createElement('canvas') is stubbed.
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
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctxStub }),
};

const { createAn225, AN225_ENGINE_Z, AN225_ENGINE_SCALE, AN225_ENGINE_X } = await import('./src/scene/an225.js');
const { buildEngine, buildNacelleShell } = await import('./src/scene/engine.js');
const { createAirflow } = await import('./src/scene/airflow.js');
const { packRailLayout } = await import('./src/ui/labels.js');
const { LABELS } = await import('./src/config.js');
const { AN225_VIEWS } = await import('./src/data/aircraft.js');
const { M } = await import('./src/scene/materials.js');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log(`  PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
};
const srgbLum = (hex) => {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const src = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const an225Src = src('./src/scene/an225.js');
const expSrc = src('./src/experience.js');

// ── build the scene like Aircraft mode (in the air, engines at 30%) ──
const an225 = createAn225();
const g = an225.group;
const hero = buildEngine();
hero.root.position.set(AN225_ENGINE_X, 0, 0);
hero.root.scale.setScalar(AN225_ENGINE_SCALE);
g.add(hero.root);
for (const z of AN225_ENGINE_Z) {
  const m = createAirflow({ clipped: false });
  m.position.set(AN225_ENGINE_X, 0, z);
  g.add(m);
}
const v = {
  ground: null, reverseAll: 0, door: 0, rearDoor: 0, crane: 1,
  flaps: 0, slats: 0, spoilers: 0, an225Running: true,
};
for (let i = 0; i < 50; i++) an225.update(v, 0.1);
g.updateMatrixWorld(true);

const W = 1876, H = 868;
const ray = new THREE.Raycaster();
// el raycaster de three no respeta `visible`: filtramos los impactos a
// objetos invisibles (la plataforma, oculta en el aire) como en diagnose-disc
const visibleHits = (obj) => ray.intersectObject(obj, true).filter((h) => {
  let o = h.object;
  while (o) { if (o.visible === false) return false; o = o.parent; }
  return true;
});
const darkHit = (o) => {
  const hex = o.material?.color ? '#' + o.material.color.getHexString() : '';
  return hex === '#23262b' || hex === '#2c3138';
};

console.log('── 1. el disco gigante (cámara cerca del morro, como en la captura) ──');
{
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 900);
  cam.position.set(-55, 5, 5);
  cam.lookAt(-40, 4, -13.5);
  cam.updateMatrixWorld(true);
  ray.camera = cam;
  const ndc = new THREE.Vector2();
  const probe = (name, px, py) => {
    ndc.set((px / W) * 2 - 1, -((py / H) * 2 - 1));
    ray.setFromCamera(ndc, cam);
    const hit = visibleHits(g)[0];
    const dark = hit && darkHit(hit.object);
    check(`${name} (${px},${py}) sin disco oscuro`, !dark,
      hit ? `${hit.object.name || hit.object.type} #${hit.object.material?.color?.getHexString() ?? '?'} @${hit.distance.toFixed(1)}m` : 'cielo');
    return hit;
  };
  probe('centro del disco', 1042, 536);
  probe('barra 1', 810, 500);
  probe('barra 2', 860, 480);
  probe('barra 3', 900, 470);
  probe('arriba del disco', 1042, 300);
  probe('abajo del disco', 1042, 800);
}

console.log('── 2. la vista Las 6 turbinas (AN225_VIEWS.engines) ──');
{
  const view = AN225_VIEWS.engines;
  check('la vista es la nueva (alta, frontal)', view.pos[1] >= 30 && view.pos[0] < -55,
    `pos=${JSON.stringify(view.pos)} target=${JSON.stringify(view.target)}`);
  const cam = new THREE.PerspectiveCamera(view.fov, W / H, 0.1, 900);
  cam.position.set(...view.pos);
  cam.lookAt(...view.target);
  cam.updateMatrixWorld(true);
  ray.camera = cam;
  let visible = 0;
  for (const [i, z] of AN225_ENGINE_Z.entries()) {
    const p = new THREE.Vector3(AN225_ENGINE_X - 3, 0, z);
    const dir = p.clone().sub(cam.position).normalize();
    ray.set(cam.position, dir);
    const hits = visibleHits(g);
    const dist = cam.position.distanceTo(p);
    const occluded = hits[0] && hits[0].distance < dist - 0.5;
    if (!occluded) visible++;
    const s = p.clone().project(cam);
    check(`motor ${i + 1} (z=${z}) visible, en pantalla (${Math.round((s.x + 1) / 2 * W)},${Math.round((1 - s.y) / 2 * H)})`, !occluded,
      occluded ? `tapado por ${hits[0].object.name || hits[0].object.type}` : `dist ${dist.toFixed(0)}m`);
  }
  check('las 6 nacelas visibles', visible === 6, `${visible}/6`);
  // el centro de la pantalla es avión, no un disco oscuro ni cielo
  const ndc = new THREE.Vector2(0, 0);
  ray.setFromCamera(ndc, cam);
  const ch = visibleHits(g)[0];
  check('centro de pantalla: fuselaje blanco, no disco oscuro', !!ch && !darkHit(ch.object),
    ch ? `${ch.object.name || ch.object.type} #${ch.object.material?.color?.getHexString() ?? '?'}` : 'nada');
}

console.log('── 3. la etiqueta SEIS MOTORES D-18T ──');
{
  const m = LABELS.find((l) => l.id === 'm-eng');
  const sub = m.sub();
  check('sub acortado', sub === 'Tres bajo cada ala · 23 t de empuje cada uno', `"${sub}" (${sub.length} caracteres)`);
  // la tarjeta (ancho estimado con la fuente del sistema, ~5.4 px/car) cabe en el carril derecho
  const cardW = Math.min(320, Math.ceil(sub.length * 5.4) + 20);
  const placed = packRailLayout(
    [{ it: 'm-eng', sx: 1000, sy: 200, w: cardW, h: 44, prio: 0 }],
    [], { left: 272, right: W - 10, top: 96, bottom: H - 20, W, H }
  );
  const p = placed.get('m-eng');
  check('la tarjeta cabe en pantalla', !!p && p.x + cardW <= W - 8, p ? `x=${p.x} ancho=${cardW} borde derecho=${p.x + cardW} (viewport ${W})` : 'sin colocar');
}

console.log('── 4. las nacelas leen como motores ──');
{
  check('conducto (duct) oscuro', srgbLum('#' + M.duct.color.getHexString()) < 0.2,
    `#${M.duct.color.getHexString()} lum ${srgbLum('#' + M.duct.color.getHexString()).toFixed(2)}`);
  check('revestimiento (liner) oscuro', srgbLum('#' + M.liner.color.getHexString()) < 0.3,
    `#${M.liner.color.getHexString()} lum ${srgbLum('#' + M.liner.color.getHexString()).toFixed(2)}`);
  check('aspas del fan claras (contraste con el conducto)', srgbLum('#' + M.fanBlade.color.getHexString()) > 0.45,
    `#${M.fanBlade.color.getHexString()} lum ${srgbLum('#' + M.fanBlade.color.getHexString()).toFixed(2)}`);
  // el spinner es la pieza central del rotor: mismo grafito oscuro que el del héroe
  const shell = buildNacelleShell({ plain: true });
  const shellSpinnerHex = [];
  shell.traverse((o) => {
    if (o.isMesh && o.material?.color) shellSpinnerHex.push('#' + o.material.color.getHexString());
  });
  const heroEngine = buildEngine();
  const heroSpinnerHex = [];
  heroEngine.root.traverse((o) => {
    if (o.isMesh && o.material?.color) heroSpinnerHex.push('#' + o.material.color.getHexString());
  });
  check('spinner de las 5 carcasas oscuro como el del héroe',
    shellSpinnerHex.includes('#2b2d32') && heroSpinnerHex.includes('#2b2d32'),
    `carcasas: ${[...new Set(shellSpinnerHex)].join(', ')} · héroe: ${[...new Set(heroSpinnerHex)].join(', ')}`);
  check('las 6 nacelas tienen el mismo diámetro', AN225_ENGINE_SCALE === 0.908, `escala ${AN225_ENGINE_SCALE} → Ø ${(3.37 * AN225_ENGINE_SCALE).toFixed(2)} m`);
}

console.log('── 5. escultura (modelo Sketchfab / GLB) ──');
{
  check('morro más romo en el perfil', an225Src.includes('[-37.5, 1.95], [-36.4, 2.25], [-35, 2.85]'),
    'r=1.95 a 4.5 m, 2.25 a 5.6 m del morro (antes 1.7 / 1.88)');
  // flaps: 4 segmentos por lado (cajas 2.2 × 0.16 × 7–8.2) + 2 alerones (2.0 × 0.14 × 7)
  let flaps = 0, ailerons = 0, hingeLines = 0;
  g.traverse((o) => {
    if (!o.isMesh || o.geometry?.type !== 'BoxGeometry') return;
    const p = o.geometry.parameters;
    if (Math.abs(p.width - 2.2) < 0.01 && Math.abs(p.height - 0.16) < 0.01 && p.depth >= 7 && p.depth <= 8.3) flaps++;
    if (Math.abs(p.width - 2.0) < 0.01 && Math.abs(p.height - 0.14) < 0.01 && Math.abs(p.depth - 7) < 0.01) ailerons++;
    if (Math.abs(p.width - 0.22) < 0.01 && Math.abs(p.height - 0.03) < 0.01 && p.depth >= 7) hingeLines++;
  });
  check('4 segmentos de flap por lado', flaps === 8, `${flaps} tiras de flap`);
  check('alerón exterior por lado', ailerons === 2, `${ailerons} alerones`);
  check('línea de bisagra oscura por segmento', hingeLines >= 8, `${hingeLines} líneas`);
  // derivas: la base baja a y=5.0 (la geometría extruida llega a 5.0)
  const fins = [];
  g.traverse((o) => { if (o.name === 'an225-fin') fins.push(o); });
  const finBox = new THREE.Box3();
  for (const f of fins) finBox.expandByObject(f);
  check('derivas: base a y=5.0, punta a 15.6', fins.length === 2 && Math.abs(finBox.min.y - 5.0) < 0.15 && Math.abs(finBox.max.y - 15.6) < 0.15,
    `${fins.length} derivas, y ${finBox.min.y.toFixed(2)}…${finBox.max.y.toFixed(2)}`);
  check('estabilizador a y=7.0', an225Src.includes('tailplane.position.set(0, AN225_FUSE_Y + 3.0, AN225_FUSE_Z)'));
  // tren de morro: ejes a x=-34 y -32
  const axles = [];
  g.traverse((o) => { if (o.name === 'an225-axle') axles.push(o.getWorldPosition(new THREE.Vector3()).x); });
  const noseAxles = axles.filter((x) => x < -30).sort((a, b) => a - b);
  check('tren de morro a x=-34/-32', noseAxles.length === 2 && Math.abs(noseAxles[0] + 34) < 0.1 && Math.abs(noseAxles[1] + 32) < 0.1,
    `ejes de morro en x=${noseAxles.map((x) => x.toFixed(1)).join(', ')}`);
}

console.log('── 6. carga ──');
{
  check('createAn225 solo se llama dentro de ensureAn225',
    (expSrc.match(/createAn225\(/g) || []).length === 1 && expSrc.includes('const ensureAn225'),
    // v13: la llamada lleva el modelo — createAn225({ model: an225Model })
    `${(expSrc.match(/createAn225\(\)/g) || []).length} llamada(s) a createAn225() en experience.js`);
  check('la construcción en segundo plano está programada',
    expSrc.includes('requestIdleCallback') && expSrc.includes('ensureAn225'));
  check('las etiquetas y los hotspots del An-225 son perezosos',
    src('./src/ui/labels.js').includes('setAn225') && src('./src/ui/plane.js').includes('setAn225'));
  check('rugosidad del fuselaje a 512×256', an225Src.includes('canvasTex(512, 256, (g, w, h) => {\n    g.fillStyle = \'rgb(100,100,100)\''));
  check('rugosidad del ala a 256×256', an225Src.includes('canvasTex(256, 256, (g, w, h) => {\n    g.fillStyle = \'rgb(125,125,125)\''));
  check('rejilla de reversa a 256×64', an225Src.includes('canvasTex(256, 64, (g, w, h) => {'));
  check('rugosidad de librea a 256×256', src('./src/scene/livery.js').includes('function roughnessCanvas(seed, w = 256, h = 256'));
  check('mapa de sombras 4K solo en la vista general del An-225',
    expSrc.includes("v.acView === 'overview' ? 4096 : 2048"));
  check('la pantalla de carga tiene barra de progreso real',
    src('./index.html').includes('load-fill') && expSrc.includes('onProgress'));
}

console.log('── 7. dist/ ──');
{
  const distFiles = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${f.name}`;
      if (f.isDirectory()) walk(p);
      else distFiles.push(p);
    }
  };
  walk('dist');
  const models = distFiles.filter((f) => /\.(glb|gltf|obj|fbx|stl|dae)$/i.test(f));
  const mp3s = distFiles.filter((f) => f.endsWith('.mp3'));
  // v13: el modelo GLB vive en dist/ (antes, v12, no había modelo)
  check('1 archivo de modelo en dist/', models.length === 1, models.join(', ') || 'ninguno');
  check('33 MP3 de narración en dist/', mp3s.length === 33, `${mp3s.length} MP3`);
  const js = distFiles.filter((f) => f.startsWith('dist/assets/') && f.endsWith('.js'));
  check('bundle JS presente', js.length === 1, js.map((f) => `${f} (${(fs.statSync(f).size / 1024).toFixed(0)} KB)`).join(', '));
  const total = distFiles.reduce((s, f) => s + fs.statSync(f).size, 0);
  console.log(`  dist/ total: ${(total / 1024 / 1024).toFixed(1)} MB en ${distFiles.length} archivos`);
}

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
