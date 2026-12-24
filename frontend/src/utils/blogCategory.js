// Las categorías del blog son slugs en español («nutricion», «habitos»…): se
// muestran traducidas. 'nutrición' (con tilde) existe en un artículo y es la misma.
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** El tema de un artículo, siempre escrito igual. */
export const blogTopic = (post) => plain(post.category);

export const blogCategoryLabel = (i18n, slug) => {
  const key = `blog_cat_${plain(slug)}`;
  const label = i18n.t(key);
  return label === key ? slug : label;
};
