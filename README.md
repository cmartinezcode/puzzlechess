# ♞ PuzzleChess

**Puzzles de ajedrez, gratis y sin distracciones.** Una PWA en español con miles de posiciones reales de Lichess, rating adaptativo, repaso espaciado, modos de velocidad y análisis con Stockfish. Sin cuentas, sin anuncios, sin backend y sin seguimiento.

<p align="center">
  <img src="docs/screenshot-train.png" alt="Entrenamiento de puzzles en escritorio" width="760">
</p>

<p align="center">
  <img src="docs/screenshot-mobile.png" alt="Entrenamiento de puzzles en móvil" width="300">
  <img src="docs/screenshot-result-mobile.png" alt="Resultado con Siguiente puzzle junto al tablero" width="300">
  <img src="docs/screenshot-home.png" alt="Pantalla de inicio" width="480">
</p>

<p align="center">
  <img src="docs/screenshot-mates.png" alt="Sección de mates en 2, 3 y 4" width="760">
</p>

## Características

- **30.000 puzzles curados** de la base de datos pública de Lichess, más **366 puzzles diarios**.
- **100 % offline** tras completar la descarga en segundo plano: la app, los 60 bloques de puzzles y los temas quedan en la caché del service worker.
- **Arranque ligero**: Inicio no descarga el tablero, Chessground ni chess.js; el módulo de entrenamiento se carga bajo demanda y se prefetcha cuando la app está inactiva.
- **Rating adaptativo estilo Elo** (K = 32/24/16) que selecciona puzzles cerca de tu nivel.
- **64 temas tácticos**: mates, clavadas, horquillas, finales, sacrificios, etc.
- **Sección propia de mates en 2, 3 y 4** con acceso directo desde Temas y contador de puzzles por profundidad.
- **Seis formas de entrenar**:
  - Entrenamiento adaptativo.
  - Temas concretos.
  - Puzzle del día (cambia a medianoche local).
  - Repaso espaciado de los fallos.
  - **Rush 3 / 5 minutos** con tres vidas.
  - **Racha**: un solo fallo termina la partida.
- **Pistas en tres pasos** (pieza → casilla → jugada completa). Usar pistas reduce a la mitad la puntuación de rating de ese puzzle.
- **Siguiente puzzle siempre a mano**: Pista / Solución / Girar están encima del tablero y, al resolver o fallar, la tarjeta con «¡Resuelto!», estadísticas, solución y el botón «Siguiente puzzle» aparece justo debajo del tablero.
- **Análisis bajo demanda con Stockfish 19** (WASM, profundidad 14). El motor solo se descarga la primera vez que lo pides y luego queda cacheado.
- **Progreso 100 % local** en IndexedDB, con exportación e importación en JSON.
- **PWA instalable** en Android, iOS y escritorio; interfaz móvil primero, temas claro/oscuro, cuatro paletas de tablero, sonido y vibración opcionales.
- **Sin anuncios, sin registro, sin analítica y sin peticiones de red** una vez cargada.

## Cómo funciona

### Rating adaptativo

Cada puzzle tiene un rating de dificultad. La app calcula la probabilidad esperada de resolverlo con la fórmula Elo y actualiza tu rating con:

| Partidas | K |
| --- | --- |
| < 30 | 32 |
| 30–99 | 24 |
| ≥ 100 | 16 |

Una solución limpia vale 1 punto; una solución con pistas vale 0,5; un fallo vale 0. El rating se limita al rango 400–3000. Al empezar puedes elegir nivel orientativo: 800 (principiante), 1400 (intermedio) o 1900 (avanzado).

### Selección de puzzles

`pickPuzzle()` ordena las bandas de rating por cercanía al jugador, carga solo los bloques necesarios y elige de forma ponderada entre puzzles no vistos, evitando los que se alejan más de 220 puntos. Si el jugador ya ha visto todo, repite puzzles antiguos excluyendo los más recientes.

### Repaso espaciado

Los fallos entran en una cola de repaso con intervalos de 1, 3 y luego `intervalo × facilidad` días (máximo 120). Un fallo reinicia el intervalo a 1 día y baja la facilidad; un acierto la sube. La cola guarda como máximo 300 puzzles.

### Rush y racha

- **Rush**: 3 o 5 minutos, tres fallos y se acaba. Cada puzzle resuelto suma un punto y se guarda el mejor resultado por duración.
- **Racha**: un fallo termina la partida; se guarda la mejor racha histórica.

## Stack

| Pieza | Tecnología |
| --- | --- |
| UI | React 19 + TypeScript |
| Build | Vite 8 + `vite-plugin-pwa` (Workbox) |
| Tablero | `@lichess-org/chessground` + `chess.js` |
| Estado | Zustand 5 |
| Persistencia | `idb-keyval` (IndexedDB) + `localStorage` para ajustes |
| Motor | Stockfish 19 Lite Single WASM, cargado en un Web Worker |

## Desarrollo

Requisitos:

- Node.js **≥ 20.19** (probado con 20.20.2).
- npm.
- Para regenerar datos: `curl` y `zstd` disponibles en el sistema.

```bash
npm install
npm run dev
```

El repositorio incluye un `.npmrc` con `legacy-peer-deps=true` para evitar un fallo conocido de npm 10.8 con el árbol de dependencias.

### Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con HMR. |
| `npm run build` | Typecheck + build de producción en `dist/` y service worker. |
| `npm run preview` | Sirve el build de producción localmente. |
| `npm run typecheck` | Comprueba TypeScript sin emitir. |
| `npm test` | Ejecuta la suite de Vitest. |
| `npm run data:download` | Descarga la base de puzzles de Lichess (~310 MB) en `.cache/`. |
| `npm run data:build` | Genera `public/data/` (índice, 60 bloques y diarios). |
| `npm run stockfish:fetch` | Descarga Stockfish 19 WASM verificado por SHA-256. |

## Datos

Los datos ya generados están versionados en `public/data/`:

```text
public/data/
├── index.json          # metadatos, 64 temas, 12 bandas y 60 bloques
├── daily.json          # 366 puzzles diarios
└── chunks/             # b400-0.json … b2600-4.json (500 puzzles cada uno)
```

Cada puzzle se guarda de forma compacta:

```ts
[id, fen, "uci uci uci", rating, themeMask0, themeMask1]
```

Filtros aplicados al generar la colección:

- Popularidad ≥ 90 y al menos 500 partidas jugadas.
- Desviación de rating < 100.
- Rating entre 400 y 3200.
- Todas las jugadas de la solución validadas con `chess.js`.

Para regenerar desde cero:

```bash
npm run data:download
npm run data:build
npm run stockfish:fetch
```

La carpeta `.cache/` (descarga original) está ignorada por git.

## Pruebas

```bash
npm test
```

La suite cubre rating Elo, repaso espaciado, normalización del progreso, selección de puzzles, puzzle diario e integridad de los datos. Por defecto se valida la legalidad de una muestra representativa de cada bloque; para comprobar **todas** las líneas de los 30.000 puzzles y los 366 diarios:

```bash
FULL_DATA_CHECK=1 npm test
```

## Despliegue en Cloudflare Pages

1. Sube el repositorio a GitHub/GitLab.
2. En Cloudflare Pages, crea un proyecto conectado al repositorio.
3. Configura:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Variable de entorno**: `NODE_VERSION = 20.20.2` (o cualquier versión ≥ 20.19).
4. Despliega. Cloudflare sirve HTTPS, necesario para que la PWA sea instalable.

El enrutado de la app es por hash (`#/train`, `#/themes`…), así que no hacen falta rewrites del servidor. Cualquier hosting estático con HTTPS sirve: ejecuta `npm run build` y publica `dist/`.

El archivo `public/_headers` define caché inmutable para los assets con hash y `no-cache` para `index.html` y `sw.js` en Cloudflare Pages.

> La primera visita descarga la app y, tras la carga, el service worker precarga la biblioteca en segundo plano. Son ~3,7 MB en caché (~1,4 MB comprimidos con Brotli/gzip). Stockfish (~1,8 MB) solo se descarga al pedir el primer análisis y después queda en caché.

## Instalar en Android (PWA)

No hace falta APK ni Play Store. La app cumple los requisitos de instalación de Chrome: HTTPS, manifiesto, iconos de 192/512 px, icono maskable, `display: standalone` y service worker.

1. Despliega `dist/` en Cloudflare Pages o cualquier hosting HTTPS.
2. Abre la URL en **Chrome para Android**.
3. Toca el menú **⋮ → Instalar aplicación** (también puede aparecer un aviso de instalación).
4. Abre PuzzleChess desde el cajón de apps. Se ejecuta a pantalla completa, sin la barra del navegador.
5. Espera a que termine la descarga de la biblioteca y prueba a resolver un puzzle en modo avión.

En **Ajustes → Instalar PuzzleChess** aparece un botón cuando Chrome ofrece la instalación. Si no aparece, usa el menú de Chrome; en iPhone el camino es **Compartir → Añadir a pantalla de inicio**.

### Probar en tu Android sin desplegar

El service worker y la instalación solo funcionan en HTTPS o en `localhost`; abrir `http://192.168.x.x:4173` desde el móvil no basta.

```bash
npm run build
npm run preview -- --host 0.0.0.0 --port 4173

# Con el móvil conectado por USB y depuración USB activada:
adb reverse tcp:4173 tcp:4173
```

Abre `http://localhost:4173` en el móvil. También puedes usar un túnel HTTPS (Cloudflare Tunnel, ngrok) o desplegar directamente.

## Estructura

```text
src/
├── components/       # Board, PuzzlePlayer, Shell, Logo, Icon
├── lib/              # rating, SRS, datos, motor, almacenamiento, router
├── pages/            # Inicio, Entrenar, Temas, Progreso, Ajustes, Onboarding
├── store/            # Zustand + persistencia
└── styles/           # sistema de diseño completo
scripts/              # pipeline de datos y descarga de Stockfish
tests/                # Vitest
public/
├── data/             # puzzles generados (CC0)
├── icons/            # iconos PWA
└── stockfish/        # motor WASM (GPL-3.0)
```

## Privacidad

PuzzleChess no tiene backend ni cuentas. El progreso, los ajustes y el historial nunca salen del dispositivo. No hay anuncios, analítica ni píxeles de seguimiento. La única red que se usa es la descarga inicial de la app/puzzles y, opcionalmente, del motor Stockfish; después todo funciona offline.

## Licencia y atribuciones

El código de PuzzleChess se distribuye bajo **GNU GPL v3 o posterior** (`GPL-3.0-or-later`). Consulta [`LICENSE`](LICENSE) y [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

Resumen de terceros:

- **Puzzles**: [Lichess puzzle database](https://database.lichess.org/#puzzles), **CC0 1.0**.
- **Tablero**: [`@lichess-org/chessground`](https://github.com/lichess-org/chessground), **GPL-3.0-or-later**.
- **Reglas de ajedrez**: [`chess.js`](https://github.com/jhlywa/chess.js), **BSD-2-Clause**.
- **Piezas cburnett**: Colin M. L. Burnett, **CC BY-SA 3.0**, vía [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces).
- **Motor**: [Stockfish 19](https://stockfishchess.org/), **GPL-3.0**; el texto de la licencia está en `public/stockfish/Copying.txt`.
- **React, Zustand, idb-keyval, Vite y Workbox**: licencias MIT.

## Contribuir

Las contribuciones son bienvenidas. Antes de enviar un cambio:

```bash
npm run typecheck
npm test
npm run build
```

Si modificas el pipeline de datos, incluye en la Pull Request el `index.json` actualizado y un resumen de los cambios de la colección.
