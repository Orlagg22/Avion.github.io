import * as THREE from 'three';
import { LABELS, DURATION } from '../config.js';

const NS = 'http://www.w3.org/2000/svg';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => x * x * (3 - 2 * x);

// which cards matter most when a short viewport cannot hold them all
// (highest number drops first; the engines, wing and gear always stay)
const RAIL_PRIO = {
  'm-eng': 0, 'm-wing': 1, 'm-gear': 2, 'm-door': 3, 'm-rear': 4, 'm-buran': 5, 'm-tail': 6,
  'm-cockpit': 0,
};

const RAIL_GAP = 8;
const PILL_PAD = 6;
const rectsOverlap = (ax, ay, aw, ah, b, pad = 0) =>
  ax < b.x + b.w + pad && ax + aw + pad > b.x && ay < b.y + b.h + pad && ay + ah + pad > b.y;

/**
 * Deterministic non-overlapping layout for the aircraft label families
 * (Aircraft mode, not the films). Cards stack in vertical rails on the
 * side of the picture, in anchor order; hotspot pills are obstacles a card
 * jumps down past. Pure function (no DOM) so the geometry checks can run
 * it against real camera positions.
 *
 *   cards: [{ it, sx, sy, w, h, prio }] — `it` is the map key (the label
 *     item), sx/sy the anchor in screen px, w/h the measured box, prio the
 *     drop priority (highest drops first)
 *   pills: [{ x, y, w, h }] hotspot pills on screen
 *   bounds: { left, right, top, bottom, W, H } — safe area + viewport
 *
 * Returns a Map from `it` to { x, y } (top-left). Every returned card is
 * inside the viewport, overlaps no other returned card and no pill. When
 * even two rails cannot hold every card, the lowest-priority cards are
 * left out (the most important card always stays).
 */
export function packRailLayout(cards, pills, bounds) {
  const { left, right, top, bottom, W, H } = bounds;
  // one rail: top-to-bottom in anchor order, jumping down past any pill
  // that would be covered. Returns null when the rail does not fit.
  const packRail = (list, txOf) => {
    const out = new Map();
    let cursor = top;
    let minX = Infinity;
    let maxX = -Infinity;
    for (const c of list) {
      const tx = Math.min(Math.max(txOf(c), 8), Math.max(8, W - 8 - c.w));
      let ty = cursor;
      let guard = 0;
      while (guard++ < 16) {
        const hit = pills.find((p) => rectsOverlap(tx, ty, c.w, c.h, p, PILL_PAD));
        if (!hit) break;
        ty = hit.y + hit.h + PILL_PAD;
      }
      if (ty + c.h > H - 8) return null; // off the viewport: this rail does not fit
      out.set(c.it, { x: tx, y: ty });
      minX = Math.min(minX, tx);
      maxX = Math.max(maxX, tx + c.w);
      cursor = ty + c.h + RAIL_GAP;
    }
    return { out, bottom: cursor - RAIL_GAP, minX, maxX };
  };
  const sorted = [...cards].sort((a, b) => a.sy - b.sy || a.sx - b.sx);
  const tryArrange = (rails) => {
    const packed = rails.map(([txOf, list]) => packRail(list, txOf));
    if (packed.some((p) => !p)) return null;
    if (packed.some((p) => p.bottom > bottom)) return null;
    // two rails must not run into each other horizontally
    if (packed.length > 1 && packed[0].maxX + RAIL_GAP > packed[1].minX) return null;
    const merged = new Map();
    for (const p of packed) for (const [it, pos] of p.out) merged.set(it, pos);
    return merged;
  };
  const rightRail = (c) => right - c.w;
  const leftRail = () => left;
  const twoRails = (list) => {
    const L = [];
    const R = [];
    let hL = 0;
    let hR = 0;
    for (const c of list) {
      if (hL <= hR) { L.push(c); hL += c.h + RAIL_GAP; } else { R.push(c); hR += c.h + RAIL_GAP; }
    }
    return [[leftRail, L], [rightRail, R]];
  };
  // one rail on the right, if it holds everything
  let placed = tryArrange([[rightRail, sorted]]);
  if (!placed) placed = tryArrange(twoRails(sorted));
  if (!placed) {
    // still too tall (a very short viewport): drop the lowest-priority
    // cards until an arrangement fits; the most important card always stays
    const byPrio = [...sorted].sort((a, b) => (b.prio ?? 0) - (a.prio ?? 0));
    let keep = sorted.slice();
    for (const drop of byPrio) {
      if (keep.length <= 1) break;
      keep = keep.filter((c) => c !== drop);
      const ks = [...keep].sort((a, b) => a.sy - b.sy || a.sx - b.sx);
      placed = tryArrange([[rightRail, ks]]) ?? tryArrange(twoRails(ks));
      if (placed) break;
    }
    placed ??= new Map();
  }
  return placed;
}

/**
 * Labels that ride on 3D anchor points: a dot on the part, a box nearby, a leader between them.
 * `update(camera, v, dt)` reads from the view state `v`:
 *   v.labelsOn  master switch
 *   v.labelSet  which family is on screen: 'engine' (default) or 'aircraft'
 *   v.labelT    tour time, used for each label's `show` window; null = show every label
 *   v.inside    false while the core is closed up: labels marked `inner` stay hidden
 *   v.safe      { left, right, top, bottom } px kept clear for panels
 *   v.pillRects { x, y, w, h }[] hotspot pills on screen: label boxes must not cover them
 *   plus whatever the labels' own `sub` / `when` functions read (hpcT, jet, reverse, …)
 */
export function createLabels(engine, aircraft, an225) {
  const host = document.getElementById('labels');
  const svg = document.getElementById('leaders');
  const items = [];
  let an225LabelsDone = false;
  // v12: the An-225's labels are added later (setAn225), once the aircraft
  // is built in the background — the Mriya is no longer built at startup,
  // so its anchors do not exist yet when the labels are created.
  const addItem = (def) => {
    const el = document.createElement('div');
    el.className = `label ${def.kind ?? ''} ${def.cls ?? ''}`.trim();
    if (!def.sub) el.classList.add('title-only');
    host.appendChild(el);

    const line = document.createElementNS(NS, 'line');
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('r', '2.6');
    svg.append(line, dot);

    const anchor =
      def.part === 'an225' ? an225.anchor(def.at)
      : def.part === 'aircraft' ? aircraft.anchor(def.at)
      : engine.anchor(def.part, def.at);
    items.push({ def, el, line, dot, anchor, set: def.set ?? 'engine', html: '', w: 0, h: 0, init: false, alpha: 0, shown: null });
  };
  const addAn225Items = () => {
    if (an225LabelsDone || !an225) return;
    an225LabelsDone = true;
    for (const def of LABELS) if (def.part === 'an225') addItem(def);
  };
  for (const def of LABELS) if (def.part !== 'an225') addItem(def);
  addAn225Items();

  const world = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const setShown = (it, on) => {
    if (it.shown === on) return;
    it.shown = on;
    const vis = on ? 'visible' : 'hidden';
    it.el.style.visibility = vis;
    it.line.style.visibility = vis;
    it.dot.style.visibility = vis;
  };

  function update(camera, v, dt) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const safe = v.safe ?? {};
    const left = safe.left ?? 10;
    const right = W - (safe.right ?? 10);
    const top = safe.top ?? 96; // clear of both rows of buttons
    const bottom = H - (safe.bottom ?? 175);
    const t = v.labelT;
    const phone = W <= 760;
    const visible = [];

    for (const it of items) {
      let a = 0;
      // on a phone there is only room for the part names, not for side notes
      const wanted = v.labelsOn !== false && it.set === (v.labelSet ?? 'engine') && !(phone && it.def.kind === 'note');
      if (wanted && !(it.def.inner && v.inside === false) && (!it.def.when || it.def.when(v))) {
        if (t == null) a = 1;
        else {
          const [from, to] = it.def.show;
          const fadeIn = clamp01((t - from) / 0.6);
          const fadeOut = to >= DURATION ? 1 : clamp01((to - t) / 0.3); // labels that run to the end stay up
          a = smooth(Math.min(fadeIn, fadeOut));
        }
      }

      it.anchor.getWorldPosition(world);
      ndc.copy(world).project(camera);
      const behind = ndc.z > 1 || ndc.z < -1;
      const sx = (ndc.x * 0.5 + 0.5) * W;
      const sy = (-ndc.y * 0.5 + 0.5) * H;
      if (behind || sx < left - 60 || sx > right + 60 || sy < -40 || sy > H + 40) a = 0;

      it.alpha += (a - it.alpha) * Math.min(1, dt * 10);
      if (it.alpha <= 0.02) {
        setShown(it, false);
        continue;
      }
      setShown(it, true);
      const o = it.alpha.toFixed(3);
      it.el.style.opacity = o;
      it.line.style.opacity = o;
      it.dot.style.opacity = o;

      // text (only touch the DOM when it changes)
      const title = typeof it.def.title === 'function' ? it.def.title(v) : it.def.title;
      const html = it.def.sub ? `<b>${title}</b><small>${it.def.sub(v)}</small>` : `<b>${title}</b>`;
      if (html !== it.html) {
        it.el.innerHTML = html;
        it.html = html;
      }
      // measure every frame: a box measured once (before fonts load, or while
      // hidden) can keep a wrong size forever and drift off screen
      it.w = it.el.offsetWidth;
      it.h = it.el.offsetHeight;

      it.sx = sx;
      it.sy = sy;
      visible.push(it);
    }

    // ── where the boxes go ──
    // The aircraft families (the An-225's seven cards in overview, the
    // quadjet's six in the wing view) stack in rails on the side. The old
    // free placement + relaxation kept failing exactly there: the pill pass
    // ran last and shoved boxes back onto each other, and boxes clamped
    // against the safe-area edges could not separate. Rails are
    // deterministic: every card measured, every pill an obstacle, zero
    // overlap by construction — and the boxes snap, so they cannot overlap
    // while the camera is still flying either. (The films keep the old
    // placement: their labels are time-gated and their spots are authored.)
    const pills = v.pillRects ?? [];
    const railMode = (v.labelSet === 'aircraft' || v.labelSet === 'an225') && v.labelT == null;
    if (railMode) {
      const placed = packRailLayout(
        visible.map((it) => ({ it, sx: it.sx, sy: it.sy, w: it.w, h: it.h, prio: RAIL_PRIO[it.def.id] ?? 0 })),
        pills,
        { left, right, top, bottom, W, H }
      );
      for (const it of visible) {
        const p = placed.get(it);
        it.dropped = !p;
        if (p) {
          it.tx = p.x;
          it.ty = p.y;
          it.bx = p.x; // snap: a box that lags its target overlaps while it travels
          it.by = p.y;
        } else {
          setShown(it, false);
        }
      }
    } else {
      // desired box rects (top-left), then relaxation passes that separate overlaps while keeping
      // every box on screen (a box pinned against an edge makes its neighbour do the moving)
      const reach = phone ? 0.6 : 1; // keep boxes nearer their dots where there is little room
      const keepIn = (it) => {
        it.tx = Math.min(right - it.w, Math.max(left, it.tx));
        it.ty = Math.min(bottom - it.h, Math.max(top, it.ty));
        // never off the viewport, whatever the safe area says
        it.tx = Math.min(W - 8 - it.w, Math.max(8, it.tx));
        it.ty = Math.min(H - 8 - it.h, Math.max(8, it.ty));
      };
      for (const it of visible) {
        it.dropped = false;
        const [dx, dy] = it.def.off;
        const bx = it.sx + dx * reach - it.w / 2;
        const by = it.sy + dy * reach - it.h / 2;
        it.tx = bx;
        it.ty = by;
        keepIn(it);
        if (!it.init) {
          // first appearance: start at the clamped spot, never mid-flight off screen
          it.bx = it.tx;
          it.by = it.ty;
          it.init = true;
        }
      }
      const pad = 6;
      for (let pass = 0; pass < 14; pass++) {
        let touching = false;
        for (let i = 0; i < visible.length; i++) {
          for (let j = i + 1; j < visible.length; j++) {
            const a = visible[i];
            const b = visible[j];
            const ox = Math.min(a.tx + a.w, b.tx + b.w) - Math.max(a.tx, b.tx) + pad;
            const oy = Math.min(a.ty + a.h, b.ty + b.h) - Math.max(a.ty, b.ty) + pad;
            if (ox > 0.5 && oy > 0.5) {
              touching = true;
              // push apart along the axis of least penetration
              if (oy < ox) {
                const d = oy / 2;
                if (a.ty + a.h / 2 < b.ty + b.h / 2) { a.ty -= d; b.ty += d; } else { a.ty += d; b.ty -= d; }
              } else {
                const d = ox / 2;
                if (a.tx + a.w / 2 < b.tx + b.w / 2) { a.tx -= d; b.tx += d; } else { a.tx += d; b.tx -= d; }
              }
            }
          }
        }
        if (!touching) break;
        for (const it of visible) keepIn(it);
      }

      // hotspot pills are a separate layer (plane.js): a label box must never sit
      // on top of one — v6's "SEIS MOTORES" was hidden behind the "Bodega" pill
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (const it of visible) {
          for (const p of pills) {
            const ox = Math.min(it.tx + it.w, p.x + p.w) - Math.max(it.tx, p.x) + pad;
            const oy = Math.min(it.ty + it.h, p.y + p.h) - Math.max(it.ty, p.y) + pad;
            if (ox > 0.5 && oy > 0.5) {
              moved = true;
              if (oy < ox) {
                if (it.ty + it.h / 2 < p.y + p.h / 2) it.ty -= oy; else it.ty += oy;
              } else {
                if (it.tx + it.w / 2 < p.x + p.w / 2) it.tx -= ox; else it.tx += ox;
              }
              keepIn(it);
            }
          }
        }
        if (!moved) break;
      }
    }

    const k = Math.min(1, dt * 9);
    for (const it of visible) {
      if (it.dropped) continue;
      it.bx += (it.tx - it.bx) * k;
      it.by += (it.ty - it.by) * k;
      // v14: hard-clamp the RENDERED position into the viewport. The rail
      // layout clamps the targets, but the lerp lags a moving target while
      // the camera flies or orbits — that transient is what cut the cards
      // off the right edge in the screenshots.
      const W = window.innerWidth;
      const H = window.innerHeight;
      it.bx = Math.min(Math.max(8, it.bx), Math.max(8, W - 8 - it.w));
      it.by = Math.min(Math.max(8, it.by), Math.max(8, H - 8 - it.h));
      it.el.style.transform = `translate(${it.bx.toFixed(1)}px, ${it.by.toFixed(1)}px)`;

      // leader: dot → nearest point on the box edge
      const cx = Math.min(it.bx + it.w, Math.max(it.bx, it.sx));
      const cy = Math.min(it.by + it.h, Math.max(it.by, it.sy));
      it.line.setAttribute('x1', it.sx.toFixed(1));
      it.line.setAttribute('y1', it.sy.toFixed(1));
      it.line.setAttribute('x2', cx.toFixed(1));
      it.line.setAttribute('y2', cy.toFixed(1));
      it.dot.setAttribute('cx', it.sx.toFixed(1));
      it.dot.setAttribute('cy', it.sy.toFixed(1));
    }
  }

  return {
    update,
    /** The An-225's labels, added once its anchors exist (v12: the Mriya is built in the background). */
    setAn225(a) {
      an225 = a;
      addAn225Items();
    },
  };
}
