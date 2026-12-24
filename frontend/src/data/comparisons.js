// Contenido de las páginas comparativas (ComparisonLanding.vue). Forma parte de landings.js,
// que explica cómo se usa. Bilingüe aquí y no en los locales porque son textos largos de una
// sola página.
//
// Datos de la competencia revisados en diciembre de 2026 (cada comparativa dice dónde). Si algo
// no consta en su ficha, se pone «no consta»: nunca inventar una cifra o una función de otra app.

const REVIEWED = { es: 'Datos revisados en diciembre de 2026 en las fichas de App Store, Google Play y Product Hunt de cada app.', en: 'Data checked in December 2026 against each app’s App Store, Google Play and Product Hunt listings.' };

// Valores de celda: true = sí, false = no, null = no consta, string = texto.
export const comparisons = {
  habitica: {
    slugs: { es: 'alternativa-habitica-entrenar', en: 'habitica-alternative-for-workouts' },
    es: {
      seo: {
        title: 'Alternativa a Habitica para Entrenar | Reppy',
        description: 'Como Habitica, pero para entrenar: Reppy registra tus series y repeticiones, las convierte en daño contra jefes y te deja equipar armas y armaduras. Gratis y sin descarga.',
        keywords: 'alternativa a habitica, habitica para entrenar, habitica ejercicio, app entrenamiento gamificado, app rpg entrenar',
      },
      note: REVIEWED.es,
      eyebrow: 'Comparativa',
      title: 'Una alternativa a Habitica pensada para entrenar',
      intro: 'Habitica convierte cualquier tarea en un juego de rol. Para el gimnasio o la calistenia se queda corto: marcas «hacer ejercicio» y ya está, sin saber cuántas dominadas hiciste. Reppy hace lo mismo que Habitica, pero con tus repeticiones reales: cada serie que registras pega al jefe y sube tus atributos.',
      columns: ['Reppy', 'Habitica'],
      rows: [
        ['Para qué sirve', ['Entrenar: dominadas, flexiones, fondos y más', 'Hábitos y tareas de cualquier tipo']],
        ['Registro de series y repeticiones', [true, false]],
        ['Peso añadido y rutinas propias', [true, false]],
        ['Personaje con nivel y atributos', ['7 atributos que suben con tu entreno', 'Clases y atributos que suben con tus tareas']],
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
      seo: {
        title: 'Habitica Alternative for Workouts | Reppy',
        description: 'Like Habitica, but for training: Reppy logs your sets and reps, turns them into boss damage and lets you equip weapons and armor. Free, open source, no download.',
        keywords: 'habitica alternative, habitica for fitness, habitica workout, gamified workout tracker, rpg workout app',
      },
      note: REVIEWED.en,
      eyebrow: 'Comparison',
      title: 'A Habitica alternative built for working out',
      intro: 'Habitica turns any task into a role-playing game. For the gym or calisthenics it falls short: you tick “work out” and that’s it, with no idea how many pull-ups you did. Reppy does what Habitica does, but with your real reps: every set you log hits the boss and raises your stats.',
      columns: ['Reppy', 'Habitica'],
      rows: [
        ['What it’s for', ['Training: pull-ups, push-ups, dips and more', 'Habits and tasks of any kind']],
        ['Logs sets and reps', [true, false]],
        ['Added weight and custom routines', [true, false]],
        ['Character with level and stats', ['7 stats that grow with your training', 'Classes and stats that grow with your tasks']],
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
      seo: {
        title: 'Apps de Fitness RPG Comparadas (2026) | Reppy',
        description: 'Reppy frente a Habitica, CaliQuest, RPGFitness y Workout Quest: precio, plataforma, registro de entrenos, armas y armaduras, y jefes. Tabla honesta, con sus carencias.',
        keywords: 'app fitness rpg, apps fitness gamificadas, app entrenamiento rpg, mejor app gamificada entrenar, comparativa apps fitness rpg',
      },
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
      note: `«No consta» quiere decir que su ficha no lo menciona, no que no lo tenga. ${REVIEWED.es}`,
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
      seo: {
        title: 'RPG Fitness Apps Compared (2026) | Reppy',
        description: 'Reppy vs Habitica, CaliQuest, RPGFitness and Workout Quest: price, platform, workout logging, weapons and armor, and bosses. An honest table, gaps included.',
        keywords: 'rpg fitness app, gamified fitness apps, fitness rpg comparison, workout rpg app, best gamified workout app',
      },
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
      note: `“Not listed” means their listing doesn’t mention it, not that the app lacks it. ${REVIEWED.en}`,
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

  calisthenics: {
    slugs: { es: 'reppy-vs-otras-apps-calistenia', en: 'reppy-vs-calisthenics-apps' },
    names: { es: 'Reppy frente a Freeletics y Madbarz', en: 'Reppy vs Freeletics and Madbarz' },
    es: {
      seo: {
        title: 'Reppy vs Otras Apps de Calistenia | Comparativa',
        description: 'Reppy frente a Freeletics y Madbarz: precio, plataforma, planes guiados y registro de dominadas, flexiones y fondos. Qué hace mejor cada una y cuál te conviene.',
        keywords: 'reppy vs freeletics, reppy vs otras apps, mejor app calistenia comparativa, comparacion apps calistenia, reppy alternativa',
      },
      eyebrow: 'Comparativa',
      title: 'Reppy frente a otras apps de calistenia',
      intro: 'Reppy, Freeletics y Madbarz sirven para entrenar con tu propio peso, pero no hacen lo mismo. Las otras dos te dicen qué entrenar; Reppy lleva la cuenta de lo que haces y lo convierte en un juego.',
      columns: ['Reppy', 'Freeletics', 'Madbarz'],
      rows: [
        ['Para qué es', ['Registrar tu calistenia, y el gimnasio vía Hevy', 'Entrenos preparados por un entrenador digital', 'Entrenos de peso corporal ya hechos']],
        ['Dónde se usa', ['Navegador, sin descarga', 'iOS y Android', 'iOS y Android']],
        ['Precio', ['Gratis, sin plan de pago', 'Gratis con una selección; el Coach es de pago', 'Gratis con una selección; Premium es de pago']],
        ['Planes guiados', ['Cuatro, y las rutinas que crees', 'Con el Coach', 'Los completos, con Premium']],
        ['Se adapta a cómo te va', [false, 'Con el Coach', null]],
        ['Retos', ['Duelos y retos con amigos', null, 'Retos semanales']],
        ['Personaje, equipo y jefes', [true, null, null]],
        ['Código abierto', [true, null, null]],
      ],
      note: '«No consta» quiere decir que su ficha no lo menciona, no que no lo tenga. Datos revisados en diciembre de 2026 en la ficha de la App Store de cada app y en la ayuda de Freeletics.',
      sections: [
        { title: 'Dónde gana Reppy', body: 'Es gratis entera, de código abierto, y funciona en el navegador sin instalar nada. Registras cualquier serie de dominadas, flexiones o fondos, con lastre si lo llevas, y cada repetición cuenta para tu historial, el ranking y el jefe de la comunidad.' },
        { title: 'Dónde se queda corto', body: 'No hay un entrenador que te prepare la sesión y la cambie según cómo te vaya, que es el punto fuerte de Freeletics, ni un catálogo grande de entrenos hechos como el de Madbarz. Reppy tiene cuatro planes guiados y las rutinas que montes tú.' },
        { title: '¿Y Google Fit?', body: 'Google la está retirando y la sustituye por Google Health. Si buscas dónde seguir con tus dominadas y flexiones, en Reppy cada ejercicio tiene su historial, sus récords y su ranking.' },
        { title: 'Cuál elegir', body: 'Si quieres que te digan qué hacer cada día y no te importa pagar, Freeletics. Si prefieres entrenos de peso corporal ya hechos, Madbarz. Si ya sabes qué entrenar y lo que te falta es constancia, Reppy.' },
      ],
      faqs: [
        ['¿Es Reppy mejor que Freeletics para calistenia?', 'Depende de lo que busques. Freeletics prepara la sesión por ti, pero para eso hay que pagar el Coach. Reppy es gratis y se centra en llevar la cuenta de tus dominadas, flexiones y fondos, y en que no lo dejes.'],
        ['¿En qué se diferencia Reppy de Madbarz?', 'Madbarz ofrece entrenos y planes de peso corporal, los completos con suscripción. Reppy registra los tuyos y añade un personaje que sube de nivel, equipo y jefes contra los que pega toda la comunidad.'],
        ['¿Reppy tiene funciones de pago?', 'No. No hay suscripción, ni compras, ni anuncios.'],
      ],
    },
    en: {
      seo: {
        title: 'Reppy vs Other Calisthenics Apps | Comparison',
        description: 'Reppy vs Freeletics and Madbarz: price, platform, guided plans and logging of pull-ups, push-ups and dips. What each one does best and which one suits you.',
        keywords: 'reppy vs freeletics, reppy vs calisthenics app, best calisthenics app comparison, calisthenics app review',
      },
      eyebrow: 'Comparison',
      title: 'Reppy vs other calisthenics apps',
      intro: 'Reppy, Freeletics and Madbarz are all for training with your bodyweight, but they don’t do the same thing. The other two tell you what to train; Reppy keeps count of what you do and turns it into a game.',
      columns: ['Reppy', 'Freeletics', 'Madbarz'],
      rows: [
        ['What it’s for', ['Logging your calisthenics, and gym via Hevy', 'Workouts prepared by a digital coach', 'Ready-made bodyweight workouts']],
        ['Where it runs', ['Browser, no download', 'iOS and Android', 'iOS and Android']],
        ['Price', ['Free, no paid plan', 'Free with a selection; the Coach is paid', 'Free with a selection; Premium is paid']],
        ['Guided plans', ['Four, plus the routines you create', 'With the Coach', 'The full ones, with Premium']],
        ['Adapts to how you’re doing', [false, 'With the Coach', null]],
        ['Challenges', ['Duels and challenges with friends', null, 'Weekly challenges']],
        ['Character, gear and bosses', [true, null, null]],
        ['Open source', [true, null, null]],
      ],
      note: '“Not listed” means their listing doesn’t mention it, not that the app lacks it. Data checked in December 2026 against each app’s App Store listing and Freeletics’ help center.',
      sections: [
        { title: 'Where Reppy wins', body: 'It’s completely free and open source, and it runs in the browser with nothing to install. You log any set of pull-ups, push-ups or dips, weighted if you like, and every rep counts for your history, the ranking and the community boss.' },
        { title: 'Where it falls short', body: 'There’s no coach that prepares your session and changes it depending on how you do, which is Freeletics’ strong point, nor a large catalogue of ready-made workouts like Madbarz’s. Reppy has four guided plans and the routines you build yourself.' },
        { title: 'What about Google Fit?', body: 'Google is retiring it and replacing it with Google Health. If you’re looking for somewhere to continue with your pull-ups and push-ups, in Reppy each exercise has its own history, records and ranking.' },
        { title: 'Which one to pick', body: 'If you want to be told what to do each day and don’t mind paying, Freeletics. If you prefer ready-made bodyweight workouts, Madbarz. If you already know what to train and consistency is what’s missing, Reppy.' },
      ],
      faqs: [
        ['Is Reppy better than Freeletics for calisthenics?', 'It depends on what you want. Freeletics prepares the session for you, but that requires paying for the Coach. Reppy is free and focuses on keeping count of your pull-ups, push-ups and dips, and on keeping you going.'],
        ['How is Reppy different from Madbarz?', 'Madbarz offers bodyweight workouts and plans, the full ones with a subscription. Reppy logs your own and adds a character that levels up, gear, and bosses the whole community hits.'],
        ['Does Reppy have paid features?', 'No. There’s no subscription, no purchases and no ads.'],
      ],
    },
  },
};
