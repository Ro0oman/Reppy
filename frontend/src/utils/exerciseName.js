// Ejercicios de serie que se guardaron con el nombre escrito en español: se traducen por su slug.
const SPANISH_ONLY = ['assisted_pullups', 'dead_hang', 'incline_pushups', 'inverted_rows', 'negative_pullups', 'plank', 'scapular_pulls', 'scapular_pushups'];

// Importado de Hevy sin nombre: su slug (`hevy_1A2B…`) no le dice nada a nadie.
const NAMELESS = /^hevy_/i;

/**
 * Nombre de un ejercicio tal como se enseña. `titleKey` es una clave de i18n (`ex_…`) o el nombre
 * escrito a mano; si falta, o repite el slug, se traduce el slug.
 */
export function exerciseName(t, titleKey, slug = '') {
  if (SPANISH_ONLY.includes(slug)) return t(`ex_${slug}`);
  const key = titleKey || slug;
  if (NAMELESS.test(key)) return t('ex_imported_generic');
  if (key !== slug && !key.startsWith('ex_')) return key;
  const name = t(key);
  return name === key ? key.replace(/_/g, ' ') : name;
}

/** La descripción: un texto escrito a mano o una clave `ex_…`. */
export const exerciseText = (t, text) => (text?.startsWith('ex_') ? t(text) : text);
