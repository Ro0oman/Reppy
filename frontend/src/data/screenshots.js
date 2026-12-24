// Capturas reales de la app, cada idioma la suya, a 390 px de ancho y al doble. Las usan la
// portada, LandingPage.vue, el sitemap de imágenes y el JSON-LD (scripts/fix-ssg-seo.js).
// es/en = [fichero, pie, texto alternativo].
const SOURCES = {
  log: { h: 844, es: ['reppy-registro-repeticiones', 'Registro rápido', 'Reppy: registro rápido de repeticiones'], en: ['reppy-rep-logging', 'Quick log', 'Reppy: quick rep logging'] },
  history: { h: 741, es: ['reppy-historial-entrenos', 'Historial', 'Reppy: repeticiones por semana y calendario de días entrenados'], en: ['reppy-workout-history', 'History', 'Reppy: reps per week and training calendar'] },
  timed: { h: 491, es: ['reppy-entreno-por-tiempo', 'Un entreno con tiempo y lastre', 'Reppy: entreno con ejercicios por tiempo, repeticiones y lastre'], en: ['reppy-timed-workout', 'A workout with time and weight', 'Reppy: workout with timed exercises, reps and added weight'] },
  routines: { h: 844, es: ['reppy-rutinas-calistenia', 'Rutinas', 'Reppy: rutinas de calistenia por niveles'], en: ['reppy-calisthenics-routines', 'Routines', 'Reppy: calisthenics routines by level'] },
  gear: { h: 844, es: ['reppy-inventario-armas-armaduras', 'Armas y armaduras', 'Reppy: inventario con casco, arma, armadura y botas con sus atributos'], en: ['reppy-gear-inventory', 'Weapons and armor', 'Reppy: inventory with helmet, weapon, armor and boots with their stats'] },
};

export const screenshot = (name, lang) => {
  const { h, [lang]: [file, caption, alt] } = SOURCES[name];
  return { src: `/img/screenshots/${file}.webp`, w: 390, h, caption, alt };
};

export const screenshotsIn = (lang) => Object.keys(SOURCES).map((name) => screenshot(name, lang));
