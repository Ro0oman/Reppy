import { Coins, Dumbbell, FlaskConical, Flame, Moon, Swords, ThumbsUp, Trophy } from 'lucide-vue-next';

// Lo que comparten las misiones del panel y las de su página.

export const isClaimable = (mission) => !!mission.is_completed && !mission.is_claimed;

export const missionPercent = (mission) => {
  if (mission.is_completed) return 100;
  const goal = Math.max(1, Number(mission.goal_value) || 1);
  return Math.max(0, Math.min(100, Math.floor((Number(mission.current_value || 0) / goal) * 100)));
};

export const missionIcon = ({ goal_type: type = '' }) => {
  if (type === 'streak') return Flame;
  if (type === 'damage') return Swords;
  if (type === 'social_likes') return ThumbsUp;
  if (type.startsWith('buy_')) return Coins;
  if (type === 'use_consumable') return FlaskConical;
  if (type === 'night_owl') return Moon;
  if (type.startsWith('xp_') || type === 'reps') return Dumbbell;
  return Trophy;
};

// Objetivos con explicación propia (goal_howto_*); el resto usa la descripción de la misión.
const HOWTO = new Set(['reps', 'damage', 'streak', 'xp_str', 'xp_pwr', 'xp_end', 'xp_agi', 'social_likes', 'buy_any',
  'buy_legendary', 'use_consumable', 'night_owl', 'personal_record']);

export const missionHint = (mission, i18n) => (HOWTO.has(mission.goal_type)
  ? i18n.tn(`goal_howto_${mission.goal_type}`, mission.goal_value)
  : i18n.t(mission.description_key || 'goal_howto_fallback'));

/** «100 monedas · 5 gemas · 100 XP» */
export const rewardText = ({ reward_coins: coins, reward_gems: gems, reward_xp: xp }, i18n) => [
  Number(coins) > 0 && i18n.tn('reward_coins', coins),
  Number(gems) > 0 && i18n.tn('reward_gems', gems),
  Number(xp) > 0 && i18n.t('reward_xp', { n: xp }),
].filter(Boolean).join(' · ');
