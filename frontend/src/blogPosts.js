import articles from 'virtual:blog-articles';
import { blogPosts } from './blogIndex';
import { postSlugFor } from './blogSlugs';

// Los artículos del blog (`backend/blogData.json`). El índice, con títulos y resúmenes, está en
// blogIndex.js; el texto de cada uno se descarga al abrirlo, ya convertido en HTML al compilar
// (scripts/blog/plugin.js).
const loaded = new Map();
const keyOf = (post, lang) => `${post.slug}/${post.locales[lang] ? lang : 'en'}`;

/** Busca un artículo por cualquiera de sus direcciones, la española o la inglesa. */
export const findPostBySlug = (slug) => blogPosts.find((post) => post.slug === slug || post.slugEn === slug);

/** El texto de un artículo que ya se ha abierto: `{ html, toc }`. */
export const articleOf = (post, lang) => loaded.get(keyOf(post, lang));

/**
 * Lo que hace router.js antes de enseñar un artículo: descargarlo. Devuelve sus direcciones y sus
 * textos para buscadores, o `{ redirect }` si no existe o la dirección es la del otro idioma.
 */
export async function openArticle(slug, lang) {
  const post = findPostBySlug(slug);
  if (!post) return { redirect: `/${lang}/blog` };
  const paths = { es: `/es/blog/${postSlugFor(post, 'es')}`, en: `/en/blog/${postSlugFor(post, 'en')}` };
  if (slug !== postSlugFor(post, lang)) return { redirect: paths[lang] };
  const key = keyOf(post, lang);
  if (!loaded.has(key)) loaded.set(key, (await articles[key]()).default);
  const { title, excerpt } = post.locales[lang] ?? post.locales.en;
  return { paths, seo: { title: `${title} | Reppy`, description: excerpt } };
}
