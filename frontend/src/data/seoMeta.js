// Fuente única del SEO de las páginas públicas: slugs por idioma, título,
// descripción y fecha de última revisión.
//
// La usan el router y seoHead.js (cliente), scripts/fix-ssg-seo.js (HTML estático),
// scripts/generate-sitemap.js, vite.config.js (qué se prerenderiza) y
// scripts/check-seo.mjs. Antes cada sitio tenía su copia: el HTML salía con un
// título y al cargar el JS el router ponía otro (y Google lee el renderizado).
//
// Este módulo viaja en el bundle principal: nada de importar aquí el blog, las
// comparativas ni las FAQ. Tampoco usa alias de Vite, para poder leerlo con node.

export const BASE_URL = 'https://reppy.romandev.app';

// `label`: el texto de los enlaces internos.
// `updated`: día en que cambió el CONTENIDO de la página. Va al <lastmod> del
// sitemap, así que súbelo solo cuando la página cambie de verdad.
export const SEO_PAGES = [
  {
    key: 'home',
    slugs: { es: '', en: '' },
    updated: '2026-12-24',
    es: {
      label: 'Inicio',
      title: 'Entrenamiento gamificado gratis: calistenia RPG | Reppy',
      description: 'Registra tus entrenos, sube 6 atributos, equípate armas y armaduras y mata jefes con tus repeticiones. Web gratis, sin descarga y sin anuncios.',
    },
    en: {
      label: 'Home',
      title: 'Free Gamified Workout Tracker: Calisthenics RPG | Reppy',
      description: 'Log your workouts, level up 6 stats, equip weapons and armor and beat bosses with your real reps. A free RPG fitness web app: no download, no ads.',
    },
  },
  {
    key: 'app',
    slugs: { es: 'app-calistenia', en: 'calisthenics-app' },
    updated: '2026-12-24',
    es: {
      label: 'App de calistenia',
      title: 'App de calistenia gratis para registrar entrenos | Reppy',
      description: 'Diario de entrenamiento para calistenia y gimnasio: repeticiones, lastre, ejercicios por tiempo, rutinas propias, historial y racha. Gratis y en el navegador.',
    },
    en: {
      label: 'Calisthenics app',
      title: 'Free Calisthenics App and Workout Tracker | Reppy',
      description: 'A workout log for calisthenics and the gym: reps, added weight, timed exercises, your own routines, history and streaks. Free and in your browser.',
    },
  },
  {
    key: 'pullups',
    slugs: { es: 'contador-dominadas', en: 'pull-up-counter' },
    updated: '2026-12-24',
    es: {
      label: 'Contador de dominadas',
      title: 'Contador de dominadas online y gratis | Reppy',
      description: 'Apunta tus dominadas desde el móvil, con o sin lastre, y mira tu racha y tu volumen. Cada repetición sube tu Fuerza y pega al jefe de la comunidad.',
    },
    en: {
      label: 'Pull-up counter',
      title: 'Free Online Pull-Up Counter and Tracker | Reppy',
      description: 'Log pull-ups from your phone, weighted or not, and see your streak and volume. Every rep raises your Strength stat and hits the community boss.',
    },
  },
  {
    key: 'pushups',
    slugs: { es: 'contador-flexiones', en: 'push-up-counter' },
    updated: '2026-12-24',
    es: {
      label: 'Contador de flexiones',
      title: 'Contador de flexiones online y gratis | Reppy',
      description: 'Lleva la cuenta de tus flexiones, normales, diamante o con lastre, y sigue tu volumen semanal. Cada repetición sube tu Resistencia y pega al jefe.',
    },
    en: {
      label: 'Push-up counter',
      title: 'Free Online Push-Up Counter and Tracker | Reppy',
      description: 'Keep count of your push-ups, regular, diamond or weighted, and follow your weekly volume. Every rep raises your Endurance stat and hits the boss.',
    },
  },
  {
    key: 'dips',
    slugs: { es: 'contador-fondos', en: 'dips-counter' },
    updated: '2026-12-24',
    es: {
      label: 'Contador de fondos',
      title: 'Contador de fondos en paralelas gratis | Reppy',
      description: 'Registra tus fondos en paralelas o anillas, con o sin lastre, y mira si tu volumen sube. Cada fondo pega más que una dominada al jefe de la comunidad.',
    },
    en: {
      label: 'Dips counter',
      title: 'Free Dips Counter and Tracker | Reppy',
      description: 'Log parallel bar or ring dips, weighted or not, and see whether your volume is going up. Each dip hits the community boss harder than a pull-up.',
    },
  },
  {
    key: 'muscleups',
    slugs: { es: 'contador-muscle-ups', en: 'muscle-up-counter' },
    updated: '2026-12-24',
    es: {
      label: 'Contador de muscle-ups',
      title: 'Contador de muscle-ups gratis | Reppy',
      description: 'Apunta cada muscle-up y mira cómo pasas de la primera repetición a series limpias. Cada uno pega al jefe el doble que una dominada y da cinco veces más monedas.',
    },
    en: {
      label: 'Muscle-up counter',
      title: 'Free Muscle-Up Counter and Tracker | Reppy',
      description: 'Log every muscle-up and watch yourself go from the first rep to clean sets. Each one hits the boss twice as hard as a pull-up and pays five times the coins.',
    },
  },
  {
    key: 'chinups',
    slugs: { es: 'contador-dominadas-supinas', en: 'chin-up-counter' },
    updated: '2026-12-24',
    es: {
      label: 'Contador de dominadas supinas',
      title: 'Contador de dominadas supinas (chin-ups) | Reppy',
      description: 'Cuenta tus dominadas supinas y compáralas con las pronas. Regístralas con lastre, sigue tu racha y convierte cada repetición en experiencia.',
    },
    en: {
      label: 'Chin-up counter',
      title: 'Free Chin-Up Counter and Tracker | Reppy',
      description: 'Count your chin-ups and compare them with your pull-ups. Log them with added weight, keep your streak and turn every rep into experience.',
    },
  },
  {
    key: 'challenge',
    slugs: { es: 'reto-calistenia-30-dias', en: '30-day-calisthenics-challenge' },
    updated: '2026-12-24',
    es: {
      label: 'Reto de 30 días',
      title: 'Reto de calistenia de 30 días, gratis | Reppy',
      description: 'Plan de cuatro semanas con dominadas, flexiones y fondos, apto para principiantes. Registra cada día, sube de nivel y ayuda a tumbar al jefe.',
    },
    en: {
      label: '30-day challenge',
      title: '30-Day Calisthenics Challenge for Beginners | Reppy',
      description: 'A four-week plan with pull-ups, push-ups and dips that beginners can scale. Log every day, level up and help take down the community boss.',
    },
  },
  {
    key: 'vsApps',
    slugs: { es: 'reppy-vs-otras-apps-calistenia', en: 'reppy-vs-calisthenics-apps' },
    updated: '2026-12-24',
    es: {
      label: 'Reppy, Freeletics, Madbarz y Hevy',
      title: 'Reppy, Freeletics, Madbarz y Hevy: comparativa',
      description: 'Qué hace cada app de entrenamiento, cuánto cuesta y para quién es: tabla de Reppy, Freeletics, Madbarz y Hevy con los datos de sus propias fichas.',
    },
    en: {
      label: 'Reppy, Freeletics, Madbarz and Hevy',
      title: 'Reppy vs Freeletics, Madbarz and Hevy Compared',
      description: 'What each workout app does, what it costs and who it is for: a table of Reppy, Freeletics, Madbarz and Hevy with data from their own listings.',
    },
  },
  {
    key: 'vsHabitica',
    slugs: { es: 'alternativa-habitica-entrenar', en: 'habitica-alternative-for-workouts' },
    updated: '2026-12-17',
    es: {
      label: 'Alternativa a Habitica para entrenar',
      title: 'Alternativa a Habitica para entrenar | Reppy',
      description: 'Como Habitica, pero para entrenar: registra tus repeticiones, conviértelas en daño contra jefes y equípate armas y armaduras. Gratis y sin descarga.',
    },
    en: {
      label: 'Habitica alternative for workouts',
      title: 'Habitica Alternative for Workouts | Reppy',
      description: 'Like Habitica, but for training: log your reps, turn them into boss damage and equip weapons and armor. Free, open source and no download.',
    },
  },
  {
    key: 'vsRpg',
    slugs: { es: 'apps-fitness-rpg-comparativa', en: 'rpg-fitness-apps-compared' },
    updated: '2026-12-24',
    es: {
      label: 'Apps de fitness RPG comparadas',
      title: 'Apps de fitness RPG comparadas (2026) | Reppy',
      description: 'Reppy frente a Habitica, CaliQuest, RPGFitness y Workout Quest: precio, plataforma, registro de entrenos, equipo y jefes, con lo que le falta a cada una.',
    },
    en: {
      label: 'RPG fitness apps compared',
      title: 'RPG Fitness Apps Compared (2026) | Reppy',
      description: 'Reppy vs Habitica, CaliQuest, RPGFitness and Workout Quest: price, platform, workout logging, gear and bosses, including what each one is missing.',
    },
  },
  {
    key: 'blog',
    slugs: { es: 'blog', en: 'blog' },
    updated: '2026-12-24',
    es: {
      label: 'Blog',
      title: 'Blog de calistenia: guías, rutinas y técnica | Reppy',
      description: 'Guías de dominadas, flexiones, fondos, muscle-up y pike push ups, rutinas para principiantes, nutrición y prevención de lesiones en calistenia.',
    },
    en: {
      label: 'Blog',
      title: 'Calisthenics Blog: Guides, Routines, Technique | Reppy',
      description: 'Guides to pull-ups, push-ups, dips, muscle-ups and pike push-ups, beginner routines, nutrition and injury prevention for calisthenics.',
    },
  },
];

// Páginas que repetían a otra (95–100 % del mismo HTML) y se han fusionado con
// ella. nginx responde el 301 a los buscadores; el router hace lo mismo dentro
// de la app. check-seo.mjs comprueba que las dos listas coincidan.
export const MERGED_SLUGS = {
  'app-dominadas': 'pullups',
  'pull-up-app': 'pullups',
  'free-rpg-pull-up-counter': 'pullups',
  'app-flexiones': 'pushups',
  'push-up-app': 'pushups',
  'app-fondos': 'dips',
  'dips-app': 'dips',
};

// Se prerenderiza para que el enlace compartido tenga título e imagen, pero no
// se indexa: su HTML no lleva contenido (el feed lo carga el JS).
export const SOCIAL_META = {
  es: {
    title: 'Comunidad: entrenos, rutinas y rankings | Reppy',
    description: 'Entrenos publicados, rutinas de otros atletas y rankings de la comunidad de Reppy.',
  },
  en: {
    title: 'Community: workouts, routines and rankings | Reppy',
    description: 'Published workouts, routines from other athletes and rankings from the Reppy community.',
  },
};

const BY_KEY = Object.fromEntries(SEO_PAGES.map((p) => [p.key, p]));
const BY_SLUG = new Map(SEO_PAGES.flatMap((p) => [[p.slugs.es, p], [p.slugs.en, p]]));

export const labelFor = (key, lang) => BY_KEY[key][lang].label;

export const pathFor = (key, lang) => {
  const slug = BY_KEY[key].slugs[lang];
  return `/${lang}${slug ? `/${slug}` : ''}`;
};

const splitPath = (path) => {
  const m = path.replace(/\/+$/, '').match(/^\/(es|en)(?:\/(.*))?$/);
  return m ? { lang: m[1], slug: m[2] || '' } : null;
};

export const pageForPath = (path) => {
  const parts = splitPath(path);
  return parts ? BY_SLUG.get(parts.slug) || null : null;
};

// URL a la que hay que mandar `path` si es una página fusionada o usa el slug
// del otro idioma. null = la URL ya es la buena (o no es una página de aquí).
export const canonicalRedirect = (path) => {
  const parts = splitPath(path);
  if (!parts) return null;
  const merged = MERGED_SLUGS[parts.slug];
  if (merged) return pathFor(merged, parts.lang);
  const page = BY_SLUG.get(parts.slug);
  return page && page.slugs[parts.lang] !== parts.slug ? pathFor(page.key, parts.lang) : null;
};

// La misma página en el otro idioma. El blog no pasa por aquí: el slug de cada
// idioma está en el propio artículo.
export const localizedSibling = (path, lang) => {
  const page = pageForPath(path);
  if (page) return pathFor(page.key, lang);
  const athlete = path.match(/^\/(?:es\/atleta|en\/athlete)\/([^/]+)$/);
  if (athlete) return lang === 'en' ? `/en/athlete/${athlete[1]}` : `/es/atleta/${athlete[1]}`;
  return path.replace(/^\/(es|en)(?=\/|$)/, `/${lang}`);
};

export const metaForPath = (path) => {
  const parts = splitPath(path);
  if (!parts) return null;
  if (parts.slug === 'social') return { ...SOCIAL_META[parts.lang], noindex: true };
  const page = BY_SLUG.get(parts.slug);
  return page ? page[parts.lang] : null;
};

// ── Blog ────────────────────────────────────────────────────────────────────

const EMOJI = /[\u{1F000}-\u{1FFFF}]|[\u2600-\u27BF]|\uFE0F/gu;
export const cleanTitle = (title) => title.replace(EMOJI, '').replace(/\s+/g, ' ').trim();

// Corta por frase entera y, si no cabe ninguna, por palabra.
const clip = (text, max = 158) => {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const sentence = head.match(/^.*[.!?](?=\s|$)/s);
  if (sentence && sentence[0].length >= 80) return sentence[0];
  return `${head.slice(0, max - 1).replace(/[\s,;:—-]+\S*$/, '')}…`;
};

// `seoTitle` es opcional en blogData.json: el título corto para el buscador
// cuando el del artículo no cabe.
export const blogMeta = (post, lang) => {
  const locale = post.locales[lang] || post.locales.en;
  const heading = cleanTitle(locale.title);
  const title = cleanTitle(locale.seoTitle || locale.title);
  const slug = lang === 'en' && post.slugEn ? post.slugEn : post.slug;
  return {
    heading,
    title: title.length <= 52 ? `${title} | Reppy` : title,
    description: clip((locale.excerpt || heading).trim()),
    image: `${BASE_URL}/og/blog/${lang}/${slug}.png`,
    path: `/${lang}/blog/${slug}`,
  };
};

// ── Perfiles públicos ───────────────────────────────────────────────────────

export const athleteMeta = ({ name, level, reps }, lang) => {
  const n = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'es-ES', { useGrouping: 'always' }).format(reps || 0);
  return lang === 'en'
    ? {
      title: `${name}: level ${level}, ${n} reps | Reppy`,
      description: `${name}'s public profile on Reppy: ${n} logged reps, level ${level}, RPG stats, equipped gear and training calendar.`,
    }
    : {
      title: `${name}: nivel ${level}, ${n} repeticiones | Reppy`,
      description: `Perfil público de ${name} en Reppy: ${n} repeticiones registradas, nivel ${level}, atributos RPG, equipo y calendario de entrenos.`,
    };
};
