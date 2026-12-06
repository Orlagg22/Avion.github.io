# Publicar Noryx Studio en GitHub Pages

Noryx Studio es una versión con nueva marca de **Turbofan Explorer** de
[claudiu1910](https://github.com/claudiu1910/turbofan-explorer). Todo el
código, los modelos 3D y la lección son los del repositorio original; solo
cambiaron la marca visible a **Noryx Studio**, se añadieron narraciones en
español con voz de mujer, un indicador de progreso y navegación
anterior/siguiente en la historia, y un interruptor general de narración.
El crédito al autor original está en el `README.md` y en el apartado
«How it was made» de la página.

No hace falta instalar nada para publicarlo: GitHub Pages lo compila solo
cada vez que subas cambios a la rama `main`.

## 1. Crear el repositorio en GitHub

1. Entra en <https://github.com/new> con tu cuenta de GitHub.
2. **Repository name:** `noryx-studio`
3. Elige **Public** (GitHub Pages gratuito funciona con repositorios públicos).
4. **No** marques «Add a README file», «Add .gitignore» ni «Choose a license»:
   el proyecto ya trae su `README.md` y su `.gitignore`.
5. Pulsa **Create repository**.
6. GitHub te mostrará la dirección del repo, por ejemplo:
   `https://github.com/TU-USUARIO/noryx-studio.git`
   (cambia `TU-USUARIO` por tu usuario).

## 2. Subir el código

Desde la carpeta del proyecto, en una terminal:

```bash
cd noryx-studio
git init
git add .
git commit -m "Noryx Studio: Turbofan Explorer con nueva marca, narraciones y mejoras"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/noryx-studio.git
git push -u origin main
```

Si prefieres no usar la terminal: en la página del repositorio vacío pulsa
**uploading an existing file**, arrastra todo el contenido de la carpeta
`noryx-studio` (incluida la carpeta oculta `.github`) y haz **Commit changes**.

> No subas la carpeta `node_modules` ni `dist`: `.gitignore` ya las excluye.
> El ZIP `noryx-studio.zip` ya las excluye también.

## 3. Activar GitHub Pages

1. En el repositorio, ve a **Settings → Pages** (en el menú de la izquierda).
2. En **Build and deployment → Source** elige **GitHub Actions**.
3. Listo: el archivo `.github/workflows/deploy.yml` que ya trae el proyecto
   se encarga de todo. En cuanto subas el código a `main`, GitHub:
   - instala las dependencias con `npm ci`,
   - compila el sitio con `npm run build`,
   - y publica la carpeta `dist`.
4. Espera 1–2 minutos y recarga la página de **Settings → Pages**: ahí
   aparecerá la dirección de tu sitio, por ejemplo:
   `https://TU-USUARIO.github.io/noryx-studio/`

Cada vez que hagas `git push` a `main`, el sitio se vuelve a publicar solo.

## 4. Ajustar tu dirección en la página (opcional, recomendado)

La página trae `TU-USUARIO` como marcador en dos sitios:

- `index.html`: las etiquetas `og:url` y `og:image` (solo afectan a cómo se
  ve el enlace cuando lo compartes).
- `README.md`: el enlace «Live demo».

Sustituye `TU-USUARIO` por tu usuario de GitHub, haz commit y push, y se
publicará solo.

## 5. Comprobar que todo funciona

Abre tu dirección `https://TU-USUARIO.github.io/noryx-studio/` y comprueba:

- [ ] Carga la escena 3D del motor (puede tardar unos segundos la primera vez).
- [ ] La cabecera dice **NORYX STUDIO**.
- [ ] Al bajar por la historia aparece abajo el indicador «Paso X de 15» con
      los botones **← Anterior** y **Siguiente →**.
- [ ] Cada paso tiene un botón **🔊 Escuchar** y suena la narración en español.
- [ ] El botón **🔊 Narración** de arriba a la derecha apaga/enciende la
      narración automática.
- [ ] En **Watch** (botón ▶) el botón **🔊 Narrar película** suena la
      película completa.
- [ ] Al hacer clic en una pieza del motor, su tarjeta tiene **🔊 Escuchar**.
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
