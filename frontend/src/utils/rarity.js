/**
 * Fuente ÚNICA de la lógica de rareza del frontend (label, color, clases).
 *
 * Antes esto vivía duplicado en 10+ componentes, cada copia con su propio
 * `switch` y su propia paleta: `legendary` era ámbar en unos sitios, naranja en
 * otros y `primary` en otros; `epic`/`especial` se trataban distinto según el
 * componente, `cosmico` sólo lo conocían dos, y varias copias devolvían strings
 * en español fijo aunque el usuario estuviera en inglés.
 *
 * En pantalla, la rareza es un punto o un borde de su color (`.os-rarity`), sin brillos.
 *
 * IMPORTANTE — rarezas en español: `common` < `rare` < `especial` < `legendary`
 * < `calistenico` (más `cosmico`, por encima de todo). `epic`/`special`/
 * `calisthenic`/`cosmic` son alias que aún llegan de datos viejos y se
 * normalizan aquí; ningún componente debería volver a compararlos a mano.
 */
import { useI18nStore } from '@/stores/i18n';

/** Rarezas canónicas, de menor a mayor. */
export const RARITIES = ['common', 'rare', 'especial', 'legendary', 'calistenico', 'cosmico'];

// Alias que aparecen en datos antiguos (seeds en inglés, columnas sin migrar).
const ALIASES = {
  epic: 'especial',
  special: 'especial',
  calisthenic: 'calistenico',
  cosmic: 'cosmico',
};

/** Normaliza cualquier variante a una rareza canónica. Desconocida → `common`. */
export function normalizeRarity(rarity) {
  const r = String(rarity ?? '').trim().toLowerCase();
  const canonical = ALIASES[r] || r;
  return RARITIES.includes(canonical) ? canonical : 'common';
}

const I18N_KEYS = {
  common: 'rarity_common',
  rare: 'rarity_rare',
  especial: 'rarity_special',
  legendary: 'rarity_legendary',
  calistenico: 'rarity_calisthenic',
  cosmico: 'rarity_cosmico',
};

/** Etiqueta traducida de la rareza (es/en). Nunca devuelve español fijo. */
export function rarityLabel(rarity) {
  const i18n = useI18nStore();
  return i18n.t(I18N_KEYS[normalizeRarity(rarity)]);
}

/** El color de cada rareza. */
const COLORS = {
  common: '#94a3b8',
  rare: '#60a5fa',
  especial: '#a855f7',
  legendary: '#f59e0b',
  calistenico: '#ccff00',
  cosmico: '#a78bfa',
};
export function rarityColor(rarity) {
  return COLORS[normalizeRarity(rarity)];
}

/** Orden numérico, por si hay que comparar u ordenar por rareza. */
export function rarityRank(rarity) {
  return RARITIES.indexOf(normalizeRarity(rarity));
}
