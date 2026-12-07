import { wingX, wingY, MAIN_GEAR, NOSE_GEAR, FUSE_Y, FUSE_Z } from './scene/airframe.js';

// All the "script" of the lesson lives here: timing, captions, camera path, labels.
// Everything on screen is a pure function of the timeline time `t` (seconds).

export const DURATION = 30;

// World-space x of the engine's local origin (front lip of the nacelle).
export const ENGINE_X = -3.2;

export const MARKERS = [
  { t: 0, label: 'Ala' },
  { t: 6.2, label: 'Corte' },
  { t: 11.1, label: 'Flujo' },
  { t: 23.3, label: 'Desarmado' },
];

// Extra ticks on the scrub bar (stage boundaries and beats).
export const TICKS = [2.5, 6.2, 8.2, 9.7, 11.1, 13.2, 15.4, 17.4, 19.3, 21.5, 23.3, 25.7, 28.5];

export const PHASES = [
  { id: 'suck', from: 11.1, to: 15.4 },
  { id: 'squeeze', from: 15.4, to: 17.4 },
  { id: 'bang', from: 17.4, to: 19.3 },
  { id: 'blow', from: 19.3, to: 23.0 },
];

export const CAPTIONS = [
  { from: 0.2, to: 4.4, text: 'Un turbofán: un ventilador gigante impulsado por un motor a reacción en su núcleo.' },
  { from: 4.6, to: 9.2, text: 'Ábrelo en corte: el aire entra por delante, el combustible arde en el medio y el empuje sale por detrás.' },
  { from: 9.4, to: 11.0, text: 'Dos ejes, uno dentro del otro, girando a distintas velocidades.' },
  { from: 11.1, to: 15.3, text: 'Aspirar: el ventilador aspira una enorme masa de aire. La mayor parte rodea el núcleo y produce la mayor parte del empuje.' },
  { from: 15.4, to: 17.3, text: 'Comprimir: etapa tras etapa, el aire se comprime unas 40 veces y se calienta.' },
  { from: 17.4, to: 19.2, text: 'Explotar: el combustible arde sin parar, más caliente que el punto de fusión del metal de la turbina.' },
  {
    from: 19.3,
    to: 22.9,
    text: 'Los álabes sobreviven con aire de refrigeración y recubrimientos resistentes al calor. Expulsar: el gas caliente hace girar las turbinas y luego sale disparado por detrás.',
  },
  { from: 23.1, to: 29.0, text: 'Aspirar, comprimir, explotar, expulsar: todo ocurre a la vez, sin parar.' },
];

// Camera path (world space). Catmull-Rom through these in order.
export const CAMERA_KEYS = [
  { t: 0, pos: [-8.6, -0.5, 4.4], target: [-1.4, 0.5, 0], fov: 40 },
  { t: 3.6, pos: [-7.2, -0.1, 6.6], target: [-0.8, 0.4, 0], fov: 39 },
  { t: 6.0, pos: [0.2, 1.0, 11.2], target: [0.6, 0.0, 0], fov: 38 },
  { t: 8.2, pos: [1.2, 1.2, 8.6], target: [0.9, 0.0, 0], fov: 38 },
  { t: 9.9, pos: [-1.4, 1.1, 7.6], target: [0.6, 0.0, 0], fov: 38 },
  { t: 11.3, pos: [-6.2, 0.7, 4.6], target: [-1.6, 0.0, 0], fov: 40 },
  { t: 13.4, pos: [-2.8, 0.6, 5.4], target: [0.4, 0.0, 0], fov: 40 },
  { t: 15.6, pos: [0.4, 0.5, 4.2], target: [0.6, 0.0, 0], fov: 40 },
  { t: 17.5, pos: [1.1, 0.25, 2.5], target: [1.1, 0.0, 0], fov: 40 },
  { t: 19.4, pos: [4.6, 1.8, 5.2], target: [2.0, 0.0, 0], fov: 40 },
  { t: 21.8, pos: [8.4, 2.8, 9.4], target: [1.4, 0.1, 0], fov: 40 },
  { t: 23.6, pos: [3.2, 0.4, 17.0], target: [1.4, -0.85, 0], fov: 38 },
  { t: 30, pos: [2.2, 0.1, 15.6], target: [1.4, -0.85, 0], fov: 38 },
];

// Cutaway: clip plane constant (world z). >= 2.2 means nothing is clipped.
export const CUT = { from: 4.4, to: 8.2, open: 1.78, closed: -0.01 };
// Exploded view progress 0..1
export const EXPLODE = { from: 22.8, to: 27.6 };
// Airflow strength 0..1 (fades in with the cutaway, out as the engine explodes)
export const FLOW = { in0: 6.8, in1: 10.5, out0: 22.4, out1: 25.6 };

// Which stage a part is "lit" for (used to pulse emissive glows)
export const STAGE_GLOW = {
  suck: ['fan', 'lpCompressor'],
  squeeze: ['hpCompressor'],
  bang: ['combustor'],
  blow: ['hpTurbine', 'lpTurbine'],
};

// Labels. `part` = the engine part group the anchor rides on (so it follows the explode).
// `at` is in engine-local coordinates; `off` is the box offset in px from the anchor dot.
// `show` is the tour time window; `when` is an extra condition on the scene state;
// `inner` marks parts hidden inside the core, whose labels wait until the engine is opened.
export const LABELS = [
  { id: 'note', part: 'fan', at: [0.15, 0.0, 0.0], off: [-150, -34], kind: 'note', title: 'Rotación mostrada en cámara lenta', show: [0.8, 30] },
  { id: 'fan', part: 'fan', at: [1.0, -0.95, 0.15], off: [-170, 62], title: 'Ventilador', sub: () => 'Entrada: aire ambiente · RP 1:1', show: [7.2, 30], when: (s) => (s.jet ?? 0) < 0.5 },
  { id: 'lpc', inner: true, part: 'lpCompressor', at: [1.85, -0.38, 0.0], off: [-40, 82], title: 'Compresor de baja presión', show: [7.6, 30] },
  { id: 'lps', inner: true, part: 'shafts', at: [2.2, 0.0, 0.0], off: [-100, 126], title: 'Eje de baja presión', cls: 'lp', sub: () => 'Eje de baja presión', show: [8.6, 30] },
  { id: 'byp', part: 'bypassTop', at: [3.0, 1.05, 0.0], off: [-150, -66], title: 'Conducto de derivación', show: [7.4, 30], when: (s) => (s.jet ?? 0) < 0.5 },
  {
    id: 'hpc', inner: true, part: 'hpCompressor', at: [3.3, 0.45, 0.0], off: [-10, -118], title: 'Compresor de alta presión',
    sub: (s) => `Salida ≈ ${Math.round(s.hpcT)} °C · RP ≈ ${Math.round(s.hpcPR)}:1 <em>aprox.</em>`, show: [8.2, 30],
  },
  {
    id: 'cmb', inner: true, part: 'combustor', at: [4.5, 0.42, 0.0], off: [130, -104], title: 'Cámara de combustión',
    sub: (s) => `Gas ${s.gasT > 1480 ? '>' : '≈'} ${s.gasT > 1480 ? '1,500' : fmt(Math.round(s.gasT / 10) * 10)} °C <em>aprox.</em>`, show: [8.4, 30],
  },
  { id: 'hps', inner: true, part: 'shafts', at: [3.9, -0.2, 0.0], off: [70, 112], title: 'Eje de alta presión', cls: 'hp', sub: () => 'Eje de alta presión', show: [8.8, 30] },
  { id: 'hpt', inner: true, part: 'hpTurbine', at: [5.35, -0.42, 0.0], off: [150, 46], title: 'Turbina de alta presión', show: [8.6, 30] },
  { id: 'lpt', inner: true, part: 'lpTurbine', at: [6.1, 0.45, 0.0], off: [130, -64], title: 'Turbina de baja presión', show: [8.4, 30] },
  { id: 'exh', part: 'lpTurbine', at: [7.05, 0.0, 0.0], off: [96, 122], title: 'Tobera de escape', sub: () => 'Aún caliente · sale por la tobera', show: [8.8, 30] },
  {
    id: 'thr', part: 'thrust', at: [1.6, 0.0, 0.0], off: [-10, -86], cls: 'thrust',
    title: (s) => ((s.reverse ?? 0) > 0.5 ? 'Empuje inverso' : 'Empuje'),
    sub: (s) => ((s.reverse ?? 0) > 0.5 ? 'Empuja hacia adelante: frena el avión' : 'Tercera ley de Newton'),
    show: [24.2, 30], when: (s) => s.thrustAlpha > 0.4,
  },

  // ── the aircraft: the second film, and the Aircraft mode ──
  // `part: 'aircraft'` anchors in aircraft coordinates. `show` is in the aircraft film's time;
  // `acView` is the Aircraft mode's current view (unset while the film is playing).
  {
    id: 'a-air', set: 'aircraft', part: 'aircraft', at: [-13.6, FUSE_Y + 2.5, FUSE_Z + 0.6], off: [40, -84], title: 'Aire de cabina',
    sub: () => 'Recién salido de los motores, entra por el techo', show: [7.2, 10.2], when: (s) => (s.cabin ?? 0) > 0.6,
  },
  {
    id: 'a-hold', set: 'aircraft', part: 'aircraft', at: [-12, FUSE_Y - 1.9, FUSE_Z + 1.2], off: [150, 70], title: 'Bodega de carga',
    sub: () => 'Contenedores bajo el piso', show: [7.6, 10.2], when: (s) => (s.cabin ?? 0) > 0.6,
  },
  {
    id: 'a-gear', set: 'aircraft', part: 'aircraft', at: [MAIN_GEAR.x, -0.7, FUSE_Z + MAIN_GEAR.out], off: [-170, -50], title: 'Tren de aterrizaje principal',
    sub: () => 'Ocho ruedas cargan nueve décimas del peso', show: [14.6, 16.1], when: (s) => s.gear > 0.7 && on(s, 'wing'),
  },
  {
    id: 'a-nose', set: 'aircraft', part: 'aircraft', at: [NOSE_GEAR.x, -0.9, FUSE_Z], off: [-110, -60], title: 'Tren de nariz',
    sub: () => 'Dirige en tierra', show: [14.6, 16.1], when: (s) => s.gear > 0.7 && on(s, 'wing'),
  },
  {
    id: 'a-slat', set: 'aircraft', part: 'aircraft', at: [wingX(9, 0.02) - 0.3, wingY(9, 0.02, 1), 9], off: [-120, -70], title: 'Slats',
    sub: () => 'Se deslizan hacia adelante desde el borde de ataque', show: [18.2, 20.0], when: (s) => s.flaps > 0.4 && on(s, 'wing'),
  },
  {
    id: 'a-flap', set: 'aircraft', part: 'aircraft', at: [wingX(1, 0.92) + 0.4, wingY(1, 0.92, 1) - 0.5, 1], off: [120, 60], title: 'Flaps',
    sub: () => 'Un ala más grande y más curva', show: [18.6, 20.0], when: (s) => s.flaps > 0.4 && on(s, 'wing'),
  },
  {
    id: 'a-spoil', set: 'aircraft', part: 'aircraft', at: [wingX(5.8, 0.7), wingY(5.8, 0.7, 1) + 0.5, 5.8], off: [130, -70], title: 'Spoilers',
    sub: () => 'Descargan la sustentación sobre las ruedas', show: [24.4, 27.4], when: (s) => s.spoilers > 0.5 && on(s, 'wing'),
  },
  {
    id: 'a-rev', set: 'aircraft', part: 'aircraft', at: [ENGINE_X + 3.6, 1.72, 0.2], off: [-150, -90], title: 'Inversor de empuje',
    sub: () => 'Aire del ventilador lanzado hacia adelante', show: [25.0, 27.4], when: (s) => (s.reverse ?? 0) > 0.5 && on(s, 'wing'),
  },

  // ── the Antonov An-225: its own label family (`set: 'an225'`), shown in
  // Aircraft mode while the Mriya is the active aircraft. `part: 'an225'`
  // anchors in An-225 coordinates (fuselage axis y = 4.0, z = -13.5).
  // In Aircraft mode labelT is null, so `show` is ignored and `when` gates on the view.
  {
    id: 'm-eng', set: 'an225', part: 'an225', at: [-12.9, 2.9, 3.9], off: [-160, -80], title: 'Seis motores D-18T', // v15: was y=0.2 (authored for the v13 engines at y=0) — the RM fan axis is at 2.85
    sub: () => 'Tres bajo cada ala · 23 t de empuje cada uno', when: (s) => on(s, 'overview', 'engines'),
  },
  {
    id: 'm-wing', set: 'an225', part: 'an225', at: [3, 5.6, 11.5], off: [-190, -70], title: 'Ala alta',
    sub: () => 'Montada sobre el fuselaje · 88.4 m de envergadura', when: (s) => on(s, 'overview', 'wing'),
  },
  {
    id: 'm-buran', set: 'an225', part: 'an225', at: [10, 8.9, -13.5], off: [130, -80], title: 'Pilones del Buran',
    sub: () => 'Aquí iba el transbordador espacial Buran', when: (s) => on(s, 'overview'),
  },
  {
    id: 'm-rear', set: 'an225', part: 'an225', at: [33, 6.6, -13.5], off: [130, 40], title: 'Puerta de carga trasera',
    sub: () => 'También se cargaba por detrás, con rampa', when: (s) => on(s, 'overview', 'cabin'),
  },
  {
    id: 'm-tail', set: 'an225', part: 'an225', at: [38, 14.5, 1.5], off: [140, -60], title: 'Doble deriva',
    sub: () => 'Dos estabilizadores verticales, uno en cada punta de la cola', when: (s) => on(s, 'overview'),
  },
  {
    id: 'm-door', set: 'an225', part: 'an225', at: [-40, 5.5, -11], off: [-170, 30], title: 'Puerta de carga delantera',
    sub: () => 'Toda la nariz se levanta para cargar por delante', when: (s) => on(s, 'overview', 'cabin'),
  },
  {
    id: 'm-cockpit', set: 'an225', part: 'an225', at: [-35.5, 6.8, -12], off: [150, -70], title: 'Cabina de vuelo',
    sub: () => 'Seis palancas de empuje · panel aguamarina · tripulación de seis', when: (s) => on(s, 'cockpit'),
  },
  {
    id: 'm-gear', set: 'an225', part: 'an225', at: [7, -1.9, -9.3], off: [-150, 70], title: '32 ruedas',
    sub: () => 'Dos bogies en tándem a cada lado reparten 640 toneladas', when: (s) => on(s, 'overview', 'wing'),
  },
];
// true while the film plays, or while the Aircraft mode is on one of these views
function on(s, ...views) {
  return !s.acView || views.includes(s.acView);
}

// ───────────── Explore / Play presets ─────────────
// Camera homes (world space) for the hands-on modes.
export const VIEWS = {
  explore: { pos: [-0.4, 1.5, 9.6], target: [0.5, -0.1, 0], fov: 40 },
  quiz: { pos: [0.9, 1.0, 11.4], target: [0.9, -0.55, 0], fov: 40 },
  built: { pos: [-1.2, 0.4, 10.2], target: [0.5, -0.9, 0], fov: 40 },
  // framed high, so the tray of loose pieces clears the game panel at the bottom
  assembly: { pos: [0.5, -2.2, 16.4], target: [0.5, -2.45, 0], fov: 38 },
  // the harder build parks the duct halves above the engine: stand further back
  assemblyHard: { pos: [0.4, -0.6, 21], target: [0.4, -0.85, 0], fov: 38 },
  // the games that run the engine from the flight deck panel
  sim: { pos: [-0.2, 1.3, 9.4], target: [0.7, -0.2, 0], fov: 40 },
};

// Cutaway slider (0..1) → clip plane constant: 0 = whole engine, 0.5 = sliced on the centreline,
// 1 = a thin slice of the far side.
export const cutFromSlider = (u) => (u <= 0.5 ? 1.78 * (1 - u / 0.5) : -1.3 * ((u - 0.5) / 0.5)) - 0.01;

function fmt(n) {
  return n.toLocaleString('es-MX');
}
