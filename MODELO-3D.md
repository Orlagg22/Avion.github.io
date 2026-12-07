# Modelo 3D del Antonov An-225 — Noryx Studio v13

## Modelo integrado

**«Antonov AN-225 Mrija» para FlightGear, por Herbert Wagner (HerbyW),
libreas de eagle.**

- **Archivo en el proyecto:** `public/models/an225-fg-modern.glb`
  (1.223.336 bytes ≈ 1,17 MB; 17.486 triángulos, 323 meshes, 5 materiales,
  1 textura JPEG 2048×2048 con la librea moderna: blanco, franja amarilla
  sobre azul, `UR-82060`, `ANTONOV 225`, `МРІЯ`, `INTERNATIONAL CARGO
  TRANSPORTER`, logo del globo de Antonov Airlines en las derivas).
- **Fuente:** https://github.com/HerbyW/AN-225-Mrija
- **Licencia:** GNU General Public License v2.0 (ver `COPYING` en la raíz
  del proyecto). El modelo convertido sigue bajo GPLv2.
- **Conversión:** de AC3D (`Models/AN225-48.ac`) a glTF 2.0 con el script
  `convert-ac3d-to-glb.py` guardado en
  `~/workspace/an225-3d-reference/flightgear-an225-mrija/`. La conversión
  no cambia la licencia.
- **Crédito en la página:** ficha del avión (panel «Avión» → Antonov
  An-225), en letra pequeña junto a los datos del avión.

## Modelo que NO se pudo usar

**«Antonov AN-225» por KOG_THORNS, Sketchfab, CC-BY 4.0, 99,6k
triángulos** — https://sketchfab.com/3d-models/antonov-an-225-6157ff15e5f945cb8cb9701d9f6e13be

Su API de descarga (`/v3/models/<id>/download`) responde **401
«Authentication credentials were not provided»** sin una cuenta con
sesión iniciada. No se inventaron credenciales ni se usó ninguna vía
dudosa: se pasó al modelo de FlightGear, que ya estaba en disco y
verificado. Si Orla quiere probar el de Sketchfab, ella puede
descargarlo con su cuenta y pasarnos el archivo.

## Qué se integró del modelo (v13)

- **Exterior completo:** fuselaje, ala alta, doble deriva y estabilizador,
  tren de 32 ruedas y las 6 nacelas D-18T, escalado a las medidas reales
  (84 m de largo, 88,4 m de envergadura, 18,1 m de alto) y orientado como
  el avión procedural (morro en −X, envergadura en Z).
- **6 ventiladores** (`Engine-*-Fan`, nodos separados): giran con el
  acelerador, con arranque en secuencia (humo + vibración), como antes.
- **Estelas de aire** en los 6 motores, sin recorte, con reversa
  (rejilla de cascada + rociado delantero), colocadas en las estaciones
  medidas del modelo (los motores del modelo van más adelantados y más
  juntos que los del procedural: 9,5 / 17,4 / 25 m del eje, no
  13,5 / 22 / 30,5 m).
- **Puerta de carga delantera (visor):** el nodo `FrontCargoDoor` del
  modelo, con su bisagra medida, se abre con su rampa procedural.
- **Flaps (8), slats (2) y spoilers (4):** nodos separados del modelo,
  animados con la misma cinemática que los procedurales.
- **Motor héroe (el de la lección):** se mueve a la estación interior
  delantera del modelo (su ventilador se alinea con los otros cinco) y
  conserva sus bandas azul/amarillas; el pilón del modelo lo sostiene.
- **Lo que sigue procedural:** bodega y su grúa móvil, cabina de vuelo,
  cubierta de la tripulación, carga, pilones del Buran (el modelo no los
  trae), plataforma de hormigón y rampas. La puerta trasera conserva la
  animación procedural, 2 % por fuera del cono del modelo para no
  pelearse con su superficie (al abrirla se ve el cono sólido del
  modelo detrás, porque su fuselaje es una sola malla cerrada).
- **Carga diferida:** el modelo se descarga en segundo plano desde el
  primer pintado y el avión se construye con él cuando llega (o con el
  procedural de la v12 si tarda más de 2,5 s o falla la descarga).

## Verificación

Ver `verify-an225-v13.mjs` (Node, sin navegador): el modelo carga y se
escala a la envolvente real, los 6 ventiladores giran, las 6 estelas
están presentes, la puerta delantera se abre, y el selector, el tour y
las cámaras siguen funcionando. La comprobación visual en el navegador
no se pudo hacer en este entorno (como en la v2–v12); hay que revisarla
en vivo tras publicar.
