// Contenido de las páginas comparativas. Cada clave es la de SEO_PAGES en
// seoMeta.js (de ahí salen el slug, el título y la descripción). Bilingüe aquí y no en los
// locales porque son textos largos de una sola página, como en landings.js.
//
// Datos de la competencia revisados el 2026-12-17 en sus fichas de App Store,
// Google Play y Product Hunt. Si algo no consta en la ficha, se pone «no consta»:
// nunca inventar una cifra o una función de otra app. Las FAQ van al
// JSON-LD desde aquí mismo (scripts/fix-ssg-seo.js).

export const REVIEWED = { es: 'Datos revisados en diciembre de 2026 en las fichas de App Store, Google Play y Product Hunt de cada app.', en: 'Data checked in December 2026 against each app’s App Store, Google Play and Product Hunt listings.' };

// Valores de celda: true = sí, false = no, null = no consta, string = texto.
export const comparisons = {
  vsHabitica: {
    shots: ['log', 'gear', 'routines'],
    related: ['vsRpg', 'vsApps', 'app'],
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

  vsRpg: {
    shots: ['log', 'gear', 'routines'],
    related: ['vsHabitica', 'vsApps', 'app'],
    es: {
      eyebrow: 'Comparativa',
      title: 'Apps de fitness con rol: Reppy frente a las demás',
      intro: 'Hay varias apps que convierten el entrenamiento en un juego de rol. Esta tabla compara las más conocidas con lo que dicen sus propias fichas, incluido dónde Reppy se queda corto.',
      columns: ['Reppy', 'Habitica', 'CaliQuest', 'RPGFitness', 'Workout Quest'],
      rows: [
        ['Para qué es', ['Calistenia y gimnasio', 'Hábitos y tareas en general', 'Habilidades de calistenia', 'Gimnasio y casa', 'Gimnasio, cardio y más']],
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
        ['What it’s for', ['Calisthenics and gym', 'Habits and tasks in general', 'Calisthenics skills', 'Gym and home', 'Gym, cardio and more']],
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
  vsApps: {
    shots: ['log', 'history', 'routines'],
    related: ['vsHabitica', 'vsRpg', 'app'],
    es: {
      eyebrow: 'Comparativa',
      title: 'Reppy frente a Freeletics, Madbarz y Hevy',
      intro: 'Freeletics y Madbarz te dicen qué entrenar. Hevy apunta lo que haces en el gimnasio serie a serie. Reppy apunta lo que haces y lo convierte en un juego de rol. Esta tabla sirve para saber cuál te hace falta, aunque no sea Reppy.',
      columns: ['Reppy', 'Freeletics', 'Madbarz', 'Hevy'],
      rows: [
        ['Para qué es', ['Llevar un diario de calistenia y gimnasio con un juego encima', 'Entrenos guiados con un entrenador con IA', 'Entrenos con tu peso corporal', 'Diario de gimnasio']],
        ['Qué registra', ['Repeticiones, lastre y tiempo; total del día por ejercicio', 'Los entrenos de la app', 'Los entrenos de la app y los que creas', 'Cada serie, con peso, repeticiones, duración y RPE']],
        ['Planes de entrenamiento', ['4 planes de iniciación y rutinas propias', 'Personalizados, con el Coach de pago', 'De 2 a 12 semanas, con Premium', 'Biblioteca gratis; plan a medida con Pro']],
        ['Vídeos de los ejercicios', [false, true, true, true]],
        ['Personaje, equipo y jefes', [true, null, null, null]],
        ['Dónde se usa', ['Navegador, sin descarga', 'iOS y Android', 'iOS y Android', 'iOS, Android y web']],
        ['Precio', ['Gratis, sin plan de pago', 'Gratis con 34 entrenos; el Coach es de suscripción', 'Gratis con parte de los entrenos; Premium de pago', 'Gratis y sin anuncios; Pro de pago']],
        ['Código abierto', [true, null, null, null]],
      ],
      legend: '«No consta» quiere decir que su ficha no lo menciona, no que no lo tenga.',
      sections: [
        { title: 'Quédate con Freeletics si…', body: 'Quieres que alguien decida por ti. Su Coach adapta cada entreno a tu nivel y a lo que respondes después. Reppy no hace eso: tiene cuatro planes sencillos y el resto lo pones tú.' },
        { title: 'Quédate con Madbarz si…', body: 'Buscas entrenos de peso corporal ya montados, por músculo o por duración, con un vídeo de cada ejercicio. Tiene retos semanales, un feed y ranking por puntos.' },
        { title: 'Quédate con Hevy si…', body: 'Entrenas con pesas y quieres analizar cada serie: descansos, series al fallo, gráficas por ejercicio, reloj. Es mucho mejor diario de gimnasio que Reppy. Y no tienes que elegir: con Hevy Pro puedes conectarlo y tus entrenos también pegan al jefe.' },
        { title: 'Quédate con Reppy si…', body: 'Ya sabes qué entrenar y lo que te cuesta es seguir haciéndolo. Apuntas la serie en un par de toques, tu personaje sube, te compras una espada y el jefe de la comunidad pierde vida. Gratis y desde el navegador.' },
      ],
      faqs: [
        ['¿Hay una alternativa gratis a Freeletics para calistenia?', 'Para registrar tus entrenos, sí: Reppy es gratis entera. Lo que no tiene es un entrenador que te personalice el plan; en Freeletics esa parte también es de pago.'],
        ['¿Reppy o Hevy para el gimnasio?', 'Hevy, si quieres el detalle de cada serie. Reppy guarda el total del día por ejercicio y le añade el juego. Puedes usar los dos si tienes Hevy Pro, que da la clave para conectarlos.'],
        ['¿Alguna de estas apps funciona sin descargar nada?', 'Reppy funciona entera en el navegador. Hevy tiene web además de sus apps, y Freeletics y Madbarz se instalan en iOS o Android.'],
      ],
    },
    en: {
      eyebrow: 'Comparison',
      title: 'Reppy vs Freeletics, Madbarz and Hevy',
      intro: 'Freeletics and Madbarz tell you what to train. Hevy records what you do at the gym set by set. Reppy records what you do and turns it into a role-playing game. This table helps you work out which one you need, even if it isn’t Reppy.',
      columns: ['Reppy', 'Freeletics', 'Madbarz', 'Hevy'],
      rows: [
        ['What it’s for', ['A calisthenics and gym log with a game on top', 'Guided workouts with an AI coach', 'Bodyweight workouts', 'Gym log']],
        ['What it records', ['Reps, added weight and time; day’s total per exercise', 'The app’s workouts', 'The app’s workouts and the ones you create', 'Every set, with weight, reps, duration and RPE']],
        ['Training plans', ['4 starter plans and your own routines', 'Personalized, with the paid Coach', '2 to 12 weeks, with Premium', 'Free library; tailored plan with Pro']],
        ['Exercise videos', [false, true, true, true]],
        ['Character, gear and bosses', [true, null, null, null]],
        ['Where it runs', ['Browser, no download', 'iOS and Android', 'iOS and Android', 'iOS, Android and web']],
        ['Price', ['Free, no paid plan', 'Free with 34 workouts; the Coach is a subscription', 'Free with some workouts; paid Premium', 'Free with no ads; paid Pro']],
        ['Open source', [true, null, null, null]],
      ],
      legend: '“Not listed” means their listing doesn’t mention it, not that the app lacks it.',
      sections: [
        { title: 'Stick with Freeletics if…', body: 'You want someone to decide for you. Its Coach adapts each workout to your level and to the feedback you give afterwards. Reppy doesn’t do that: it has four simple plans and the rest is up to you.' },
        { title: 'Stick with Madbarz if…', body: 'You want ready-made bodyweight workouts, by muscle or by length, with a video for each exercise. It has weekly challenges, a feed and a points ranking.' },
        { title: 'Stick with Hevy if…', body: 'You lift and want to analyze every set: rest timers, sets to failure, charts per exercise, a watch app. It’s a far better gym log than Reppy. And you don’t have to choose: with Hevy Pro you can connect it and your workouts hit the boss too.' },
        { title: 'Stick with Reppy if…', body: 'You already know what to train and the hard part is keeping it up. You log the set in a couple of taps, your character grows, you buy a sword and the community boss loses health. Free and in your browser.' },
      ],
      faqs: [
        ['Is there a free Freeletics alternative for calisthenics?', 'For logging your workouts, yes: all of Reppy is free. What it doesn’t have is a coach that personalizes your plan; on Freeletics that part is paid too.'],
        ['Reppy or Hevy for the gym?', 'Hevy, if you want the detail of every set. Reppy keeps the day’s total per exercise and adds the game. You can use both if you have Hevy Pro, which gives you the key to connect them.'],
        ['Do any of these apps work without downloading anything?', 'Reppy runs entirely in the browser. Hevy has a website as well as its apps, and Freeletics and Madbarz are installed on iOS or Android.'],
      ],
    },
  },
};
