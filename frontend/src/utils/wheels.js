// Los premios de las dos ruletas, en el orden en que se dibujan. Tienen que ser los de
// ROULETTE_PRIZES y DAILY_PRIZES (backend/roulette.js): mismo `id`, para que la rueda pare en su
// sitio, y `size` (grados) = peso × 3,6. Lo comprueba backend/tests/roulette.test.mjs.
export const WHEELS = {
  quick: [
    { id: 0, type: 'coins', value: 40, size: 153 },
    { id: 1, type: 'coins', value: 75, size: 64.8 },
    { id: 2, type: 'coins', value: 120, size: 36 },
    { id: 3, type: 'coins', value: 200, size: 21.6 },
    { id: 4, type: 'coins', value: 350, size: 10.8 },
    { id: 5, type: 'coins', value: 600, size: 3.6 },
    { id: 10, type: 'gems', value: 2, size: 36 },
    { id: 6, type: 'consumable', rarity: 'common', size: 21.6 },
    { id: 7, type: 'chest', rarity: 'level', size: 7.2 },
    { id: 8, type: 'chest', rarity: 'boss', size: 3.6 },
    { id: 9, type: 'chest', rarity: 'epic', size: 1.8 },
  ],
  daily: [
    { id: 0, type: 'consumable', rarity: 'common', size: 144 },
    { id: 1, type: 'coins', value: 250, size: 79.2 },
    { id: 2, type: 'consumable', rarity: 'rare', size: 54 },
    { id: 3, type: 'gems', value: 5, size: 36 },
    { id: 4, type: 'chest', rarity: 'level', size: 21.6 },
    { id: 5, type: 'consumable', rarity: 'especial', size: 14.4 },
    { id: 6, type: 'chest', rarity: 'boss', size: 7.2 },
    { id: 7, type: 'consumable', rarity: 'legendary', size: 3.6 },
  ],
};
