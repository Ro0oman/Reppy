import { Marked } from 'marked';
import { FIGURES } from './figures.js';

const anchor = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** El Markdown de un artículo → `{ html, toc }`. Sin su título, que lo pone la página. */
export function renderArticle(markdown) {
  const toc = [];
  const used = {};
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens, this.parser.textRenderer);
        const base = anchor(text);
        used[base] = (used[base] ?? 0) + 1;
        const id = used[base] > 1 ? `${base}-${used[base]}` : base;
        if (depth === 2) toc.push({ id, text });
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const outside = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
        return `<a href="${href}"${outside}>${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
  const html = marked.parse(markdown.replace(/^# .*\n?/, ''))
    .replace(/<!--INFOGRAPHIC:([\w-]+?)-->/g, (_, key) => {
      if (!FIGURES[key]) throw new Error(`No existe la infografía «${key}» (scripts/blog/figures.js)`);
      return FIGURES[key];
    })
    .replaceAll('<table>', '<div class="article__table"><table>')
    .replaceAll('</table>', '</table></div>');
  return { html, toc };
}
