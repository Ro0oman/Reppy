import fs from 'node:fs';
import { renderArticle } from './render.js';

const ID = 'virtual:blog-articles';

/**
 * Cada artículo, en cada idioma, es un módulo propio con el HTML ya hecho: quien lee uno no descarga
 * los demás (medio mega) ni el conversor de Markdown. `virtual:blog-articles` exporta
 * `{ 'slug/es': () => import(…) }`; lo usa src/blogPosts.js.
 */
export default function blogArticles(file) {
  let posts;
  const read = () => { posts ??= JSON.parse(fs.readFileSync(file, 'utf8')); return posts; };
  return {
    name: 'blog-articles',
    resolveId: (id) => (id === ID || id.startsWith(`${ID}/`) ? `\0${id}` : null),
    load(id) {
      if (id === `\0${ID}`) {
        const entries = read().flatMap(({ slug, locales }) => Object.keys(locales).map((lang) => `'${slug}/${lang}': () => import('${ID}/${lang}/${slug}'),`));
        return `export default {\n${entries.join('\n')}\n};`;
      }
      if (!id.startsWith(`\0${ID}/`)) return null;
      const [lang, slug] = id.slice(ID.length + 2).split('/');
      return `export default ${JSON.stringify(renderArticle(read().find((post) => post.slug === slug).locales[lang].content))};`;
    },
  };
}
