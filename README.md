# Mundialito de Leyendas · versión 2

Juego de fútbol para niños: adivinar jugadores por su foto, banderas y mapa, adivinanzas por pistas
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

## Versión 2: juegos 3D

| Archivo | Qué contiene |
| --- | --- |
| `src3d/src/players.js` | Estilo de cada jugador 3D: piel, peinado, cara, uniforme, dato |
| `src3d/src/head.js` · `body.js` | Esculpen cabeza, pelo, cuerpo y uniforme por código (three.js) |
| `src3d/src/anim.js` | Animaciones: correr, patear, celebrar, escorpión… |
| `src3d/src/stadium.js` · `penalty.js` · `museum.js` | Estadio, tanda de penales y museo |
| `src/historia.js` | Preguntas de historia y récords |
| `src/v2.js` · `src/v2.css` | Pantallas de la versión 2 |

Los uniformes son genéricos: colores de cada selección, sin escudos ni marcas oficiales.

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

Las fotos son de Wikimedia Commons con licencias libres (CC BY, CC BY-SA, dominio público); los
créditos de cada una están dentro del juego, en Ajustes, y en `assets/raw/photos.json`.

Los datos de los jugadores cubren su historia conocida hasta 2025; conviene revisar de vez en cuando
los clubes actuales.
