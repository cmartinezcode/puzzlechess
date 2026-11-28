# Terceros y atribuciones

PuzzleChess es software libre bajo `GPL-3.0-or-later`. Este documento resume las licencias y atribuciones de los componentes y recursos de terceros incluidos o distribuidos con la app.

## Datos de puzzles

- **Fuente**: Lichess puzzle database — <https://database.lichess.org/#puzzles>
- **Licencia**: CC0 1.0 Universal (dominio público).
- **Uso**: se descargan, filtran, validan y empaquetan 30.000 puzzles y 366 puzzles diarios en `public/data/`. Los puzzles individuales conservan sus identificadores originales de Lichess.

## Tablero y piezas

### Chessground

- **Proyecto**: `@lichess-org/chessground` — <https://github.com/lichess-org/chessground>
- **Licencia**: GNU GPL v3 o posterior.
- **Uso**: renderizado del tablero, animaciones, resaltados y flechas. Se importan `chessground.base.css` y `chessground.cburnett.css`.

### Piezas cburnett

- **Autor**: Colin M. L. Burnett.
- **Fuente**: <https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces>
- **Licencia**: Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0) — <https://creativecommons.org/licenses/by-sa/3.0/>
- **Uso**: piezas SVG incluidas en `chessground.cburnett.css`, el logotipo de la app y los iconos PWA. El logotipo y los iconos que incorporan el caballo de cburnett se distribuyen bajo la misma licencia CC BY-SA 3.0.

## Motor de ajedrez

### Stockfish 19

- **Proyecto**: <https://stockfishchess.org/> — <https://github.com/official-stockfish/Stockfish>
- **Versión distribuida**: Stockfish 19 Lite Single (WASM), paquete npm `stockfish@19.0.1`.
- **Licencia**: GNU GPL v3. El texto completo se incluye en `public/stockfish/Copying.txt`.
- **Código fuente**: el código correspondiente de Stockfish está disponible en el repositorio oficial. El resto de PuzzleChess también es software libre bajo GPL-3.0-or-later y su código fuente se distribuye junto con la app.
- **Uso**: análisis bajo demanda en un Web Worker; no se carga hasta que el usuario pulsa «Analizar con Stockfish».

## Bibliotecas

| Componente | Licencia | Enlace |
| --- | --- | --- |
| chess.js | BSD-2-Clause | <https://github.com/jhlywa/chess.js> |
| React / React DOM | MIT | <https://github.com/facebook/react> |
| Zustand | MIT | <https://github.com/pmndrs/zustand> |
| idb-keyval | MIT | <https://github.com/jakearchibald/idb-keyval> |
| Vite | MIT | <https://github.com/vitejs/vite> |
| vite-plugin-pwa | MIT | <https://github.com/vite-pwa/vite-plugin-pwa> |
| Workbox | MIT | <https://github.com/GoogleChrome/workbox> |
| TypeScript | Apache-2.0 | <https://github.com/microsoft/TypeScript> |

Las licencias completas de las dependencias instaladas están disponibles en sus respectivos paquetes dentro de `node_modules/`.

## Tipografías

La interfaz usa la pila de fuentes del sistema operativo; no se distribuyen tipografías de terceros.

## Marcas

«Lichess» y «Stockfish» son nombres de sus respectivos proyectos. PuzzleChess no está afiliado oficialmente a Lichess ni a Stockfish.
