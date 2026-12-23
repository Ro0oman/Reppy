// Pociones haciendo efecto. Lo usan el panel, el inventario y la batalla.
import { useI18nStore } from '@/stores/i18n';
import { formatClock } from '@/utils/duration';

const STATS = ['str', 'dex', 'end', 'vig', 'int', 'fth'];

/** Efectos en marcha de `user` en el instante `now` (ms): [{ type, effect: «+25 Destreza», timeLeft: «29:58» }]. */
export function activeBoosts(user, now) {
  if (!user) return [];
  const i18n = useI18nStore();
  const boosts = [];
  const add = (type, expiry, effect) => {
    const left = new Date(expiry) - now;
    if (left > 0) boosts.push({ type, effect, timeLeft: formatClock(left / 1000) });
  };
  if (user.damage_multiplier_expiry) {
    const percent = ((parseFloat(user.damage_multiplier) || 1) - 1) * 100;
    add('multiplier', user.damage_multiplier_expiry, i18n.t('item_damage_change', { n: `+${i18n.pct(percent, 0)}` }));
  }
  // `stat_buffs`: { dex: { value, expiry }, … }
  for (const stat of STATS) {
    const buff = user.stat_buffs?.[stat];
    if (buff?.expiry) add(stat, buff.expiry, `+${buff.value} ${i18n.t(`stat_name_${stat}`)}`);
  }
  return boosts;
}
