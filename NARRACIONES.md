# Narraciones — Noryx Studio

Voz: **femenina, en español (es-MX), voz Aria (`avocado_v2:MAI_01`)**.

**Decisión de idioma:** la narración está en español porque Orla habla español (es-MX); así entiende cada guion aunque el texto original de la página sigue en inglés. El texto en pantalla no se tradujo: se conserva tal cual el original.

Los audios están en `public/narration/` y se generan con `python3 generate-narration.py` a partir de `narration-scripts.json` (mismo TTS, misma voz).

**Total: 32 audios, 634 segundos (10.6 minutos).**

**Sincronía voz–imagen en las películas (v4):** los audios de película no duran exactamente lo mismo que la película (El motor: 28.64 s de voz / 30 s de imagen; El avión: 30.24 s / 32 s), así que el ritmo de la voz se ajusta solo: `ritmo = velocidad de la película × (duración del audio / duración de la película)` — 0.955× a 1× en El motor y 0.945× en El avión — con `preservesPitch` para que la voz no se distorsione. Además, en cada fotograma se comprueba la deriva y, si la voz se desvía más de 0.15 s de donde debería ir, se recoloca. Pausa, reanudación, salto y cambio de velocidad van en paralelo a la imagen. Para comprobarlo en el navegador: `window.__noryx.filmSync()` en la consola mientras suena una película (la deriva debe rondar 0 s).

| Guion | Audio | Duración | Dónde suena |
|---|---|---|---|
| Portada — Cómo funciona un motor a reacción | `public/narration/story-00-hero.mp3` | 8.4 s | Botón 🔊 Escuchar de la portada |
| Paso 01 — El motor | `public/narration/story-01.mp3` | 12.4 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 02 — Cortarlo en dos | `public/narration/story-02.mp3` | 11.3 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 03 — Dos ejes | `public/narration/story-03.mp3` | 12.6 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 04 — Aspirar | `public/narration/story-04.mp3` | 15.4 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 05 — Comprimir | `public/narration/story-05.mp3` | 12.0 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 06 — Explotar | `public/narration/story-06.mp3` | 11.9 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 07 — Expulsar | `public/narration/story-07.mp3` | 19.1 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 08 — Todo a la vez | `public/narration/story-08.mp3` | 16.0 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 09 — Más que empuje | `public/narration/story-09.mp3` | 15.4 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 10 — El aire que respiras | `public/narration/story-10.mp3` | 19.8 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 11 — Ruedas abajo | `public/narration/story-11.mp3` | 15.6 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 12 — Un ala diferente | `public/narration/story-12.mp3` | 22.1 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 13 — Aterrizaje | `public/narration/story-13.mp3` | 14.3 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 14 — Frenar | `public/narration/story-14.mp3` | 20.3 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Paso 15 — A paso de peatón | `public/narration/story-15.mp3` | 13.0 s | Botón 🔊 Escuchar de ese paso de la historia (y automático al llegar al paso, si la narración está activada) |
| Cierre — Ahora toma los controles | `public/narration/story-outro.mp3` | 12.5 s | Botón 🔊 Escuchar del cierre |
| Cómo se hizo | `public/narration/story-making.mp3` | 21.2 s | Botón 🔊 Escuchar de «Cómo se hizo» |
| Película 1 — El motor (30 s) | `public/narration/film-engine.mp3` | 28.6 s | Automática al darle a Reproducir en la película (y botón 🔊 Narrar película) |
| Película 2 — El avión (32 s) | `public/narration/film-aircraft.mp3` | 30.2 s | Automática al darle a Reproducir en la película (y botón 🔊 Narrar película) |
| Parte — Toma de aire | `public/narration/part-inlet.mp3` | 22.8 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Ventilador | `public/narration/part-fan.mp3` | 26.8 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Conducto de derivación | `public/narration/part-bypass.mp3` | 27.6 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Compresor de baja presión | `public/narration/part-lpc.mp3` | 21.2 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Compresor de alta presión | `public/narration/part-hpc.mp3` | 28.2 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Cámara de combustión | `public/narration/part-combustor.mp3` | 27.8 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Turbina de alta presión | `public/narration/part-hpt.mp3` | 29.6 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Turbina de baja presión | `public/narration/part-lpt.mp3` | 21.7 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Tobera de escape | `public/narration/part-nozzle.mp3` | 22.3 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Eje de baja presión | `public/narration/part-lp-shaft.mp3` | 18.8 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Parte — Eje de alta presión | `public/narration/part-hp-shaft.mp3` | 25.2 s | Botón 🔊 Escuchar de la tarjeta de la pieza (al hacer clic en la pieza) |
| Antonov An-225 — el avión más grande del mundo | `public/narration/an225.mp3` | 29.6 s | Botón 🔊 Escuchar de la ficha del An-225 (modo Avión) |
| Antonov An-225 — los pilones del Buran | `public/narration/an225buran.mp3` | 29.1 s | Botón 🔊 Escuchar: el Buran, junto a la ficha de los pilones (modo Avión, v8) |

## Transcripción en español (lo que dice cada audio)

### Portada — Cómo funciona un motor a reacción — `story-00-hero.mp3` (8.4 s)

> Cómo funciona un motor a reacción. Aspirar, comprimir, explotar, expulsar. Desliza para desarmarlo.

Texto original en inglés (en pantalla / en el código): How a jet engine works. Suck, squeeze, bang, blow. Scroll to take one apart.

### Paso 01 — El motor — `story-01.mp3` (12.4 s)

> Un ventilador gigante, impulsado por un motor a reacción en su núcleo. Este es un turbofán. Casi todos los aviones de pasajeros que vuelan hoy cuelgan dos o cuatro de ellos bajo sus alas.

Texto original en inglés (en pantalla / en el código): A giant fan, driven by a jet engine at its core. This is a turbofan. Almost every airliner flying today hangs two or four of them under its wings.

### Paso 02 — Cortarlo en dos — `story-02.mp3` (11.3 s)

> Aire por delante, fuego en el medio, empuje por detrás. Córtalo por la mitad y el diseño es sencillo. Todo está ordenado en una sola línea, en el orden en que el aire lo encuentra.

Texto original en inglés (en pantalla / en el código): Air in at the front, fire in the middle, thrust out of the back. Slice it down the middle and the layout is simple. Everything is arranged along one line, in the order the air meets it.

### Paso 03 — Dos ejes — `story-03.mp3` (12.6 s)

> Un eje gira dentro del otro. El eje interior une el ventilador con la turbina del fondo. El exterior une el compresor principal con su propia turbina y gira unas cuatro veces más rápido.

Texto original en inglés (en pantalla / en el código): One shaft spins inside the other. The inner shaft joins the fan to the turbine at the very back. The outer one joins the main compressor to its own turbine and turns about four times faster.

### Paso 04 — Aspirar — `story-04.mp3` (15.4 s)

> Aspirar. El ventilador aspira una enorme masa de aire. Más de una tonelada por segundo en el despegue. La mayor parte nunca entra al núcleo: va por fuera, por el conducto de derivación, y produce la mayor parte del empuje.

Texto original en inglés (en pantalla / en el código): The fan pulls in a huge mass of air. Over a tonne every second at take-off. Most of it never enters the core. It goes around, through the bypass duct, and makes most of the thrust.

### Paso 05 — Comprimir — `story-05.mp3` (12.0 s)

> Comprimir. Anillo tras anillo de álabes compactan el aire hasta 40 veces. Al comprimirlo se calienta hasta unos 600 grados centígrados, antes de añadir combustible.

Texto original en inglés (en pantalla / en el código): Ring after ring of blades packs the air 40 times tighter. Squeezing heats it to around 600 °C before any fuel has been added.

### Paso 06 — Explotar — `story-06.mp3` (11.9 s)

> Explotar. El combustible arde sin parar. El gas sale a más de 1500 grados. Eso es más caliente que el punto de fusión de los álabes de turbina que está a punto de golpear.

Texto original en inglés (en pantalla / en el código): Fuel burns without stopping. The gas leaves at more than 1,500 °C. That is hotter than the melting point of the turbine blades it is about to hit.

### Paso 07 — Expulsar — `story-07.mp3` (19.1 s)

> Expulsar. El gas caliente hace girar las turbinas y luego sale disparado por detrás. Los álabes sobreviven con aire de refrigeración y recubrimientos resistentes al calor. Las turbinas impulsan el compresor y el ventilador, así el motor se mantiene funcionando solo.

Texto original en inglés (en pantalla / en el código): Hot gas spins the turbines, then blasts out of the back. The blades survive with cooling air and heat-resistant coatings. The turbines drive the compressor and the fan, so the engine keeps itself running.

### Paso 08 — Todo a la vez — `story-08.mp3` (16.0 s)

> Todo a la vez. Aspirar, comprimir, explotar, expulsar: todo ocurre al mismo tiempo. Desarma el motor y cada pieza tiene un trabajo en esa cadena. El empuje hacia atrás sobre el aire es un empuje hacia adelante sobre el avión.

Texto original en inglés (en pantalla / en el código): Suck, squeeze, bang, blow: all happening at the same time. Pull the engine apart and every piece has one job in that chain. The push backwards on the air is a push forwards on the aircraft.

### Paso 09 — Más que empuje — `story-09.mp3` (15.4 s)

> Más que empuje. Cuatro motores alimentan todo lo demás a bordo. Cada uno también gira un generador y una bomba hidráulica, y cede parte de su aire comprimido. Las luces, los controles, las ruedas y el aire de la cabina funcionan con eso.

Texto original en inglés (en pantalla / en el código): Four engines power everything else on board. Each one also turns a generator and a hydraulic pump, and gives up some of its compressed air. Lights, controls, wheels and the air in the cabin all run on that.

### Paso 10 — El aire que respiras — `story-10.mp3` (19.8 s)

> El aire que respiras. El aire de la cabina viene de los compresores. Afuera hace unos 55 grados bajo cero y es demasiado fino para respirar. El aire que sale de los motores se enfría en la panza, se canaliza por el techo y sale por detrás justo al ritmo que mantiene la presión.

Texto original en inglés (en pantalla / en el código): Cabin air comes from the compressors. Outside it is about −55 °C and too thin to breathe. Air bled from the engines is cooled in the belly, piped in along the ceiling, and let out at the back at just the rate that holds the pressure.

### Paso 11 — Ruedas abajo — `story-11.mp3` (15.6 s)

> Ruedas abajo. La presión hidráulica despliega diez ruedas contra el viento. Las bombas de los motores mantienen el aceite a unas 200 veces la presión atmosférica. Abre las puertas, baja las patas y las bloquea, en unos quince segundos.

Texto original en inglés (en pantalla / en el código): Hydraulic pressure swings ten wheels into the wind. Pumps on the engines keep oil at about 200 times atmospheric pressure. It opens the doors, swings the legs down and locks them, in about fifteen seconds.

### Paso 12 — Un ala diferente — `story-12.mp3` (22.1 s)

> Un ala diferente. Los slats y los flaps remodelan el ala para volar despacio. Un ala hecha para 900 kilómetros por hora no puede sostener el avión a velocidad de aterrizaje. Los slats se deslizan hacia adelante, los flaps hacia atrás y hacia abajo, y el ala se vuelve más grande y más curva.

Texto original en inglés (en pantalla / en el código): Slats and flaps reshape the wing to fly slowly. A wing made for 900 km/h cannot hold the aircraft up at landing speed. Slats slide forward, flaps slide back and down, and the wing becomes bigger and more curved.

### Paso 13 — Aterrizaje — `story-13.mp3` (14.3 s)

> Aterrizaje. Unos 260 kilómetros por hora, sobre ocho neumáticos. Los motores están en ralentí. Las ruedas principales tocan primero, giran desde cero en una nube de humo, y luego se baja la nariz.

Texto original en inglés (en pantalla / en el código): About 260 km/h, on eight tyres. The engines are at idle. The main wheels touch first, spin up from nothing in a puff of smoke, and the nose is lowered after them.

### Paso 14 — Frenar — `story-14.mp3` (20.3 s)

> Frenar. Los spoilers eliminan la sustentación y los inversores lanzan el aire hacia adelante. Los paneles se levantan en el ala para que el peso caiga sobre las ruedas y los frenos muerdan. Las carcasas de los motores se deslizan hacia atrás y el aire del ventilador se gira para empujar contra el movimiento.

Texto original en inglés (en pantalla / en el código): Spoilers kill the lift, reversers throw the air forwards. Panels flip up on the wing so the weight sits on the wheels and the brakes can bite. The engines' cowls slide back and the fan air is turned to push against the motion.

### Paso 15 — A paso de peatón — `story-15.mp3` (13.0 s)

> A paso de peatón. Medio minuto de volar a rodar por la pista. Cada paso funcionó con energía tomada de los motores: aire, presión de aceite, electricidad y, al final, su empuje invertido.

Texto original en inglés (en pantalla / en el código): Half a minute from flying to taxiing. Every step of it ran on power taken from the engines: air, oil pressure, electricity and, at the end, their thrust turned around.

### Cierre — Ahora toma los controles — `story-outro.mp3` (12.5 s)

> Ahora toma los controles. Mueve el acelerador, haz clic en cualquier pieza para leer sobre ella, viaja con una parcela de aire por el núcleo, vuelve a armar el motor o prepara el avión para aterrizar.

Texto original en inglés (en pantalla / en el código): Now take the controls. Move the throttle, click any part to read about it, ride a parcel of air through the core, put the engine back together, or set the aircraft up to land.

### Cómo se hizo — `story-making.mp3` (21.2 s)

> Cómo se hizo. Todo empezó como una recreación de una demostración de treinta segundos y creció hasta ser un curso corto sobre cómo funciona un avión. Todo está dibujado en vivo en tu navegador: no hay video en esta página. El motor, el avión, la cabina y la pista se construyen con código al cargar la página.

Texto original en inglés (en pantalla / en el código): It began as a recreation of a thirty-second demo and grew into a short course on how an airliner works. Everything above is drawn live in your browser: there is no video on this page.

### Película 1 — El motor (30 s) — `film-engine.mp3` (28.6 s)

> Un turbofán: un ventilador impulsado por un motor a reacción. Aire por delante, fuego en medio, empuje por detrás. Dos ejes, uno dentro del otro. Aspirar: el ventilador aspira aire. Comprimir: el aire se comprime cuarenta veces. Explotar: el combustible arde sin parar. Expulsar: el gas gira las turbinas y sale. Aspirar, comprimir, explotar, expulsar: todo a la vez, sin parar.

Texto original en inglés (en pantalla / en el código): Captions from src/config.js (8): a turbofan, slice it open, two shafts, suck, squeeze, bang, blow, all at once.

### Película 2 — El avión (32 s) — `film-aircraft.mp3` (30.2 s)

> Cuatro motores hacen más que empujar: alimentan todo a bordo. El aire que respiras sale de sus compresores y llega a la cabina. Sus bombas impulsan la hidráulica: ruedas abajo. Slats y flaps remodelan el ala para volar despacio y aterrizar. Aterrizaje, a unos 260 kilómetros por hora. Spoilers e inversores frenan el avión. De 260 kilómetros por hora a paso de peatón en medio minuto.

Texto original en inglés (en pantalla / en el código): Captions from src/aircraftFilm.js AIRCRAFT_CAPTIONS (7): four engines power everything, cabin air, hydraulics / wheels down, slats and flaps, touchdown, spoilers / reversers, from 260 km/h to walking pace.

### Parte — Toma de aire — `part-inlet.mp3` (22.8 s)

> Toma de aire. Guía el aire suavemente hacia el motor. El anillo liso del frente. Estabiliza el aire que entra para que el ventilador reciba un flujo uniforme, sin importar el ángulo del viento. Su revestimiento perforado absorbe el ruido del ventilador. Hecho de aluminio y compuesto de fibra de carbono, con un revestimiento de panal que absorbe el sonido.

Texto original en inglés (en pantalla / en el código): Inlet cowl — guides air smoothly into the engine. The smooth ring at the very front… Made of aluminium and carbon-fibre composite, with a honeycomb sound-absorbing lining.

### Parte — Ventilador — `part-fan.mp3` (26.8 s)

> Ventilador. Aspira el aire y produce la mayor parte del empuje. Un anillo de álabes grandes y retorcidos. Funciona como una hélice dentro de un tubo, empujando una enorme masa de aire hacia atrás. Alrededor de nueve décimas de ese aire nunca entran al núcleo: salen directamente por detrás como empuje. Hecho de titanio, o de compuesto de fibra de carbono con bordes de ataque de titanio.

Texto original en inglés (en pantalla / en el código): Fan — pulls in the air and makes most of the thrust. One ring of big, twisted blades… Made of titanium, or carbon-fibre composite with titanium leading edges.

### Parte — Conducto de derivación — `part-bypass.mp3` (27.6 s)

> Conducto de derivación. Deja que la mayor parte del aire rodee el núcleo. El canal ancho alrededor del núcleo. El aire del ventilador lo atraviesa y sale por detrás, frío y bastante despacio. En un motor moderno, esta corriente produce la mayor parte del empuje y envuelve el chorro caliente del núcleo en aire más silencioso. Hecho de paneles compuestos y de aluminio.

Texto original en inglés (en pantalla / en el código): Bypass duct — lets most of the air go around the core. The wide channel around the core… Made of composite and aluminium panels.

### Parte — Compresor de baja presión — `part-lpc.mp3` (21.2 s)

> Compresor de baja presión. Da al aire del núcleo su primera compresión suave. La primera compresión. Unos pocos anillos de álabes pequeños, en el mismo eje que el ventilador, empiezan a comprimir el aire que entra al núcleo antes de llegar al compresor principal. Hecho de álabes y discos de aleación de titanio.

Texto original en inglés (en pantalla / en el código): LP compressor — gives the core air its first, gentle squeeze. The first squeeze… Made of titanium alloy blades and discs.

### Parte — Compresor de alta presión — `part-hpc.mp3` (28.2 s)

> Compresor de alta presión. Comprime el aire unas 40 veces. La compresión principal. Cada anillo de álabes giratorios lanza el aire a un anillo de álabes fijos, que lo frenan y elevan su presión. Anillo tras anillo, el aire termina compactado unas 40 veces más que afuera, y caliente por la compresión. Hecho de titanio en la parte delantera más fría y aleaciones de níquel en la parte trasera caliente.

Texto original en inglés (en pantalla / en el código): HP compressor — squeezes the air about 40 times. The main squeeze… Made of titanium at the cooler front, nickel alloys at the hot rear.

### Parte — Cámara de combustión — `part-combustor.mp3` (27.8 s)

> Cámara de combustión. Quema el combustible. Una cámara en forma de anillo donde el combustible se rocía en el aire comprimido y arde sin parar, como un soplete que nunca se apaga. Solo parte del aire arde. El resto corre por las paredes para evitar que se derritan y luego se mezcla para enfriar el gas para la turbina. Hecha de superaleaciones de níquel y cobalto con recubrimiento cerámico y miles de agujeros de refrigeración.

Texto original en inglés (en pantalla / en el código): Combustor — burns the fuel. A ring-shaped chamber where fuel is sprayed into the compressed air and burns without stopping… Made of nickel and cobalt superalloys with a ceramic heat-shield coating.

### Parte — Turbina de alta presión — `part-hpt.mp3` (29.6 s)

> Turbina de alta presión. La mueve el gas más caliente e impulsa el compresor de alta presión. La primera turbina que golpea el gas caliente. El gas la hace girar y ella impulsa el compresor de alta presión por el eje exterior. El gas aquí es más caliente que el punto de fusión de los álabes. Sobreviven porque el aire de refrigeración fluye por canales dentro de cada álabe. Hecha de superaleación de níquel monocristalina con recubrimiento cerámico.

Texto original en inglés (en pantalla / en el código): HP turbine — is spun by the hottest gas and drives the HP compressor. The first turbine the hot gas hits… Made of single-crystal nickel superalloy with a ceramic thermal coating.

### Parte — Turbina de baja presión — `part-lpt.mp3` (21.7 s)

> Turbina de baja presión. Hace girar el gran ventilador delantero. Varias etapas de turbina más grandes y lentas. Toman la mayor parte de la energía que queda en el gas y la envían hacia adelante por el eje interior para girar el ventilador. Aquí es donde el ventilador obtiene su potencia. Hecha de aleaciones de níquel.

Texto original en inglés (en pantalla / en el código): LP turbine — spins the big fan at the front. Several larger, slower turbine stages… Made of nickel alloys.

### Parte — Tobera de escape — `part-nozzle.mp3` (22.3 s)

> Tobera de escape. Acelera el gas caliente hasta convertirlo en un chorro. La salida estrecha del núcleo. Acelera el gas caliente hasta convertirlo en un chorro. En un motor de ventilador grande, este chorro caliente es la parte menor del empuje, alrededor de una quinta parte. Hecha de aleación de níquel resistente al calor o titanio.

Texto original en inglés (en pantalla / en el código): Exhaust nozzle — speeds the hot gas up into a jet. The narrowing outlet of the core… Made of heat-resistant nickel alloy or titanium.

### Parte — Eje de baja presión — `part-lp-shaft.mp3` (18.8 s)

> Eje de baja presión. Une la turbina trasera con el ventilador delantero. El eje interior largo. Recorre toda la longitud del núcleo, uniendo la turbina de baja presión trasera con el ventilador y el compresor de baja presión delanteros. Hecho de acero de alta resistencia.

Texto original en inglés (en pantalla / en el código): LP shaft — links the turbine at the back to the fan at the front. The long inner shaft… Made of high-strength steel.

### Parte — Eje de alta presión — `part-hp-shaft.mp3` (25.2 s)

> Eje de alta presión. Une la turbina de alta presión con el compresor de alta presión. El eje exterior corto y hueco. Une la turbina de alta presión con el compresor de alta presión y gira unas cuatro veces más rápido que el eje interior que pasa por dentro. Los dos giran de forma independiente, cada uno a su mejor velocidad. Hecho de acero y aleación de níquel.

Texto original en inglés (en pantalla / en el código): HP shaft — links the HP turbine to the HP compressor. The short, hollow outer shaft… Made of steel and nickel alloy.

### Antonov An-225 — el avión más grande del mundo — `an225.mp3` (29.6 s)

> Antonov An-225 Mriya: el avión más grande del mundo. Ucraniano, con seis motores, ochenta y cuatro metros de largo y casi noventa de envergadura. Su bodega de cuarenta y tres metros tragaba locomotoras y generadores, y llevó un transbordador espacial sobre el lomo. Solo se construyó uno, en mil novecientos ochenta y ocho, y fue destruido en dos mil veintidós en su base de Hostomel. Un gigante único, que ya no vuela.

### Antonov An-225 — los pilones del Buran — `an225buran.mp3` (29.1 s)

> Estos dos pilones son la razón por la que nació el Antonov An-225: sobre ellos se atornillaba el transbordador espacial Buran, como un avión llevando otro avión encima. Con el Buran sobre el lomo, el gigante pesaba más de quinientas toneladas, y por eso lleva doble deriva: para mantenerse recto entre las turbulencias del transbordador. Solo voló una vez con el Buran encima, en mil novecientos ochenta y nueve.
