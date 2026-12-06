// Número romano (1 → I). Fuera de 1..3999 devuelve el número tal cual (o vacío si es 0).
// Espejo de `toRoman` en backend/utils/prestige.js.
const MAP = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

export function toRoman(value) {
  let n = Math.floor(Number(value) || 0);
  if (n <= 0) return '';
  if (n >= 4000) return String(n);
  let out = '';
  for (const [v, s] of MAP) {
    while (n >= v) { out += s; n -= v; }
  }
  return out;
}

// Escala visual del prestigio: más vueltas, llamas más grandes y de otro color.
//  1-2 brasa · 3-4 hoguera · 5-7 incendio · 8+ fuego blanco
export function prestigeTier(level) {
  const n = Number(level) || 0;
  if (n <= 0) return 0;
  if (n <= 2) return 1;
  if (n <= 4) return 2;
  if (n <= 7) return 3;
  return 4;
}
