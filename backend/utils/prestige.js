// Nivel de prestigio de un usuario: veces que ha completado la campaña y vuelto a empezar
// (New Game+). Es el mayor `prestige_level` de sus runs, activos o archivados, así que
// quien está en la vuelta N tiene prestigio N. 0 = nunca ha prestigiado.
//
// Se usa como subconsulta en las queries de perfil, feed y clasificación para pintar
// el aura y el número romano. `alias` es el alias de la tabla `users` en esa query.
export const prestigeSql = (alias = 'u') =>
  `(SELECT COALESCE(MAX(cr.prestige_level), 0)::int FROM campaign_runs cr WHERE cr.user_id = ${alias}.id) AS prestige_level`;

// Número romano (1 → I). Más allá de 3999 no tiene sentido; se devuelve en arábigo.
export function toRoman(n) {
  n = Math.floor(Number(n) || 0);
  if (n <= 0 || n >= 4000) return n > 0 ? String(n) : '';
  const map = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
