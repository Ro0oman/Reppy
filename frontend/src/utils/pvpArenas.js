// Arenas de los duelos. El servidor guarda el nombre (ARENAS en backend/pvp.js) o la
// dirección https de la imagen que haya elegido quien reta.
const IMAGES = {
  'Default Reppy': '/images/pvp/default.webp',
  'Dark Arena': '/images/pvp/dark_arena.webp',
  'Neon Gym': '/images/pvp/neon_gym.webp',
  'Forest Temple': '/images/pvp/forest_temple.webp',
  'Steel Dungeon': '/images/pvp/steel_dungeon.webp',
};

export const DEFAULT_ARENA = 'Default Reppy';
export const ARENAS = Object.keys(IMAGES);

export const isCustomArena = (arena) => /^https?:\/\//i.test(arena || '');

export const arenaImage = (arena) => IMAGES[arena] || (isCustomArena(arena) ? arena : IMAGES[DEFAULT_ARENA]);

/** Si la imagen elegida no carga, la arena de siempre (una sola vez, por si esa también fallase). */
export const showDefaultArena = (event) => {
  const image = event.target;
  if (!image.src.endsWith(IMAGES[DEFAULT_ARENA])) image.src = IMAGES[DEFAULT_ARENA];
};
