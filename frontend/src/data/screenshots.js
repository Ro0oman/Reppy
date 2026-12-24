// Las capturas de la app que salen en la portada, en las páginas de buscadores, en el sitemap y en
// los datos estructurados. Cada idioma enseña la suya. Están hechas a 390 px de ancho, al doble.
const SCREENSHOTS = {
  log: { es: 'reppy-registro-repeticiones', en: 'reppy-rep-logging', alt: 'lp_alt_log', height: 844 },
  gear: { es: 'reppy-inventario-armas-armaduras', en: 'reppy-gear-inventory', alt: 'lp_alt_gear', height: 844 },
  routines: { es: 'reppy-rutinas-calistenia', en: 'reppy-calisthenics-routines', alt: 'lp_alt_routines', height: 844 },
  timed: { es: 'reppy-entreno-por-tiempo', en: 'reppy-timed-workout', alt: 'lp_alt_time', height: 491 },
  history: { es: 'reppy-historial-entrenos', en: 'reppy-workout-history', alt: 'lp_alt_hist', height: 741 },
};

/** Las que se enseñan a los buscadores: las tres que son una pantalla entera. */
export const MAIN_SCREENSHOTS = ['gear', 'log', 'routines'];

export const screenshot = (name, lang) => {
  const { alt, height, ...files } = SCREENSHOTS[name];
  return { src: `/img/screenshots/${files[lang] ?? files.es}.webp`, alt, width: 390, height };
};
