import * as THREE from 'three';

import { ENGINE_X } from './config.js';
import { setupEnvironment } from './scene/environment.js';
import { M, cutPlane, clipPlanes } from './scene/materials.js';
import { loadLivery, applyLivery } from './scene/livery.js';
import { buildEngine } from './scene/engine.js';
import { createAircraft } from './scene/aircraft.js';
import { createAn225, AN225_ENGINE_Z, AN225_ENGINE_SCALE } from './scene/an225.js';
import { loadAn225Model } from './scene/an225Model.js';
import { createGround } from './scene/ground.js';
import { FUSE_Z, GROUND_Y, MAIN_GEAR, ENGINE_Z } from './scene/airframe.js';
import { createAirflow } from './scene/airflow.js';
import { createEffects, createFanBlur } from './scene/effects.js';
import { createScaleFigure, createTracer } from './scene/figure.js';
import { LAYER } from './scene/layers.js';
import { createPost, POST } from './post.js';
import { createLabels } from './ui/labels.js';

// Graphics presets. "high" is the full look from the Claude Design study; the others trade the
// costliest layers for frame rate. The explorer steps down by itself if frames run slow.
export const QUALITY = {
  high: { pixelRatio: 1.5, shadows: true, ao: true, dof: true, haze: true, fanBlur: true },
  medium: { pixelRatio: 1.25, shadows: true, ao: true, dof: false, haze: true, fanBlur: true },
  low: { pixelRatio: 1, shadows: false, ao: false, dof: false, haze: false, fanBlur: false },
};

// The scene is lit by a real sky and sun, so the exposure is low (about 0.18). Anything that is
// not lit by them has to be scaled to stay where it was authored:
const EMISSIVE_KEY = 0.62; // glowing metal, shaft colours, hover tint: brightness × exposure
const GLOW_KEY = 1.3; // additive flame and plume sprites
const BLOOM_KEY = 0.75; // only what is brighter than this on screen blooms: flame, hot metal, sun glints
const AMBIENT_SCALE = 0.63; // wind streaks: against a photographic sky the old strength reads as rain
const LIGHT_KEY = 2.6; // runway lights: bright enough to bloom
const BRAKE_KEY = 1.1; // glowing brake hubs

// What the shadow map covers. A tight frame gives crisp shadows on the one engine; the aircraft
// views need the whole machine and the long evening shadows it throws on the runway.
const SHADOW = {
  engine: { centre: new THREE.Vector3(ENGINE_X + 3.4, 0.5, -1.4), extent: 11, dist: 40, far: 90, bias: -0.0002, normalBias: 0.03 },
  wide: { centre: new THREE.Vector3(3, 1, FUSE_Z + 3), extent: 46, dist: 150, far: 340, bias: -0.00008, normalBias: 0.09 },
  // the An-225 is 84 m long with an 88 m span: the wide frame has to cover it all
  wideAn225: { centre: new THREE.Vector3(0, 1, FUSE_Z), extent: 62, dist: 170, far: 380, bias: -0.00008, normalBias: 0.09 },
};
const FAR = { sky: 900, ground: 5200 }; // camera far plane: the runway needs kilometres

/**
 * Everything that draws: renderer, scene, engine, aircraft, airflow, effects, labels.
 * It knows nothing about modes or the timeline. Each frame the page hands it a "view"
 * (see `blankView`) describing what the scene should look like, and it makes it so.
 * The explorer and the scroll-story page both sit on top of this.
 *
 * Async because the livery artwork is rasterised first. The photographic sky is not waited for:
 * the scene starts on a procedural sky and switches when the photograph arrives.
 */
export async function createExperience(canvas, opts = {}) {
  const { onAn225Ready, onProgress } = opts;
  // v12: real loading progress — each step reports, then yields a tick so
  // the browser repaints the bar (a synchronous build would otherwise jump
  // straight from 5 % to 100 % without the user ever seeing it move).
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const progress = async (pct, label) => {
    onProgress?.(pct, label);
    await tick();
  };
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // multisampling happens in post.js's scene target
    powerPreference: 'high-performance',
  });
  let quality = 'high';
  // "Realista" (the HUD toggle, on by default): soft shadows and a 4K shadow
  // map on the An-225 wide view. Off, shadows are exactly as before.
  let realistic = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY.high.pixelRatio));
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps livery and diagram colours as authored
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // soft contact shadows at the top preset
  renderer.shadowMap.autoUpdate = false; // post.js updates it once per frame, in the base pass

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);

  await progress(5, 'Motor 3D…');
  // livery sheets go onto the source materials before the engine clones them per part
  try {
    applyLivery(M, await loadLivery(renderer));
  } catch (err) {
    console.warn('Livery artwork unavailable, using plain paint:', err.message);
  }

  let ready = false;
  let brakeGain = 1;
  await progress(15, 'Librea…');
  const env = await setupEnvironment(scene, renderer, { onChange: () => ready && calibrate() });
  env.setShadow(SHADOW.engine);
  let shadowWide = false;

  await progress(30, 'Cielo y luz…');
  // Everything that flies sits in one rig, so the whole aircraft can pitch about its main wheels
  // on landing. The rig stays at the origin otherwise: the aircraft never travels, the runway does.
  const rig = new THREE.Group();
  scene.add(rig);

  // engine at the origin (world z = 0 is the cut plane), nose forward along -X
  const engine = buildEngine();
  engine.root.position.set(ENGINE_X, 0, 0);
  rig.add(engine.root);

  await progress(50, 'Motor…');
  const aircraft = createAircraft();
  rig.add(aircraft.group);

  await progress(62, 'Cuatrimotor…');

  // the second aircraft: the Antonov An-225. Its near inboard engine IS the hero
  // engine (same station), so it only builds the other five nacelles.
  // v12: NOT built at startup — it is the heaviest single build (~700 meshes,
  // ~30 canvas textures) and the default view is the quadjet story. It is
  // built in the background once the browser is idle (so it is ready before
  // the user usually reaches it), or synchronously the first time the Mriya
  // is selected. Until then every use below is guarded by `if (an225)`.
  let an225 = null;
  let airflowsAn225 = [];
  // v13: the real 3D model (FlightGear An-225, GPLv2 — see MODELO-3D.md)
  // loads in the background from the first paint, so it is usually ready
  // before the idle build runs. If it is not (slow disk, first second),
  // the An-225 builds procedural as in v12 — the page never waits on it.
  let an225Model = null;
  const an225ModelPromise = loadAn225Model()
    .then((m) => { an225Model = m; return m; })
    .catch((err) => {
      console.warn('Modelo 3D del An-225 no disponible, uso el procedural:', err.message);
      return null;
    });
  const ensureAn225 = () => {
    if (an225) return an225;
    an225 = createAn225({ model: an225Model });
    an225.group.visible = false;
    rig.add(an225.group);
    // the An-225's other five engines breathe on the same clock, too.
    // Their wakes are NEVER clipped: the lesson's cutaway plane (z <= -0.01 in
    // Aircraft mode) would erase the two near-side engines' streams entirely
    // and half of the hero's, so they looked dead while the far side ran.
    // v13: with the model, each wake sits at its measured station (the
    // model's engines are staggered along the swept wing, and closer to
    // the fuselage than the procedural shells were).
    // v15: SIX streams, one per engine, each anchored ON its engine's
    // axis — intake-lip x, fan-axis y, station z. v13 parked them at
    // y=0 (under the wing) and v14 fixed the five shells but the hero's
    // own stream still hung at the quadjet's y=0 whenever the model
    // station never applied — that is the blue cloud Orla saw flowing
    // UNDER the engines. With the model loaded there is no hero stream
    // any more (the hero hides, below): the sixth stream is the RI
    // shell's, identical to the other five. Without the model
    // (procedural fallback) there are five shell streams and the hero's
    // own stream still covers the near inboard engine.
    // The halo is pulled in (0.65) so the ambient ring hugs the nacelle
    // instead of floating detached below it.
    const stations = an225.modelStations;
    const streamDefs = stations
      ? stations.map((s) => ({ x: s.x, y: s.fan.y, z: s.z }))
      : AN225_ENGINE_Z.slice(1).map((z) => ({ x: ENGINE_X, y: 0, z }));
    airflowsAn225 = streamDefs.map(({ x, y, z }) => {
      // v14: thin streams (fewer ambient streaks, narrower) on their
      // measured fan-axis height — v13 parked them at y=0, under the wing,
      // where six overlapping halos read as one blue cloud.
      const m = createAirflow({ clipped: false, thin: true, halo: 0.65 });
      m.position.set(x, y, z);
      m.userData.noPick = true;
      m.layers.set(LAYER.OVERLAY);
      rig.add(m);
      return m;
    });
    labels.setAn225(an225);
    onAn225Ready?.(an225);
    return an225;
  };

  const airflow = createAirflow();
  airflow.position.set(ENGINE_X, 0, 0);
  airflow.userData.noPick = true;
  airflow.layers.set(LAYER.OVERLAY); // drawn after ambient occlusion, like every other overlay
  rig.add(airflow);

  // the other three engines get the same airflow, on the same clock: one stream per nacelle,
  // so all four intakes and exhausts breathe together with the throttle
  const airflowOthers = ENGINE_Z.slice(1).map((z) => {
    const m = createAirflow();
    m.position.set(ENGINE_X, 0, z);
    m.userData.noPick = true;
    m.layers.set(LAYER.OVERLAY);
    rig.add(m);
    return m;
  });
  const airflows = [airflow, ...airflowOthers];

  const ground = createGround(env);
  scene.add(ground.group);

  await progress(68, 'Pista y aire…');
  const effects = createEffects(engine);
  const fanBlur = createFanBlur(engine);
  const figure = createScaleFigure();
  engine.root.add(figure.group);
  const tracer = createTracer();
  engine.root.add(tracer.group);
  const labels = createLabels(engine, aircraft, an225);

  await progress(82, 'Escena…');
  const post = createPost(renderer, scene, camera);
  post.bindHaze(effects.haze.material);

  /** Re-balance everything unlit or self-lit for the current exposure. */
  function calibrate() {
    const exposure = env.exposure;
    renderer.toneMappingExposure = exposure;
    const unlit = 1 / exposure;
    // flat diagram colours (the section faces) land on screen exactly as picked
    scene.traverse((o) => {
      const m = o.material;
      if (!m || !m.isMeshBasicMaterial || !m.userData.base) return;
      m.userData.authored ??= m.userData.base.clone();
      m.userData.base.copy(m.userData.authored).multiplyScalar(unlit);
      m.color.copy(m.userData.base);
    });
    engine.setEmissiveGain(EMISSIVE_KEY * unlit);
    effects.setGain(GLOW_KEY * unlit);
    figure.setGain(unlit, EMISSIVE_KEY * unlit);
    tracer.setGain(1.3 * unlit);
    airflow.material.uniforms.uGain.value = Math.min(2.5, 0.92 * unlit);
    for (const m of airflowOthers) m.material.uniforms.uGain.value = airflow.material.uniforms.uGain.value;
    for (const m of airflowsAn225) m.material.uniforms.uGain.value = airflow.material.uniforms.uGain.value;
    ground.setGain(LIGHT_KEY * unlit, unlit);
    aircraft.systems.setGain(0.9 * unlit);
    brakeGain = BRAKE_KEY * unlit;
    // the study bloomed everything sunlit, which veils the diagram; keep bloom for real highlights
    POST.bloom.threshold = BLOOM_KEY * unlit;
  }
  ready = true;
  calibrate();

  // v12: build the An-225 in the background once the browser is idle (the
  // first paint is already up by then), so it is ready before the user
  // usually reaches it — without making the first paint wait for it.
  // requestIdleCallback falls back to a plain timeout where it is missing.
  const buildAn225Idle = () => {
    // wait for the model, but never more than 2.5 s — after that the
    // procedural build (v12) is the fallback and the page moves on
    Promise.race([an225ModelPromise, new Promise((r) => setTimeout(r, 2500))]).then(ensureAn225);
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(buildAn225Idle, { timeout: 4000 });
  else setTimeout(buildAn225Idle, 1200);

  let animTime = 0; // advances only while the scene is "playing": spin and glow freeze on pause
  let flowTime = 0; // the airflow's own clock, so the throttle can speed it up without a jump
  let heroAn225 = false; // whether the hero engine is currently shrunk/unclipped as the Mriya's
  let heroReplaced = false; // whether the hero is currently hidden because the model's own RI nacelle is the sixth engine (v15)
  const heroBase = new THREE.Vector3(ENGINE_X, 0, 0); // the hero engine's rest position
  let focus = 8; // metres along the view axis that the lens is focused at
  const fx = { bang: 0, blow: 0, hot: 0, flow: 0, jet: 0, surge: 0, sparks: 0, torch: 0, burner: 0 };
  let shaking = false;
  const size = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const veilColor = new THREE.Color();
  // px the picture is slid right (x) and down (y), so the engine sits clear of panels
  const shift = { x: 0, y: 0 };

  function applyShift() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (Math.abs(shift.x) < 0.5 && Math.abs(shift.y) < 0.5) camera.clearViewOffset();
    else camera.setViewOffset(w, h, -shift.x, -shift.y, w, h);
  }

  function resize(w = window.innerWidth, h = window.innerHeight) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the subject framed on tall, narrow screens
    camera.userData.aspectBoost = w / h < 1.2 ? 1.25 : 1;
    camera.updateProjectionMatrix();
    applyShift();
    renderer.getDrawingBufferSize(size);
    post.setSize(size.x, size.y);
    for (const m of airflows) {
      m.material.uniforms.uRes.value.copy(size);
      m.material.uniforms.uWidth.value = 1.7 * renderer.getPixelRatio() * (m.userData.widthFactor ?? 1);
    }
    for (const m of airflowsAn225) {
      m.material.uniforms.uRes.value.copy(size);
      m.material.uniforms.uWidth.value = 1.7 * renderer.getPixelRatio() * (m.userData.widthFactor ?? 1);
    }
    fitLights();
  }

  /** Runway light size on screen follows the drawing buffer and the lens. */
  function fitLights() {
    ground.setScale(0.5 * size.y * camera.projectionMatrix.elements[5]);
  }

  /** Pitch the whole aircraft nose-up by `a` radians about the point where the main wheels touch. */
  const pivot = new THREE.Vector2(MAIN_GEAR.x + 0.1, GROUND_Y);
  let pitchNow = 0;
  function setPitch(a) {
    if (a === pitchNow) return;
    pitchNow = a;
    const c = Math.cos(-a);
    const s = Math.sin(-a);
    rig.rotation.z = -a;
    rig.position.set(pivot.x - (pivot.x * c - pivot.y * s), pivot.y - (pivot.x * s + pivot.y * c), 0);
  }

  function setQuality(level) {
    const q = QUALITY[level];
    if (!q) return;
    quality = level;
    POST.ao.on = q.ao;
    POST.dof.on = q.dof;
    POST.haze.on = q.haze;
    fanBlur.enabled = q.fanBlur;
    env.sun.castShadow = q.shadows;
    applyShadowMode();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));
    resize();
  }

  /** Soft shadows only at the top preset with Realista on; changing the
   * shadow type needs every material's program rebuilt, so do it here. */
  function applyShadowMode() {
    const type = quality === 'high' && realistic ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (renderer.shadowMap.type === type) return;
    renderer.shadowMap.type = type;
    scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
    });
  }

  /** The HUD's Realista / Rendimiento switch. */
  function setRealistic(on) {
    realistic = !!on;
    applyShadowMode();
  }

  /** Make the scene match the view. `dt` is real seconds since the last frame. */
  function apply(v, dt) {
    const adt = v.playing ? dt : 0;
    animTime += adt;
    flowTime += adt * v.flowSpeed;

    cutPlane.constant = v.cutConst;
    engine.update(adt, v, 1 - Math.exp(-dt * 12));
    aircraft.setExplode(v.explode);
    // one aircraft at a time: the story and the films always fly the quadjet
    const isAn225 = v.aircraftModel === 'an225';
    // v12: the Mriya is built on first selection if the background build
    // has not run yet, so switching to it always works (one short hitch).
    if (isAn225 && !an225) ensureAn225();
    if (an225) an225.setExplode(v.explode);
    // v11: the hero engine IS the An-225's near inboard engine, so while the
    // Mriya is on screen it shrinks to the same 3.06 m nacelle as the other
    // five shells (and its wake loses the cutaway plane, like theirs).
    // Back on the quadjet it is the full-size lesson engine again. The
    // scale also covers the fan-blur copies (children of the rotor) and the
    // explode offsets, which stay proportional.
    if (isAn225 !== heroAn225) {
      heroAn225 = isAn225;
      engine.root.scale.setScalar(isAn225 ? AN225_ENGINE_SCALE : 1);
      airflow.material.clippingPlanes = isAn225 ? null : clipPlanes;
      airflow.material.needsUpdate = true; // the program has to be rebuilt without the clip
      // v14: on the Mriya the hero's cowl is plain white with the model's
      // chevron (see an225.js) — the quadjet's red livery sheet would make
      // it the odd engine out. Back on the quadjet it gets its livery back.
      engine.setPlainCowl(isAn225);
    }
    // v15: the lesson engine no longer hangs on the Mriya at all. v13/v14
    // parked it on the model's near inboard station, but that parking only
    // applied when the model happened to be loaded before the aircraft was
    // built — in Orla's session it stayed at the quadjet's (ENGINE_X, 0, 0),
    // a full nacelle diameter below the other five, wearing the lesson's
    // red livery, with its own wake hanging under the wing. Now the model's
    // own RI nacelle is the sixth engine (a shell like the other five, in
    // an225.js) and the lesson engine — with its stream — simply hides
    // while the model Mriya is on screen. In the procedural fallback the
    // hero still IS the near inboard engine, so it stays visible there;
    // everywhere else (story, films, quadjet) it is the hero as always.
    const heroIsModelEngine = isAn225 && !!an225?.model;
    if (heroIsModelEngine !== heroReplaced) {
      heroReplaced = heroIsModelEngine;
      engine.root.visible = !heroIsModelEngine;
      airflow.visible = !heroIsModelEngine;
    }
    aircraft.group.visible = v.aircraft && !isAn225;
    if (an225) an225.group.visible = v.aircraft && isAn225;
    aircraft.update(v, animTime);
    if (an225) an225.update(v, dt);
    aircraft.gear.setBrakeGlow(brakeGain * (v.brakes ?? 0));
    setPitch(v.pitch ?? 0);
    ground.update(v.ground);
    ground.smoke(v.ground ? v.smoke ?? null : null);
    post.setVeil(v.veil ?? 0, veilColor.copy(env.uniforms.uUp.value).multiplyScalar(1.7));

    // the aircraft views light and shadow the whole machine; the engine lessons only their corner of it
    const wantShadow = !v.wide ? SHADOW.engine : isAn225 ? SHADOW.wideAn225 : SHADOW.wide;
    if (wantShadow !== shadowWide) {
      shadowWide = wantShadow;
      env.setShadow(wantShadow);
    }
    // Realista: the whole 84 m aircraft gets a 4K shadow map, so the wing's
    // shadow on the fuselage and the gear's shadow on the apron stay crisp.
    // v12: 4K only in the An-225 OVERVIEW (the widest framing); the other
    // aircraft views (engines, wing, cabin, cockpit) use 2048 — the 4K map
    // is the single most expensive thing the renderer allocates per frame.
    env.setShadowSize(realistic && isAn225 && v.wide && v.acView === 'overview' ? 4096 : 2048);
    const far = v.ground ? FAR.ground : FAR.sky;
    if (camera.far !== far) {
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    const omega = v.spin * 1.35 * v.lpRate; // LP spool rad/s, as in engine.update
    aircraft.spin(adt * omega);
    if (an225) an225.spin(adt * omega);
    fanBlur.update(v.playing ? omega : 0);

    // every engine breathes on the same clock: the hero's stream plus one per nacelle.
    // the other engines reverse with the aircraft's reversers (reverseAll), not the hero's.
    // a shell's stream only shows when its nacelle shows (same rule as its spinning fan).
    for (const [i, m] of airflows.entries()) {
      if (i > 0) m.visible = aircraft.group.visible && aircraft.shells[i - 1].parent.visible;
      const u = m.material.uniforms;
      u.uTime.value = flowTime;
      u.uStrength.value = v.flow;
      // v14: the hero's stream thins out on the Mriya (like the other five
      // below) so it does not read as a cloud under the wing; on the
      // quadjet it keeps its authored density.
      u.uDensity.value = v.flowDensity * (i === 0 && heroAn225 ? 0.7 : 1);
      u.uAmbient.value = v.ambient * AMBIENT_SCALE * (i === 0 && heroAn225 ? 0.35 : 1);
      u.uBypass.value = 1 - v.jet;
      u.uReverse.value = i === 0 ? v.reverse : (v.reverseAll ?? v.reverse);
      u.uPhase.value.set(v.phase.suck, v.phase.squeeze, v.phase.bang, v.phase.blow);
    }
    // the An-225's five shells: same clock, same throttle, same reversers.
    // v14: their wakes run THINNER than the quadjet's (density 0.6, ambient
    // halo 0.35) — v13 ran them at 1.5x density, so six overlapping halos
    // read as one big blue cloud under the wing.
    for (const m of airflowsAn225) {
      m.visible = an225?.group.visible ?? false;
      const u = m.material.uniforms;
      u.uTime.value = flowTime;
      u.uStrength.value = v.flow;
      u.uDensity.value = v.flowDensity * 0.6;
      u.uAmbient.value = v.ambient * AMBIENT_SCALE * 0.35;
      u.uBypass.value = 1 - v.jet;
      u.uReverse.value = v.reverseAll ?? v.reverse;
      u.uPhase.value.set(v.phase.suck, v.phase.squeeze, v.phase.bang, v.phase.blow);
    }

    fx.bang = v.fxBang;
    fx.blow = v.fxBlow;
    fx.hot = v.hot;
    fx.flow = v.flow;
    fx.jet = v.jet;
    fx.surge = v.surge ?? 0;
    fx.sparks = v.sparks ?? 0;
    fx.torch = v.torch ?? 0;
    fx.burner = v.burner ?? 0;
    effects.update(animTime, fx);

    // a rough-running engine shakes on its mounts
    const shake = v.shake ?? 0;
    if (shake > 0.001 || shaking) {
      shaking = shake > 0.001;
      engine.root.position.set(
        heroBase.x + 0.03 * shake * Math.sin(animTime * 71),
        heroBase.y + 0.035 * shake * Math.sin(animTime * 83 + 1.3),
        heroBase.z + 0.025 * shake * Math.sin(animTime * 97 + 2.1)
      );
    }
    env.update(animTime, camera);
    figure.set(v.figure);

    POST.bloom.on = v.bloomOn;
    post.bloom.strength = POST.bloom.strength + 0.3 * v.fxBang + 0.12 * v.fxBlow + 0.08 * (v.burner ?? 0);

    // focus the lens on whatever the page says the subject is
    if (v.focusAt) {
      camera.updateMatrixWorld();
      const z = -tmp.copy(v.focusAt).applyMatrix4(camera.matrixWorldInverse).z;
      focus += (Math.max(0.5, z) - focus) * (1 - Math.exp(-dt * 6));
      post.setFocus(focus);
    }
  }

  function setFov(fov) {
    const f = fov * (camera.userData.aspectBoost || 1);
    if (Math.abs(camera.fov - f) > 0.01) {
      camera.fov = f;
      camera.updateProjectionMatrix();
      fitLights();
    }
  }

  return {
    renderer, scene, camera, rig, engine, aircraft, ground, airflow, airflows, figure, tracer, labels, env, post,
    get an225() { return an225; }, // v12: null until the background build runs (or first selection)
    get airflowsAn225() { return airflowsAn225; },
    ensureAn225,
    resize,
    apply,
    setFov,
    setQuality,
    setRealistic,
    get quality() {
      return quality;
    },
    get realistic() {
      return realistic;
    },
    /** Slide the whole picture by this many px: right and down are positive. */
    setShift(px, py = 0) {
      if (Math.abs(px - shift.x) < 0.25 && Math.abs(py - shift.y) < 0.25) return;
      shift.x = px;
      shift.y = py;
      applyShift();
    },
    render: () => post.render(animTime, { shadows: QUALITY[quality].shadows }),
    updateLabels: (v, dt) => labels.update(camera, v, dt),
    get animTime() {
      return animTime;
    },
  };
}

const LEVELS = ['high', 'medium', 'low'];

/**
 * Keeps the frame rate up: if frames run slow for a while, step the graphics down one preset.
 * It only ever steps down, and stops for good once the user picks a preset by hand.
 * Call `frame(rawDt)` every frame with the real (unclamped) seconds since the last one.
 */
export function createGovernor(xp, onDrop) {
  let warm = 0;
  let frames = 0;
  let time = 0;
  let stalls = 0;
  let locked = false;
  function stepDown() {
    frames = 0;
    time = 0;
    stalls = 0;
    const i = LEVELS.indexOf(xp.quality);
    if (i >= LEVELS.length - 1) return;
    xp.setQuality(LEVELS[i + 1]);
    warm = 0;
    onDrop?.(LEVELS[i + 1]);
  }
  return {
    lock() {
      locked = true;
    },
    frame(rawDt) {
      // a hidden tab says nothing about the graphics card
      if (locked || document.visibilityState !== 'visible') return;
      if (rawDt > 0.2) {
        // One long frame is a stall (a tab switch, shaders compiling); a run of them is a slow
        // device. Gaps of most of a second are the browser holding a covered page back, not the
        // graphics card, and say nothing.
        if (rawDt > 0.8) stalls = 0;
        else if (++stalls >= 8) stepDown();
        return;
      }
      stalls = 0;
      if ((warm += rawDt) < 3) return; // shaders compiling, sky loading
      frames++;
      time += rawDt;
      // judge about every two seconds (sooner at a healthy frame rate)
      if (frames < 90 && time < 2) return;
      if (time / frames > 0.034) stepDown();
      frames = 0;
      time = 0;
    },
  };
}

/** A view with every field the scene reads, set to "engine closed, at rest". */
export function blankView() {
  return {
    playing: true,
    // geometry
    cutConst: 1.78, // clip plane (world z): 1.78 = whole, 0 = sliced on the centreline
    explode: 0, // 0 assembled → 1 pulled apart
    offsets: null, // { partName: Vector3 } overrides the explode position (assembly game)
    hidden: null, // Set of part names to hide
    xray: 0,
    reverse: 0,
    jet: 0, // 0 turbofan → 1 turbojet
    burner: 0, // afterburner 0 → 1
    figure: 0,
    aircraft: true,
    aircraftModel: 'quad', // 'quad' | 'an225': which aircraft is on screen (films always use 'quad')
    door: 0, // the An-225's nose visor, 0 shut → 1 open
    // the rest of the aircraft (all zero in the engine lessons)
    wide: false, // draw the far wing and engines too, and shadow the whole machine
    gear: 0, // 0 up → 1 down and locked
    flaps: 0, // 0 clean → 1 landing setting
    slats: 0,
    spoilers: 0,
    reverseAll: 0, // the other three engines' reversers
    brakes: 0, // brake heat 0 → 1
    pitch: 0, // rad, nose up, about the main wheels
    rolled: 0, // metres the wheels have turned
    ground: null, // { agl, travel, alpha }: the runway, or null above the clouds
    smoke: null, // seconds since the wheels touched (tyre smoke), or null
    veil: 0, // cloud over the lens, 0 → 1
    labelSet: 'engine', // which family of labels is on screen
    acView: null, // the Aircraft mode's current view, for its labels
    cabin: 0, // how far the fuselage skin is opened over the cabin, 0 → 1
    systems: null, // { air, hyd, elec }: strength of each system's lines, or null
    // motion
    spin: 1, // user's rotation-speed multiplier
    lpRate: 1,
    hpRate: 1,
    flowSpeed: 1,
    // air and heat
    flow: 0,
    flowDensity: 1,
    ambient: 0.38,
    phase: { suck: 0, squeeze: 0, bang: 0, blow: 0 },
    stageWeights: {},
    hot: 0.16,
    fxBang: 0,
    fxBlow: 0,
    thrustAlpha: 0,
    bloomOn: true,
    // things going wrong (the games): all zero otherwise
    shake: 0,
    surge: 0, // flame out of the inlet
    sparks: 0, // sparks from the tailpipe
    torch: 0, // a sheet of flame from the tailpipe
    lptRate: null, // the LP turbine's own spin rate, when its shaft has let go
    // attention
    focus: null,
    hover: null,
    focusAt: null, // world point the lens focuses on (THREE.Vector3)
    // labels
    labelsOn: true,
    inside: true, // false while the core is closed up, so labels for hidden parts stay off
    labelT: 0,
    safe: null,
    hpcT: 330,
    hpcPR: 21,
    gasT: 1020,
  };
}
