import {
  Bell, BicepsFlexed, CircleCheckBig, Flame, MessageSquare, Package, ScrollText, Skull, Swords, Target, Trophy, UserPlus,
} from 'lucide-vue-next';

// Icono y color de cada tipo de aviso. La página que abre la decide el servidor (`url`):
// backend/utils/notifications.js. Lo que dice está en backend/utils/notificationTexts.js.
const KINDS = {
  LIKE: { icon: BicepsFlexed, color: 'text-amber-500' },
  COMMENT: { icon: MessageSquare, color: 'text-primary-500' },
  FRIEND_ADDED: { icon: UserPlus, color: 'text-emerald-500' },
  PVP_CHALLENGE: { icon: Swords, color: 'text-primary-500' },
  PVP_ACCEPTED: { icon: Swords, color: 'text-emerald-500' },
  CHALLENGE_RECEIVED: { icon: Swords, color: 'text-amber-500' },
  CHALLENGE_ACCEPTED: { icon: Swords, color: 'text-emerald-500' },
  LEVEL_UP: { icon: Trophy, color: 'text-yellow-500' },
  NEW_CHEST: { icon: Package, color: 'text-green-500' },
  BOSS_DEFEATED: { icon: Skull, color: 'text-red-500' },
  STREAK_REWARD: { icon: Flame, color: 'text-orange-500' },
  MISSION_COMPLETED: { icon: Target, color: 'text-emerald-500' },
  QUEST_COMPLETED: { icon: CircleCheckBig, color: 'text-emerald-500' },
  QUEST_FAILED: { icon: ScrollText, color: 'text-red-500' },
};

export const notificationKind = (type) => KINDS[type] ?? { icon: Bell, color: 'text-muted' };
