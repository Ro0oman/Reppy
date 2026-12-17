// Contenido de las páginas comparativas (/alternativa-habitica-entrenar y
// /apps-fitness-rpg-comparativa). Bilingüe aquí y no en los locales porque son
// textos largos de una sola página, como en ComparisonLanding.vue.
//
// Datos de la competencia revisados el 2026-12-17 en sus fichas de App Store,
// Google Play y Product Hunt. Si algo no consta en la ficha, se pone «no consta»:
// nunca inventar una cifra o una función de otra app. Las FAQ se repiten en el
// JSON-LD de scripts/fix-ssg-seo.js: si cambias una, cambia la otra.

export const REVIEWED = { es: 'Datos revisados en diciembre de 2026 en las fichas de App Store, Google Play y Product Hunt de cada app.', en: 'Data checked in December 2026 against each app’s App Store, Google Play and Product Hunt listings.' };

// Valores de celda: true = sí, false = no, null = no consta, string = texto.
export const comparisons = {
  habitica: {
    slugs: { es: 'alternativa-habitica-entrenar', en: 'habitica-alternative-for-workouts' },
    es: {
      eyebrow: 'Comparativa',
      title: 'Una alternativa a Habitica pensada para entrenar',
      intro: 'Habitica convierte cualquier tarea en un juego de rol. Para el gimnasio o la calistenia se queda corto: marcas «hacer ejercicio» y ya está, sin saber cuántas dominadas hiciste. Reppy hace lo mismo que Habitica, pero con tus repeticiones reales: cada serie que registras pega al jefe y sube tus atributos.',
      columns: ['Reppy', 'Habitica'],
      rows: [
        ['Para qué sirve', ['Entrenar: dominadas, flexiones, fondos y más', 'Hábitos y tareas de cualquier tipo']],
        ['Registro de series y repeticiones', [true, false]],
        ['Peso añadido y rutinas propias', [true, false]],
        ['Personaje con nivel y atributos', ['6 atributos que suben con tu entreno', 'Clases y atributos que suben con tus tareas']],
        ['Armas y armaduras con stats', [true, true]],
        ['Jefes', ['Jefe de toda la comunidad y campaña de jefes', 'Misiones de jefe con tu grupo']],
        ['Dónde se usa', ['En el navegador, sin descargar nada', 'Web, iOS y Android']],
        ['Precio', ['Gratis, sin plan de pago ni anuncios', 'Gratis, con suscripción y gemas opcionales']],
        ['Código abierto', [true, true]],
      ],
      sections: [
        { title: 'En qué se parecen', body: 'Las dos son gratis, de código abierto y te dan un personaje que sube de nivel, equipo que comprar y jefes que derrotar. Si te gusta Habitica, Reppy te va a resultar familiar desde el primer minuto.' },
        { title: 'En qué se diferencian', body: 'Habitica mide si cumpliste una tarea. Reppy mide cuánto entrenaste: 12 dominadas pegan más que 5, y los atributos de tu personaje salen de lo que haces en la barra, no de marcar casillas. También guarda tu historial, tus récords y tu racha, como cualquier diario de entrenamiento.' },
        { title: 'Cuándo quedarte con Habitica', body: 'Si quieres gamificar toda tu vida (estudio, casa, trabajo) y no solo el ejercicio, Habitica es mejor: tiene una comunidad enorme y apps nativas. Mucha gente usa los dos: Habitica para el día a día y Reppy para entrenar.' },
      ],
      faqs: [
        ['¿Reppy es gratis como Habitica?', 'Sí. Reppy es gratis entero: no tiene suscripción, ni gemas de pago, ni anuncios.'],
        ['¿Puedo usar Habitica para registrar mis entrenamientos?', 'Puedes crear un hábito de «hacer ejercicio», pero Habitica no guarda series, repeticiones ni peso. Reppy sí, y además convierte cada repetición en daño contra un jefe.'],
        ['¿Tengo que descargar algo para usar Reppy?', 'No. Reppy funciona en el navegador del móvil o del ordenador. Creas tu cuenta y empiezas.'],
      ],
    },
    en: {
      eyebrow: 'Comparison',
      title: 'A Habitica alternative built for working out',
      intro: 'Habitica turns any task into a role-playing game. For the gym or calisthenics it falls short: you tick “work out” and that’s it, with no idea how many pull-ups you did. Reppy does what Habitica does, but with your real reps: every set you log hits the boss and raises your stats.',
      columns: ['Reppy', 'Habitica'],
      rows: [
        ['What it’s for', ['Training: pull-ups, push-ups, dips and more', 'Habits and tasks of any kind']],
        ['Logs sets and reps', [true, false]],
        ['Added weight and custom routines', [true, false]],
        ['Character with level and stats', ['6 stats that grow with your training', 'Classes and stats that grow with your tasks']],
        ['Weapons and armor with stats', [true, true]],
        ['Bosses', ['Community-wide boss and a boss campaign', 'Boss quests with your party']],
        ['Where it runs', ['In the browser, nothing to download', 'Web, iOS and Android']],
        ['Price', ['Free, no paid plan and no ads', 'Free, with optional subscription and gems']],
        ['Open source', [true, true]],
      ],
      sections: [
        { title: 'What they share', body: 'Both are free and open source, and both give you a character that levels up, gear to buy and bosses to beat. If you like Habitica, Reppy will feel familiar from the first minute.' },
        { title: 'How they differ', body: 'Habitica measures whether you did a task. Reppy measures how much you trained: 12 pull-ups hit harder than 5, and your character’s stats come from what you do on the bar, not from ticking boxes. It also keeps your history, PRs and streak, like any workout log.' },
        { title: 'When to stick with Habitica', body: 'If you want to gamify your whole life (study, chores, work) and not just exercise, Habitica is the better fit: it has a huge community and native apps. Plenty of people use both: Habitica for the day and Reppy for training.' },
      ],
      faqs: [
        ['Is Reppy free like Habitica?', 'Yes. Reppy is completely free: no subscription, no paid gems and no ads.'],
        ['Can I use Habitica to log my workouts?', 'You can create a “work out” habit, but Habitica doesn’t store sets, reps or weight. Reppy does, and it turns every rep into damage against a boss.'],
        ['Do I need to download anything to use Reppy?', 'No. Reppy runs in your phone or computer browser. Create an account and start.'],
      ],
    },
  },

  rpgApps: {
    slugs: { es: 'apps-fitness-rpg-comparativa', en: 'rpg-fitness-apps-compared' },
    es: {
      eyebrow: 'Comparativa',
      title: 'Apps de fitness con rol: Reppy frente a las demás',
      intro: 'Hay varias apps que convierten el entrenamiento en un juego de rol. Esta tabla compara las más conocidas con lo que dicen sus propias fichas, incluido dónde Reppy se queda corto.',
      columns: ['Reppy', 'Habitica', 'CaliQuest', 'RPGFitness', 'Workout Quest'],
      rows: [
        ['Para qué es', ['Calistenia, y gimnasio vía Hevy', 'Hábitos y tareas en general', 'Habilidades de calistenia', 'Gimnasio y casa', 'Gimnasio, cardio y más']],
        ['Dónde se usa', ['Navegador, sin descarga', 'Web, iOS y Android', 'iOS y Android', 'iOS, Android y web', 'iOS']],
        ['Precio', ['Gratis, sin plan de pago', 'Gratis; suscripción opcional', 'Suscripción tras 2 semanas de prueba', 'Gratis; pase opcional', 'Con plan premium']],
        ['Registro de series y repeticiones', [true, false, 'Progresiones de habilidades', true, true]],
        ['Armas y armaduras con stats', [true, true, null, 'Equipo legendario', null]],
        ['Jefes', ['Jefe comunitario y campaña', 'Misiones de jefe en grupo', null, 'Combates contra monstruos', 'Entrenos «raid boss»']],
        ['Código abierto', [true, true, null, null, null]],
      ],
      legend: '«No consta» quiere decir que su ficha no lo menciona, no que no lo tenga.',
      sections: [
        { title: 'Dónde gana Reppy', body: 'Es la única de la lista que es gratis entera y funciona en el navegador sin instalar nada. Está hecha para calistenia: cada repetición de dominadas, flexiones o fondos es daño contra un jefe que comparte toda la comunidad, y el equipo que llevas (casco, arma, armadura y botas) cambia cuánto pegas.' },
        { title: 'Dónde se queda corto', body: 'No tiene app en las tiendas ni entrenador con IA, y su comunidad es pequeña. Workout Quest registra muchas más métricas (frecuencia cardiaca, distancia, sueño), CaliQuest guía mejor progresiones como el pino, y Habitica sirve para cualquier hábito, no solo para entrenar.' },
        { title: 'Cuál elegir', body: 'Si entrenas con tu peso corporal y quieres algo gratis que funcione ya en el móvil, Reppy. Si quieres gamificar toda tu vida, Habitica. Si quieres un plan guiado de habilidades y no te importa pagar, CaliQuest. Si entrenas sobre todo en el gimnasio con muchas métricas, Workout Quest o RPGFitness.' },
      ],
      faqs: [
        ['¿Cuál es la mejor app de fitness con rol gratis?', 'Depende de lo que entrenes. Reppy es gratis entera y está hecha para calistenia; Habitica también es gratis, pero sirve para hábitos en general y no registra series ni repeticiones.'],
        ['¿Hay alguna app RPG de fitness que funcione en el navegador?', 'Sí. Reppy funciona entera en el navegador del móvil o del ordenador, sin descargar nada. Habitica y RPGFitness también tienen versión web.'],
        ['¿Reppy tiene armas y armaduras?', 'Sí. Puedes equipar casco, arma, armadura y botas, con cinco rarezas, y suben los stats con los que pegas a los jefes.'],
      ],
    },
    en: {
      eyebrow: 'Comparison',
      title: 'RPG fitness apps: Reppy compared with the rest',
      intro: 'Several apps turn training into a role-playing game. This table compares the best known ones using what their own listings say, including where Reppy falls short.',
      columns: ['Reppy', 'Habitica', 'CaliQuest', 'RPGFitness', 'Workout Quest'],
      rows: [
        ['What it’s for', ['Calisthenics, and gym via Hevy', 'Habits and tasks in general', 'Calisthenics skills', 'Gym and home', 'Gym, cardio and more']],
        ['Where it runs', ['Browser, no download', 'Web, iOS and Android', 'iOS and Android', 'iOS, Android and web', 'iOS']],
        ['Price', ['Free, no paid plan', 'Free; optional subscription', 'Subscription after a 2-week trial', 'Free; optional pass', 'Has a premium plan']],
        ['Logs sets and reps', [true, false, 'Skill progressions', true, true]],
        ['Weapons and armor with stats', [true, true, null, 'Legendary gear', null]],
        ['Bosses', ['Community boss and campaign', 'Boss quests with a party', null, 'Monster battles', '“Raid boss” workouts']],
        ['Open source', [true, true, null, null, null]],
      ],
      legend: '“Not listed” means their listing doesn’t mention it, not that the app lacks it.',
      sections: [
        { title: 'Where Reppy wins', body: 'It’s the only one on the list that is completely free and runs in the browser with nothing to install. It’s built for calisthenics: every pull-up, push-up or dip is damage against a boss the whole community shares, and the gear you wear (helmet, weapon, armor and boots) changes how hard you hit.' },
        { title: 'Where it falls short', body: 'There’s no app in the stores and no AI coach, and the community is small. Workout Quest tracks far more metrics (heart rate, distance, sleep), CaliQuest guides skills like the handstand better, and Habitica works for any habit, not just training.' },
        { title: 'Which one to pick', body: 'If you train with your bodyweight and want something free that works on your phone today, Reppy. If you want to gamify your whole life, Habitica. If you want a guided skills plan and don’t mind paying, CaliQuest. If you mostly train in the gym and want lots of metrics, Workout Quest or RPGFitness.' },
      ],
      faqs: [
        ['What is the best free RPG fitness app?', 'It depends on how you train. Reppy is completely free and built for calisthenics; Habitica is free too, but it’s for habits in general and doesn’t log sets or reps.'],
        ['Is there an RPG fitness app that runs in the browser?', 'Yes. Reppy runs fully in your phone or computer browser, with nothing to download. Habitica and RPGFitness also have a web version.'],
        ['Does Reppy have weapons and armor?', 'Yes. You can equip a helmet, weapon, armor and boots across five rarities, and they raise the stats you hit bosses with.'],
      ],
    },
  },
};

export const comparisonKeyForPath = (path) => {
  for (const [key, c] of Object.entries(comparisons)) {
    if (path.endsWith('/' + c.slugs.es) || path.endsWith('/' + c.slugs.en)) return key;
  }
  return null;
};
