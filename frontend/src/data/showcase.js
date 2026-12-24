// Los ejercicios que se pueden probar sin cuenta, en la portada y en los contadores, con los
// valores de la tabla `exercises`. `stats`: los atributos que suben (backend/utils/stats.js).
export const SHOWCASE_EXERCISES = {
  pullups: { name: 'lp_ex_pullups', coins: 1, difficulty_multiplier: 1, stats: ['str', 'end'] },
  pushups: { name: 'lp_ex_pushups', coins: 1, difficulty_multiplier: 1, stats: ['str', 'end'] },
  dips: { name: 'lp_ex_dips', coins: 2, difficulty_multiplier: 1.2, stats: ['str', 'end'] },
  weighted_pullups: { name: 'lp_ex_weighted', coins: 3, difficulty_multiplier: 1.5, stats: ['str', 'dex', 'end'] },
  muscleups: { name: 'lp_ex_muscleups', coins: 5, difficulty_multiplier: 2, stats: ['str', 'dex', 'end'] },
};
