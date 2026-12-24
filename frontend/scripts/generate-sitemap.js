// Genera public/sitemap*.xml. Páginas: src/data/seoMeta.js. Artículos:
// blogPosts.json. Perfiles: scripts/athletes.js.
//
// <lastmod> es la fecha en que cambió el contenido, no la del build: si todo
// cambia en cada despliegue, Google deja de fiarse de la fecha. Tampoco lleva
// <priority> ni <changefreq>, que Google ignora.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BASE_URL, SEO_PAGES, blogMeta, pathFor } from '../src/data/seoMeta.js';
import { screenshotsIn } from '../src/data/screenshots.js';
import { lastTrained, loadAthletes } from './athletes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const posts = JSON.parse(fs.readFileSync(path.join(root, 'src/blogPosts.json'), 'utf8'));
const today = new Date().toISOString().slice(0, 10);

const IMAGE_PAGES = new Set(['home', 'app']);
const images = (lang) => screenshotsIn(lang)
  .map((s) => `    <image:image><image:loc>${BASE_URL}${s.src}</image:loc></image:image>\n`)
  .join('');

// Una página en sus dos idiomas = dos <url> que se declaran mutuamente.
const entry = ({ es, en, lastmod, extra = () => '' }) => [es, en].map((loc, i) => `  <url>
    <loc>${BASE_URL}${loc}</loc>
${lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ''}    <xhtml:link rel="alternate" hreflang="es" href="${BASE_URL}${es}" />
    <xhtml:link rel="alternate" hreflang="en" href="${BASE_URL}${en}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE_URL}${es}" />
${extra(i ? 'en' : 'es')}  </url>\n`).join('');

const urlset = (body) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${body}</urlset>\n`;

const published = posts.filter((p) => p.slug && p.date <= today);
const newestPost = published.map((p) => p.updated || p.date).sort().at(-1);
const athletes = await loadAthletes();

const files = {
  'sitemap-pages.xml': SEO_PAGES.map((page) => entry({
    es: pathFor(page.key, 'es'),
    en: pathFor(page.key, 'en'),
    lastmod: page.key === 'blog' && newestPost > page.updated ? newestPost : page.updated,
    extra: IMAGE_PAGES.has(page.key) ? images : undefined,
  })).join(''),
  'sitemap-blog.xml': published.map((p) => entry({
    es: blogMeta(p, 'es').path,
    en: blogMeta(p, 'en').path,
    lastmod: p.updated || p.date,
  })).join(''),
  'sitemap-athletes.xml': athletes.map((a) => entry({
    es: `/es/atleta/${encodeURIComponent(a.username)}`,
    en: `/en/athlete/${encodeURIComponent(a.username)}`,
    lastmod: lastTrained(a),
  })).join(''),
};

const written = [];
for (const [name, body] of Object.entries(files)) {
  const file = path.join(publicDir, name);
  if (body) {
    fs.writeFileSync(file, urlset(body));
    written.push(name);
  } else if (fs.existsSync(file)) {
    fs.unlinkSync(file);
  }
}

fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${written.map((name) => `  <sitemap>
    <loc>${BASE_URL}/${name}</loc>
    <lastmod>${[...files[name].matchAll(/<lastmod>([^<]+)/g)].map((m) => m[1]).sort().at(-1)}</lastmod>
  </sitemap>`).join('\n')}
</sitemapindex>\n`);

console.log(`[sitemap] ${SEO_PAGES.length} páginas, ${published.length} artículos y ${athletes.length} perfiles, en dos idiomas`);
