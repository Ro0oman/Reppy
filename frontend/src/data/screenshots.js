// Capturas reales de la app. Las usan LandingPage.vue, el sitemap de imágenes y
// el JSON-LD (scripts/fix-ssg-seo.js). es/en = [pie, texto alternativo].
export const SHOTS = {
  log: { src: '/img/screenshots/reppy-registro-repeticiones.webp', w: 390, h: 844, es: ['Registro rápido', 'Reppy: registro rápido de repeticiones'], en: ['Quick log', 'Reppy: quick rep logging'] },
  history: { src: '/img/screenshots/reppy-historial-entrenos.webp', w: 780, h: 1247, es: ['Historial', 'Reppy: repeticiones por semana y calendario de días entrenados'], en: ['History', 'Reppy: reps per week and training calendar'] },
  timed: { src: '/img/screenshots/reppy-entreno-por-tiempo.webp', w: 780, h: 800, es: ['Un entreno con tiempo y lastre', 'Reppy: entreno con ejercicios por tiempo, repeticiones y lastre'], en: ['A workout with time and weight', 'Reppy: workout with timed exercises, reps and added weight'] },
  routines: { src: '/img/screenshots/reppy-rutinas-calistenia.webp', w: 390, h: 844, es: ['Rutinas', 'Reppy: rutinas de calistenia por niveles'], en: ['Routines', 'Reppy: calisthenics routines by level'] },
  gear: { src: '/img/screenshots/reppy-inventario-armas-armaduras.webp', w: 390, h: 844, es: ['Armas y armaduras', 'Reppy: inventario con casco, arma, armadura y botas con sus atributos'], en: ['Weapons and armor', 'Reppy: inventory with helmet, weapon, armor and boots with their stats'] },
};
