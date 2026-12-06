import { createStartSim, START, FAILS } from '../sim/start.js';
import { FAULTS } from '../data/faults.js';
import { PART_BY_ID } from '../data/parts.js';
import { lc, setFeedback } from './play.js';

const $ = (id) => document.getElementById(id);
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// The two games that run the engine from a script instead of from the throttle.
// Each one writes the engine's state into `out.sim` every frame; the page poses the scene from it:
//   n1, n2 (%), egt (°C), ff (kg/s), vib      the numbers
//   flame 0..1, torch 0..1, shake, surge, sparks, fan, lpt (spin rates), reverse   what is seen
const blankSim = () => ({ n1: 0, n2: 0, egt: 20, ff: 0, vib: 0, flame: 0, torch: 0, shake: 0, surge: 0, sparks: 0, fan: 1, lpt: 1, reverse: 0 });

// what the coach says at each point of a start: [what to do, why]
const COACH = {
  bleed: ['Abre el aire de sangrado.', 'El arrancador es una pequeña turbina de aire. Necesita aire comprimido, de la pequeña turbina en la cola o de un motor que ya está en marcha.'],
  starter: ['Abre el arrancador.', 'El aire ahora gira el núcleo. Mira cómo sube N2.'],
  wait: [`Espera a ${START.fuelAt} % de N2.`, 'El núcleo tiene que estar moviendo suficiente aire antes de que entre combustible.'],
  ign: ['Encendido prendido.', 'Los ignitores echan chispas dentro de la cámara de combustión, como bujías que se quedan prendidas.'],
  fuel: ['Combustible abierto.', 'Con aire moviéndose y una chispa lista, se encenderá de inmediato.'],
  light: ['Espera a que prenda la llama.', ''],
  spool: ['Encendido. Mantén el arrancador ayudando.', 'La temperatura de escape salta y luego baja a medida que el núcleo acelera y jala más aire.'],
  release: ['Arrancador apagado.', `Pasado cerca de ${START.starterOff} % de N2, el motor puede impulsarse solo.`],
  settle: ['Déjalo estabilizarse en ralentí.', ''],
};
const NEXT_SWITCH = { bleed: 'bleed', starter: 'starter', ign: 'ign', fuel: 'fuel', release: 'starter' };

/** Start the engine from cold: four switches, in the right order, at the right moments. */
export function createStartGame({ out, cockpit, onResult }) {
  const msg = $('start-msg');
  const feedback = $('start-feedback');
  const time = $('start-time');
  const coach = $('start-coach');
  const state = blankSim();
  let sim = null;
  let active = false;
  let reported = false;
  let lastAdvice = '';

  function start() {
    sim = createStartSim();
    active = true;
    reported = false;
    lastAdvice = '';
    Object.assign(state, blankSim());
    out.sim = state;
    cockpit.show('start');
  }
  $('start-restart').addEventListener('click', () => active && start());
  coach.addEventListener('change', () => (lastAdvice = ''));

  return {
    start,
    stop() {
      if (!active) return;
      active = false;
      cockpit.hide();
    },
    flip(name, on) {
      sim?.set(name, on);
    },
    update(dt) {
      if (!active) return;
      sim.step(dt);
      const s = sim.s;
      const cranking = s.bleed && s.starter;
      state.n1 = s.n1;
      state.n2 = s.n2;
      state.egt = s.egt;
      state.ff = s.ff;
      state.vib = 0.1 + 0.4 * (s.n2 / 100);
      state.flame = s.lit ? 0.35 + 0.65 * Math.min(1, s.n2 / 60) : 0;
      state.torch = s.torch;
      state.shake = 0.6 * s.torch;

      const advice = sim.advice;
      cockpit.setSwitches(s, coach.checked && s.state === 'running' ? NEXT_SWITCH[advice] ?? null : null);
      cockpit.setGauges({
        n1: s.n1, n2: s.n2, egt: s.egt, ff: s.ff, vib: state.vib, egtLimit: START.egtLimit,
        status: s.state === 'done' ? 'EN MARCHA' : cranking && !s.lit ? 'GIRANDO' : s.lit ? 'ENCENDIDO' : '',
        warn: s.egt > START.egtLimit ? [['EGT SOBRE EL LÍMITE DE ARRANQUE']] : s.state === 'failed' ? [['ARRANQUE CANCELADO', 'amber']] : [],
      });
      time.textContent = `${s.t.toFixed(0)} s`;

      const key = `${advice}|${coach.checked}`;
      if (key === lastAdvice) return;
      lastAdvice = key;
      if (s.state === 'done') {
        msg.textContent = 'Motor en marcha.';
        setFeedback(
          feedback,
          `Estable en ralentí en ${Math.round(s.t)} segundos. La temperatura de escape llegó a ${Math.round(s.peakEgt / 5) * 5} °C; el límite de arranque es ${START.egtLimit}.`,
          'good'
        );
        if (!reported) {
          reported = true;
          onResult?.({ game: 'start', key: coach.checked ? 'coached' : 'solo', time: Math.round(s.t), peak: Math.round(s.peakEgt) });
        }
      } else if (s.state === 'failed') {
        msg.textContent = FAILS[s.fail].title;
        setFeedback(feedback, FAILS[s.fail].text, 'bad');
      } else if (coach.checked) {
        msg.textContent = COACH[advice][0];
        setFeedback(feedback, COACH[advice][1]);
      } else {
        msg.textContent = 'Arranca el motor.';
        setFeedback(feedback, 'Sin guía esta vez. Cuatro interruptores; los medidores te dicen cuándo.');
      }
    },
  };
}

const ROUNDS = 5;

/** Find the fault: the engine misbehaves on a loop; click the part that is to blame. */
export function createFaultGame({ out, cockpit, onResult }) {
  const ask = $('fault-ask');
  const feedback = $('fault-feedback');
  const count = $('fault-count');
  const scoreEl = $('fault-score');
  const next = $('fault-next');
  const state = blankSim();
  let order = [];
  let i = 0;
  let score = 0;
  let t = 0;
  let cur = null;
  let answered = false;
  let finished = false;
  let active = false;

  function load() {
    cur = order[i];
    t = 0;
    answered = false;
    out.focus = null;
    count.textContent = `Falla ${i + 1} de ${order.length}`;
    scoreEl.textContent = `Encontradas ${score}`;
    ask.textContent = cur.clue;
    setFeedback(feedback, 'Mira el motor y la pantalla, luego haz clic en la pieza que falla.');
    next.disabled = true;
    next.textContent = i === order.length - 1 ? 'Terminar' : 'Siguiente';
  }

  function start() {
    order = shuffle(FAULTS).slice(0, ROUNDS);
    i = 0;
    score = 0;
    finished = false;
    active = true;
    out.sim = state;
    cockpit.show('watch');
    load();
  }

  next.addEventListener('click', () => {
    if (!active) return;
    if (finished) {
      start();
      return;
    }
    if (i < order.length - 1) {
      i++;
      load();
      return;
    }
    finished = true;
    cur = null;
    out.focus = null;
    count.textContent = 'Terminado';
    ask.textContent = `Encontraste ${score} de ${order.length} fallas.`;
    setFeedback(
      feedback,
      score === order.length ? 'Todas. Lees un motor como un ingeniero de vuelo.' : 'Cada una de estas ha pasado en servicio, y cada vez la tripulación aterrizó a salvo con los motores que quedaban.',
      score === order.length ? 'good' : ''
    );
    next.textContent = 'Jugar de nuevo';
    onResult?.({ game: 'fault', key: 'faults', score, total: order.length });
  });

  return {
    start,
    stop() {
      if (!active) return;
      active = false;
      cockpit.hide();
    },
    answer(id) {
      if (!active || answered || finished || !cur) return;
      answered = true;
      next.disabled = false;
      out.focus = cur.answer;
      const right = id === cur.answer || cur.also?.includes(id);
      if (right) score++;
      scoreEl.textContent = `Encontradas ${score}`;
      ask.textContent = cur.title;
      const lead = right ? 'Sí. ' : `No es ${lc(PART_BY_ID[id].name)}: es ${lc(PART_BY_ID[cur.answer].name)}, ahora iluminada. `;
      setFeedback(feedback, lead + cur.explain, right ? 'good' : 'bad');
    },
    update(dt) {
      if (!active) return;
      if (!cur) {
        // between games: a healthy engine
        Object.assign(state, FAULTS[0].at(0));
        cockpit.setGauges({ ...state, warn: [] });
        return;
      }
      // the symptoms play, hold for a moment, and start again
      t += dt;
      const loop = cur.length + 1.6;
      Object.assign(state, cur.at(Math.min(t % loop, cur.length)));
      state.torch = 0;
      cockpit.setGauges({ n1: state.n1, n2: state.n2, egt: state.egt, ff: state.ff, vib: state.vib, warn: state.warn });
    },
  };
}
