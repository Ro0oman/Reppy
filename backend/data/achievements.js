/**
 * Logros. Fuente única: la consumen el cálculo (utils/achievements.js), el seed de los
 * títulos-recompensa y la API. El progreso NO se guarda: se calcula con SQL desde datos
 * que ya existen; solo se guarda cuándo se desbloqueó cada logro.
 *
 * Las recompensas NUNCA son dinero: un logro es una insignia, y los de más mérito dan
 * además un título exclusivo (`title`). `tier` pinta la insignia y la clase del título:
 * 1 bronce · 2 plata · 3 oro · 4 carmesí · 5 prismático.
 *
 * Métricas disponibles: total_reps, level, prestige, kills, species, training_days,
 * best_streak, friends.
 */
export const ACHIEVEMENTS = [
  // Repeticiones
  { key: 'reps_100', metric: 'total_reps', target: 100, tier: 1 },
  { key: 'reps_1000', metric: 'total_reps', target: 1000, tier: 2 },
  { key: 'reps_10000', metric: 'total_reps', target: 10000, tier: 3, title: { name: 'Incansable', description: 'Más de 10.000 repeticiones registradas.' } },
  { key: 'reps_50000', metric: 'total_reps', target: 50000, tier: 5, title: { name: 'Leyenda de las reps', description: 'Más de 50.000 repeticiones. Esto ya es un estilo de vida.' } },
  // Nivel
  { key: 'level_10', metric: 'level', target: 10, tier: 1 },
  { key: 'level_25', metric: 'level', target: 25, tier: 2 },
  { key: 'level_50', metric: 'level', target: 50, tier: 3, title: { name: 'Veterano', description: 'Nivel 50 alcanzado.' } },
  { key: 'level_75', metric: 'level', target: 75, tier: 4 },
  { key: 'level_100', metric: 'level', target: 100, tier: 5, title: { name: 'Centenario', description: 'Nivel 100. Casi nadie llega.' } },
  // Prestigio
  { key: 'prestige_1', metric: 'prestige', target: 1, tier: 3 },
  { key: 'prestige_3', metric: 'prestige', target: 3, tier: 4 },
  { key: 'prestige_10', metric: 'prestige', target: 10, tier: 5, title: { name: 'Eterno', description: 'Diez prestigios. Ya no hay camino que te quede grande.' } },
  // Campaña
  { key: 'kills_50', metric: 'kills', target: 50, tier: 1 },
  { key: 'kills_500', metric: 'kills', target: 500, tier: 3 },
  { key: 'kills_5000', metric: 'kills', target: 5000, tier: 5, title: { name: 'Exterminador', description: '5.000 enemigos derrotados en la campaña.' } },
  { key: 'species_10', metric: 'species', target: 10, tier: 2 },
  { key: 'species_25', metric: 'species', target: 25, tier: 4 },
  // Constancia
  { key: 'days_30', metric: 'training_days', target: 30, tier: 2 },
  { key: 'days_100', metric: 'training_days', target: 100, tier: 3 },
  { key: 'days_365', metric: 'training_days', target: 365, tier: 5, title: { name: 'Año de hierro', description: '365 días distintos entrenando.' } },
  { key: 'streak_7', metric: 'best_streak', target: 7, tier: 1 },
  { key: 'streak_30', metric: 'best_streak', target: 30, tier: 3 },
  { key: 'streak_100', metric: 'best_streak', target: 100, tier: 5, title: { name: 'Constante', description: '100 días seguidos entrenando.' } },
  // Social
  { key: 'friends_1', metric: 'friends', target: 1, tier: 1 },
  { key: 'friends_10', metric: 'friends', target: 10, tier: 3 },
];

export const TIER_TITLE_CSS = { 1: 'title-renacido-i', 2: 'title-renacido-ii', 3: 'title-renacido-iii', 4: 'title-renacido-iv', 5: 'title-renacido-v' };
export const TIER_TITLE_RARITY = { 1: 'rare', 2: 'especial', 3: 'especial', 4: 'legendary', 5: 'calistenico' };
