// Aplica en el cliente los metadatos de una ruta. Es la ÚNICA función que toca
// el <head>: la usan el router (páginas fijas y artículos) y PublicProfile. Los
// valores salen de src/data/seoMeta.js, igual que los del HTML estático
// (scripts/fix-ssg-seo.js), para que el JS no cambie lo que ya venía servido.
import { BASE_URL, localizedSibling } from '@/data/seoMeta';

const INDEX = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const DEFAULT_IMAGE = `${BASE_URL}/og-image.png`;

// La misma página en cada idioma. La lee el botón de idioma de PublicNav.vue.
let alternates = null;
export const alternatePath = (lang) => alternates?.[lang] || null;

const upsert = (selector, tag, attrs, valueAttr, value) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute(valueAttr, value);
};
const meta = (name, value) => upsert(`meta[name="${name}"]`, 'meta', { name }, 'content', value);
const og = (property, value) => upsert(`meta[property="${property}"]`, 'meta', { property }, 'content', value);
const link = (selector, attrs, href) => upsert(selector, 'link', attrs, 'href', href);

export function applySeo({ path, title, description, noindex = false, image = DEFAULT_IMAGE, type = 'website', es, en }) {
  alternates = { es: es || localizedSibling(path, 'es'), en: en || localizedSibling(path, 'en') };
  if (typeof document === 'undefined') return;

  const lang = path.startsWith('/en') ? 'en' : 'es';
  const url = `${BASE_URL}${path}`;
  document.documentElement.setAttribute('lang', lang);
  document.title = title;
  meta('description', description);
  meta('robots', noindex ? 'noindex, follow' : INDEX);
  og('og:type', type);
  og('og:url', url);
  og('og:title', title);
  og('og:description', description);
  og('og:image', image);
  og('og:locale', lang === 'en' ? 'en_US' : 'es_ES');
  og('og:locale:alternate', lang === 'en' ? 'es_ES' : 'en_US');
  meta('twitter:title', title);
  meta('twitter:description', description);
  meta('twitter:image', image);

  // Una página que no se indexa no declara canonical ni idiomas.
  if (noindex) {
    document.head.querySelectorAll('link[rel="canonical"], link[hreflang]').forEach((el) => el.remove());
    return;
  }
  link('link[rel="canonical"]', { rel: 'canonical' }, url);
  link('link[hreflang="es"]', { rel: 'alternate', hreflang: 'es' }, `${BASE_URL}${alternates.es}`);
  link('link[hreflang="en"]', { rel: 'alternate', hreflang: 'en' }, `${BASE_URL}${alternates.en}`);
  link('link[hreflang="x-default"]', { rel: 'alternate', hreflang: 'x-default' }, `${BASE_URL}${alternates.es}`);
}
