// "Find the fault": six things that go wrong with a jet engine, as the pilots would meet them.
// Each one plays as a loop of symptoms. `at(t)` gives the engine's state t seconds into the loop:
//   n1, n2 (%), egt (°C), ff (kg/s), vib         what the display shows
//   flame 0..1, shake 0..1, surge 0..1 (flame out of the inlet), sparks 0..1,
//   fan / lpt (spin rates, 1 = normal), reverse 0..1   what the engine is seen to do
//   warn: [[text, 'amber' | undefined]]           the warning lights
// The numbers are illustrative, like the rest.

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t, a, b) => {
  const u = clamp01((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
// a bang at time t0: jumps to 1, dies away
const bang = (t, t0, decay = 3.5) => (t < t0 ? 0 : Math.exp(-(t - t0) * decay));

const NORMAL = { n1: 86, n2: 94, egt: 850, ff: 2.3, vib: 0.4, flame: 1, shake: 0, surge: 0, sparks: 0, fan: 1, lpt: 1, reverse: 0, warn: [] };

export const FAULTS = [
  {
    id: 'bird',
    title: 'Impacto de ave',
    answer: 'fan',
    also: ['inlet'],
    clue: 'Un golpe desde el frente y luego todo el motor vibra. La velocidad del ventilador cae y no se mantiene estable.',
    explain:
      'Un ave entró al ventilador y dobló un álabe. El ventilador quedó desequilibrado, así que vibra, y mueve menos aire, así que la velocidad del ventilador y el empuje caen. El núcleo detrás no sufrió daño. Los motores se prueban para sobrevivir justo a esto: los pilotos bajan el acelerador y aterrizan.',
    length: 7,
    at(t) {
      const hit = ease(t, 1.0, 1.25);
      return {
        ...NORMAL,
        n1: 86 - 21 * hit + 3.5 * hit * Math.sin(t * 7.3),
        n2: 94 - 4 * hit,
        egt: 850 - 40 * hit,
        ff: 2.3 - 0.5 * hit,
        vib: 0.4 + 5.2 * hit + 0.5 * hit * Math.sin(t * 11),
        shake: 0.55 * hit + bang(t, 1.0, 4),
        surge: 0.5 * bang(t, 1.0, 6),
        fan: 1 - 0.25 * hit,
        warn: hit > 0.5 ? [['VIBRACIÓN', 'amber'], ['N1 BAJA', 'amber']] : [],
      };
    },
  },
  {
    id: 'surge',
    title: 'Pérdida del compresor',
    answer: 'hpc',
    also: ['lpc'],
    clue: 'Fuertes estallidos, como disparos. La llama sale por el frente del motor y también por detrás.',
    explain:
      'El flujo de aire por el compresor se rompió y el aire de alta presión detrás estalló hacia adelante: una pérdida. Cada estallido es el flujo colapsando y recuperándose. La temperatura de escape sube porque el combustible sigue ardiendo con poco aire. Bajar el acelerador suele dejar que el flujo se estabilice.',
    length: 6.5,
    at(t) {
      const on = ease(t, 0.8, 1.0);
      const b = Math.max(bang(t, 1.0), bang(t, 2.3), bang(t, 3.6), bang(t, 4.9));
      return {
        ...NORMAL,
        n1: 86 - 14 * b * on,
        n2: 94 - 9 * b * on,
        egt: 850 + 120 * on + 60 * b,
        ff: 2.3,
        vib: 0.4 + 2.4 * b,
        shake: b,
        surge: b,
        sparks: 0.5 * b,
        warn: on > 0.5 ? [['PÉRDIDA DEL MOTOR'], ['EGT', 'amber']] : [],
      };
    },
  },
  {
    id: 'flameout',
    title: 'Apagado de llama',
    answer: 'combustor',
    clue: 'Se queda en silencio. La temperatura de escape cae y ambos ejes se detienen, aunque el combustible sigue fluyendo.',
    explain:
      'La llama de la cámara de combustión se apagó, aquí ahogada por lluvia fuerte y granizo. Sin nada ardiendo no hay gas caliente para impulsar las turbinas, así que todo se frena como un molino de viento. Los pilotos encienden los ignitores y la vuelven a encender, igual que al arrancar en tierra.',
    length: 8,
    at(t) {
      const out = ease(t, 1.0, 1.4);
      const down = ease(t, 1.0, 6.5);
      return {
        ...NORMAL,
        n1: lerp(86, 19, down),
        n2: lerp(94, 27, down),
        egt: lerp(850, 240, ease(t, 1.0, 5.5)),
        ff: 2.3 - 1.2 * out,
        vib: 0.4,
        flame: 1 - out,
        fan: lerp(1, 0.25, down),
        lpt: lerp(1, 0.25, down),
        warn: out > 0.5 ? [['FALLO DE MOTOR']] : [],
      };
    },
  },
  {
    id: 'turbine',
    title: 'Falla de álabe de turbina',
    answer: 'hpt',
    also: ['lpt'],
    clue: 'La temperatura de escape está sobre la línea roja y salen chispas del tubo de escape. El núcleo vibra.',
    explain:
      'Un álabe de la turbina de alta presión se agrietó y se rompió. La turbina dañada saca menos energía del gas, así que el gas sale más caliente y el núcleo se frena; los pedazos salen por detrás como chispas. Por eso los álabes de turbina se inspeccionan con una cámara por puertos en la carcasa.',
    length: 7,
    at(t) {
      const hit = ease(t, 1.0, 1.3);
      return {
        ...NORMAL,
        n1: 86 - 9 * hit,
        n2: 94 - 13 * hit + 2 * hit * Math.sin(t * 9),
        egt: 850 + 150 * hit + 12 * hit * Math.sin(t * 5),
        ff: 2.3 + 0.2 * hit,
        vib: 0.4 + 3.9 * hit,
        shake: 0.4 * hit + 0.8 * bang(t, 1.0, 4),
        sparks: hit,
        warn: hit > 0.5 ? [['EGT SOBRE EL LÍMITE'], ['VIBRACIÓN', 'amber']] : [],
      };
    },
  },
  {
    id: 'shaft',
    title: 'Eje de baja presión roto',
    answer: 'lpShaft',
    clue: 'El ventilador se frena como un molino de viento, pero el núcleo funciona normal. Atrás, algo gira demasiado rápido.',
    explain:
      'El eje interior largo se rompió. El gas sigue impulsando la turbina de baja presión, pero la turbina ya no está unida al ventilador: el ventilador gira libre y la turbina se desboca. La computadora del motor corta el combustible de inmediato, porque un disco de turbina que estalla por sobrevelocidad es lo único que la carcasa no puede contener.',
    length: 7,
    at(t) {
      const hit = ease(t, 1.0, 1.25);
      const run = ease(t, 1.0, 3.2);
      return {
        ...NORMAL,
        n1: lerp(86, 16, ease(t, 1.0, 4.5)),
        n2: 94 - 3 * hit,
        egt: 850 - 60 * hit,
        ff: 2.3,
        vib: 0.4 + 2.2 * hit,
        shake: 0.25 * hit + bang(t, 1.0, 4),
        fan: lerp(1, 0.2, ease(t, 1.0, 4.5)),
        lpt: 1 + 2.1 * run,
        warn: hit > 0.5 ? [['SOBREVELOCIDAD TURBINA BP'], ['N1 BAJA', 'amber']] : [],
      };
    },
  },
  {
    id: 'reverser',
    title: 'Inversor desbloqueado',
    answer: 'bypass',
    clue: 'Un golpeteo de un lado y una luz de advertencia. La carcasa trasera del motor no está donde debería.',
    explain:
      'El inversor de empuje se desbloqueó en vuelo y su manga se abre poco a poco. El aire del ventilador se derrama de lado, lo que sacude el ala y arrastra ese lado hacia atrás. El motor pasa a ralentí automáticamente. Los inversores llevan tres bloqueos separados por esto.',
    length: 7,
    at(t) {
      const open = ease(t, 1.0, 3.0);
      return {
        ...NORMAL,
        n1: lerp(86, 34, ease(t, 1.6, 4.5)),
        n2: lerp(94, 68, ease(t, 1.6, 4.5)),
        egt: lerp(850, 520, ease(t, 1.6, 5)),
        ff: lerp(2.3, 0.6, ease(t, 1.6, 4.5)),
        vib: 0.4 + 1.6 * open,
        shake: 0.3 * open * (0.6 + 0.4 * Math.sin(t * 13)),
        reverse: 0.42 * open + 0.04 * open * Math.sin(t * 3.1),
        warn: open > 0.3 ? [['INVERSOR DESBLOQUEADO', 'amber']] : [],
      };
    },
  },
];
