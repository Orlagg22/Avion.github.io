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

## Dónde está publicado

- **Repositorio:** https://github.com/orlagg22/Avion.github.io
- **Sitio en vivo:** https://orlagg22.github.io/Avion.github.io/
- **Pages → Source:** GitHub Actions (ya configurado). El archivo
  `.github/workflows/deploy.yml` compila el sitio con `npm ci` +
  `npm run build` y publica `dist` cada vez que hay un push a `main`.

No hace falta instalar nada para publicarlo: GitHub Pages lo compila solo
cada vez que subas cambios a la rama `main`.

## Actualizar el sitio con una versión nueva (v5)

El ZIP `noryx-studio.zip` trae el proyecto completo (sin `node_modules`
ni `dist`, que `.gitignore` ya excluye).

### Opción A: con GitHub Desktop o terminal (recomendado)

1. Descomprime `noryx-studio.zip` en una carpeta temporal.
2. Copia **todo el contenido** de esa carpeta dentro de tu copia local del
   repositorio `Avion.github.io`, sobrescribiendo los archivos.
   (No borres la carpeta oculta `.git` de tu copia local.)
3. Haz commit con un mensaje como
   `Noryx Studio v5: subtítulos centrados y Antonov An-225`.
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
