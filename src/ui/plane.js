import * as THREE from 'three';
import { AIRCRAFT_PART_BY_ID, HOTSPOTS, AN225_HOTSPOTS } from '../data/aircraft.js';
import { listenButton } from './narration.js';

const $ = (id) => document.getElementById(id);

const flapName = (v) => (v < 0.04 ? 'Arriba' : v < 0.4 ? 'Despegue' : v < 0.8 ? 'Aproximación' : 'Aterrizaje');

// the five views, named for the aircraft on screen
const VIEW_LABELS = {
  quad: ['Todo el avión', 'Ala y ruedas', 'Cabina', 'Cabina de vuelo', 'Las 4 turbinas'],
  an225: ['Todo el avión', 'Ala alta y tren', 'Bodega de carga', 'Cabina de vuelo', 'Las 6 turbinas'],
};

/**
 * The Aircraft mode's panel and the markers on the whole-aircraft view.
 * It edits `state` in place and calls `onChange(what)` so the page can react.
 *
 *   state.view      'overview' | 'wing' | 'cabin' | 'cockpit' | 'engines'
 *   state.aircraft  'quad' | 'an225': which aircraft is on screen
 *   state.door      the An-225's nose visor, open or shut
 *   state.air/hyd/elec   which system lines are drawn
 *   state.gear, flaps (0..1), ground, spoilers, reverse   the wing-and-wheels view
 *   state.cut (0..1), flow   the cabin view
 */
export function createPlane({ state, aircraft, an225, camera, narration, onChange, onCard, onGo, onLand, onAircraftChange, onTour }) {
  const panel = $('aircraft-panel');
  const viewBtns = [...panel.querySelectorAll('#ac-view button')];
  const sections = [...panel.querySelectorAll('section[data-for]')];
  const acBtns = [...panel.querySelectorAll('#ac-aircraft button')];
  const quadSystems = $('ac-quad-systems');
  const an225Info = $('ac-an225-info');
  const doorBtns = [...panel.querySelectorAll('.ac-door-btn')];
  const rearDoorBtns = [...panel.querySelectorAll('.ac-rear-door-btn')];
  const startBtn = $('ac-an225-start');
  const tourBtn = $('ac-an225-tour');
  const craneBtn = $('ac-crane');
  const flapsAn225 = $('ac-flaps-an225');
  const flapsAn225Out = $('ac-flaps-an225-out');
  const spoilersAn225 = $('ac-spoilers-an225');
  const el = {
    air: $('ac-air'), hyd: $('ac-hyd'), elec: $('ac-elec'),
    gear: $('ac-gear'), flaps: $('ac-flaps'), flapsOut: $('ac-flaps-out'), ground: $('ac-ground'),
    spoilers: $('ac-spoilers'), reverse: $('ac-reverse'), cut: $('ac-cut'), flow: $('ac-flow'),
  };
  // the engine sync read-out: one bar per engine, all driven by the same N1.
  // The rows are built here, so the panel shows 4 bars for the quadjet and 6 for the Mriya.
  const engBox = $('ac-engines');
  const engTitle = $('ac-engines-title');
  const engN1 = $('ac-eng-n1');
  const engRows = $('ac-eng-rows');
  let engBars = [];
  let engCount = 0;
  function buildEngines(count) {
    if (count === engCount) return;
    engCount = count;
    engRows.innerHTML = '';
    engBars = [];
    for (let i = 1; i <= count; i++) {
      const row = document.createElement('div');
      row.className = 'eng-row';
      row.innerHTML = `<span>Motor ${i}</span><div class="eng-bar"><i></i></div>`;
      engRows.appendChild(row);
      engBars.push(row.querySelector('.eng-bar i'));
    }
  }

  // the An-225's "Detalles" shortcuts: each one flies to its view (the cargo door opens too)
  panel.querySelectorAll('.an225-details button').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.door) state.door = true;
      state.view = b.dataset.view;
      sync();
      onChange('view');
    })
  );

  // the An-225's "Escuchar" button (its own narration, voice Aria es-MX)
  const narrSlot = $('ac-an225-narrate');
  if (narrSlot && narration) narrSlot.appendChild(listenButton('an225', narration, 'Escuchar'));
  // the Buran pylons' own short narration (an225buran.mp3, same voice)
  const buranSlot = $('ac-an225buran-narrate');
  if (buranSlot && narration) buranSlot.appendChild(listenButton('an225buran', narration, 'Escuchar: el Buran'));

  // little "i" buttons that open a details card
  panel.querySelectorAll('.chips').forEach((row) => {
    for (const id of row.dataset.cards.split(',')) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = AIRCRAFT_PART_BY_ID[id].name;
      b.addEventListener('click', () => onCard(id));
      row.appendChild(b);
    }
  });

  function sync() {
    const isAn225 = state.aircraft === 'an225';
    acBtns.forEach((b) => b.classList.toggle('on', b.dataset.ac === state.aircraft));
    viewBtns.forEach((b, i) => {
      b.classList.toggle('on', b.dataset.view === state.view);
      b.textContent = VIEW_LABELS[state.aircraft][i];
    });
    sections.forEach((s) => {
      s.hidden = s.dataset.for !== state.view || (s.dataset.aircraft && s.dataset.aircraft !== state.aircraft);
    });
    quadSystems.hidden = isAn225;
    an225Info.hidden = !isAn225;
    engTitle.firstChild.textContent = isAn225 ? 'Las 6 turbinas ' : 'Las 4 turbinas ';
    buildEngines(isAn225 ? 6 : 4);
    for (const b of doorBtns) b.textContent = state.door ? 'Cerrar la puerta de carga' : 'Abrir la puerta de carga';
    for (const b of rearDoorBtns) b.textContent = state.rearDoor ? 'Cerrar la puerta trasera' : 'Abrir la puerta trasera';
    if (startBtn) startBtn.textContent = state.an225Start ? '■ Apagar motores' : '▶ Arrancar motores';
    if (flapsAn225) {
      flapsAn225.value = String(Math.round(state.flaps * 100));
      flapsAn225Out.textContent = flapName(state.flaps);
    }
    if (spoilersAn225) spoilersAn225.checked = state.spoilers;
    el.air.checked = state.air;
    el.hyd.checked = state.hyd;
    el.elec.checked = state.elec;
    el.gear.checked = state.gear;
    el.gear.disabled = state.ground; // it is standing on them
    el.flaps.value = String(Math.round(state.flaps * 100));
    el.flapsOut.textContent = flapName(state.flaps);
    el.ground.checked = state.ground;
    el.spoilers.checked = state.spoilers;
    el.reverse.checked = state.reverse;
    el.reverse.disabled = !state.ground; // reversers only unlock with the wheels on the ground
    if (!state.ground) state.reverse = el.reverse.checked = false;
    el.cut.value = String(Math.round(state.cut * 100));
    el.flow.checked = state.flow;
  }

  acBtns.forEach((b) =>
    b.addEventListener('click', () => {
      if (state.aircraft === b.dataset.ac) return;
      state.aircraft = b.dataset.ac;
      sync();
      onAircraftChange?.(state.aircraft);
    })
  );
  viewBtns.forEach((b) =>
    b.addEventListener('click', () => {
      if (state.view === b.dataset.view) return;
      state.view = b.dataset.view;
      sync();
      onChange('view');
    })
  );
  doorBtns.forEach((b) =>
    b.addEventListener('click', () => {
      state.door = !state.door;
      sync();
      onChange('door');
    })
  );
  rearDoorBtns.forEach((b) =>
    b.addEventListener('click', () => {
      state.rearDoor = !state.rearDoor;
      sync();
      onChange('rearDoor');
    })
  );
  if (startBtn) startBtn.addEventListener('click', () => {
    state.an225Start = !state.an225Start;
    sync();
    onChange('an225Start');
  });
  if (tourBtn) tourBtn.addEventListener('click', () => onTour?.());
  if (craneBtn) craneBtn.addEventListener('click', () => {
    state.crane = !state.crane;
    sync();
    onChange('crane');
  });
  if (flapsAn225) flapsAn225.addEventListener('input', () => {
    state.flaps = flapsAn225.value / 100;
    flapsAn225Out.textContent = flapName(state.flaps);
    el.flaps.value = flapsAn225.value;
    el.flapsOut.textContent = flapName(state.flaps);
    onChange('flaps');
  });
  if (spoilersAn225) spoilersAn225.addEventListener('change', () => {
    state.spoilers = spoilersAn225.checked;
    el.spoilers.checked = spoilersAn225.checked;
    sync();
    onChange('spoilers');
  });
  const bind = (input, key, what = key) =>
    input.addEventListener('change', () => {
      state[key] = input.checked;
      if (key === 'ground' && state.ground) state.gear = true;
      sync();
      onChange(what);
    });
  bind(el.air, 'air', 'systems');
  bind(el.hyd, 'hyd', 'systems');
  bind(el.elec, 'elec', 'systems');
  bind(el.gear, 'gear');
  bind(el.ground, 'ground');
  bind(el.spoilers, 'spoilers');
  bind(el.reverse, 'reverse');
  bind(el.flow, 'flow');
  el.flaps.addEventListener('input', () => {
    state.flaps = el.flaps.value / 100;
    el.flapsOut.textContent = flapName(state.flaps);
    onChange('flaps');
  });
  el.cut.addEventListener('input', () => {
    state.cut = el.cut.value / 100;
    onChange('cut');
  });
  $('ac-land').addEventListener('click', onLand);

  // ── markers on the whole aircraft ──
  const host = $('hotspots');
  const world = new THREE.Vector3();
  function makeSpots(list, anchorOf) {
    return list.map((h) => {
      const b = document.createElement('button');
      b.className = 'hotspot';
      b.textContent = h.label;
      b.hidden = true;
      b.addEventListener('click', () => {
        if (h.go) onGo(h.go);
        else {
          state.view = h.view;
          sync();
          onChange('view');
        }
      });
      host.appendChild(b);
      return { ...h, el: b, anchor: anchorOf(h.at), shown: false };
    });
  }
  // v12: the An-225's spots are added later (setAn225), once the aircraft
  // is built in the background — the Mriya is no longer built at startup.
  const spotsByAircraft = {
    quad: makeSpots(HOTSPOTS, (at) => aircraft.anchor(at)),
    an225: [],
  };
  let an225Obj = an225 ?? null;
  const addAn225Spots = () => {
    if (!an225Obj || spotsByAircraft.an225.length) return;
    spotsByAircraft.an225 = makeSpots(AN225_HOTSPOTS, (at) => an225Obj.anchor(at));
  };
  addAn225Spots();

  // the pills' screen rects, refreshed by updateHotspots: labels.js keeps its
  // boxes clear of them, so a pill and a label can never sit on each other
  let pillRects = [];

  sync();
  return {
    sync,
    /** The An-225's hotspots, added once the aircraft exists (v12: built in the background). */
    setAn225(a) {
      an225Obj = a;
      addAn225Spots();
    },
    get pillRects() { return pillRects; },
    /** Show the engines turning together: same N1 on every bar. */
    setEngines(n1, reverse) {
      const pct = Math.max(0, Math.min(100, Math.round(n1)));
      const text = reverse > 0.5 ? `N1 ${pct} % · reversa` : `N1 ${pct} %`;
      if (engN1.textContent !== text) engN1.textContent = text;
      engBox.classList.toggle('rev', reverse > 0.5);
      for (const b of engBars) b.style.width = `${pct}%`;
    },
    /** Place the markers over their anchors. `on`: whether they should be showing at all.
     * Pills that would overlap each other are nudged apart vertically (their dots
     * ride a little off the anchor, which beats unreadable text), and their final
     * screen rects land in `pillRects` so the label system can stay clear too. */
    updateHotspots(on) {
      const placed = [];
      for (const [id, spots] of Object.entries(spotsByAircraft)) {
        const active = on && id === state.aircraft;
        for (const s of spots) {
          let show = active;
          if (show) {
            s.anchor.getWorldPosition(world).project(camera);
            show = world.z > -1 && world.z < 1 && Math.abs(world.x) < 0.96 && Math.abs(world.y) < 0.94;
          }
          if (show !== s.shown) {
            s.shown = show;
            s.el.hidden = !show;
          }
          if (!show) continue;
          const x = (world.x * 0.5 + 0.5) * window.innerWidth;
          const y = (-world.y * 0.5 + 0.5) * window.innerHeight;
          // the pill hangs to the right of its dot, unless that would run it off the screen
          s.w = s.el.offsetWidth;
          const flip = x + s.w - 14 > window.innerWidth - 6;
          if (flip !== s.flip) {
            s.flip = flip;
            s.el.classList.toggle('flip', flip);
          }
          placed.push({ s, x, y, w: s.w, h: 28, flip, dy: 0 });
        }
      }
      // pills must not cover each other: separate them vertically, keep them on screen
      for (let pass = 0; pass < 4; pass++) {
        let moved = false;
        for (let i = 0; i < placed.length; i++) {
          for (let j = i + 1; j < placed.length; j++) {
            const a = placed[i], b = placed[j];
            const ax = a.flip ? a.x + 14 - a.w : a.x - 14;
            const bx = b.flip ? b.x + 14 - b.w : b.x - 14;
            const ox = Math.min(ax + a.w, bx + b.w) - Math.max(ax, bx);
            const oy = Math.min(a.y + a.dy + a.h, b.y + b.dy + b.h) - Math.max(a.y + a.dy, b.y + b.dy);
            if (ox > 2 && oy > 2) {
              moved = true;
              const d = (oy + 4) / 2;
              if (a.y + a.dy < b.y + b.dy) { a.dy -= d; b.dy += d; } else { a.dy += d; b.dy -= d; }
            }
          }
        }
        if (!moved) break;
        for (const p of placed) {
          p.dy = Math.min(window.innerHeight - 20 - p.y, Math.max(114 - p.y, p.dy));
        }
      }
      // v14: the pill's final box, hard-clamped into the viewport. The flip
      // rule only guards the right edge, and a wide pill (or one placed
      // from a stale width while the camera flies) could still run off
      // either side — that is what cut the pills off the right edge.
      const clampLeft = (left, w) => Math.min(Math.max(8, left), Math.max(8, window.innerWidth - 8 - w));
      pillRects = placed.map((p) => ({
        x: clampLeft(p.flip ? p.x + 14 - p.w : p.x - 14, p.w),
        y: p.y + p.dy - p.h / 2,
        w: p.w,
        h: p.h,
      }));
      for (const p of placed) {
        const left = clampLeft(p.flip ? p.x + 14 - p.w : p.x - 14, p.w);
        const anchorX = left + (p.flip ? p.w - 14 : 14);
        p.s.el.style.transform = `translate(${anchorX.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(${p.flip ? 'calc(-100% + 14px)' : '-14px'}, calc(-50% + ${p.dy.toFixed(1)}px))`;
      }
    },
  };
}
