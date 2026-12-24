// Índice del blog: lo que hace falta para listar los artículos, sin su texto. Lo genera
// `scripts/generate-blog-index.js` en el build. El texto de uno se abre con `@/blogPosts`.
import blogIndexData from './blogIndex.json';

export const blogPosts = blogIndexData;
export default blogIndexData;

/** Los que ya han salido: primero las guías principales y luego los más nuevos. */
export const publishedPosts = (today) => blogIndexData
  .filter((post) => post.date <= today)
  .sort((a, b) => Boolean(b.isPillar) - Boolean(a.isPillar) || b.date.localeCompare(a.date));
