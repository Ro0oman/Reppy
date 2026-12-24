// Comprueba el SEO del build ya hecho (dist/). Falla si:
//   · una URL del sitemap no tiene HTML, o su canonical no es ella misma
//   · hay hreflang que no se corresponden, títulos repetidos o descripciones vacías
//   · se ve una clave de i18n en vez de su texto
//   · un enlace interno lleva a una página que no existe o a una redirección
//   · una página pública no recibe ningún enlace
//   · la carcasa de la SPA se puede indexar
//   · llms.txt enlaza a una página que no está en el sitemap
//   · nginx.conf no redirige un slug fusionado o de otro idioma
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BASE_URL, MERGED_SLUGS, SEO_PAGES, pathFor } from '../src/data/seoMeta.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const errors = [];
const fail = (msg) => errors.push(msg);
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// ── Lo que hay en dist/ ─────────────────────────────────────────────────────
const pages = new Map();
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith('.html')) {
      const html = fs.readFileSync(full, 'utf8');
      const all = (re) => [...html.matchAll(re)].map((m) => decode(m[1]));
      pages.set(`/${path.relative(dist, full).replace(/\\/g, '/').replace(/\.html$/, '')}`, {
        titles: all(/<title>([^<]*)<\/title>/g),
        descriptions: all(/<meta name="description" content="([^"]*)"/g),
        canonicals: all(/<link rel="canonical" href="([^"]*)"/g),
        robots: all(/<meta name="robots" content="([^"]*)"/g),
        hreflang: Object.fromEntries([...html.matchAll(/hreflang="([^"]*)" href="([^"]*)"/g)].map((m) => [m[1], m[2]])),
        lang: html.match(/<html\b[^>]*\blang="([^"]*)"/)?.[1],
        h1: (html.match(/<h1\b/g) || []).length,
        jsonLd: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]),
        // Texto visible con forma de clave de i18n (landing_how_step1_title): falta en el locale.
        rawKeys: html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').match(/(?<![\w/.-])[a-z]+(?:_[a-z0-9]+)+(?![\w/.-])/g) || [],
        links: new Set(all(/<a\b[^>]*\bhref="(\/[^"#?]*)/g)),
      });
    }
  }
};
walk(dist);

const shell = pages.get('/index');
pages.delete('/index');
if (!shell?.robots.some((r) => r.startsWith('noindex'))) fail('index.html (carcasa de la SPA) no lleva noindex');
if (shell?.canonicals.length) fail('index.html (carcasa de la SPA) lleva canonical');

// ── Sitemap ─────────────────────────────────────────────────────────────────
const sitemap = new Set();
const index = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8');
for (const [, file] of index.matchAll(/<loc>[^<]*\/([^/<]+\.xml)<\/loc>/g)) {
  const xml = fs.readFileSync(path.join(dist, file), 'utf8');
  for (const [, loc] of xml.matchAll(/<url>\s*<loc>([^<]+)/g)) sitemap.add(loc.replace(BASE_URL, ''));
}

const titles = new Map();
for (const route of sitemap) {
  const p = pages.get(route);
  if (!p) { fail(`${route}: está en el sitemap y no tiene HTML`); continue; }
  const url = BASE_URL + route;
  if (p.titles.length !== 1 || !p.titles[0]) fail(`${route}: ${p.titles.length} <title>`);
  if (p.descriptions.length !== 1 || p.descriptions[0].length < 50) fail(`${route}: descripción vacía o repetida`);
  if (p.canonicals.length !== 1 || p.canonicals[0] !== url) fail(`${route}: canonical ${p.canonicals}`);
  if (p.robots.length !== 1 || !p.robots[0].startsWith('index')) fail(`${route}: robots ${p.robots}`);
  if (p.lang !== route.slice(1, 3)) fail(`${route}: <html lang="${p.lang}">`);
  if (p.h1 !== 1) fail(`${route}: ${p.h1} <h1>`);
  if (p.jsonLd.length !== 1) fail(`${route}: ${p.jsonLd.length} bloques JSON-LD`);
  else try { JSON.parse(p.jsonLd[0]); } catch { fail(`${route}: JSON-LD inválido`); }
  for (const lang of ['es', 'en']) {
    const other = pages.get(p.hreflang[lang]?.replace(BASE_URL, ''));
    if (!other || other.hreflang[route.slice(1, 3)] !== url) fail(`${route}: hreflang ${lang} no es recíproco`);
  }
  // Dos atletas pueden llamarse igual; las páginas propias, no.
  if (!/\/(atleta|athlete)\//.test(route)) {
    if (titles.has(p.titles[0])) fail(`${route}: mismo título que ${titles.get(p.titles[0])}`);
    titles.set(p.titles[0], route);
  }
}
for (const [route, p] of pages) {
  if (p.rawKeys.length) fail(`${route}: textos sin traducir (${[...new Set(p.rawKeys)].join(', ')})`);
  if (!sitemap.has(route) && !p.robots[0]?.startsWith('noindex')) fail(`${route}: se puede indexar y no está en el sitemap`);
}

// ── Enlaces internos ────────────────────────────────────────────────────────
// Rutas de la app con login: existen pero no tienen HTML propio.
const APP = /^\/(es|en)\/(login|dashboard|rutinas|batalla|campana|logros|shop|codex|inventory|profile|notifications|pvp|missions)(\/|$)/;
const linked = new Set();
for (const [route, p] of pages) {
  for (const href of p.links) {
    if (href !== route) linked.add(href);
    if (pages.has(href) || APP.test(href) || fs.existsSync(path.join(dist, href)) && path.extname(href)) continue;
    fail(`${route}: enlaza a ${href}, que no existe`);
  }
}
for (const route of sitemap) {
  if (!linked.has(route) && !/\/(atleta|athlete)\//.test(route)) fail(`${route}: ninguna página la enlaza`);
}

// ── llms.txt (el mapa que leen los asistentes) ──────────────────────────────
for (const [, url] of fs.readFileSync(path.join(dist, 'llms.txt'), 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
  const route = url.replace(BASE_URL, '');
  if (route.startsWith('/') && !sitemap.has(route) && route !== '/sitemap.xml') fail(`llms.txt: ${route} no está en el sitemap`);
}

// ── Redirecciones de nginx ──────────────────────────────────────────────────
const nginx = new Map([...fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8')
  .matchAll(/location = (\S+)\s*\{\s*return 301 ([^\s$;]+)/g)].map((m) => [m[1], m[2]]));
const mustRedirect = (from, to) => {
  if (nginx.get(from) !== to) fail(`nginx: ${from} debería ir a ${to} y va a ${nginx.get(from) || 'ninguna parte'}`);
};
for (const { key, slugs } of SEO_PAGES) {
  if (!slugs.es || slugs.es === slugs.en) continue;
  mustRedirect(`/en/${slugs.es}`, pathFor(key, 'en'));
  mustRedirect(`/es/${slugs.en}`, pathFor(key, 'es'));
}
for (const [slug, key] of Object.entries(MERGED_SLUGS)) {
  for (const lang of ['es', 'en']) mustRedirect(`/${lang}/${slug}`, pathFor(key, lang));
}
for (const [from, to] of nginx) {
  if (nginx.has(to)) fail(`nginx: ${from} encadena dos redirecciones (${to})`);
  if (!pages.has(to)) fail(`nginx: ${from} redirige a ${to}, que no existe`);
}

if (errors.length) {
  console.error(`✗ SEO: ${errors.length} problemas\n${errors.map((e) => `  · ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(`✓ SEO: ${sitemap.size} URL del sitemap, ${pages.size} páginas y ${nginx.size} redirecciones correctas`);
