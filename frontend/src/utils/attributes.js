import { BookOpen, Crosshair, Dumbbell, Flame, MessageCircle, Repeat, Swords } from 'lucide-vue-next';

/** Los siete atributos y dónde se suben. Lo que hace cada uno está en `attr_does_*` y `attr_gain_*`,
 *  con las cifras de `backend/utils/damage.js` y `backend/utils/stats.js`. */
export const ATTRIBUTES = [
  { key: 'str', icon: Dumbbell, route: 'dashboard', action: 'lp_cta_continue' },
  { key: 'dex', icon: Crosshair, route: 'dashboard', action: 'lp_cta_continue' },
  { key: 'end', icon: Repeat, route: 'dashboard', action: 'lp_cta_continue' },
  { key: 'vig', icon: Flame, route: 'dashboard', action: 'lp_cta_continue' },
  { key: 'int', icon: BookOpen, route: 'codex', action: 'attr_go_guides' },
  { key: 'fth', icon: Swords, route: 'battle', action: 'boss_go_battle' },
  { key: 'cha', icon: MessageCircle, route: 'social', action: 'attr_go_feed' },
];

/** Nivel (con lo que suman el equipo y las pociones) y XP de cada atributo de una persona. */
export const attributesOf = (user) => ATTRIBUTES.map((attribute) => ({
  ...attribute,
  level: user?.[`${attribute.key}_lvl`] || 1,
  bonus: user?.[`${attribute.key}_bonus_lvl`] || 0,
  xp: user?.[`${attribute.key}_xp_into_level`] || 0,
  next: user?.[`${attribute.key}_xp_for_next_level`] || 100,
}));

export const attributePercent = ({ xp, next }) => Math.min(100, (xp / next) * 100);
