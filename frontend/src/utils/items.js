// Objetos: qué son, qué dan y cuánto cuestan. Lo comparten la tienda, el inventario y la batalla.
import { useI18nStore } from '@/stores/i18n';
import { normalizeStats } from '@/composables/useItemUpgrade';
import { formatDuration } from '@/utils/duration';
import { rarityLabel } from '@/utils/rarity';
import { isRouletteTicket } from '@/utils/rouletteTicket';

/** Equipo de combate, por hueco. */
export const GEAR_TYPES = ['head', 'weapon', 'armor', 'boots'];
/** Lo que solo cambia tu aspecto. */
export const COSMETIC_TYPES = ['title', 'border', 'avatar', 'background', 'post_background'];
// Los atributos que cuentan en el daño (backend/utils/stats.js). Hay objetos viejos con `agi` o
// `pwr`, que ya no hacen nada: no se enseñan.
const STATS = ['str', 'dex', 'end', 'vig', 'int', 'fth', 'cha'];

export const isGear = (item) => GEAR_TYPES.includes(item?.type);
export const isCosmetic = (item) => COSMETIC_TYPES.includes(item?.type);
export const isConsumable = (item) => item?.type === 'consumable';

/** Id del objeto. Las ofertas del día y las filas del inventario tienen además el suyo propio. */
export const itemId = (item) => item?.item_id || item?.id;

export const statLabel = (stat) => useI18nStore().t(`stat_name_${stat}`);
export const typeLabel = (item) => useI18nStore().t(isRouletteTicket(item) ? 'item_type_ticket' : `ui_${item.type}`);
/** «Raro · Botas» */
export const kindLabel = (item) => `${rarityLabel(item.rarity)} · ${typeLabel(item)}`;

/** Atributos que da: [{ stat, value }], del que más al que menos. */
export const statsOf = (item) => {
  const stats = normalizeStats(item?.stats);
  return STATS.map((stat) => ({ stat, value: Number(stats[stat]) || 0 }))
    .filter(({ value }) => value !== 0)
    .sort((a, b) => b.value - a.value);
};
const signed = (value) => `${value > 0 ? '+' : ''}${value}`;
/** «+5 Destreza · +3 Resistencia» */
export const statLine = (item) => statsOf(item).map(({ stat, value }) => `${signed(value)} ${statLabel(stat)}`).join(' · ');

/** Atributo a atributo, frente a lo que se lleva: [{ stat, from, to, diff }]. */
export const compareStats = (item, equipped) => {
  const now = normalizeStats(equipped?.stats);
  const next = normalizeStats(item?.stats);
  return STATS.map((stat) => ({ stat, from: Number(now[stat]) || 0, to: Number(next[stat]) || 0 }))
    .filter(({ from, to }) => from || to)
    .map((row) => ({ ...row, diff: row.to - row.from }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
};

/** Lo que cambiaría el daño medio al ponérselo («+12,5 %»), o '' si nada. Lo calcula el servidor. */
export const damageChange = (item) => {
  const change = Number(item?.damage_change) || 0;
  return change ? `${change > 0 ? '+' : '−'}${useI18nStore().pct(Math.abs(change))}` : '';
};
/** «+12,5 % de daño» */
export const damageChangeLabel = (item) => damageChange(item) && useI18nStore().t('item_damage_change', { n: damageChange(item) });

/** Qué hace una poción: { effect: «+60 % de daño», duration: «3 h» }. */
export const effectOf = (item) => {
  const i18n = useI18nStore();
  if (isRouletteTicket(item)) return { effect: i18n.t('item_effect_spin'), duration: '' };
  const stats = normalizeStats(item?.stats);
  const multiplier = Number(stats.multiplier || stats.damage_multiplier) || 0;
  const effects = STATS
    .map((stat) => ({ stat, value: Number(stats[`${stat}_bonus`] || stats[stat]) || 0 }))
    .filter(({ value }) => value)
    .map(({ stat, value }) => `${signed(value)} ${statLabel(stat)}`);
  if (multiplier > 1) effects.unshift(i18n.t('item_damage_change', { n: `+${i18n.pct((multiplier - 1) * 100, 0)}` }));
  // Sin duración propia, el servidor pone una hora (backend/shop.js).
  return { effect: effects.join(' · '), duration: formatDuration(Number(stats.duration) || 3600) };
};
/** «+60 % de daño · 3 h» */
export const effectLine = (item) => Object.values(effectOf(item)).filter(Boolean).join(' · ');

export const priceOf = (item) => ({ coins: Number(item?.price) || 0, gems: Number(item?.price_gems) || 0 });
/** Lo que le falta a `user` para pagarlo: { coins, gems }, los dos a 0 si le llega. */
export const shortfall = (item, user) => {
  const { coins, gems } = priceOf(item);
  return { coins: Math.max(0, coins - (user?.reppy_coins || 0)), gems: Math.max(0, gems - (user?.reppy_gems || 0)) };
};
export const canAfford = (item, user) => {
  const missing = shortfall(item, user);
  return missing.coins === 0 && missing.gems === 0;
};
/** «Te faltan 230 monedas y 4 gemas» */
export const shortfallLabel = (item, user) => {
  const i18n = useI18nStore();
  const { coins, gems } = shortfall(item, user);
  const parts = [coins && i18n.tn('reward_coins', coins), gems && i18n.tn('reward_gems', gems)].filter(Boolean);
  return parts.length ? i18n.t('item_missing', { what: i18n.list(parts) }) : '';
};
