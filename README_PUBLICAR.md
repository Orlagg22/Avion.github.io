# Publicar Noryx Studio en GitHub Pages

Noryx Studio es una versión con nueva marca de **Turbofan Explorer** de
[claudiu1910](https://github.com/claudiu1910/turbofan-explorer). Todo el
código, los modelos 3D y la lección son los del repositorio original; solo
cambiaron la marca visible a **Noryx Studio**, se añadieron narraciones en
español con voz de mujer, un indicador de progreso y navegación
anterior/siguiente en la historia, un interruptor general de narración,
la página completa en español, animación de aire en las 4 turbinas y un
cargador inicial con el diseño de la página.
La v5 añade subtítulos centrados, el Antonov An-225 como segundo avión
(6 motores, ala alta, doble cola, puerta de carga que se abre, narración
propia), un comparador entre los dos aviones, un botón en la portada para
ir directo al An-225 y la tecla A para cambiar de avión.
El crédito al autor original está en el `README.md` y en el apartado
«Cómo se hizo» de la página.

La v6 pule el Antonov An-225 por dentro y por fuera: librea fiel del UR-82060
(textos «ANTONOV 225», «INTERNATIONAL CARGO TRANSPORTER», «МРІЯ» y matrícula
UR-82060, logo de Antonov Airlines en las derivas), líneas de paneles,
ventanillas de la cubierta superior, puertas, antenas, pitots, luces de
navegación con estroboscopio y balizas, ala alta con diedro/anhedral, slats,
flaps y spoilers, pilones con carenado, cabina de vuelo completa (panel
aguamarina con relojes, seis palancas, dos volantes, asientos rojos, panel
superior y estación del ingeniero de vuelo) visible a través del parabrisas y
desde la vista de cabina, bodega con cuadernas, rieles azules, grúa cenital,
generador amarrado y rampa que sale al abrirse el visor, tren de 32 ruedas con
pistones cromados y luces de taxi, y una lista de «Detalles» en la ficha que
lleva a cada vista. Se corrigieron los hotspots solapados de bodega y cabina y
el encuadre inicial del An-225.

La v8 corrige las proporciones del An-225 con números reales (fuselaje de 7.0 m de diámetro, no 6.4; ala con perfil aerodinámico real de 2.0 m de espesor en raíz, no una losa de 0.9 m; nacelas D-18T a escala real; cámara general con lente más larga y más lejos) y lo lleva al siguiente nivel de detalle: pilones dorsales del Buran con su ficha y narración propia, puerta de carga trasera con rampa, slats/flaps/spoilers animados, grúa cenital que se mueve por la bodega, más carga (contenedor, transformador, palets con red), cubierta superior de descanso de la tripulación, arranque de motores uno por uno con humo y vibración, y un recorrido guiado de 8 paradas por el avión. Todo verificado en Node (43 comprobaciones de geometría y movimiento).

La v9 es el salto al realismo: el An-225 ya no parece un modelo de juguete. Por fuera, pintura blanca con clearcoat y reflejo del cielo, piel de fuselaje y de ala con tono distinto por panel, líneas de paneles, remaches, rótulos «NO STEP» y «JET A-1», suciedad leve y hollín de escape detrás de los motores y del APU; ventanillas con marco y cristal que refleja, limpiaparabrisas, cúpula GPS, luces de punta del estabilizador y una plataforma de hormigón con manchas de aceite, marcas de neumáticos y línea de taxi bajo el avión. Por dentro, moqueta en cabina y cubierta de descanso, asientos con relieve, paneles de interruptores en las consolas y suelo de bodega de chapa estriada. En luces y sombras, sombras suaves (PCFSoft) y mapa de sombras 4K en la vista general del An-225, con un interruptor nuevo «Realista» en Controles del motor (activado por defecto; al quitarlo, las sombras vuelven a ser las de antes). En movimiento, el fuselaje vibra al arrancar y a plena potencia, el tren se comprime unos centímetros al cargar, los flaps tardan ~7 s como los de verdad, el humo de arranque es más denso y se disipa, y con la reversa se ve el chorro hacia adelante. Las estelas de aire de los 6 motores son más densas. Todo verificado en Node (62 comprobaciones en `verify-an225-v9.mjs`).

La v10 replica el An-225 con medidas exactas tomadas de un modelo 3D real usado solo como referencia (FlightGear, GPL v2, fuera del proyecto): perfil de nariz y cono de cola, estabilizador de 30 m, derivas, tren de 32 ruedas de 1.31 m, pilones del Buran y puerta trasera en su sitio. Sigue siendo 100 % código procedural, sin archivos de modelo.

La v11 arregla lo que se veía en las dos capturas de Orla: los dos motores de la derecha parecían apagados porque el plano de recorte de la lección borraba sus estelas de aire en modo Avión (ahora las 6 estelas no se recortan nunca); las 6 nacelas miden lo mismo (Ø 3.06 m, el motor héroe se encoge a ese tamaño solo con el An-225 y lleva sus franjas azul/amarilla); la nariz ya no es un manchón negro (la puerta trasera muestreaba por error la pared interior oscura de la textura, el parabrisas es cristal claro con reflejo, el panel de instrumentos brilla, los marcos del parabrisas y de las puertas del tren son grises y hay luz de relleno para la panza y la parte de abajo); el ala tiene las líneas de paneles más suaves, más reflejo del cielo y spoilers grises con junta en vez de rectángulos negros; y las etiquetas del An-225 se apilan en carriles laterales sin solaparse entre sí ni con las pastillas, también en el móvil. Todo verificado en Node (60 comprobaciones en `verify-an225-v11.mjs`; v9 y v10 siguen en verde, 62 y 26).

La v12 arregla el disco oscuro gigante de la vista «Las 6 turbinas» (el tubo recto de la bodega asomaba por el visor cónico de la nariz) y optimiza la carga (el An-225 se construye en segundo plano, de 961 a 259 mallas al arrancar).

La v13 integra el modelo 3D real del An-225 (FlightGear, GPL v2) en vez de esculpirlo: fuselaje, ala, doble deriva, tren de 32 ruedas y las 6 nacelas son el modelo, con su librea de Leipzig correcta; la bodega, la cabina, la grúa y los pilones del Buran siguen siendo código procedural.

La v14 arregla los 9 errores que Orla encontró en las capturas de la v13: texto espejado (parches blancos + calcomanías UR-82060 / ANTONOV 225 / МРІЯ + bandera), el visor abierto ya no es una caja negra, la rampa trasera se guarda dentro del cono de cola, ala y deriva más pulidas, estelas más finas, suelo siempre visible con el An-225 y etiquetas clavadas a la pantalla.

La v15 arregla lo de las dos capturas de Orla: una turbina distinta y más abajo, y el aire pasando por debajo de los motores. El motor distinto era el motor héroe de la lección del cuatrimotor, que en vivo seguía descolgado 3.21 m por debajo del eje del ventilador con su librea roja (el aparcado de la v14 solo se aplicaba cuando el modelo cargaba antes de construir el avión). En la v15 el héroe se oculta mientras está el modelo y la sexta turbina es la nacela del propio modelo, construida igual que las otras cinco, con su chevron azul/amarillo original de vuelta en las seis (la v14 lo había quitado al ponerlas blancas). El aire ahora va por el eje de cada motor: las 6 estelas nacen en la toma delantera (eje del ventilador: 3.21 m las interiores, 2.85 m las centrales, 2.57 m las exteriores — así es el ala real, con anhedral, no un error) y el halo ambiental se ciñe a la nacela en vez de flotar despegado debajo. Los 6 ventiladores giran igual, arrancan en secuencia, la reversa se ve igual en los 6 y el panel «Las 6 turbinas» muestra 6 barras N1 iguales. Todo verificado en Node (32 comprobaciones nuevas en `verify-an225-v15.mjs`; v9–v14 siguen en verde: 62, 26, 60, 41, 55 y 61).

## Dónde está publicado

- **Repositorio:** https://github.com/orlagg22/Avion.github.io
- **Sitio en vivo:** https://orlagg22.github.io/Avion.github.io/
- **Pages → Source:** GitHub Actions (ya configurado). El archivo
  `.github/workflows/deploy.yml` compila el sitio con `npm ci` +
  `npm run build` y publica `dist` cada vez que hay un push a `main`.

No hace falta instalar nada para publicarlo: GitHub Pages lo compila solo
cada vez que subas cambios a la rama `main`.

## Actualizar el sitio con una versión nueva (v15)

El ZIP `noryx-studio.zip` trae el proyecto completo (sin `node_modules`
ni `dist`, que `.gitignore` ya excluye).

### Opción A: con GitHub Desktop o terminal (recomendado)

1. Descomprime `noryx-studio.zip` en una carpeta temporal.
2. Copia **todo el contenido** de esa carpeta dentro de tu copia local del
   repositorio `Avion.github.io`, sobrescribiendo los archivos.
   (No borres la carpeta oculta `.git` de tu copia local.)
3. Haz commit con un mensaje como
   `Noryx Studio v9: An-225 super realista (materiales PBR, sombras suaves, plataforma, vibración)`.
4. Haz push a `main`.
5. En GitHub, ve a la pestaña **Actions** del repositorio y espera a que el
   flujo «Deploy to GitHub Pages» termine en verde (1–2 minutos).

### Opción B: desde la web de GitHub

1. En https://github.com/orlagg22/Avion.github.io ve a **Add file →
   Upload files**.
2. Arrastra el contenido descomprimido de `noryx-studio.zip`
   (incluida la carpeta oculta `.github`) y haz **Commit changes** en `main`.
3. Espera a que el flujo de **Actions** termine en verde.

Cada vez que hagas push a `main`, el sitio se vuelve a publicar solo.

> Si GitHub Desktop muestra conflictos al mezclar, no mezcles dos
> historias distintas: usa la copia local que ya publicaste antes
> (la que tiene el historial que ya está en `main`) y sobrescribe sus
> archivos con el ZIP, como en la Opción A.

## Comprobar que todo funciona

Abre https://orlagg22.github.io/Avion.github.io/ (recarga con
**Ctrl + Mayús + R** para no ver la versión vieja guardada en caché)
y comprueba:

- [ ] Carga con el diseño de la página desde el primer instante: se ve
      **NORYX STUDIO** con un anillo girando y «Preparando Noryx Studio…»,
      no controles sin estilo.
- [ ] La cabecera dice **NORYX STUDIO** y todos los textos están en español
      (pestañas Historia / Explorar / Jugar / Avión, botones, juegos).
- [ ] Al bajar por la historia aparece abajo el indicador «Paso X de 15» con
      los botones **← Anterior** y **Siguiente →**.
- [ ] Cada paso tiene un botón **🔊 Escuchar** y suena la narración en español.
- [ ] El botón **🔊 Narración** de arriba a la derecha apaga/enciende la
      narración automática.
- [ ] En **Ver** (botón ▶) al darle a **Reproducir** suena sola la
      narración de la película, con subtítulos abajo que cambian de
      capítulo; al pausar, la voz se pausa, y al saltar en la barra la voz
      salta con la imagen.
- [ ] Al empezar cada película sale 2 segundos la tarjeta con su título
      y **Noryx Studio**; al terminar sale **«Fin — ¿La vemos otra vez?»**
      con **Repetir** y **Ver la otra película**.
- [ ] El botón **CC Subtítulos** apaga y enciende los subtítulos; el
      botón **🔊 Narrar película** sigue sonando la película a mano.
- [ ] En la sección **Cómo se hizo** ya no aparece el párrafo de créditos.
- [ ] Al hacer clic en una pieza del motor, su tarjeta tiene **🔊 Escuchar**.
- [ ] En la vista **Avión**: el botón **Las 4 turbinas** encuadra los cuatro
      motores a la vez, y se ve aire fluyendo en las 4 turbinas.
- [ ] En la vista **Avión**: el panel «Las 4 turbinas giran juntas» muestra
      4 barras iguales y al mover el acelerador las 4 suben juntas
      (N1 X %, y «· reversa» cuando la reversa está puesta).
- [ ] En el móvil la página se ve bien y los botones caben en pantalla.

## Probarlo en tu computadora antes de subirlo

```bash
npm install
npm run build   # crea la carpeta dist/
npm run preview # sirve dist/ en http://localhost:4173
```

## Créditos

- Proyecto original: **Turbofan Explorer** por
  [claudiu1910](https://github.com/claudiu1910/turbofan-explorer).
- Concepto original: recreación de una demo de @techartist_.
- Narraciones: voz femenina en español (Aria, es-MX); textos y duraciones en
  `NARRACIONES.md`, audios en `public/narration/`.
