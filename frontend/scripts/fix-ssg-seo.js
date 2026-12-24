// Escribe el <head> definitivo de cada HTML que deja vite-ssg: título,
// descripción, canonical, hreflang, Open Graph y JSON-LD.
//
// Los textos NO están aquí: títulos y descripciones en src/data/seoMeta.js, FAQ
// en los mismos datos que pinta cada página (landings.js, comparisons.js y los
// locales). El cliente usa las mismas funciones (src/utils/seoHead.js).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esLocale from '../src/locales/es.js';
import enLocale from '../src/locales/en.js';
import { comparisons } from '../src/data/comparisons.js';
import { landings } from '../src/data/landings.js';
import { screenshotsIn } from '../src/data/screenshots.js';
import { BASE_URL, athleteMeta, blogMeta, localizedSibling, metaForPath, pageForPath } from '../src/data/seoMeta.js';
import { loadAthletes } from './athletes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
if (!fs.existsSync(dist)) {
  console.error(`[SEO] No existe ${dist}: ejecuta antes vite-ssg build`);
  process.exit(1);
}

const posts = JSON.parse(fs.readFileSync(path.join(root, 'src/blogPosts.json'), 'utf8'));
const athletes = await loadAthletes();
const LOCALES = { es: esLocale, en: enLocale };
const DEFAULT_IMAGE = `${BASE_URL}/og-image.png`;
const INDEX = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ── JSON-LD ─────────────────────────────────────────────────────────────────

const ORG = { '@id': `${BASE_URL}/#organization` };
const SITE = { '@id': `${BASE_URL}/#website` };
const APP = { '@id': `${BASE_URL}/#app` };

const organization = () => ({
  '@type': 'Organization', ...ORG,
  name: 'Reppy',
  url: BASE_URL,
  logo: { '@type': 'ImageObject', url: `${BASE_URL}/icon-512.png`, width: 512, height: 512 },
  sameAs: ['https://github.com/Ro0oman/Reppy'],
});

const website = () => ({
  '@type': 'WebSite', ...SITE, name: 'Reppy', url: BASE_URL, inLanguage: ['es', 'en'], publisher: ORG,
});

const FEATURES = {
  es: [
    'Registro de entrenos por repeticiones o por tiempo, con lastre',
    'Ejercicios propios',
    'Rutinas propias y planes guiados',
    'Historial, calendario de entrenos, récords y racha',
    'Importación de entrenos desde Hevy (requiere Hevy Pro)',
    'Seis atributos RPG que suben con el entrenamiento',
    'Armas, armaduras, cascos y botas con atributos',
    'Jefe compartido por la comunidad y campaña de jefes',
    'Ranking global y entre amigos',
  ],
  en: [
    'Workout logging by reps or time, with added weight',
    'Custom exercises',
    'Your own routines and guided plans',
    'History, training calendar, records and streak',
    'Workout import from Hevy (requires Hevy Pro)',
    'Six RPG stats that grow with your training',
    'Weapons, armor, helmets and boots with stats',
    'Shared community boss and a boss campaign',
    'Global and friends leaderboards',
  ],
};

const webApp = (lang) => ({
  '@type': 'WebApplication', ...APP,
  name: 'Reppy',
  url: `${BASE_URL}/${lang}`,
  description: metaForPath(`/${lang}`).description,
  applicationCategory: 'HealthApplication',
  applicationSubCategory: lang === 'en' ? 'Gamified workout tracker' : 'Diario de entrenamiento gamificado',
  operatingSystem: 'Any',
  browserRequirements: 'Requires JavaScript',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  featureList: FEATURES[lang],
  screenshot: screenshotsIn(lang).map((s) => ({ '@type': 'ImageObject', url: `${BASE_URL}${s.src}`, caption: s.alt })),
  inLanguage: ['es', 'en'],
  publisher: ORG,
});

const faqPage = (faqs) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

const breadcrumb = (lang, items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: lang === 'en' ? 'Home' : 'Inicio', path: `/${lang}` }, ...items]
    .map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${BASE_URL}${it.path}` })),
});

// Las mismas preguntas que enseña la portada (Landing.vue).
const homeFaqs = (lang) => {
  const t = LOCALES[lang];
  return Array.from({ length: 10 }, (_, i) => [t[`faq_q${i + 1}`], t[`faq_a${i + 1}`]]);
};

// La sección de preguntas de un artículo, leída de su propio texto para que lo
// marcado sea siempre lo que se ve. Acepta «### ¿…?», «**¿…?**» y la respuesta en
// la misma línea que la pregunta.
const postFaqs = (content) => {
  const section = content.split(/^## /m).find((s) => /^(Preguntas frecuentes|Frequently asked questions|FAQ)/i.test(s));
  if (!section) return [];
  const plain = (s) => s
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*] /gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const faqs = [];
  for (const line of section.split('\n').slice(1)) {
    if (/^(---|>)/.test(line)) break;
    const q = line.match(/^(?:###\s+(.+\?)|\*\*([^*]+\?)\*\*)\s*(.*)$/);
    if (q) faqs.push([plain(q[1] || q[2]), `${q[3]}\n`]);
    else if (faqs.length) faqs.at(-1)[1] += `${line}\n`;
  }
  return faqs.map(([q, a]) => [q, plain(a)]).filter(([, a]) => a);
};

// ── Qué lleva cada ruta ─────────────────────────────────────────────────────

const describe = (route) => {
  const lang = route.startsWith('/en') ? 'en' : 'es';
  const base = { lang, es: localizedSibling(route, 'es'), en: localizedSibling(route, 'en') };

  const blog = route.match(/^\/(?:es|en)\/blog\/(.+)$/);
  if (blog) {
    const post = posts.find((p) => (lang === 'en' ? p.slugEn || p.slug : p.slug) === blog[1]);
    if (!post) return null;
    const meta = blogMeta(post, lang);
    const locale = post.locales[lang] || post.locales.en;
    const photo = post.image.startsWith('http') ? post.image : `${BASE_URL}${post.image}`;
    const faqs = postFaqs(locale.content);
    return {
      ...base, ...meta, es: blogMeta(post, 'es').path, en: blogMeta(post, 'en').path,
      article: { published: post.date, modified: post.updated || post.date, section: post.category },
      graph: [
        {
          '@type': 'BlogPosting',
          headline: meta.heading,
          description: meta.description,
          image: [photo],
          datePublished: post.date,
          dateModified: post.updated || post.date,
          inLanguage: lang,
          mainEntityOfPage: `${BASE_URL}${route}`,
          author: post.author.startsWith('Reppy') ? ORG : { '@type': 'Person', name: post.author, url: 'https://github.com/Ro0oman' },
          publisher: ORG,
          isPartOf: SITE,
        },
        breadcrumb(lang, [{ name: 'Blog', path: `/${lang}/blog` }, { name: meta.heading, path: route }]),
        ...(faqs.length ? [faqPage(faqs)] : []),
      ],
    };
  }

  const athlete = route.match(/^\/(?:es\/atleta|en\/athlete)\/(.+)$/);
  if (athlete) {
    const data = athletes.find((a) => a.username === decodeURIComponent(athlete[1]));
    if (!data) return null;
    const { user, stats } = data.profile;
    const meta = athleteMeta({ name: user.name, level: user.current_level, reps: stats.totalReps }, lang);
    return {
      ...base, ...meta,
      graph: [
        {
          '@type': 'ProfilePage',
          url: `${BASE_URL}${route}`,
          inLanguage: lang,
          isPartOf: SITE,
          mainEntity: { '@type': 'Person', name: user.name, alternateName: data.username, ...(user.avatar_url ? { image: user.avatar_url } : {}) },
        },
        breadcrumb(lang, [{ name: user.name, path: route }]),
      ],
    };
  }

  const meta = metaForPath(route);
  if (!meta) return null;
  if (meta.noindex) return { ...base, ...meta };

  const { key } = pageForPath(route);
  if (key === 'home') {
    return { ...base, ...meta, graph: [website(), webApp(lang), faqPage(homeFaqs(lang))] };
  }
  if (key === 'blog') {
    return { ...base, ...meta, graph: [breadcrumb(lang, [{ name: 'Blog', path: route }])] };
  }
  const content = (landings[key] || comparisons[key])[lang];
  return {
    ...base, ...meta,
    graph: [webApp(lang), faqPage(content.faqs), breadcrumb(lang, [{ name: content.title, path: route }])],
  };
};

// ── Escritura del <head> ────────────────────────────────────────────────────

const STRIP = [
  /<title>[\s\S]*?<\/title>/gi,
  /<meta\b[^>]*\b(?:name|property)="(?:title|description|keywords|robots|googlebot|bingbot|og:[^"]*|twitter:[^"]*|article:[^"]*)"[^>]*>/gi,
  /<link\b[^>]*\brel="canonical"[^>]*>/gi,
  /<link\b[^>]*\bhreflang="[^"]*"[^>]*>/gi,
  /<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi,
];

const headTags = (route, page) => {
  const url = `${BASE_URL}${route}`;
  // Las portadas de artículo las genera generate-og-images.js, que puede fallar sin
  // romper el build: en ese caso, la imagen general.
  const image = page.image && fs.existsSync(path.join(dist, page.image.replace(BASE_URL, ''))) ? page.image : DEFAULT_IMAGE;
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}">`,
    `<meta name="robots" content="${page.noindex ? 'noindex, follow' : INDEX}">`,
    `<meta property="og:type" content="${page.article ? 'article' : 'website'}">`,
    '<meta property="og:site_name" content="Reppy">',
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:image" content="${image}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${esc(page.heading || page.title)}">`,
    `<meta property="og:locale" content="${page.lang === 'en' ? 'en_US' : 'es_ES'}">`,
    `<meta property="og:locale:alternate" content="${page.lang === 'en' ? 'es_ES' : 'en_US'}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(page.title)}">`,
    `<meta name="twitter:description" content="${esc(page.description)}">`,
    `<meta name="twitter:image" content="${image}">`,
  ];
  if (page.article) {
    tags.push(
      `<meta property="article:published_time" content="${page.article.published}">`,
      `<meta property="article:modified_time" content="${page.article.modified}">`,
      `<meta property="article:section" content="${esc(page.article.section)}">`,
    );
  }
  if (!page.noindex) {
    tags.push(
      `<link rel="canonical" href="${url}">`,
      `<link rel="alternate" hreflang="es" href="${BASE_URL}${page.es}">`,
      `<link rel="alternate" hreflang="en" href="${BASE_URL}${page.en}">`,
      `<link rel="alternate" hreflang="x-default" href="${BASE_URL}${page.es}">`,
    );
  }
  if (page.graph) {
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': [organization(), ...page.graph] }).replace(/</g, '\\u003c');
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }
  return tags.join('');
};

const writeHead = (file, route, page) => {
  let html = fs.readFileSync(file, 'utf8');
  for (const re of STRIP) html = html.replace(re, '');
  html = html
    .replace(/<html\b[^>]*\blang="[^"]*"/i, (m) => m.replace(/lang="[^"]*"/i, `lang="${page.lang}"`))
    // Detrás del charset y el viewport, que tienen que ir primero.
    .replace(/<meta\b[^>]*name="viewport"[^>]*>/i, (m) => m + headTags(route, page));
  fs.writeFileSync(file, html);
};

// Carcasa vacía de la SPA: la sirve nginx en las rutas de la app sin HTML propio
// (/es/dashboard…) y como cuerpo del 404. Antes era una copia de la portada en
// español, canonical incluido, y cada una de esas URL era un duplicado suyo.
const shell = path.join(dist, 'index.html');
if (/id="app"[^>]*>\s*</.test(fs.readFileSync(shell, 'utf8')) === false) {
  console.error('[SEO] dist/index.html no lleva el #app esperado');
  process.exit(1);
}
writeHead(shell, '', {
  lang: 'es', title: 'Reppy', noindex: true,
  description: metaForPath('/es').description,
});

let count = 0;
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith('.html') && full !== shell) {
      const route = `/${path.relative(dist, full).replace(/\\/g, '/').replace(/\.html$/, '')}`;
      const page = describe(route);
      if (!page) throw new Error(`[SEO] ${route} se ha prerenderizado pero no tiene metadatos`);
      writeHead(full, route, page);
      count += 1;
    }
  }
};
walk(dist);
console.log(`[SEO] ${count} páginas con su <head>, más la carcasa de la SPA`);
