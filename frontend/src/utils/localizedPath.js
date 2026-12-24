/**
 * La misma página en otro idioma, o null si no existe. Las que cambian de dirección según el
 * idioma (contador-dominadas / pull-up-counter) lo dicen en `meta.slugs`.
 */
export const localizedPath = (route, lang) => {
  const [, , , ...rest] = route.path.split('/');
  const { slugs } = route.meta;
  if (!slugs) return route.path.replace(/^\/(es|en)(?=\/|$)/, `/${lang}`);
  return slugs[lang] ? ['', lang, slugs[lang], ...rest].join('/') : null;
};
