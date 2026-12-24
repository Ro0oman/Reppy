// Figura del cuerpo y sus músculos, como trazos SVG centrados en x = 75 (alto útil: 17–238).
// La usan el mapa muscular, el medallón de cada ejercicio y la imagen para compartir.
const oval = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const pair = (cx, cy, rx, ry) => oval(cx, cy, rx, ry) + oval(150 - cx, cy, rx, ry);

export const BODY = [
  oval(75, 30, 12.5, 12.5), // cabeza
  'M72.5 39 L77.5 39 Q80.5 39 80.5 42 L80.5 44 Q80.5 47 77.5 47 L72.5 47 Q69.5 47 69.5 44 L69.5 42 Q69.5 39 72.5 39 Z', // cuello
  'M55 56 Q75 50 95 56 L90 124 Q75 130 60 124 Z', // torso
  'M60 122 L90 122 L86 150 Q75 154 64 150 Z', // cadera
  'M40 64 Q40 56 47 56 Q54 56 54 64 L52 128 Q52 135 46 135 Q40 135 40 128 Z', // brazos
  'M110 64 Q110 56 103 56 Q96 56 96 64 L98 128 Q98 135 104 135 Q110 135 110 128 Z',
  'M60 150 L73 150 L73 232 Q73 238 66.5 238 Q60 238 60 232 Z', // piernas
  'M77 150 L90 150 L90 232 Q90 238 83.5 238 Q77 238 77 232 Z',
];

export const FRONT = {
  shoulders: pair(49, 62, 9, 8),
  chest: 'M74 57 Q61 58 60 69 Q61 79 74 79 Z M76 57 Q89 58 90 69 Q89 79 76 79 Z',
  biceps: pair(46, 86, 6, 15),
  forearms: pair(44, 118, 5.5, 15),
  core: 'M64 90 Q64 83 71 83 L79 83 Q86 83 86 90 L86 114 Q86 121 79 121 L71 121 Q64 121 64 114 Z',
  quads: pair(66, 186, 7, 30),
};

export const BACK = {
  traps: 'M61 56 Q75 52 89 56 Q83 70 75 70 Q67 70 61 56 Z',
  shoulders: FRONT.shoulders,
  back: 'M74 72 Q62 74 61 92 Q62 108 74 110 Z M76 72 Q88 74 89 92 Q88 108 76 110 Z',
  triceps: FRONT.biceps,
  forearms: FRONT.forearms,
  glutes: 'M75 124 Q62 124 62 137 Q62 149 75 149 Z M75 124 Q88 124 88 137 Q88 149 75 149 Z',
  hamstrings: pair(66, 180, 7, 26),
  calves: pair(66, 216, 6, 15),
};

/** Lo encendido que se pinta un músculo, según lo que ha trabajado (0–1). */
export const muscleOpacity = (value) => 0.22 + 0.73 * value;
