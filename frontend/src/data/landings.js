// Páginas a las que se llega desde un buscador: contadores, «app de…», el reto de 30 días y las
// comparativas. Cada una tiene aquí su dirección, lo que ve un buscador (`seo`), sus textos y sus
// preguntas, en los dos idiomas. No van en los locales porque son textos largos de una sola página.
//
// Es la única fuente: la usan las páginas, el enrutador (título y descripción), vite.config.js (qué
// se genera en estático) y scripts/fix-ssg-seo.js (metadatos y datos estructurados). Una página
// nueva se añade también a router.js, a scripts/generate-sitemap.js y a nginx.conf.
// Lo que se diga de Reppy tiene que ser verdad en la app.
import { comparisons } from './comparisons.js';

// La guía de cada ejercicio, para la página de su contador.
export const EXERCISE_GUIDES = {
  pullups: {
    es: {
      why: ['¿Para qué sirve un contador de dominadas?', [
        'Saber cuántas dominadas haces es la única forma de asegurar una sobrecarga progresiva: si no las apuntas, no sabes si esta semana has hecho más que la pasada.',
        'En Reppy cada serie queda en tu historial y en un calendario con los días entrenados, y hace crecer la Fuerza y la Resistencia de tu personaje.',
      ]],
      tips: ['Cómo mejorar tus dominadas', [
        ['Mira el volumen de la semana', 'No busques solo el máximo en una serie. Suma las repeticiones de toda la semana e intenta subirlas un 5 % cada mes.'],
        ['Cambia de agarre', 'Combina dominadas pronas, supinas y neutras. Todas suman la misma experiencia.'],
        ['Constancia antes que intensidad', 'Cincuenta dominadas cinco días a la semana valen más que doscientas en un solo día. En el calendario se ve enseguida.'],
      ]],
      guide: ['Guía para hacer bien las dominadas', [
        ['Por qué llevar la cuenta', 'Mucha gente se estanca porque no sabe cuánto volumen hace. Un contador de dominadas es el primer paso para salir de ahí: al registrar cada serie ves la tendencia, notas si te estás pasando o descubres que entrenas menos de lo que creías.'],
        ['Técnica y calidad', 'Una dominada no es solo pasar la barbilla por encima de la barra. Es controlar las escápulas, no balancearse y completar el recorrido. Cuenta solo las repeticiones limpias: son las que te dicen si mejoras.'],
        ['Por qué Reppy para tus dominadas', 'Está hecho por y para gente que entrena calistenia. Con el peso corporal se progresa despacio, y por eso cada entreno hace avanzar algo más: tu nivel, tu equipo y la vida de un jefe al que pega toda la comunidad.'],
      ]],
    },
    en: {
      why: ['What is a pull-up counter for?', [
        'Knowing how many pull-ups you do is the only way to make sure you are overloading progressively: if you don’t write them down, you can’t tell whether you did more this week than last.',
        'In Reppy every set goes into your history and into a calendar of the days you trained, and raises your character’s Strength and Endurance.',
      ]],
      tips: ['How to get better at pull-ups', [
        ['Look at weekly volume', 'Don’t just chase a one-set max. Add up the reps of the whole week and try to raise them by 5% each month.'],
        ['Change your grip', 'Mix overhand, underhand and neutral pull-ups. They all give the same experience.'],
        ['Consistency before intensity', 'Fifty pull-ups five days a week beat two hundred in a single day. The calendar makes it obvious.'],
      ]],
      guide: ['A guide to doing pull-ups well', [
        ['Why keep count', 'Many people plateau because they don’t know how much volume they do. A pull-up counter is the first step out: logging every set shows you the trend, warns you when you overdo it, or reveals that you train less than you thought.'],
        ['Technique and quality', 'A pull-up isn’t just getting your chin over the bar. It’s controlling your shoulder blades, not swinging and completing the range. Count only clean reps: they are the ones that tell you whether you’re improving.'],
        ['Why Reppy for your pull-ups', 'It’s made by and for people who train calisthenics. Bodyweight progress is slow, so every workout moves something else forward too: your level, your gear and the health of a boss the whole community hits.'],
      ]],
    },
  },
  pushups: {
    es: {
      why: ['¿Por qué usar un contador de flexiones?', [
        'Las flexiones son la base de cualquier rutina de empuje. Sin un contador de flexiones es fácil perder la cuenta en las series largas, y de una semana a otra se olvida lo que hiciste.',
        'Si registras tus series ves si ganas resistencia o si toca pasar a una variante más difícil para seguir ganando fuerza.',
      ]],
      tips: ['Cómo hacer más flexiones', [
        ['Entrénalas a menudo', 'Mueves menos peso que en una dominada, así que te recuperas antes y puedes hacerlas casi a diario. La racha te ayuda a no dejarlo.'],
        ['Prueba variantes', 'Diamante, con los pies elevados o a una mano. En Reppy puedes crear la tuya y tendrá su propio historial.'],
        ['Aprieta el abdomen', 'Una flexión es una plancha en movimiento. Si se hunde la cadera, lo paga la espalda.'],
      ]],
      guide: ['De las primeras flexiones a las difíciles', [
        ['Empezar desde cero', 'Si todavía no te sale una flexión completa, hazlas inclinadas, con las manos en un banco o en una mesa: Reppy las tiene como ejercicio aparte. Cuando hagas tres series de doce, baja la altura.'],
        ['Cuándo cambiar de variante', 'A partir de veinte flexiones seguidas entrenas más la resistencia que la fuerza. Para seguir ganando fuerza, eleva los pies, junta las manos o ponte lastre, y vuelve a series de seis a doce.'],
        ['Entrenar como si fuera un juego', 'En Reppy cada flexión es un golpe a un jefe y experiencia para tu personaje. No hace el ejercicio más fácil, pero cuesta menos empezar.'],
      ]],
    },
    en: {
      why: ['Why use a push-up counter?', [
        'Push-ups are the base of any pushing routine. Without a push-up counter it’s easy to lose track in long sets, and from one week to the next you forget what you did.',
        'If you log your sets you can see whether you’re gaining endurance or whether it’s time for a harder variation to keep gaining strength.',
      ]],
      tips: ['How to do more push-ups', [
        ['Train them often', 'You move less weight than in a pull-up, so you recover sooner and can do them almost daily. Your streak helps you stick with it.'],
        ['Try variations', 'Diamond, feet elevated or one-arm. You can create your own in Reppy and it gets its own history.'],
        ['Brace your core', 'A push-up is a moving plank. If your hips sag, your back pays for it.'],
      ]],
      guide: ['From your first push-ups to the hard ones', [
        ['Starting from zero', 'If you can’t do a full push-up yet, do them on an incline, with your hands on a bench or a table: Reppy has them as a separate exercise. Once you do three sets of twelve, lower the height.'],
        ['When to change variation', 'Past twenty push-ups in a row you train endurance more than strength. To keep getting stronger, raise your feet, bring your hands together or add weight, and go back to sets of six to twelve.'],
        ['Training as a game', 'In Reppy every push-up is a hit on a boss and experience for your character. It doesn’t make the exercise easier, but it makes starting easier.'],
      ]],
    },
  },
  dips: {
    es: {
      why: ['¿Por qué registrar tus fondos en paralelas?', [
        'Los fondos son el gran ejercicio de empuje con el peso corporal. Si no los apuntas es imposible saber si tu volumen semanal sube o si llevas semanas en el mismo sitio.',
        'En Reppy cada fondo queda en tu historial, día a día, y hace crecer la Fuerza y la Resistencia de tu personaje.',
      ]],
      tips: ['Cómo mejorar tus fondos', [
        ['Baja del todo', 'Hasta que el codo forme unos 90°. Media repetición entrena media fuerza, y la cuenta deja de decirte la verdad.'],
        ['Sube poco a poco', 'Aumenta el volumen semanal entre un 5 y un 10 %. En tu historial ves si de verdad está subiendo.'],
        ['Cambia el estímulo', 'Con lastre, en anillas o en paralelas más altas. Al registrar una serie puedes añadir los kilos que llevas.'],
      ]],
      guide: ['Guía de fondos en paralelas', [
        ['El press de banca de la calistenia', 'Los fondos en paralelas trabajan a la vez la parte baja del pecho, el tríceps y el hombro. Inclina el tronco hacia delante para cargar más el pecho, o mantenlo recto para cargar más el tríceps.'],
        ['Cuándo añadir lastre', 'Cuando hagas tres series de doce limpias, empieza con 2,5 o 5 kg y vuelve a series de seis a ocho. Con un contador de fondos ves cuándo llega ese momento.'],
        ['Por qué Reppy para tus fondos', 'Cada fondo te da experiencia y monedas, y le quita vida al jefe de la comunidad junto a las dominadas y las flexiones de los demás.'],
      ]],
    },
    en: {
      why: ['Why log your dips?', [
        'Dips are the great bodyweight pushing exercise. If you don’t write them down you can’t tell whether your weekly volume is rising or you’ve been in the same place for weeks.',
        'In Reppy every dip goes into your history, day by day, and raises your character’s Strength and Endurance.',
      ]],
      tips: ['How to get better at dips', [
        ['Go all the way down', 'Until your elbow reaches about 90°. Half a rep trains half the strength, and the count stops telling you the truth.'],
        ['Build up slowly', 'Raise your weekly volume by 5 to 10%. Your history shows whether it is really going up.'],
        ['Change the stimulus', 'Weighted, on rings or on higher bars. When you log a set you can add the kilos you’re carrying.'],
      ]],
      guide: ['A guide to parallel bar dips', [
        ['The bench press of calisthenics', 'Parallel bar dips work the lower chest, the triceps and the shoulder at once. Lean forward to load the chest more, or stay upright to load the triceps more.'],
        ['When to add weight', 'Once you do three clean sets of twelve, start with 2.5 or 5 kg and go back to sets of six to eight. A dips counter shows you when that moment comes.'],
        ['Why Reppy for your dips', 'Every dip gives you experience and coins, and takes health off the community boss alongside everyone else’s pull-ups and push-ups.'],
      ]],
    },
  },
  muscleups: {
    es: {
      why: ['¿Por qué contar tus muscle-ups?', [
        'El muscle-up demuestra que dominas la dominada, el fondo y el paso de uno a otro. Como se hacen pocos, cada repetición cuenta y merece quedar apuntada.',
        'En Reppy cada uno hace crecer la Destreza de tu personaje, además de la Fuerza y la Resistencia, y tu historial enseña cómo pasaste de una repetición temblorosa a series limpias.',
      ]],
      tips: ['Cómo conseguir más muscle-ups', [
        ['Primero, la base', 'Con 10 dominadas y 15 fondos limpios, el muscle-up pasa a ser un problema de técnica y no de fuerza.'],
        ['Tira con velocidad', 'Lleva la barra al esternón, no a la barbilla. Las dominadas altas dan la velocidad que pide la transición.'],
        ['Practica la transición', 'Las negativas lentas por encima de la barra y las repeticiones con goma enseñan el giro de muñeca y la inclinación.'],
      ]],
      guide: ['Guía del muscle-up', [
        ['Tirón y empuje en una sola repetición', 'El muscle-up encadena una dominada explosiva, el paso por encima de la barra y un fondo en barra recta. Trabaja dorsales, bíceps, pecho, tríceps y abdomen: pocos ejercicios con el peso corporal abarcan tanto.'],
        ['Por qué aquí la cuenta importa más', 'Una sesión normal son entre 5 y 15 repeticiones en total. Con un contador de muscle-ups, pasar de 3 a 6 limpias queda registrado, y es un salto de fuerza enorme.'],
        ['Por qué Reppy para tus muscle-ups', 'Tienen su propio ranking y son el ejercicio sin lastre que más daño hace a los jefes, así que hasta una sesión corta de técnica te hace avanzar.'],
      ]],
    },
    en: {
      why: ['Why count your muscle-ups?', [
        'A muscle-up proves you own the pull-up, the dip and the move between them. You only do a few, so every rep counts and deserves to be written down.',
        'In Reppy each one raises your character’s Dexterity, along with Strength and Endurance, and your history shows how you went from one shaky rep to clean sets.',
      ]],
      tips: ['How to get more muscle-ups', [
        ['The basics first', 'With 10 clean pull-ups and 15 clean dips, the muscle-up becomes a technique problem and not a strength one.'],
        ['Pull fast', 'Bring the bar to your sternum, not your chin. High pull-ups build the speed the transition needs.'],
        ['Drill the transition', 'Slow negatives over the bar and band-assisted reps teach the wrist roll and the lean.'],
      ]],
      guide: ['A guide to the muscle-up', [
        ['A pull and a push in one rep', 'The muscle-up chains an explosive pull-up, the move over the bar and a straight bar dip. It works the lats, biceps, chest, triceps and core: few bodyweight exercises cover so much.'],
        ['Why counting matters more here', 'A normal session is 5 to 15 reps in total. With a muscle-up counter, going from 3 to 6 clean ones is on record, and it’s a huge jump in strength.'],
        ['Why Reppy for your muscle-ups', 'They have their own ranking and are the unweighted exercise that hits bosses hardest, so even a short skill session moves you forward.'],
      ]],
    },
  },
  chinups: {
    es: {
      why: ['¿Por qué contar las dominadas supinas?', [
        'Las dominadas supinas, o chin-ups, se hacen con las palmas hacia ti. Son el tirón vertical que más usa el bíceps y, para mucha gente, la primera dominada que sale.',
        'En Reppy puedes apuntarlas como dominadas o crear «Dominadas supinas» como ejercicio propio, con su historial aparte. Así ves si un agarre va por detrás del otro.',
      ]],
      tips: ['Cómo mejorar tus dominadas supinas', [
        ['Recorrido completo', 'Sal de los brazos estirados y acaba con la barbilla claramente por encima de la barra.'],
        ['Pocas y a menudo', 'Varias series fáciles repartidas por el día suman volumen sin quemarte. Con una barra de puerta es perfecto.'],
        ['Alterna el agarre', 'Combina supinas, pronas y neutras: reparte la carga de los codos y trabaja la espalda por igual.'],
      ]],
      guide: ['Guía de dominadas supinas', [
        ['Supinas y pronas: qué cambia', 'Con las palmas hacia ti, el bíceps tira en su mejor posición. Casi todo el mundo saca una o dos repeticiones más que en prono, y por eso son una buena puerta de entrada a la dominada.'],
        ['Cómo programarlas', 'Aguantan más volumen que las pronas y agradecen la frecuencia. Con un contador de dominadas supinas ves cuántas haces por semana y cuándo toca añadir lastre.'],
        ['Por qué Reppy para tus supinas', 'Suman junto a tus dominadas y tus fondos: experiencia, monedas y daño al jefe de la comunidad.'],
      ]],
    },
    en: {
      why: ['Why count your chin-ups?', [
        'Chin-ups are done with your palms facing you. They are the vertical pull that uses the biceps most and, for many people, the first one they manage.',
        'In Reppy you can log them as pull-ups or create “Chin-ups” as your own exercise, with a separate history. That way you see whether one grip lags behind the other.',
      ]],
      tips: ['How to get better at chin-ups', [
        ['Full range', 'Start with straight arms and finish with your chin clearly over the bar.'],
        ['Little and often', 'Several easy sets spread through the day add volume without burning you out. Perfect with a doorway bar.'],
        ['Alternate your grip', 'Mix underhand, overhand and neutral: it shares the load on your elbows and works your back evenly.'],
      ]],
      guide: ['A guide to chin-ups', [
        ['Chin-ups and pull-ups: what changes', 'With your palms facing you, the biceps pull from their best position. Almost everyone gets one or two more reps than overhand, which makes them a good way into the pull-up.'],
        ['How to program them', 'They tolerate more volume than overhand pull-ups and respond well to frequency. A chin-up counter shows how many you do a week and when it’s time to add weight.'],
        ['Why Reppy for your chin-ups', 'They add up with your pull-ups and dips: experience, coins and damage to the community boss.'],
      ]],
    },
  },
};

// `count`: ejercicio del contador (y con el que se guarda la serie). `guide`: su guía, de las de
// arriba. Las páginas de «app de…» no tienen contador y cuentan qué hace la app con ese ejercicio.
const EXERCISE_PAGES = [
  {
    slugs: { es: 'contador-dominadas', en: 'pull-up-counter' }, names: { es: 'Contador de dominadas', en: 'Pull-up counter' }, count: 'pullups', guide: 'pullups',
    es: {
      seo: {
        title: 'Contador de Dominadas Online | Reppy',
        description: 'Contador de dominadas online y gratis: cuenta sin registrarte, guarda tus series y mira cuánto daño le hacen a un jefe. Con racha, ranking y progresión RPG.',
        keywords: 'contador dominadas, contador pull-ups, rastrear dominadas, app dominadas gratis, pull-up counter online, tracker calistenia',
      },
      eyebrow: 'Contador gratis',
      title: 'Contador de dominadas online',
      intro: 'Suma tus dominadas y guarda la serie al terminar: queda en tu historial, alarga tu racha y le quita vida a un jefe.',
      faqs: [
        ['¿El contador de dominadas es gratis?', 'Sí. Puedes contar aquí mismo sin crear una cuenta, y guardar tus series en Reppy también es gratis: no hay suscripción ni anuncios.'],
        ['¿Qué gano si creo una cuenta?', 'Tus repeticiones se guardan: historial, calendario, racha, récords y ranking. Y cada dominada hace crecer la Fuerza y la Resistencia de tu personaje.'],
        ['¿Puedo registrar dominadas con lastre?', 'Sí. Al registrar una serie puedes añadir los kilos, y cuentan en tu volumen total.'],
      ],
    },
    en: {
      seo: {
        title: 'Online Pull-up Counter | Reppy',
        description: 'Free online pull-up counter: count without signing up, save your sets and see how hard they hit a boss. With streaks, a global ranking and RPG progression.',
        keywords: 'pull-up counter, pull-up tracker, chin-up counter, online pull-up counter, free pull-up tracker, calisthenics tracker',
      },
      eyebrow: 'Free counter',
      title: 'Online pull-up counter',
      intro: 'Add up your pull-ups and save the set when you finish: it goes into your history, extends your streak and takes health off a boss.',
      faqs: [
        ['Is this pull-up counter free?', 'Yes. You can count right here without an account, and saving your sets in Reppy is free too: no subscription and no ads.'],
        ['What do I get if I create an account?', 'Your reps are saved: history, calendar, streak, records and ranking. And every pull-up raises your character’s Strength and Endurance.'],
        ['Can I log weighted pull-ups?', 'Yes. You can add the kilos when you log a set, and they count toward your total volume.'],
      ],
    },
  },
  {
    slugs: { es: 'contador-flexiones', en: 'push-up-counter' }, names: { es: 'Contador de flexiones', en: 'Push-up counter' }, count: 'pushups', guide: 'pushups',
    es: {
      seo: {
        title: 'Contador de Flexiones Gratis | Reppy',
        description: 'Contador de flexiones online y gratis: deja el móvil en el suelo y toca la pantalla en cada repetición. Guarda tus series, tu racha y tu puesto en el ranking.',
        keywords: 'contador flexiones, contador push-ups, app flexiones gratis, push-up counter online, tracker flexiones calistenia',
      },
      eyebrow: 'Contador gratis',
      title: 'Contador de flexiones online',
      intro: 'Pon el móvil en el suelo, debajo de la cara, y toca el número con la nariz en cada flexión. Luego guarda la serie.',
      faqs: [
        ['¿El contador de flexiones es gratis?', 'Sí, sin anuncios ni suscripción. Aquí puedes contar sin cuenta; con ella se guardan tus series.'],
        ['¿Cómo cuenta las flexiones?', 'Tú tocas el número en cada repetición, con la mano o con la nariz si dejas el móvil en el suelo. También puedes sumarlas de cinco en cinco al terminar.'],
        ['¿Puedo competir con otras personas en flexiones?', 'Sí. Hay un ranking de flexiones por día, semana, mes y total, duelos y un jefe al que pega toda la comunidad.'],
      ],
    },
    en: {
      seo: {
        title: 'Free Push-up Counter | Reppy',
        description: 'Free online push-up counter: put your phone on the floor and tap the screen on every rep. Save your sets, your streak and your place in the ranking.',
        keywords: 'push-up counter, pushup tracker, free push-up counter, online push-up tracker, bodyweight workout tracker',
      },
      eyebrow: 'Free counter',
      title: 'Online push-up counter',
      intro: 'Put your phone on the floor, under your face, and tap the number with your nose on every push-up. Then save the set.',
      faqs: [
        ['Is this push-up counter free?', 'Yes, with no ads and no subscription. You can count here without an account; with one, your sets are saved.'],
        ['How does it count push-ups?', 'You tap the number on every rep, with your hand, or with your nose if your phone is on the floor. You can also add them five at a time when you finish.'],
        ['Can I compete with other people in push-ups?', 'Yes. There is a push-up ranking by day, week, month and overall, duels, and a boss the whole community hits.'],
      ],
    },
  },
  {
    slugs: { es: 'contador-fondos', en: 'dips-counter' }, names: { es: 'Contador de fondos', en: 'Dips counter' }, count: 'dips', guide: 'dips',
    es: {
      seo: {
        title: 'Contador de Fondos Online | Reppy',
        description: 'Contador de fondos en paralelas online y gratis: cuenta sin registrarte, guarda tus series con lastre o sin él y mira si tu volumen sube cada semana.',
        keywords: 'contador fondos, contador de fondos en paralelas, contador fondos online, tracker fondos gratis, dips counter',
      },
      eyebrow: 'Contador gratis',
      title: 'Contador de fondos online',
      intro: 'Apunta tus fondos en paralelas al terminar cada serie, de uno en uno o de cinco en cinco, y guárdalos para ver si tu volumen sube.',
      faqs: [
        ['¿El contador de fondos es gratis?', 'Sí. Puedes contar sin cuenta, y guardar tus series también es gratis: sin anuncios y sin suscripción.'],
        ['¿Los fondos van aparte de los demás ejercicios?', 'Sí. Tienen su historial, sus récords y su ranking, y hacen crecer la Fuerza y la Resistencia de tu personaje.'],
        ['¿Puedo registrar fondos con lastre o en anillas?', 'Sí. Añades los kilos al registrar la serie. Si quieres llevar los de anillas aparte, puedes crear ese ejercicio.'],
      ],
    },
    en: {
      seo: {
        title: 'Free Online Dips Counter | Reppy',
        description: 'Free online dips counter: count without signing up, save your sets with or without added weight and see whether your volume goes up every week.',
        keywords: 'dips counter, dip counter, online dips counter, free dips tracker, parallel bar dips counter, calisthenics dips tracker',
      },
      eyebrow: 'Free counter',
      title: 'Online dips counter',
      intro: 'Write down your dips after each set, one by one or five at a time, and save them to see whether your volume is going up.',
      faqs: [
        ['Is this dips counter free?', 'Yes. You can count without an account, and saving your sets is free too: no ads and no subscription.'],
        ['Are dips tracked separately from other exercises?', 'Yes. They have their own history, records and ranking, and they raise your character’s Strength and Endurance.'],
        ['Can I log weighted dips or ring dips?', 'Yes. You add the kilos when you log the set. If you want to keep ring dips separate, you can create that exercise.'],
      ],
    },
  },
  {
    slugs: { es: 'contador-muscle-ups', en: 'muscle-up-counter' }, names: { es: 'Contador de muscle-ups', en: 'Muscle-up counter' }, count: 'muscleups', guide: 'muscleups',
    es: {
      seo: {
        title: 'Contador de Muscle Ups Online | Reppy',
        description: 'Contador de muscle-ups online y gratis: cuenta cada repetición, guárdala y sigue tu progreso hacia la barra, con ranking propio y progresión RPG.',
        keywords: 'contador muscle ups, contador de muscle up, tracker muscle up, registro muscle ups, street workout tracker',
      },
      eyebrow: 'Contador gratis',
      title: 'Contador de muscle-ups online',
      intro: 'Son pocas repeticiones y cuestan mucho: que no se pierda ninguna. Cuéntalas aquí y guárdalas para ver cómo avanzas.',
      faqs: [
        ['¿El contador de muscle-ups es gratis?', 'Sí. Puedes contar sin cuenta, y guardar tus series también es gratis: sin anuncios y sin suscripción.'],
        ['¿Reppy tiene los muscle-ups como ejercicio propio?', 'Sí, con su historial, sus récords y su ranking. Sin lastre, son el ejercicio que más daño hace por repetición.'],
        ['¿Cuántas dominadas necesito antes de entrenar el muscle-up?', 'Una base habitual son 10 dominadas y 15 fondos limpios. A partir de ahí es sobre todo técnica.'],
      ],
    },
    en: {
      seo: {
        title: 'Free Muscle Up Counter | Reppy',
        description: 'Free online muscle-up counter: count every rep, save it and follow your progress toward mastering the bar, with its own ranking and RPG progression.',
        keywords: 'muscle up counter, muscle up tracker, muscle up progress tracker, free muscle up counter, street workout tracker',
      },
      eyebrow: 'Free counter',
      title: 'Online muscle-up counter',
      intro: 'They’re few reps and they cost a lot: don’t lose any. Count them here and save them to see how you progress.',
      faqs: [
        ['Is this muscle-up counter free?', 'Yes. You can count without an account, and saving your sets is free too: no ads and no subscription.'],
        ['Does Reppy have muscle-ups as their own exercise?', 'Yes, with their own history, records and ranking. Unweighted, they’re the exercise that deals the most damage per rep.'],
        ['How many pull-ups do I need before training the muscle-up?', 'A common base is 10 clean pull-ups and 15 clean dips. From there it’s mostly technique.'],
      ],
    },
  },
  {
    slugs: { es: 'contador-dominadas-supinas', en: 'chin-up-counter' }, names: { es: 'Contador de dominadas supinas', en: 'Chin-up counter' }, count: 'pullups', guide: 'chinups',
    es: {
      seo: {
        title: 'Contador de Dominadas Supinas | Reppy',
        description: 'Contador de dominadas supinas (chin-ups) online y gratis: cuenta tus repeticiones, guárdalas y gana fuerza de bíceps y espalda sin perder la racha.',
        keywords: 'contador dominadas supinas, dominadas supinas, chin up counter, contador chin-ups, tracker dominadas supinas',
      },
      eyebrow: 'Contador gratis',
      title: 'Contador de dominadas supinas',
      intro: 'Palmas hacia ti y barbilla por encima de la barra. Suma tus repeticiones y guarda la serie junto a tus dominadas.',
      faqs: [
        ['¿El contador de dominadas supinas es gratis?', 'Sí. Puedes contar sin cuenta, y guardar tus series también es gratis: sin anuncios y sin suscripción.'],
        ['¿Qué diferencia hay entre dominadas supinas y pronas?', 'En las supinas (chin-ups) las palmas miran hacia ti y trabaja más el bíceps; en las pronas miran hacia fuera y se carga más el dorsal.'],
        ['¿Puedo registrar dominadas supinas con lastre?', 'Sí. Al registrar una serie puedes añadir los kilos, y cuentan en tu volumen total.'],
      ],
    },
    en: {
      seo: {
        title: 'Free Chin-up Counter | Reppy',
        description: 'Free online chin-up counter: count your reps, save them and build biceps and back strength without losing your streak.',
        keywords: 'chin-up counter, chin up counter, chin-up tracker, online chin-up counter, free chin-up tracker, chinup counter',
      },
      eyebrow: 'Free counter',
      title: 'Online chin-up counter',
      intro: 'Palms facing you and chin over the bar. Add up your reps and save the set alongside your pull-ups.',
      faqs: [
        ['Is this chin-up counter free?', 'Yes. You can count without an account, and saving your sets is free too: no ads and no subscription.'],
        ['What is the difference between chin-ups and pull-ups?', 'In chin-ups your palms face you and the biceps work more; in pull-ups they face away and the lats take more of the load.'],
        ['Can I log weighted chin-ups?', 'Yes. You can add the kilos when you log a set, and they count toward your total volume.'],
      ],
    },
  },
  {
    slugs: { es: 'app-dominadas', en: 'pull-up-app' }, names: { es: 'App de dominadas', en: 'Pull-up app' },
    es: {
      seo: {
        title: 'App de Dominadas Android e iPhone | Reppy',
        description: 'App de dominadas gratis para Android e iPhone, sin descarga: registra tus series con lastre o sin él, sigue tu racha y pega a un jefe con la comunidad.',
        keywords: 'app dominadas android, app dominadas iphone, app dominadas gratis, seguimiento dominadas, app pull-up gratis',
      },
      eyebrow: 'App web gratis',
      title: 'App de dominadas para Android e iPhone',
      intro: 'Registra tus dominadas en dos toques, con lastre o sin él, y mira cómo crece tu personaje. Funciona en el navegador y puedes ponerla en la pantalla de inicio.',
      tips: ['Qué hace por tus dominadas', [
        ['Registro en dos toques', 'Eliges el ejercicio, pones las repeticiones y listo. Si llevas lastre, añades los kilos y cuentan en tu volumen.'],
        ['Planes hasta diez seguidas', 'Un plan guiado de 21 días para la primera dominada, otro para llegar a cinco y uno de 28 días para llegar a diez, con las series y los descansos de cada día.'],
        ['Las variantes que ya usas', 'Dominadas con lastre, asistidas con goma, negativas y colgarte de la barra por tiempo, cada una con su historial.'],
        ['Un motivo para volver mañana', 'Tu racha, un ranking de dominadas por semana y mes, y un jefe al que pega toda la comunidad.'],
      ]],
      faqs: [
        ['¿Está disponible para Android e iPhone?', 'Sí. Reppy es una app web: se abre en el navegador de cualquier móvil u ordenador y puedes añadirla a la pantalla de inicio. No está en las tiendas de apps.'],
        ['¿La app de dominadas es gratis?', 'Sí, entera: sin anuncios, sin suscripción y sin funciones de pago.'],
        ['¿Guarda mi progreso?', 'Sí. Verás un calendario con los días entrenados, tu racha, tus récords y las repeticiones de cada semana.'],
      ],
    },
    en: {
      seo: {
        title: 'Pull-up App for Android & iPhone | Reppy',
        description: 'Free pull-up app for Android and iPhone, no download: log your sets with or without added weight, keep your streak and hit a boss with the community.',
        keywords: 'pull-up app android, pull-up app iphone, best pull-up app, pull-up tracker app, free calisthenics app',
      },
      eyebrow: 'Free web app',
      title: 'Pull-up app for Android and iPhone',
      intro: 'Log your pull-ups in two taps, with or without added weight, and watch your character grow. It runs in the browser and you can add it to your home screen.',
      tips: ['What it does for your pull-ups', [
        ['Log in two taps', 'Pick the exercise, enter your reps and you’re done. If you carry extra weight, add the kilos and they count toward your volume.'],
        ['Plans up to ten in a row', 'A 21-day guided plan for your first pull-up, another to reach five and a 28-day one to reach ten, with each day’s sets and rests.'],
        ['The variations you already do', 'Weighted, band-assisted and negative pull-ups, and timed dead hangs, each with its own history.'],
        ['A reason to come back tomorrow', 'Your streak, a pull-up ranking by week and month, and a boss the whole community hits.'],
      ]],
      faqs: [
        ['Is it available on Android and iPhone?', 'Yes. Reppy is a web app: it opens in the browser of any phone or computer and you can add it to your home screen. It isn’t in the app stores.'],
        ['Is the pull-up app free?', 'Yes, all of it: no ads, no subscription and no paid features.'],
        ['Does it save my progress?', 'Yes. You get a calendar of the days you trained, your streak, your records and the reps of each week.'],
      ],
    },
  },
  {
    slugs: { es: 'app-flexiones', en: 'push-up-app' }, names: { es: 'App de flexiones', en: 'Push-up app' },
    es: {
      seo: {
        title: 'App de Flexiones Gratis | Reppy',
        description: 'App de flexiones gratis y sin descarga: registra tus series, sigue un plan para hacer 20 seguidas y compite en el ranking desde Android o iPhone.',
        keywords: 'app flexiones, app contador flexiones, app push-up gratis, seguimiento flexiones android, contador flexiones online',
      },
      eyebrow: 'App web gratis',
      title: 'App de flexiones gratis',
      intro: 'Apunta tus flexiones en dos toques, de las inclinadas a las de una mano, o sigue un plan para llegar a veinte seguidas.',
      tips: ['Qué hace por tus flexiones', [
        ['Registro en dos toques', 'Pones las repeticiones al terminar la serie y ves lo que llevas hoy y cuánto te falta para tu meta diaria.'],
        ['Un plan para hacer veinte seguidas', 'Catorce días, con las series, las repeticiones y los descansos de cada uno. No hace falta material.'],
        ['De las inclinadas a las de una mano', 'Las inclinadas y las escapulares ya están. Las demás las creas tú, con su propio historial y su ranking.'],
        ['Alguien con quien picarte', 'Ranking de flexiones por día, semana y mes, duelos y retos de 24 horas con tus amigos.'],
      ]],
      faqs: [
        ['¿La app de flexiones es gratis?', 'Sí, en cualquier dispositivo y sin anuncios.'],
        ['¿Guarda mi historial de flexiones?', 'Sí. Cada serie queda en tu calendario y en tus récords, y hace crecer la Fuerza y la Resistencia de tu personaje.'],
        ['¿Puedo registrar variantes de flexiones?', 'Sí. Las inclinadas y las escapulares ya están; las demás (diamante, a una mano, con los pies elevados) las creas tú y tienen su propio historial.'],
      ],
    },
    en: {
      seo: {
        title: 'Push-up Tracking App Free | Reppy',
        description: 'Free push-up app with nothing to download: log your sets, follow a plan to do 20 in a row and compete in the ranking from Android or iPhone.',
        keywords: 'push-up app, push-up tracking app, free push-up app, push-up counter app android, push-up counter iphone',
      },
      eyebrow: 'Free web app',
      title: 'Free push-up app',
      intro: 'Log your push-ups in two taps, from incline to one-arm, or follow a plan to reach twenty in a row.',
      tips: ['What it does for your push-ups', [
        ['Log in two taps', 'Enter your reps after the set and see what you’ve done today and how far you are from your daily goal.'],
        ['A plan to do twenty in a row', 'Fourteen days, with each one’s sets, reps and rests. No equipment needed.'],
        ['From incline to one-arm', 'Incline and scapular push-ups are built in. You create the rest, each with its own history and ranking.'],
        ['Someone to compete with', 'A push-up ranking by day, week and month, duels, and 24-hour challenges with your friends.'],
      ]],
      faqs: [
        ['Is the push-up app free?', 'Yes, on any device and with no ads.'],
        ['Does it save my push-up history?', 'Yes. Every set goes into your calendar and your records, and raises your character’s Strength and Endurance.'],
        ['Can I log push-up variations?', 'Yes. Incline and scapular push-ups are built in; you create the rest (diamond, one-arm, feet elevated) and each has its own history.'],
      ],
    },
  },
  {
    slugs: { es: 'app-fondos', en: 'dips-app' }, names: { es: 'App de fondos', en: 'Dips app' },
    es: {
      seo: {
        title: 'App de Fondos en Paralelas | Reppy',
        description: 'App de fondos en paralelas gratis y sin descarga: registra tus series con lastre o sin él, mira tu volumen por semana y compite en el ranking.',
        keywords: 'app fondos paralelas, contador fondos, app fondos gratis, seguimiento fondos calistenia, tracker fondos',
      },
      eyebrow: 'App web gratis',
      title: 'App de fondos en paralelas',
      intro: 'Registra tus fondos, con lastre o sin él, y comprueba si tu volumen sube de verdad. Gratis y en el navegador.',
      tips: ['Qué hace por tus fondos', [
        ['Registro en dos toques', 'Pones las repeticiones al terminar la serie y, si llevas cinturón o chaleco, los kilos.'],
        ['Tu rutina, con sus descansos', 'Crea una rutina con fondos y lo que quieras alrededor: la app te lleva serie a serie y cuenta el descanso.'],
        ['Récords y volumen', 'Tu mejor serie, lo que haces cada semana y un calendario con los días entrenados.'],
        ['Cuentan más que una flexión', 'Un fondo hace más daño que una flexión y da el doble de monedas, para comprar equipo y pegar aún más fuerte.'],
      ]],
      faqs: [
        ['¿La app de fondos es gratis?', 'Sí, entera: sin anuncios y sin suscripción.'],
        ['¿Los fondos van aparte de los demás ejercicios?', 'Sí. Tienen su historial, sus récords y su ranking, y hacen crecer la Fuerza y la Resistencia de tu personaje.'],
        ['¿Puedo registrar fondos con lastre o en anillas?', 'Sí. Añades los kilos al registrar la serie. Si quieres llevar los de anillas aparte, puedes crear ese ejercicio.'],
      ],
    },
    en: {
      seo: {
        title: 'Dips Tracker App Free | Reppy',
        description: 'Free dips app with nothing to download: log your sets with or without added weight, see your weekly volume and compete in the ranking.',
        keywords: 'dips app, dips tracker, dips counter app, tricep dips app, calisthenics dips tracker',
      },
      eyebrow: 'Free web app',
      title: 'Dips tracker app',
      intro: 'Log your dips, with or without added weight, and check whether your volume is really going up. Free and in the browser.',
      tips: ['What it does for your dips', [
        ['Log in two taps', 'Enter your reps after the set and, if you wear a belt or a vest, the kilos.'],
        ['Your routine, with its rests', 'Create a routine with dips and whatever you want around them: the app takes you set by set and times the rest.'],
        ['Records and volume', 'Your best set, what you do each week and a calendar of the days you trained.'],
        ['Worth more than a push-up', 'A dip deals more damage than a push-up and gives twice the coins, to buy gear and hit even harder.'],
      ]],
      faqs: [
        ['Is the dips app free?', 'Yes, all of it: no ads and no subscription.'],
        ['Are dips tracked separately from other exercises?', 'Yes. They have their own history, records and ranking, and they raise your character’s Strength and Endurance.'],
        ['Can I log weighted dips or ring dips?', 'Yes. You add the kilos when you log the set. If you want to keep ring dips separate, you can create that exercise.'],
      ],
    },
  },
];

const CHALLENGE_PAGE = {
  slugs: { es: 'reto-calistenia-30-dias', en: '30-day-calisthenics-challenge' },
  names: { es: 'Reto de 30 días', en: '30-day challenge' },
  es: {
    seo: {
      title: 'Reto Calistenia 30 Días | Reppy',
      description: 'Reto de calistenia de 30 días con dominadas, flexiones y fondos: qué hacer cada semana y cómo adaptarlo si empiezas. Gratis y con tu progreso apuntado.',
      keywords: 'reto calistenia 30 dias, reto dominadas flexiones, reto calistenia principiantes, plan entrenamiento calistenia, challenge calistenia',
    },
    eyebrow: 'Empieza cuando quieras',
    title: 'Reto de calistenia de 30 días',
    intro: 'Dominadas, flexiones y fondos durante cuatro semanas, con un poco más de trabajo en cada una. Apúntalo en Reppy y mira cómo se llena tu calendario.',
    plan: ['Qué hacer cada semana', 'Series × repeticiones de cada ejercicio. Si algo no te sale todavía, cámbialo por una variante más fácil.'],
    exercises: ['Dominadas', 'Flexiones', 'Fondos'],
    weeks: [['Semana 1', 'Coger el ritmo'], ['Semana 2', 'Más series'], ['Semana 3', 'La más dura'], ['Semana 4', 'Prueba final']],
    max: 'Máximo',
    why: ['Por qué hacerlo con Reppy', [
      ['Cada serie pega a un jefe', 'Tus repeticiones le quitan vida al jefe de la comunidad, así que tu reto también suma para los demás.'],
      ['Un calendario que se va llenando', 'Cada día que entrenas se marca. Llegar al día 30 sin huecos acaba siendo parte del juego.'],
      ['Un personaje que mejora contigo', 'Las repeticiones suben tu nivel y tus atributos, y con las monedas compras equipo para pegar más fuerte.'],
    ]],
    guide: ['Todo sobre el reto de calistenia de 30 días', [
      ['¿Qué es un reto de calistenia de 30 días?', 'Un plan de un mes con ejercicios de peso corporal (dominadas, flexiones y fondos) que sube poco a poco. No se trata de hacer una barbaridad el primer día, sino de entrenar con constancia y acabar cada semana un poco mejor que la anterior.'],
      ['¿Se nota en 30 días?', 'En cuatro semanas mejoran sobre todo la técnica y la coordinación: el cuerpo aprende a usar la fuerza que ya tiene. No esperes un gran cambio en el espejo, pero sí hacer más repeticiones que el primer día.'],
      ['¿Y si no me sale una dominada?', 'Empieza por lo que puedas: remo invertido, dominadas asistidas con goma o negativas en lugar de dominadas, y flexiones inclinadas en lugar de las normales. Reppy tiene todas esas variantes, y también un plan guiado para tu primera dominada.'],
    ]],
    faqs: [
      ['¿Puede hacerlo alguien que empieza?', 'Sí. Cambia cada ejercicio por la variante que te salga y mantén las mismas series.'],
      ['¿Tengo que entrenar todos los días?', 'No hace falta. Con cuatro o cinco días por semana avanzas igual y te recuperas mejor; el resto puedes hacer algo suave, como colgarte de la barra o una plancha.'],
      ['¿Cómo sigo el reto en Reppy?', 'Registra cada serie, o crea una rutina propia con los tres ejercicios y sus series. El calendario y la racha hacen el resto.'],
      ['¿El reto cuesta algo?', 'No. Reppy es gratis: sin suscripción, sin anuncios y sin nada que descargar.'],
    ],
  },
  en: {
    seo: {
      title: '30-Day Calisthenics Challenge | Reppy',
      description: '30-day calisthenics challenge with pull-ups, push-ups and dips: what to do each week and how to adapt it if you’re starting out. Free, with your progress saved.',
      keywords: '30 day calisthenics challenge, calisthenics challenge, 30 day workout challenge, beginner calisthenics plan, bodyweight challenge',
    },
    eyebrow: 'Start any day',
    title: '30-day calisthenics challenge',
    intro: 'Pull-ups, push-ups and dips for four weeks, with a bit more work in each one. Log it in Reppy and watch your calendar fill up.',
    plan: ['What to do each week', 'Sets × reps of each exercise. If something isn’t there yet, swap it for an easier variation.'],
    exercises: ['Pull-ups', 'Push-ups', 'Dips'],
    weeks: [['Week 1', 'Find your rhythm'], ['Week 2', 'More sets'], ['Week 3', 'The hardest one'], ['Week 4', 'Final test']],
    max: 'Max',
    why: ['Why do it with Reppy', [
      ['Every set hits a boss', 'Your reps take health off the community boss, so your challenge counts for everyone else too.'],
      ['A calendar that fills up', 'Every day you train gets marked. Reaching day 30 with no gaps becomes part of the game.'],
      ['A character that grows with you', 'Reps raise your level and your attributes, and coins buy gear to hit harder.'],
    ]],
    guide: ['Everything about the 30-day calisthenics challenge', [
      ['What is a 30-day calisthenics challenge?', 'A one-month plan with bodyweight exercises (pull-ups, push-ups and dips) that builds up gradually. It isn’t about doing something crazy on day one, but about training consistently and ending each week a little better than the last.'],
      ['Will I notice it in 30 days?', 'In four weeks it’s mostly technique and coordination that improve: your body learns to use the strength it already has. Don’t expect a big change in the mirror, but do expect more reps than on day one.'],
      ['What if I can’t do a pull-up?', 'Start with what you can: inverted rows, band-assisted pull-ups or negatives instead of pull-ups, and incline push-ups instead of regular ones. Reppy has all those variations, and also a guided plan for your first pull-up.'],
    ]],
    faqs: [
      ['Can a beginner do it?', 'Yes. Swap each exercise for the variation you can do and keep the same sets.'],
      ['Do I have to train every day?', 'You don’t need to. With four or five days a week you progress just as well and recover better; on the others you can do something light, like hanging from the bar or a plank.'],
      ['How do I follow the challenge in Reppy?', 'Log each set, or create your own routine with the three exercises and their sets. The calendar and your streak do the rest.'],
      ['Does the challenge cost anything?', 'No. Reppy is free: no subscription, no ads and nothing to download.'],
    ],
  },
};
// Series y repeticiones de dominadas, flexiones y fondos en las semanas 1 a 3 (la 4 es un máximo).
export const CHALLENGE_SETS = [[[3, 5], [3, 10], [3, 8]], [[4, 6], [4, 12], [4, 10]], [[5, 7], [5, 15], [5, 12]]];

// Solo en inglés: responde a una búsqueda que solo se hace en inglés.
const RPG_COUNTER_PAGE = {
  slugs: { en: 'free-rpg-pull-up-counter' }, names: { en: 'RPG pull-up counter' }, count: 'pullups',
  en: {
    seo: {
      title: 'Free RPG Pull-up Counter | Reppy',
      description: 'Reppy is a free RPG pull-up counter and gamified calisthenics app. Count your pull-ups, earn XP, level up attributes, keep streaks and join boss fights.',
      keywords: 'pullup counter free rpg, pull-up counter free rpg, free rpg fitness app, gamified pull-up counter, rpg pull-up tracker, free calisthenics rpg',
    },
    eyebrow: 'Free counter',
    title: 'Free RPG pull-up counter',
    intro: 'Count your pull-ups and turn them into damage. Every set you save gives your character experience, buys gear and takes health off a boss.',
    tips: ['A pull-up counter that plays like an RPG', [
      ['It counts', 'Tap the number for every rep, or add them five at a time. Then see your weekly volume and a calendar of the days you trained.'],
      ['It levels up', 'Pull-ups raise Strength and Endurance; weighted pull-ups and muscle-ups raise Dexterity too. Your streak raises Vigor.'],
      ['It fights back', 'Everyone hits the same community boss, and there is a solo campaign with enemies that have a weakness.'],
    ]],
    table: {
      title: 'Compared with a plain counter',
      columns: ['Reppy', 'Plain counter', 'Workout app'],
      rows: [
        ['Free pull-up tracking', [true, 'Sometimes', 'Often limited']],
        ['XP and attributes', [true, false, 'Rarely']],
        ['Made for calisthenics', [true, 'Partly', 'Mixed']],
        ['Boss fights with the community', [true, false, false]],
        ['Training calendar', [true, false, 'Sometimes']],
      ],
    },
    guide: ['What makes it an RPG', [
      ['Reps become stats', 'A normal pull-up counter only stores a number. In Reppy each set gives experience to the attribute it trains, so your character sheet is a summary of what you do on the bar.'],
      ['Gear that matters', 'Reps also earn coins. With them you buy a helmet, a weapon, armor and boots that change how much damage your next set deals.'],
      ['It runs in the browser', 'There is nothing to download and nothing to pay. It works with pull-ups, push-ups, dips, muscle-ups, weighted pull-ups and any exercise you create.'],
    ]],
    faqs: [
      ['Is Reppy a free pull-up counter?', 'Yes. You can count here without an account, and saving your pull-ups is free. It also works with push-ups, dips, muscle-ups and weighted pull-ups.'],
      ['Does Reppy have RPG progression?', 'Yes. Workouts earn experience and raise your character’s attributes, and coins buy gear that makes you hit harder.'],
      ['Can I use Reppy as a gamified fitness app?', 'Yes. It combines rep tracking with streaks, rankings, achievements, missions, duels and boss fights.'],
    ],
  },
};

// Páginas con contenido propio: aquí solo están sus direcciones y lo que ve un buscador.
const OTHER_PAGES = [
  {
    slugs: { es: '', en: '' },
    es: { seo: {
      title: 'Contador de Dominadas Gratis · App Calistenia RPG | Reppy',
      description: 'Registra dominadas, flexiones y fondos, sube de nivel, equípate armas y armaduras y derrota bosses. App de calistenia RPG gratis en el navegador, sin anuncios.',
      keywords: 'reppy, app calistenia, contador dominadas, contador flexiones, fitness rpg, entrenamiento cuerpo libre, tracker repeticiones',
    } },
    en: { seo: {
      title: 'Free Pull-up Counter · RPG Calisthenics App | Reppy',
      description: 'Track pull-ups, push-ups and dips, level up, equip weapons and armor and beat bosses. Free RPG calisthenics web app: no download, no ads.',
      keywords: 'reppy, calisthenics app, pull-up tracker, push-up counter, fitness rpg, bodyweight training, workout tracker',
    } },
  },
  {
    slugs: { es: 'app-calistenia', en: 'calisthenics-app' }, names: { es: 'App de calistenia', en: 'Calisthenics app' },
    es: { seo: {
      title: 'App de Calistenia Gratis | Reppy',
      description: 'App de calistenia gratis que se juega como un RPG. Registra dominadas, flexiones, fondos y muscle-ups, sube 7 atributos, equípate armas y armaduras y derrota bosses.',
      keywords: 'app calistenia, app dominadas, app flexiones, aplicacion calistenia gratis, street workout app, entrenamiento cuerpo libre app',
    } },
    en: { seo: {
      title: 'Best Calisthenics App Free | Reppy',
      description: 'Free calisthenics app that plays like an RPG. Log pull-ups, push-ups, dips and muscle-ups, level up 7 stats, equip weapons and armor and beat bosses.',
      keywords: 'calisthenics app, best calisthenics app, free workout tracker, bodyweight training app, street workout app',
    } },
  },
  {
    slugs: { es: 'social', en: 'social' },
    es: { seo: {
      title: 'Feed social fitness | Reppy',
      description: 'Explora rutinas públicas, entrenamientos, perfiles de atletas y rankings de la comunidad de Reppy antes de crear una cuenta.',
    } },
    en: { seo: {
      title: 'Social Fitness Feed | Reppy',
      description: 'Explore public Reppy routines, workout posts, athlete profiles, and community rankings before creating an account.',
    } },
  },
  {
    slugs: { es: 'blog', en: 'blog' },
    es: { seo: {
      title: 'Guías y Noticias de Entrenamiento | Reppy',
      description: 'Las últimas guías de calistenia, consejos mentales y novedades de la comunidad de Reppy. Aprende dominadas, flexiones y trucos con el peso corporal.',
    } },
    en: { seo: {
      title: 'Calisthenics Guides & Training News | Reppy',
      description: 'The latest calisthenics guides, mental routines, and Reppy community updates. Learn to master pull-ups, push-ups, and bodyweight skills.',
    } },
  },
];

const byId = (pages) => Object.fromEntries(pages.map((page) => [page.slugs.en, page]));
const PAGES = [...OTHER_PAGES, ...EXERCISE_PAGES, CHALLENGE_PAGE, RPG_COUNTER_PAGE, ...Object.values(comparisons)];

/** Las páginas que se escriben con estos textos, por su dirección en inglés. */
export const LANDINGS = byId(PAGES.filter((page) => page.en.intro));

/** Dirección de una página en un idioma; null si no existe en él. */
export const pagePath = ({ slugs }, lang) => (slugs[lang] === undefined ? null : `/${lang}${slugs[lang] && `/${slugs[lang]}`}`);

/** La página que hay en `/es/…` o `/en/…`, o undefined. */
export const pageForPath = (path) => {
  const [, lang, slug = '', extra] = path.split('/');
  return extra ? undefined : PAGES.find(({ slugs }) => slugs[lang] === slug);
};

/** Todas las direcciones, para generarlas en estático. */
export const PAGE_PATHS = PAGES.flatMap((page) => ['es', 'en'].map((lang) => pagePath(page, lang)).filter(Boolean));

const nameOf = (page, lang) => page.names?.[lang] ?? page[lang].title;
const linksTo = (pages, lang) => pages.filter((page) => page.slugs[lang]).map((page) => ({ to: pagePath(page, lang), name: nameOf(page, lang) }));

/** Los enlaces entre estas páginas, para el pie de la web. */
export const siteLinks = (lang) => ({
  counters: linksTo([...EXERCISE_PAGES, RPG_COUNTER_PAGE].filter((page) => page.count), lang),
  apps: linksTo([OTHER_PAGES[1], ...EXERCISE_PAGES.filter((page) => !page.count), CHALLENGE_PAGE], lang),
  comparisons: linksTo(Object.values(comparisons), lang),
});
