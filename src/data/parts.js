// What the info card says about each part, in the order the air meets them.
// Figures are typical of a large airliner engine and rounded; they are not one specific engine.
//
// `part`/`at`  : where the camera looks (engine-local point, riding on that part group)
// `cam`        : camera offset from that point
// `station`    : which band lights up on the graph
// `phase`      : which of suck / squeeze / bang / blow it belongs to
// `inside`     : true if you have to cut the engine open to see it

export const PARTS = [
  {
    id: 'inlet',
    name: 'Toma de aire',
    tagline: 'guía el aire suavemente hacia el motor',
    what:
      'El anillo liso del frente. Estabiliza el aire que entra para que el ventilador reciba un flujo uniforme, sin importar el ángulo del viento. Su revestimiento perforado absorbe el ruido del ventilador.',
    stats: [
      ['Aire tragado', 'más de 1 tonelada por segundo en el despegue'],
      ['Diámetro exterior', '≈ 3.4 m'],
      ['Labio delantero', 'calentado para evitar la formación de hielo'],
    ],
    madeOf: 'Aluminio y compuesto de fibra de carbono, con un revestimiento de panal que absorbe el sonido.',
    part: 'fanCowl', at: [0.5, 0, 0], cam: [-4.8, 0.9, 4.8],
    station: 'inlet', phase: 'suck', inside: false,
  },
  {
    id: 'fan',
    name: 'Ventilador',
    tagline: 'aspira el aire y produce la mayor parte del empuje',
    what:
      'Un anillo de álabes grandes y retorcidos. Funciona como una hélice dentro de un tubo, empujando una enorme masa de aire hacia atrás. Alrededor de nueve décimas de ese aire nunca entran al núcleo: salen directamente por detrás como empuje.',
    stats: [
      ['Diámetro', '≈ 3 m'],
      ['Velocidad', '≈ 2500 rpm en el despegue'],
      ['Puntas de los álabes', '≈ 400 m/s, más rápido que el sonido'],
      ['Aumento de presión', '≈ 1.5 ×'],
    ],
    madeOf: 'Titanio, o compuesto de fibra de carbono con bordes de ataque de titanio.',
    part: 'fan', at: [0.95, 0, 0], cam: [-4.2, 0.7, 4.2],
    station: 'fan', phase: 'suck', inside: false,
  },
  {
    id: 'bypass',
    name: 'Conducto de derivación',
    tagline: 'deja que la mayor parte del aire rodee el núcleo',
    what:
      'El canal ancho alrededor del núcleo. El aire del ventilador lo atraviesa y sale por detrás, frío y bastante despacio. En un motor moderno, esta corriente produce la mayor parte del empuje y envuelve el chorro caliente del núcleo en aire más silencioso.',
    stats: [
      ['Relación de derivación', '≈ 9 : 1'],
      ['Parte del empuje', '≈ 80 %'],
      ['Temperatura del aire', '≈ 50 °C'],
    ],
    madeOf:
      'Paneles compuestos y de aluminio. Los álabes fijos detrás del ventilador enderezan el aire arremolinado, y la sección trasera se desliza hacia atrás como inversor de empuje.',
    part: 'bypassTop', at: [3.4, 0.9, 0], cam: [-0.8, 1.3, 6.8],
    station: 'fan', phase: 'suck', inside: false,
  },
  {
    id: 'lpc',
    name: 'Compresor de baja presión',
    tagline: 'da al aire del núcleo su primera compresión suave',
    what:
      'La primera compresión. Unos pocos anillos de álabes pequeños, en el mismo eje que el ventilador, empiezan a comprimir el aire que entra al núcleo antes de llegar al compresor principal.',
    stats: [
      ['Etapas', '3 a 4'],
      ['Aumento de presión', '≈ 2 ×'],
      ['Velocidad', 'igual que el ventilador'],
    ],
    madeOf: 'Álabes y discos de aleación de titanio.',
    part: 'lpCompressor', at: [2.1, 0.0, 0], cam: [-0.4, 0.9, 4.6],
    station: 'lpc', phase: 'squeeze', inside: true,
  },
  {
    id: 'hpc',
    name: 'Compresor de alta presión',
    tagline: 'comprime el aire unas 40 veces',
    what:
      'La compresión principal. Cada anillo de álabes giratorios lanza el aire a un anillo de álabes fijos, que lo frenan y elevan su presión. Anillo tras anillo, el aire termina compactado unas 40 veces más que afuera, y caliente por la compresión.',
    stats: [
      ['Etapas', '≈ 10'],
      ['Presión total', '≈ 40 : 1'],
      ['Temperatura de salida', '≈ 600 °C'],
      ['Velocidad', '≈ 10 000 rpm'],
    ],
    madeOf: 'Titanio en la parte delantera más fría y aleaciones de níquel en la parte trasera caliente.',
    part: 'hpCompressor', at: [3.4, 0.0, 0], cam: [-0.3, 0.9, 4.8],
    station: 'hpc', phase: 'squeeze', inside: true,
  },
  {
    id: 'combustor',
    name: 'Cámara de combustión',
    tagline: 'quema el combustible',
    what:
      'Una cámara en forma de anillo donde el combustible se rocía en el aire comprimido y arde sin parar, como un soplete que nunca se apaga. Solo parte del aire arde. El resto corre por las paredes para evitar que se derritan y luego se mezcla para enfriar el gas para la turbina.',
    stats: [
      ['Llama', '≈ 2000 °C'],
      ['Gas que sale', 'más de 1500 °C'],
      ['Combustible en despegue', '≈ 3 kg por segundo'],
    ],
    madeOf: 'Superaleaciones de níquel y cobalto con recubrimiento cerámico y miles de agujeros de refrigeración.',
    part: 'combustor', at: [4.55, 0.0, 0], cam: [0.0, 0.8, 4.2],
    station: 'combustor', phase: 'bang', inside: true,
  },
  {
    id: 'hpt',
    name: 'Turbina de alta presión',
    tagline: 'la mueve el gas más caliente e impulsa el compresor de alta presión',
    what:
      'La primera turbina que golpea el gas caliente. El gas la hace girar y ella impulsa el compresor de alta presión por el eje exterior. El gas aquí es más caliente que el punto de fusión de los álabes. Sobreviven porque el aire de refrigeración fluye por canales dentro de cada álabe.',
    stats: [
      ['Temperatura del gas', 'más de 1500 °C'],
      ['La aleación se funde a', '≈ 1300 °C'],
      ['Velocidad', '≈ 10 000 rpm'],
    ],
    madeOf: 'Superaleación de níquel monocristalina con recubrimiento cerámico.',
    part: 'hpTurbine', at: [5.28, 0.0, 0], cam: [0.2, 0.8, 4.0],
    station: 'hpt', phase: 'blow', inside: true,
  },
  {
    id: 'lpt',
    name: 'Turbina de baja presión',
    tagline: 'hace girar el gran ventilador delantero',
    what:
      'Varias etapas de turbina más grandes y lentas. Toman la mayor parte de la energía que queda en el gas y la envían hacia adelante por el eje interior para girar el ventilador. Aquí es donde el ventilador obtiene su potencia.',
    stats: [
      ['Etapas', '4 a 7'],
      ['El gas se enfría', '≈ 1000 → 600 °C'],
      ['Velocidad', 'igual que el ventilador'],
    ],
    madeOf: 'Aleaciones de níquel. Algunos motores nuevos usan aluminuro de titanio ligero en la parte trasera.',
    part: 'lpTurbine', at: [6.0, 0.0, 0], cam: [0.4, 0.9, 4.8],
    station: 'lpt', phase: 'blow', inside: true,
  },
  {
    id: 'nozzle',
    name: 'Tobera de escape',
    tagline: 'acelera el gas caliente hasta convertirlo en un chorro',
    what:
      'La salida estrecha del núcleo. Acelera el gas caliente hasta convertirlo en un chorro. En un motor de ventilador grande, este chorro caliente es la parte menor del empuje, alrededor de una quinta parte.',
    stats: [
      ['Velocidad del chorro', '≈ 450 m/s'],
      ['Temperatura del gas', '≈ 600 °C'],
      ['Parte del empuje', '≈ 20 %'],
    ],
    madeOf: 'Aleación de níquel resistente al calor o titanio, con un tapón en forma de cono en el centro.',
    part: 'lpTurbine', at: [7.0, 0, 0], cam: [3.2, 1.0, 4.6],
    station: 'nozzle', phase: 'blow', inside: false,
  },
  {
    id: 'lpShaft',
    name: 'Eje de baja presión',
    tagline: 'une la turbina trasera con el ventilador delantero',
    what:
      'El eje interior largo. Recorre toda la longitud del núcleo, uniendo la turbina de baja presión trasera con el ventilador y el compresor de baja presión delanteros.',
    stats: [
      ['Velocidad', '≈ 2500 rpm'],
      ['Potencia transmitida', 'decenas de megavatios'],
    ],
    madeOf: 'Acero de alta resistencia.',
    part: 'shafts', at: [3.7, 0, 0], cam: [0.0, 0.9, 7.6],
    station: null, phase: null, inside: true,
  },
  {
    id: 'hpShaft',
    name: 'Eje de alta presión',
    tagline: 'une la turbina de alta presión con el compresor de alta presión',
    what:
      'El eje exterior corto y hueco. Une la turbina de alta presión con el compresor de alta presión y gira unas cuatro veces más rápido que el eje interior que pasa por dentro. Los dos giran de forma independiente, cada uno a su mejor velocidad.',
    stats: [
      ['Velocidad', '≈ 10 000 rpm'],
      ['Comparado con el eje de BP', '≈ 4 × más rápido'],
    ],
    madeOf: 'Acero y aleación de níquel.',
    part: 'shafts', at: [4.1, 0, 0], cam: [0.0, 0.8, 5.8],
    station: null, phase: null, inside: true,
  },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

// "Click the part that…" Each answer is a part id; `also` lists answers that count as right too.
export const QUIZ = [
  { ask: 'aspira el aire y produce la mayor parte del empuje', answer: 'fan' },
  { ask: 'comprime el aire unas 40 veces', answer: 'hpc', also: ['lpc'] },
  { ask: 'quema el combustible', answer: 'combustor' },
  { ask: 'lo gira el gas más caliente y mueve el compresor de AP', answer: 'hpt' },
  { ask: 'hace girar el gran ventilador delantero', answer: 'lpt' },
  { ask: 'deja que la mayor parte del aire rodee el núcleo', answer: 'bypass' },
  { ask: 'une la turbina trasera con el ventilador delantero', answer: 'lpShaft' },
  { ask: 'acelera el gas caliente hasta convertirlo en un chorro', answer: 'nozzle' },
  { ask: 'guía el aire con suavidad hacia el motor', answer: 'inlet' },
  { ask: 'da al aire del núcleo su primera compresión suave', answer: 'lpc' },
];

// The quiz comes in three rounds. Each prompt is completed as "Click the part <lead> <ask>."
export const QUIZ_ROUNDS = {
  jobs: { name: 'Funciones', lead: 'que', list: QUIZ },
  materials: {
    name: 'Materiales',
    lead: '',
    list: [
      { ask: 'con los álabes más grandes del motor, hechos de titanio o fibra de carbono', answer: 'fan' },
      { ask: 'cuyos álabes son cada uno un solo cristal de aleación de níquel, huecos, con aire de refrigeración dentro', answer: 'hpt' },
      { ask: 'revestida con un escudo térmico de cerámica y perforada por miles de agujeros de refrigeración', answer: 'combustor' },
      { ask: 'que es una sola pieza larga de acero de alta resistencia', answer: 'lpShaft' },
      { ask: 'hecho de titanio en su frente frío y aleaciones de níquel en su parte trasera caliente', answer: 'hpc' },
      { ask: 'con un revestimiento de panal que absorbe el ruido y un labio delantero calentado', answer: 'inlet' },
      { ask: 'hecho de paneles compuestos, con una sección trasera que se desliza hacia atrás', answer: 'bypass' },
      { ask: 'donde algunos motores nuevos usan álabes ligeros de aluminuro de titanio', answer: 'lpt' },
    ],
  },
  numbers: {
    name: 'Números',
    lead: '',
    list: [
      { ask: 'donde el gas está más caliente, alrededor de 2000 °C en la llama', answer: 'combustor' },
      { ask: 'donde la presión llega a unas 40 veces el aire exterior', answer: 'hpc', also: ['combustor'] },
      { ask: 'cuyas puntas de álabe se mueven más rápido que el sonido', answer: 'fan' },
      { ask: 'que lleva alrededor de nueve décimas del aire', answer: 'bypass', also: ['fan'] },
      { ask: 'que gira a unas 10 000 rpm, cuatro veces más rápido que el eje que lleva dentro', answer: 'hpShaft', also: ['hpc', 'hpt'] },
      { ask: 'donde el gas sale a unos 450 m/s', answer: 'nozzle' },
      { ask: 'que traga más de una tonelada de aire por segundo', answer: 'inlet', also: ['fan'] },
      { ask: 'donde el gas se enfría de unos 1000 a 600 °C mientras impulsa el ventilador', answer: 'lpt' },
    ],
  },
};

// "Build the engine": the pieces you drag, with the stretch of the axis each one occupies.
export const ASSEMBLY = [
  { part: 'fanCowl', id: 'inlet', span: [0.0, 1.9] },
  { part: 'fan', id: 'fan', span: [0.12, 1.35] },
  { part: 'lpCompressor', id: 'lpc', span: [1.5, 2.7] },
  { part: 'hpCompressor', id: 'hpc', span: [2.7, 4.1] },
  { part: 'combustor', id: 'combustor', span: [4.1, 5.0] },
  { part: 'hpTurbine', id: 'hpt', span: [5.0, 5.55] },
  { part: 'lpTurbine', id: 'lpt', span: [5.55, 7.46] },
];

// The harder build adds the two halves of the bypass duct. They are too big for the tray, so
// they wait above the engine (`park` is the offset they start from).
export const ASSEMBLY_HARD = [
  ...ASSEMBLY,
  { part: 'bypassTop', id: 'bypass', span: [1.9, 6.0], name: 'Conducto de derivación, mitad superior', park: [-4.6, 3.1, 0] },
  { part: 'bypassBottom', id: 'bypass', span: [1.9, 6.0], name: 'Conducto de derivación, mitad inferior', park: [3.9, 4.9, 0] },
];

// The turbojet / turbofan comparison (rough, for the same thrust).
export const COMPARE = {
  title: 'Por qué crecieron los ventiladores',
  body:
    'El empuje es la masa de aire que mueves por cuánto la aceleras. Un turborreactor lanza poco aire muy rápido. Un turbofán empuja mucho aire con suavidad. El empuje es el mismo, pero se desperdicia mucha menos energía en el chorro y es mucho más silencioso.',
  rows: [
    { k: 'Aire movido', jet: 1, fan: 10, jetText: '1 ×', fanText: '≈ 10 ×' },
    { k: 'Velocidad de escape', jet: 2.2, fan: 1, jetText: '≈ 2 × más rápido', fanText: 'más lento' },
    { k: 'Combustible para el mismo empuje', jet: 2.2, fan: 1, jetText: '≈ 2 ×', fanText: '1 ×' },
    { k: 'Ruido', jet: 3, fan: 1, jetText: 'muy ruidoso', fanText: 'mucho más silencioso' },
  ],
  note: 'Comparación aproximada en despegue, mismo empuje.',
};
