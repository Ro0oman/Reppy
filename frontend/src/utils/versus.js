// Cómo va cada parte de un duelo (fila de pvp_fights) y de un reto de 24 horas, para Versus.vue.
// Con `me` (id de quien mira), si participa sale siempre en primer lugar.

const sidesOf = (row, me, values) => {
  const sides = [
    { id: row.challenger_id, name: row.challenger_name, avatar: row.challenger_avatar, ...values[0] },
    { id: row.challenged_id, name: row.challenged_name, avatar: row.challenged_avatar, ...values[1] },
  ].map((side) => ({ ...side, won: Boolean(row.winner_id) && row.winner_id === side.id }));
  return me && me === row.challenged_id ? sides.reverse() : sides;
};

/** La vida que le queda a cada uno. */
export const duelSides = (fight, i18n, me) => sidesOf(fight, me, [{ hp: fight.hp1, damage: fight.damage1 }, { hp: fight.hp2, damage: fight.damage2 }]).map(({ hp, ...side }) => {
  const percent = (Math.max(0, hp) / fight.max_hp) * 100;
  return { ...side, value: i18n.n(Math.max(0, hp), 0), unit: i18n.t('pvp_life_unit'), percent, tone: percent > 50 ? 'success' : percent > 20 ? 'warn' : 'danger' };
});

/** Lo que lleva cada uno hacia la meta. */
export const challengeSides = (challenge, i18n, me) => sidesOf(challenge, me, [{ score: challenge.challenger_score }, { score: challenge.challenged_score }]).map(({ score, ...side }) => ({
  ...side,
  value: i18n.n(score, 0),
  unit: i18n.t(challenge.goal_type === 'damage' ? 'ch24_of_damage' : 'ch24_of_reps', { n: i18n.n(challenge.goal_value, 0) }),
  percent: (Number(score || 0) / Number(challenge.goal_value || 1)) * 100,
}));
