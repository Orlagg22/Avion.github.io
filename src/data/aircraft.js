// What the details card says about the rest of the aircraft: the things the engines power.
// Figures are typical of a large airliner and rounded; they are not one specific aircraft.
// `poweredBy` takes the place of the engine parts' "made of" line.

export const AIRCRAFT_PARTS = [
  {
    id: 'cabinAir',
    name: 'Aire de cabina',
    what:
      'A altura de crucero, el aire exterior es demasiado fino para respirar y muy frío. Así que se toma aire, o se "sangra", de los compresores de los motores, ya comprimido y caliente. Los paquetes de aire acondicionado en la panza lo enfrían, se mezcla con aire filtrado de la cabina y entra por el techo y sale a nivel del piso. Una válvula atrás deja salir el aire justo al ritmo que mantiene la presión.',
    stats: [
      ['Aire de sangrado', '≈ 200 °C al salir del motor'],
      ['Presión de cabina', 'como estar a ≈ 2000 m'],
      ['Todo el aire renovado', 'cada 2 a 3 minutos'],
      ['Afuera en crucero', '≈ −55 °C, un cuarto de la presión a nivel del mar'],
    ],
    poweredBy: 'Aire comprimido sangrado de los motores. El Boeing 787 es la excepción: usa compresores eléctricos.',
  },
  {
    id: 'fuselage',
    name: 'Cabina presurizada',
    what:
      'El fuselaje es un recipiente a presión: un tubo delgado de aluminio o fibra de carbono, con un marco circular cada medio metro y largueros a lo largo. En crucero, el aire interior empuja hacia afuera con unas seis toneladas por cada metro cuadrado de piel. Bajo el piso de pasajeros está la bodega, para equipaje y contenedores de carga.',
    stats: [
      ['Grosor de la piel', '≈ 2 mm de aluminio'],
      ['Diferencia de presión', '≈ 0.6 bar'],
      ['Asientos de ancho, aquí', '10 (3-4-3)'],
    ],
    poweredBy: 'Se mantiene inflada con el mismo aire de sangrado que respiras.',
  },
  {
    id: 'gear',
    name: 'Tren de aterrizaje',
    what:
      'Tres patas cargan todo el avión. Las dos patas principales bajo las raíces del ala llevan unas nueve décimas del peso; la pata de nariz dirige. Cada pata es un amortiguador, un cilindro de aceite y nitrógeno que absorbe el aterrizaje. En vuelo se pliegan detrás de puertas para mantener el flujo de aire limpio.',
    stats: [
      ['Ruedas', '10: dos en la nariz, ocho en las principales'],
      ['Velocidad de aterrizaje', '≈ 260 km/h'],
      ['Tiempo de extensión', '≈ 15 segundos'],
      ['Frenos', 'discos de carbono, pueden pasar de 500 °C'],
    ],
    poweredBy: 'Presión hidráulica de bombas impulsadas por los motores. Si falla, las patas pueden soltarse y caer por su propio peso.',
  },
  {
    id: 'flaps',
    name: 'Slats y flaps',
    what:
      'Un ala hecha para volar a 900 km/h no puede sostener el avión a velocidad de aterrizaje. Así que cambia de forma: los slats se deslizan hacia adelante desde el borde de ataque, los flaps hacia atrás y hacia abajo desde el borde de salida, y el ala se vuelve más grande y más curva. Los huecos que abren dejan pasar el aire, lo que mantiene el flujo pegado al ala.',
    stats: [
      ['Sustentación extra', 'hasta ≈ 80 %'],
      ['Aterrizar sin ellos', '≈ 100 km/h más rápido'],
      ['Ángulo de flaps para aterrizar', '≈ 30 a 35°'],
    ],
    poweredBy: 'Motores hidráulicos, o eléctricos en aviones más nuevos. De cualquier forma, la energía viene de los motores.',
  },
  {
    id: 'spoilers',
    name: 'Spoilers',
    what:
      'Paneles sobre el ala que se levantan en el momento en que las ruedas tocan. Rompen el flujo de aire para que el ala deje de sustentar. Eso pone el peso sobre las ruedas, donde los frenos pueden usarlo, y añade resistencia. En vuelo, algunos también ayudan al avión a girar y a frenar.',
    stats: [
      ['Sustentación perdida', 'casi toda, en un segundo'],
      ['Ángulo', 'hasta ≈ 50°'],
      ['Paneles', '10 en cada ala, aquí'],
    ],
    poweredBy: 'Gatos hidráulicos.',
  },
  {
    id: 'reverser',
    name: 'Inversores de empuje',
    what:
      'La mitad trasera de cada carcasa del motor se desliza hacia atrás. Las puertas interiores se cierran sobre el conducto de derivación y el aire del ventilador escapa de lado por álabes inclinados, lanzado hacia adelante. El chorro caliente del núcleo sigue empujando hacia atrás, pero la gran corriente del ventilador ahora empuja contra el movimiento.',
    stats: [
      ['Parte del frenado', '≈ 10 a 20 % en pista seca, más en pista mojada'],
      ['Se usa por encima de', '≈ 110 km/h'],
      ['Aire que se desvía', 'solo la corriente de derivación'],
    ],
    poweredBy: 'Actuadores hidráulicos o eléctricos los abren. El empuje en sí es del propio motor.',
  },
  {
    id: 'hydraulic',
    name: 'Hidráulica',
    what:
      'El músculo del avión. Cada motor gira una bomba por la caja de engranajes de su lado, y las bombas mantienen el aceite bajo una presión enorme en tres circuitos separados. Esa presión mueve el tren de aterrizaje, los flaps, los spoilers, los frenos y los controles de vuelo. Tres circuitos significan que perder uno, o dos, deja el avión volando.',
    stats: [
      ['Presión', '≈ 200 bar (3000 psi)'],
      ['Circuitos separados', '3'],
      ['Mueve', 'tren, flaps, spoilers, frenos, controles'],
    ],
    poweredBy: 'Bombas impulsadas por los motores, con bombas eléctricas y una turbina impulsada por el viento como respaldo.',
  },
  {
    id: 'electric',
    name: 'Electricidad',
    what:
      'Cada motor también gira un generador. Entre ellos alimentan todo, desde las computadoras de vuelo y las pantallas de la cabina hasta los hornos de la cocina y las luces de lectura. En tierra, y como respaldo en el aire, una pequeña turbina extra en la cola (la APU) puede hacer el mismo trabajo.',
    stats: [
      ['Cada generador', '≈ 90 kVA, suficiente para una calle de casas'],
      ['Suministro', '115 voltios a 400 Hz'],
      ['Respaldos', 'la APU, baterías, una turbina impulsada por el viento'],
    ],
    poweredBy: 'Generadores en las cajas de engranajes de los motores.',
  },
  {
    id: 'cockpit',
    name: 'Cabina de vuelo',
    what:
      'Desde aquí, los motores son cuatro palancas de empuje y una columna de números. Una palanca no abre directamente una llave de combustible: le pide a la computadora de ese motor un empuje, y la computadora calcula el combustible. Los pilotos vigilan la velocidad del ventilador (N1), la temperatura de escape (EGT), la velocidad del núcleo (N2) y el flujo de combustible.',
    stats: [
      ['Palancas de empuje', 'una por cada motor'],
      ['Lectura principal de empuje', 'N1, la velocidad del ventilador'],
      ['Límite más vigilado', 'EGT, la temperatura de escape'],
    ],
    poweredBy: 'Electricidad de los generadores de los motores.',
  },
  {
    id: 'an225cargo',
    name: 'Bodega de carga del An-225',
    what:
      'La bodega del avión más grande del mundo: 43 metros de largo, 6.4 de ancho y 4.4 de alto, con 1300 metros cúbicos. Entraban locomotoras, generadores gigantes y turbinas enteras. Se cargaba por delante: toda la nariz, el visor, se levantaba hacia arriba y la carga entraba por una rampa. También se cargaba por detrás: el cono de cola se abría hacia arriba con su propia rampa. Dentro, una grúa cenital recorría la bodega sobre rieles para mover la carga. Podía llevar 250 toneladas dentro, y hasta 200 más sobre el lomo, como el transbordador espacial Buran.',
    stats: [
      ['Bodega', '43 m × 6.4 m × 4.4 m'],
      ['Volumen', '1300 m³'],
      ['Carga útil dentro', '250 toneladas'],
      ['Carga sobre el lomo', 'hasta 200 toneladas'],
    ],
    poweredBy: 'Seis motores D-18T: sin ellos no hay 640 toneladas en el aire.',
  },
  {
    id: 'buran',
    name: 'Pilones del Buran',
    what:
      'El An-225 nació para llevar el transbordador espacial Buran sobre el lomo, como un avión que lleva otro avión encima. El Buran se atornillaba a dos pilones sobre el fuselaje, detrás del ala, y volaba ahí fuera, sin carenado, a 850 km/h. Con el Buran encima el avión pesaba más de 500 toneladas y necesitaba la doble deriva para mantenerse recto entre las turbulencias del transbordador. Solo se hizo un vuelo con el Buran encima, en 1989.',
    stats: [
      ['Carga sobre el lomo', 'hasta 200 toneladas'],
      ['Buran', '36 m de largo · 105 toneladas'],
      ['Vuelo con el Buran encima', '1989'],
      ['Deriva', 'doble, para la estela del Buran'],
    ],
    poweredBy: 'Seis motores D-18T: el Buran encima añadía peso y resistencia, y había que compensarlo con empuje.',
  },
];

export const AIRCRAFT_PART_BY_ID = Object.fromEntries(AIRCRAFT_PARTS.map((p) => [p.id, p]));

// Camera homes (world space) for the Aircraft mode's views.
export const AIRCRAFT_VIEWS = {
  overview: { pos: [-56, 13, 40], target: [-1, 2.5, -12], fov: 36 },
  wing: { pos: [-20, 3.2, 31], target: [3, 0.8, -8], fov: 38 },
  cabin: { pos: [-30, 10.5, 5], target: [-13.5, 3.2, -12.5], fov: 36 },
  cockpit: { pos: [-0.4, 1.2, 8.4], target: [0.5, -0.5, 0], fov: 40 },
  // all four engines in one frame, from the front and the near side
  engines: { pos: [-20, 4, 8], target: [-0.5, 0.5, -13.5], fov: 48 },
};

// The same five views, reframed for the An-225: 84 m long, 88.4 m of span, 18.1 m tall.
// `cabin` looks at the nose visor and the cargo hold instead of the passenger cabin.
// `cockpit` is an exterior view of the windshield/crown now (v16): the
// procedural flight deck was removed from the model Mriya, so no camera
// sits inside the nose any more.
// v8: longer lenses, camera further back and higher — v7's wide lens from close
// up stretched the fuselage into a tube and let the near wing loom over it.
export const AN225_VIEWS = {
  overview: { pos: [-96, 12, 72], target: [0, 5, -13.5], fov: 30 },
  wing: { pos: [-38, 12, 64], target: [0, 5.5, -12], fov: 36 },
  cabin: { pos: [-72, 9, 12], target: [-37, 5, -13], fov: 32 },
  cockpit: { pos: [-52, 9, 4], target: [-39.5, 5.5, -13.5], fov: 42 },
  // all six engines in one frame, from the front and above: the fan faces
  // point at the camera, so all six nacelles read as separate engines
  // (v12: the old camera was low and side-on — the far three hid behind
  // the fuselage and read as flat white blobs, and a close zoom put the
  // camera inside the nose's dark hold opening. Verified in Node: with
  // this camera all six engine centres raycast clear of the fuselage.)
  engines: { pos: [-60, 36, 30], target: [-12, 2, -13], fov: 40 },
};

// Markers on the whole-aircraft view. `at` is in aircraft coordinates.
export const HOTSPOTS = [
  { id: 'engine', label: 'Motor', at: [-2.6, 0.2, 1.7], go: 'explore' },
  { id: 'wing', label: 'Ala y ruedas', at: [9.5, 3.7, 6.5], view: 'wing' },
  { id: 'cabin', label: 'Cabina', at: [-13.5, 7.0, -12.4], view: 'cabin' },
  { id: 'cockpit', label: 'Cabina de vuelo', at: [-24.4, 5.7, -12.6], view: 'cockpit' },
];

// The same markers, on the An-225 (`at` in An-225 coordinates).
// The cargo and cockpit anchors sit well apart (12 m) so their pills never cover each other.
export const AN225_HOTSPOTS = [
  { id: 'engine', label: 'Motor', at: [-18.3, 3.2, -4], go: 'explore' }, // v15: was y=0.5 (authored for the v13 hero at y=0) — the fan axis is at 3.21
  { id: 'wing', label: 'Ala alta y tren', at: [3, 5.6, 11.5], view: 'wing' },
  { id: 'cabin', label: 'Bodega de carga', at: [-30, 5.5, -9.5], view: 'cabin' },
  { id: 'cockpit', label: 'Cabina de vuelo', at: [-36, 7.2, -12], view: 'cockpit' },
  { id: 'buran', label: 'Pilones del Buran', at: [14, 8.8, -13.5], view: 'overview' },
];
