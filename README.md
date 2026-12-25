# Mundialito de Leyendas · versión 2

Juego de fútbol para niños: adivinar jugadores borrosos, banderas y mapa, adivinanzas por pistas
y un Modo Aventura con la historia de 45 jugadores. Tiene álbum de estampas, sobres, trofeos, récords
y racha de días.

## Cómo jugarlo en la tablet o el teléfono

- **Link para jugar:** https://santiagoor14.github.io/mundialito/
  En la tablet ábrelo y elige **Compartir → Agregar a pantalla de inicio** (iPad) o **Instalar app**
  (Android). Queda como una app y, después de la primera visita, funciona sin internet.
- La carpeta `docs/` es la que publica GitHub Pages. Al volver a armar el juego se actualiza sola;
  basta con hacer commit y push para publicar la nueva versión.

El progreso (álbum, estrellas, récords) se guarda en el navegador de cada dispositivo.

## Estructura

| Archivo | Qué contiene |
| --- | --- |
| `src/data.js` | Contenido: países, ruta de la aventura, jugadores (historias, pistas, preguntas), trofeos |
| `src/app.js` | Lógica: partidos, mapa, historias, álbum, sobres, recompensas |
| `src/style.css` | Estilo "álbum de estampas" |
| `src/shell.html` | Plantilla de la página |
| `tools/fetch_assets.py` | Descarga fotos (Wikimedia Commons), banderas (flagcdn) y el mapa (world-atlas) |
| `tools/focus.json` | Recorte manual de las fotos que no son primer plano |
| `tools/build_map.py` · `tools/build_assets.py` · `tools/build.py` | Arman el mapa, las imágenes embebidas y el HTML final |

## Versión 2: figuras, interfaz oscura/dorada y patada animada

| Archivo | Qué hace |
| --- | --- |
| `scripts/process_assets.py` | Recorta las láminas de `assets_raw/` (rembg + Pillow): 100 jugadores, kit de interfaz y versiones sin balón para patear; escribe `data/players.json` |
| `src/roster.js`, `src/v2.js` | Los 100 jugadores, selección con filtros, museo y penales |
| `src/skin.css` | Interfaz oscura con marcos metálicos y dorados |
| `src3d/src/sprite.js` | Animación procedural: respiración, carga, impulso, celebración, vuelo del portero |
| `src3d/src/penalty.js`, `stadium.js`, `ball.js` | Tanda de penales, estadio, chispas, estela y balón |
| `scripts/build_model.py`, `scripts/models/*.json` | Convierte un GLB de IA en jugador 3D: separa la figura, baja triángulos, repinta con las vistas de frente y espalda y pone esqueleto |
| `src3d/src/model.js` | Animación hueso por hueso de los jugadores 3D (si el modelo no carga, usa la figura plana) |
| `src3d/src/museum.js` | Museo de jugadores |
| `tools/render_backdrop.js` | Genera el fondo del inicio con el mismo estadio |

**Imágenes privadas.** Las láminas y todo lo que sale de ellas (`assets_raw/`, `assets/players/`,
`assets/ui/`, `assets/models/`, `docs/img/`) llevan escudos y marcas de terceros, así que están en `.gitignore`.
Sin ellas el juego de esta rama no muestra figuras y no debe publicarse en `main`.

```sh
pip install rembg pillow scipy opencv-python-headless onnxruntime trimesh fast-simplification xatlas
python scripts/process_assets.py players && python scripts/process_assets.py ui
python scripts/build_model.py pibe   # jugadores 3D: assets_raw/pibe.glb y assets_raw/pibe_vistas.jpg
tools/build.sh && node tools/render_backdrop.js && tools/build.sh
```

## Volver a armar después de editar

```bash
(cd src3d && npm install)   # solo la primera vez
tools/build.sh              # motor 3D + docs/index.html
# Solo si cambian fotos, banderas o mapa:
python3 -I tools/build_assets.py assets/raw assets/built/map.json assets/built/assets.js
python3 -I tools/build.py
```

Para **agregar un jugador**: añade su entrada en `PLAYERS` (`src/data.js`) y su página de Wikipedia
en `tools/fetch_assets.py`, ejecuta `python3 -I tools/fetch_assets.py assets/raw` y vuelve a armar.

La versión 2 ya no usa fotos: las tarjetas muestran las figuras de cada jugador.

Los datos de los jugadores cubren su historia conocida hasta 2025; conviene revisar de vez en cuando
los clubes actuales.
