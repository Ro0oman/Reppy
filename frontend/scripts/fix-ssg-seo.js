import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PAGE_PATHS, pageForPath, pagePath } from '../src/data/landings.js';
import es from '../src/locales/es.js';
import en from '../src/locales/en.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');
const BASE_URL = 'https://reppy.romandev.app';
const BUILD_DATE = new Date().toISOString().split('T')[0];

const blogPostsPath = path.resolve(__dirname, '../src/blogPosts.json');
const blogPosts = JSON.parse(fs.readFileSync(blogPostsPath, 'utf8'));

const routeForHtml = (filePath) => {
  const relative = path.relative(distDir, filePath).replace(/\\/g, '/');
  if (relative === 'index.html') return '/es';
  if (relative === 'es.html') return '/es';
  if (relative === 'en.html') return '/en';
  return `/${relative.replace(/\.html$/, '')}`;
};

// Blog: slug ES (canónico) ↔ slugEn opcional por post
const BLOG_SLUG_EN = Object.fromEntries(blogPosts.filter(p => p.slugEn).map(p => [p.slug, p.slugEn]));
const BLOG_SLUG_ES = Object.fromEntries(blogPosts.filter(p => p.slugEn).map(p => [p.slugEn, p.slug]));
const findPost = (slug) => slug && blogPosts.find(p => p.slug === slug || p.slugEn === slug);

const localizedSibling = (route, lang) => {
  const page = pageForPath(route);
  if (page) return pagePath(page, lang) ?? route;
  // Blog posts con slug por idioma
  const blogSibling = route.match(/^\/(es|en)\/blog\/(.+)$/);
  if (blogSibling) {
    const s = blogSibling[2];
    const sibling = lang === 'en' ? (BLOG_SLUG_EN[s] || s) : (BLOG_SLUG_ES[s] || s);
    return `/${lang}/blog/${sibling}`;
  }
  // Athlete profiles: /es/atleta/:u ↔ /en/athlete/:u
  const athleteEs = route.match(/^\/es\/atleta\/(.+)$/);
  if (athleteEs && lang === 'en') return `/en/athlete/${athleteEs[1]}`;
  const athleteEn = route.match(/^\/en\/athlete\/(.+)$/);
  if (athleteEn && lang === 'es') return `/es/atleta/${athleteEn[1]}`;
  return route.replace(/^\/(es|en)/, `/${lang}`);
};

const replaceAttribute = (html, selector, value) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(<[^>]*${escapedSelector}[^>]*(?:href|content)=)["'][^"']*["']`, 'i');
  return html.replace(pattern, `$1"${value}"`);
};

// Capturas reales de la app (móvil). Se repiten en generate-sitemap.js (sitemap de imágenes).
const APP_SCREENSHOTS = [
  { url: 'https://reppy.romandev.app/img/screenshots/reppy-inventario-armas-armaduras.webp', es: 'Reppy: inventario con armas, armaduras, cascos y botas con stats RPG', en: 'Reppy: inventory with weapons, armor, helmets and boots with RPG stats' },
  { url: 'https://reppy.romandev.app/img/screenshots/reppy-registro-repeticiones.webp', es: 'Reppy: registro rápido de repeticiones de dominadas, flexiones y más', en: 'Reppy: quick rep logging for pull-ups, push-ups and more' },
  { url: 'https://reppy.romandev.app/img/screenshots/reppy-rutinas-calistenia.webp', es: 'Reppy: rutinas de calistenia para principiantes e intermedios', en: 'Reppy: calisthenics routines for beginners and intermediates' }
];

const softwareAppSchema = (lang, url, description) => ({
  '@type': 'SoftwareApplication',
  name: 'Reppy',
  applicationCategory: 'HealthApplication',
  operatingSystem: 'Web, Android, iOS',
  url,
  description,
  inLanguage: lang === 'en' ? 'en' : 'es',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  screenshot: APP_SCREENSHOTS.map(sc => ({ '@type': 'ImageObject', url: sc.url, caption: lang === 'en' ? sc.en : sc.es })),
  featureList: lang === 'en'
    ? ['Free pull-up counter', 'Push-up tracker', 'Dips counter', 'RPG progression', 'Global leaderboard', 'Streak heatmap', 'Community boss fights']
    : ['Contador de dominadas gratis', 'Tracker de flexiones', 'Contador de fondos', 'Progresión RPG', 'Ranking global', 'Heatmap de racha', 'Boss fights comunitarios']
});

const faqSchema = (faqs) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map(([q, a]) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a }
  }))
});

/** La foto del artículo, y no la tarjeta de redes, para que salga en Google Imágenes. */
const blogPostingSchema = (post, lang, url) => {
  const locale = post.locales[lang] || post.locales.en;
  return {
    '@type': 'BlogPosting',
    headline: locale.title,
    description: locale.excerpt,
    image: [post.image?.startsWith('http') ? post.image : `${BASE_URL}${post.image || '/og-image.png'}`],
    datePublished: post.date,
    dateModified: post.date,
    inLanguage: lang,
    keywords: (locale.keywords || []).join(', '),
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: [{ '@type': post.author?.startsWith('Reppy') ? 'Organization' : 'Person', name: post.author || 'Reppy' }],
    publisher: { '@type': 'Organization', name: 'Reppy', logo: { '@type': 'ImageObject', url: `${BASE_URL}/og-image.png` } }
  };
};

const graph = (...nodes) => JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes });

const LOCALES = { es, en };
const landingFaqs = (lang) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [LOCALES[lang][`faq_q${n}`], LOCALES[lang][`faq_a${n}`]]);

const jsonLdForRoute = (route, lang, canonicalUrl) => {
  const isEn = lang === 'en';

  // Páginas de data/landings.js: sus preguntas son las que se ven en la página. La portada y «app de
  // calistenia» comparten las de los textos de la app (y la portada ya describe la app en index.html).
  const page = pageForPath(route);
  if (page?.[lang].faqs) return graph(softwareAppSchema(lang, canonicalUrl, page[lang].seo.description), faqSchema(page[lang].faqs));
  if (page?.slugs.en === '') return graph(faqSchema(landingFaqs(lang)));
  if (page?.slugs.en === 'calisthenics-app') return graph(softwareAppSchema(lang, canonicalUrl, page[lang].seo.description), faqSchema(landingFaqs(lang)));

  const post = findPost(route.match(/^\/(?:es|en)\/blog\/(.+)$/)?.[1]);
  const posting = post && blogPostingSchema(post, lang, canonicalUrl);

  // Pillar blog: pike push ups. FAQ schema mirroring the "Preguntas Frecuentes" /
  // "FAQ" section of the post content (keep both in sync with blogData.json).
  if (route.endsWith('/blog/pike-push-ups-guia-definitiva') || route.endsWith('/blog/pike-push-ups-ultimate-guide')) {
    const faqs = isEn ? [
      ['What is a pike push up?', 'A push-up variation performed with your hips raised in an inverted "V". That incline shifts the load from the chest to the shoulders and triceps, turning it into a vertical push that needs no equipment.'],
      ['What muscles do pike push ups work?', 'Primarily the anterior and lateral deltoids, plus triceps, upper traps and serratus anterior. The rear delts barely contribute, so pair them with pulling work like australian rows or band face pulls.'],
      ['How many pike push ups should I do?', 'Start with 3-4 sets of 8-12 reps, 2-3 times per week with at least one rest day between sessions. Once you hit a clean 4x12, move to the next progression (feet elevated).'],
      ['Do pike push ups help you get the handstand push up?', 'Yes — they are the standard bridge. Progressing from floor pike to feet-elevated pike brings the movement closer to vertical until the wall handstand push up becomes reachable.']
    ] : [
      ['¿Qué es un pike push up?', 'Es una variante de la flexión que se realiza con las caderas elevadas formando una "V" invertida. Esa inclinación desplaza la carga del pecho hacia los hombros y tríceps, convirtiéndola en un empuje vertical sin material.'],
      ['¿Qué músculos trabajan los pike push ups?', 'Principalmente el deltoides anterior y lateral, junto con tríceps, trapecio superior y serrato anterior. El deltoides posterior apenas interviene, así que combínalos con ejercicios de tirón como el remo australiano o el face pull.'],
      ['¿Cuántos pike push ups debo hacer?', 'Empieza con 3-4 series de 8-12 repeticiones, 2-3 veces por semana con al menos un día de descanso entre sesiones. Cuando llegues a 4x12 limpias, pasa a la siguiente progresión (pies elevados).'],
      ['¿Los pike push ups sirven para llegar al handstand push up?', 'Sí — son el puente estándar. Progresando de pike en suelo a pike con pies elevados acercas el movimiento a la vertical hasta que el handstand push up contra la pared se vuelve alcanzable.']
    ];
    return graph(posting, faqSchema(faqs));
  }

  return posting ? graph(posting) : null;
};

// BreadcrumbList structured data → breadcrumb rich results in Google SERPs.
// Home page returns null (a single-item breadcrumb adds no value).
const breadcrumbJsonLd = (route, lang, canonicalUrl, routeMeta) => {
  const isEn = lang === 'en';
  const items = [{ name: isEn ? 'Home' : 'Inicio', item: `${BASE_URL}/${lang}` }];

  const blogPostMatch = route.match(/^\/(es|en)\/blog\/(.+)$/);
  if (route.endsWith('/blog')) {
    items.push({ name: 'Blog', item: `${BASE_URL}/${lang}/blog` });
  } else if (blogPostMatch) {
    items.push({ name: 'Blog', item: `${BASE_URL}/${lang}/blog` });
    const post = findPost(blogPostMatch[2]);
    const title = post
      ? (post.locales[lang] || post.locales.en).title.replace(/[\u{1F000}-\u{1FFFF}]|[☀-➿]/gu, '').trim()
      : blogPostMatch[2];
    items.push({ name: title, item: canonicalUrl });
  } else if (routeMeta?.title && route !== `/${lang}`) {
    // Landing / SEO / athlete / social pages: strip the " | Reppy" or " — …" suffix
    items.push({ name: routeMeta.title.split(/\s[|—]\s/)[0].trim(), item: canonicalUrl });
  } else {
    return null;
  }

  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.item
    }))
  });
};

const metaForRoute = (route, lang) => {
  const isEnglish = lang === 'en';

  const page = pageForPath(route);
  if (page) return page[lang].seo;

  // Athlete profiles /es/atleta/:username or /en/athlete/:username
  const athleteMatch = route.match(/^\/(es|en)\/(atleta|athlete)\/(.+)$/);
  if (athleteMatch) {
    const username = athleteMatch[3];
    return {
      title: isEnglish ? `${username} — Reppy Athlete Profile` : `${username} — Perfil de Atleta Reppy`,
      description: isEnglish
        ? `View ${username}'s public Reppy profile: total reps, streak, level, RPG attributes and training history.`
        : `Perfil público de ${username} en Reppy: reps totales, racha, nivel, atributos RPG e historial de entrenamiento.`,
      keywords: isEnglish
        ? `${username} reppy, calisthenics athlete profile, pull-up tracker profile, fitness rpg profile`
        : `${username} reppy, perfil atleta calistenia, perfil tracker dominadas, perfil fitness rpg`
    };
  }

  // Blog post routes: /es/blog/:slug or /en/blog/:slug
  const blogMatch = route.match(/^\/(es|en)\/blog\/(.+)$/);
  if (blogMatch) {
    const slug = blogMatch[2];
    const post = findPost(slug);
    if (post) {
      const locale = post.locales[lang] || post.locales.en;
      const rawTitle = locale.title.replace(/[\u{1F000}-\u{1FFFF}]|[☀-➿]/gu, '').trim();
      const title = `${rawTitle} | Reppy`;
      const description = locale.excerpt || '';
      // Branded social card (generated by generate-og-images.js) for og:image/twitter:image.
      const image = `${BASE_URL}/og/blog/${lang}/${slug}.png`;
      const keywords = locale.keywords?.join(', ') || '';
      return {
        title,
        description,
        image,
        imageAlt: rawTitle,
        keywords,
        // Article metadata so the page is typed as og:type=article with the
        // proper Open Graph article:* tags (dates have no separate modified field).
        article: {
          publishedTime: post.date ? new Date(post.date).toISOString() : null,
          modifiedTime: post.date ? new Date(post.date).toISOString() : null,
          author: post.author || 'Reppy',
          section: post.category || ''
        }
      };
    }
  }

  return null;
};

const patchHtml = (filePath) => {
  const route = routeForHtml(filePath);
  const lang = route.startsWith('/en') ? 'en' : 'es';
  const canonicalUrl = `${BASE_URL}${route}`;
  const esUrl = `${BASE_URL}${localizedSibling(route, 'es')}`;
  const enUrl = `${BASE_URL}${localizedSibling(route, 'en')}`;
  const routeMeta = metaForRoute(route, lang);

  let html = fs.readFileSync(filePath, 'utf8');

  html = html.replace(/<html lang="[^"]*"/i, `<html lang="${lang}"`);
  // Keep WebApplication freshness signal current on every build
  html = html.replace(/("dateModified":\s*)"[^"]*"/g, `$1"${BUILD_DATE}"`);
  html = replaceAttribute(html, 'rel="canonical"', canonicalUrl);
  html = replaceAttribute(html, 'hreflang="es"', esUrl);
  html = replaceAttribute(html, 'hreflang="en"', enUrl);
  html = replaceAttribute(html, 'hreflang="x-default"', esUrl);
  html = replaceAttribute(html, 'property="og:url"', canonicalUrl);
  html = replaceAttribute(html, 'name="twitter:url"', canonicalUrl);
  html = replaceAttribute(html, 'property="og:locale"', lang === 'en' ? 'en_US' : 'es_ES');

  if (routeMeta) {
    html = html.replace(/<title>.*?<\/title>/i, `<title>${routeMeta.title}</title>`);
    html = replaceAttribute(html, 'name="title"', routeMeta.title);
    html = replaceAttribute(html, 'name="description"', routeMeta.description);
    html = replaceAttribute(html, 'property="og:title"', routeMeta.title);
    html = replaceAttribute(html, 'property="og:description"', routeMeta.description);
    html = replaceAttribute(html, 'name="twitter:title"', routeMeta.title);
    html = replaceAttribute(html, 'name="twitter:description"', routeMeta.description);
    if (routeMeta.image) {
      html = replaceAttribute(html, 'property="og:image"', routeMeta.image);
      html = replaceAttribute(html, 'name="twitter:image"', routeMeta.image);
    }
    if (routeMeta.imageAlt) {
      html = replaceAttribute(html, 'property="og:image:alt"', routeMeta.imageAlt);
      html = replaceAttribute(html, 'name="twitter:image:alt"', routeMeta.imageAlt);
    }
    if (routeMeta.keywords) {
      html = replaceAttribute(html, 'name="keywords"', routeMeta.keywords);
    }
    if (routeMeta.article) {
      // Blog posts are articles, not generic web pages.
      html = replaceAttribute(html, 'property="og:type"', 'article');
      if (!html.includes('property="article:published_time"')) {
        const a = routeMeta.article;
        const tags = [
          a.publishedTime && `<meta property="article:published_time" content="${a.publishedTime}" />`,
          a.modifiedTime && `<meta property="article:modified_time" content="${a.modifiedTime}" />`,
          a.author && `<meta property="article:author" content="${a.author}" />`,
          a.section && `<meta property="article:section" content="${a.section}" />`
        ].filter(Boolean).join('\n    ');
        if (tags) html = html.replace('</head>', `    ${tags}\n  </head>`);
      }
    }
  }

  const jsonLd = jsonLdForRoute(route, lang, canonicalUrl);
  if (jsonLd && !html.includes('landing-jsonld')) {
    html = html.replace('</head>', `<script id="landing-jsonld" type="application/ld+json">${jsonLd}</script></head>`);
  }

  const breadcrumb = breadcrumbJsonLd(route, lang, canonicalUrl, routeMeta);
  if (breadcrumb && !html.includes('breadcrumb-jsonld')) {
    html = html.replace('</head>', `<script id="breadcrumb-jsonld" type="application/ld+json">${breadcrumb}</script></head>`);
  }

  fs.writeFileSync(filePath, html);
};

const walkHtml = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkHtml(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      patchHtml(fullPath);
    }
  }
};

if (!fs.existsSync(distDir)) {
  console.error(`[SEO] Missing dist directory: ${distDir}`);
  process.exit(1);
}

const missing = PAGE_PATHS.filter((route) => !fs.existsSync(path.join(distDir, `${route}.html`)));
if (missing.length) {
  console.error(`[SEO] Páginas de src/data/landings.js que no están en router.js: ${missing.join(', ')}`);
  process.exit(1);
}

walkHtml(distDir);
console.log(`[SEO] Patched SSG HTML files. Blog posts indexed: ${blogPosts.length}`);
