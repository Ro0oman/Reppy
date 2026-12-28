# Reppy — Guía del proyecto

App de fitness gamificada (RPG): registras repeticiones/entrenamientos, subes de nivel,
peleas contra bosses, compras items, giras la ruleta, etc.

## Stack y estructura

Monorepo con npm workspaces (`package.json` raíz → `frontend`, `backend`).

- **`frontend/`** — Vue 3 (`<script setup>`) + Vite + Pinia + Vue Router + Tailwind.
  Build con `vite-ssg` (SSR estático para SEO). i18n propio (no vue-i18n).
- **`backend/`** — Express 5 (ESM, `"type": "module"`) + PostgreSQL (`pg`, SQL crudo, sin ORM).
  Auth JWT. Realtime con Pusher. Push con `web-push`. Cron con `node-cron`.
- **`docs/`** — roadmap de rediseño y notas.
- **`docs/pendientes.md`** — qué queda por hacer. Si Roman pregunta qué hay pendiente, responder con esa
  lista; al terminar algo, quitarlo de ahí.

### Arrancar en local
- `dev.bat` (Windows) levanta backend (`nodemon`, puerto 5001) y frontend (`vite`) en dos terminales.
- O por separado: `cd backend && npm run dev` · `cd frontend && npm run dev`.

## Backend

- **`index.js`** arranca (variables con `env.js`, esquema, cron con `cron.js`). **`app.js`** monta las rutas
  bajo `/api` y es el índice de qué módulo sirve qué. Cada uno es su propio `*.js` con un router.
- **`utils/`** — lo compartido: `logSet.js` (todo registro de repeticiones pasa por ahí), `damage.js`,
  `stats.js`, `missions.js`, `chests.js`, `input.js` (validación), `rateLimiters.js`.
- **`tests/`** — `npm test`. Las de integración necesitan `DATABASE_URL` a una base local.
- **`db.js`** — `query()` y `withTransaction(cb)`. Usa `withTransaction` + `FOR UPDATE` para
  cualquier cosa con economía/concurrencia (ver el patrón en `roulette.js`).
- **`schema.sql`** — esquema + migraciones idempotentes (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`).
  Es la única fuente del esquema y se aplica en cada arranque. Las columnas nuevas, al final. Lo que deba
  hacerse una sola vez se apunta en `app_migrations`.
- **`middleware.js`** — `authenticate` / `optionalAuthenticate`.
- **`archive/`** — scripts de migración/seed de un solo uso (NO se ejecutan en runtime).
  `scripts/` — seeds vigentes (p. ej. `seed_rpg_items.js`).

## Economía e items (importante)

- **Las rarezas son**, de menor a mayor: `common` < `rare` < `especial` < `legendary` < `calistenico` < `cosmico`.
  (Ojo: en español, `especial`/`calistenico`, no `epic`/`special`.)
- **Los items reales viven en la tabla `items` de la BD**, NO en los JSON de `backend/data/`.
  `backend/data/editable_items.json` y `item_icon_mapping.json` son **solo mapeos de iconos**
  (iconos `gi:*` de game-icons). La fuente de verdad de los consumibles está en el seed
  `backend/archive/diversify_consumables.js` (pociones: buffs con `stats.duration` + `multiplier`
  o `dex_bonus`, escalando por rareza).
- **Monedas**: `users.reppy_coins`. **Gemas**: `users.reppy_gems` (con log en `gem_transactions`).
- **Cofres**: columnas `level_chests` / `boss_chests` / `epic_chests` en `users`.
- **Los textos de las misiones** están en la BD como claves de i18n (`mission_*`, `ex_*`): no salen al buscar
  en el código, pero se usan. No borrarlas.
- **Los jefes de la comunidad** van por `order_index`; su vida se calcula según la gente activa.

## Ruleta (LuckyWheel)

Dos tablas que **deben mantenerse sincronizadas**:
- **`backend/roulette.js`** — tabla `ROULETTE_PRIZES` (los `weight` suman 100), `pickPrize()`,
  `grantPrize()`, cooldown `SPIN_COOLDOWN_HOURS = 4`. Endpoints: `/status`, `/spin`,
  `/buy-and-spin`. Cooldown vía `users.last_spin_at`. Giros extra con gemas (precio escala ×2/día).
- **`frontend/src/utils/wheels.js`** — `WHEELS.quick` debe replicar `ROULETTE_PRIZES`: cada `size` =
  `weight × 3.6` y el mismo `id`. Lo comprueba `backend/tests/roulette.test.mjs`. `WHEELS.daily` es la diaria.
- **`components/shop/LuckyWheel.vue`** pinta la rueda, **`components/system/WheelsButton.vue`** la abre y
  **`stores/roulette.js`** guarda el estado (`openModal()`).

## SEO / blog

- **`frontend/src/data/seoMeta.js`** es la única fuente de páginas públicas, slugs por idioma,
  títulos y descripciones. La usan el router, `fix-ssg-seo.js` (escribe el `<head>` estático),
  `utils/seoHead.js` (el del cliente), el sitemap y `check-seo.mjs`. No escribir metadatos en otro sitio.
- El contenido de las landings está en `src/data/{landings,comparisons}.js`; las pinta `LandingPage.vue`.
  Página nueva = entrada en `seoMeta.js` + su contenido + los 301 de `nginx.conf` (el comprobador avisa).
- Blog: se edita `backend/blogData.json`; `sync-blog` lo copia a `frontend/src/blogPosts.json`. Al cambiar
  un artículo, poner `updated` (es el `<lastmod>`). `seoTitle` es el título corto para el buscador.
- `npm run check:seo` (tras compilar; también en CI) revisa canonical, hreflang, sitemap, enlaces y 301.
- IndexNow no avisa en el build: lo hace el contenedor cuando la versión nueva ya está publicada.
- Las piezas de las páginas públicas están en `components/public/`; las capturas, en `src/data/screenshots.js`.
- `dist/index.html` es la plantilla vacía que reciben las rutas de la app; mientras cargan se ve `.boot`.
- Artículos: `scripts/blog/` los convierte en HTML al compilar, un fichero por artículo e idioma.
- Para probar: `SSG_ATHLETES=0 npx vite-ssg build && node scripts/fix-ssg-seo.js`. Sin `SSG_ATHLETES=0`, los
  perfiles públicos se piden a la API de producción.

Historial de decisiones: `memory/reppy-seo-setup.md`.

## Convenciones

- Textos de UI mediante i18n: `frontend/src/locales/{es,en}.js` + `useI18nStore()` → `i18n.t('clave')`.
  No hardcodear strings visibles; añade la clave en **ambos** locales.
- Mensajes de error/labels de cara al usuario suelen ir en español.
- Los avisos (campana y push) se escriben en `backend/utils/notificationTexts.js`, en los dos idiomas; quien
  avisa pasa el tipo y los datos. El push va en `users.locale` (sin él, español); la campana, en el de la app.
- Estilo Tailwind con dark mode (`dark:`). Color de marca: primary (azul eléctrico).
- Dos estilos (`grafito.css`, por defecto, y `tokens.css`, «Ceniza y brasa»), cada uno en claro y oscuro. Usar
  las clases `.os-*` y las piezas de `components/os/`. Las reglas están en `docs/rediseno-unslop-2026-11.md`.
- Cifras y plurales con `i18n.n`, `i18n.tn` e `i18n.pct`.
