// Contenido de las páginas públicas de producto (contadores, app, reto y
// comparativa con apps de entreno). Una entrada por clave de SEO_PAGES
// (seoMeta.js); la pinta LandingPage.vue y las FAQ van también al JSON-LD desde
// aquí, así que lo que se marca es siempre lo que se ve.
//
// Bilingüe aquí y no en los locales porque son textos largos de una sola página.
// Las cifras salen del código: daño y monedas de la tabla `exercises`
// (difficulty_multiplier / coin_multiplier), atributos de backend/utils/stats.js,
// tiempo de backend/utils/exerciseUnits.js. Nada de cifras de usuarios inventadas.

const FACT = {
  es: { dmg: 'Golpe base al jefe', coins: 'Monedas', stats: 'Atributos que sube', weight: 'Con lastre' },
  en: { dmg: 'Base hit on the boss', coins: 'Coins', stats: 'Stats it raises', weight: 'With added weight' },
};
const facts = (lang, dmg, coins, stats, weight) => [
  [FACT[lang].dmg, dmg], [FACT[lang].coins, coins], [FACT[lang].stats, stats], [FACT[lang].weight, weight],
];

export const landings = {
  pullups: {
    posts: ['guia-definitiva-dominadas', 'programa-dominadas-8-semanas', 'grease-the-groove-mas-dominadas', 'dolor-antebrazo-codo-dominadas'],
    related: ['chinups', 'muscleups', 'pushups', 'dips', 'app'],
    es: {
      eyebrow: 'Contador',
      title: 'Contador de dominadas online',
      intro: 'Apunta tus dominadas desde el móvil al acabar la serie y deja que Reppy lleve la cuenta: total del día, volumen de la semana, racha y récord. Y cada repetición pega al jefe al que se enfrenta la comunidad.',
      facts: facts('es', '1 punto por repetición', '1 por repetición', 'Fuerza y Resistencia', '1,5 puntos por repetición, +1 por cada 20 kg'),
      note: 'El golpe base se multiplica después por tu nivel, tus atributos y tu equipo.',
      sections: [
        { title: 'Cómo apuntar tus dominadas', list: [
          'Abre el panel: el registro rápido es lo primero que ves, con tus últimos ejercicios delante.',
          'Elige Dominadas y ajusta el número con los atajos o el contador.',
          'Si llevas chaleco o cinturón, elige «Dominadas con lastre» y pon los kilos.',
          'Registra. Verás el golpe que le has dado al jefe y lo que ha subido tu personaje.',
        ] },
        { title: 'Qué cuenta como una dominada', body: [
          'Una repetición completa empieza colgado con los brazos estirados y acaba con la barbilla por encima de la barra. Si te balanceas o te quedas a medias, el número deja de servir para compararte contigo mismo el mes que viene.',
          'Las dominadas con goma, las negativas y los remos invertidos tienen su propio ejercicio en el catálogo. Apúntalos ahí y tu cifra de dominadas estrictas seguirá limpia.',
        ] },
        { title: 'Qué mirar para saber si progresas', body: [
          'El récord de una serie sube despacio. El total semanal te avisa antes: si haces más dominadas a la semana con la misma técnica, vas bien aunque el máximo no se mueva todavía.',
          'Si aún no te sale ninguna, Reppy tiene cuatro planes por niveles, y uno se llama «Mi primera dominada»: 21 misiones con agarre, remos, negativas y dominadas asistidas.',
        ] },
      ],
      faqs: [
        ['¿El contador de dominadas es gratis?', 'Sí. No tiene plan de pago, anuncios ni límite de registros. Necesitas una cuenta para que tu historial se guarde.'],
        ['¿Cuenta las dominadas solo, con la cámara?', 'No. Eres tú quien pone el número al terminar la serie; se tarda un par de toques.'],
        ['¿Puedo registrar dominadas con lastre?', 'Sí, con el ejercicio «Dominadas con lastre»: pones los kilos, da 3 monedas por repetición, pega más y sube también Destreza.'],
        ['¿Hay ranking?', 'Sí, un ranking global de dominadas por día, semana, mes, año y total, y otro solo con tus amigos.'],
      ],
    },
    en: {
      eyebrow: 'Counter',
      title: 'Online pull-up counter',
      intro: 'Log your pull-ups from your phone when the set is done and let Reppy keep count: today’s total, weekly volume, streak and personal best. Every rep also hits the boss the whole community is fighting.',
      facts: facts('en', '1 point per rep', '1 per rep', 'Strength and Endurance', '1.5 points per rep, +1 for every 20 kg (44 lb)'),
      note: 'The base hit is then multiplied by your level, your stats and your gear.',
      sections: [
        { title: 'How to log your pull-ups', list: [
          'Open the dashboard: quick log is the first thing you see, with your latest exercises up front.',
          'Pick Pull-ups and set the number with the shortcuts or the counter.',
          'Wearing a vest or a belt? Pick “Weighted pull-ups” and enter the kilos.',
          'Log it. You’ll see how hard you hit the boss and what your character gained.',
        ] },
        { title: 'What counts as one pull-up', body: [
          'A full rep starts from a hang with straight arms and ends with your chin over the bar. If you swing or stop halfway, the number is no use for comparing yourself with yourself next month.',
          'Band-assisted pull-ups, negatives and inverted rows are separate exercises in the catalog. Log them there and your strict pull-up count stays clean.',
        ] },
        { title: 'What to watch to know you’re improving', body: [
          'Your one-set record moves slowly. The weekly total tells you sooner: if you do more pull-ups a week with the same form, you’re on track even if your max hasn’t moved yet.',
          'If you can’t do one yet, Reppy has four plans by level, and one is called “My first pull-up”: 21 missions with grip work, rows, negatives and assisted pull-ups.',
        ] },
      ],
      faqs: [
        ['Is the pull-up counter free?', 'Yes. There’s no paid plan, no ads and no limit on logs. You need an account so your history is saved.'],
        ['Does it count pull-ups automatically with the camera?', 'No. You enter the number when the set is done; it takes a couple of taps.'],
        ['Can I log weighted pull-ups?', 'Yes, with the “Weighted pull-ups” exercise: you enter the kilos, it pays 3 coins per rep, hits harder and also raises Dexterity.'],
        ['Is there a leaderboard?', 'Yes, a global pull-up leaderboard by day, week, month, year and all time, plus one with just your friends.'],
      ],
    },
  },

  pushups: {
    posts: ['flexiones-perfectas-errores', 'pike-push-ups-guia-definitiva', 'flexiones-hombro-pike-pushups', 'calistenia-en-casa-sin-equipo'],
    related: ['dips', 'pullups', 'challenge', 'muscleups', 'app'],
    es: {
      eyebrow: 'Contador',
      title: 'Contador de flexiones online',
      intro: 'Con las flexiones es fácil perder la cuenta: muchas series, muchas repeticiones y cada día un número distinto. Apúntalas aquí serie a serie y mira el total del día, de la semana y tu racha.',
      facts: facts('es', '1 punto por repetición', '1 por repetición', 'Fuerza y Resistencia', '+1 punto por cada 20 kg'),
      note: 'El golpe base se multiplica después por tu nivel, tus atributos y tu equipo.',
      sections: [
        { title: 'Para quién es', body: [
          'Para quien hace flexiones a ratos (al levantarse, entre reuniones, antes de la ducha) y quiere saber cuántas suman. Cada registro se añade al total del día, así que puedes apuntar 15 ahora y 20 luego.',
        ] },
        { title: 'Variantes: qué hacer con las inclinadas, diamante o a una mano', body: [
          'Todo lo que apuntes como Flexiones va al mismo total. Si quieres seguir una variante por separado, crea un ejercicio propio, por ejemplo «Flexiones diamante», y tendrá su historial.',
          'Si todavía no te salen en el suelo, empieza con las manos en un banco. Cuando hagas 3 series de 12 cómodas, baja la altura. El plan «Primeras 20 flexiones» sigue esa idea: 14 misiones hasta 20 limpias.',
        ] },
        { title: 'Tres detalles que cambian la repetición', list: [
          'Cuerpo en línea de la cabeza a los talones: si la cadera cae, el abdomen ha dejado de trabajar.',
          'Codos hacia atrás, a unos 45 grados del tronco, no abiertos en cruz.',
          'Baja hasta que el pecho quede cerca del suelo y estira los brazos del todo arriba.',
        ] },
      ],
      faqs: [
        ['¿El contador de flexiones es gratis?', 'Sí, sin plan de pago, sin anuncios y sin límite de registros.'],
        ['¿Tengo que apuntar todas las flexiones de golpe?', 'No. Puedes registrar cada serie cuando la haces y Reppy las suma en el total del día.'],
        ['¿Puedo seguir distintos tipos de flexiones?', 'Sí. Crea un ejercicio propio para cada variante y verás su progreso por separado.'],
        ['¿Las flexiones hacen daño al jefe?', 'Sí: 1 punto base por repetición, que tu nivel, tus atributos y tu equipo multiplican.'],
      ],
    },
    en: {
      eyebrow: 'Counter',
      title: 'Online push-up counter',
      intro: 'Push-ups are easy to lose track of: lots of sets, lots of reps and a different number every day. Log them here set by set and see your total for the day, the week and your streak.',
      facts: facts('en', '1 point per rep', '1 per rep', 'Strength and Endurance', '+1 point for every 20 kg (44 lb)'),
      note: 'The base hit is then multiplied by your level, your stats and your gear.',
      sections: [
        { title: 'Who it’s for', body: [
          'For anyone who does push-ups here and there (after waking up, between meetings, before a shower) and wants to know what they add up to. Every log is added to the day’s total, so you can enter 15 now and 20 later.',
        ] },
        { title: 'Variations: incline, diamond or one-arm', body: [
          'Everything you log as Push-ups goes into the same total. To follow one variation separately, create your own exercise, for example “Diamond push-ups”, and it gets its own history.',
          'If you can’t do them on the floor yet, start with your hands on a bench. Once 3 sets of 12 feel comfortable, lower the height. The “First 20 push-ups” plan follows that idea: 14 missions up to 20 clean reps.',
        ] },
        { title: 'Three details that change the rep', list: [
          'A straight line from head to heels: if your hips drop, your abs have stopped working.',
          'Elbows back, around 45 degrees from your torso, not flared out.',
          'Lower until your chest is close to the floor and lock your arms out at the top.',
        ] },
      ],
      faqs: [
        ['Is the push-up counter free?', 'Yes, with no paid plan, no ads and no limit on logs.'],
        ['Do I have to log all my push-ups at once?', 'No. Log each set when you do it and Reppy adds it to the day’s total.'],
        ['Can I track different types of push-ups?', 'Yes. Create your own exercise for each variation and you’ll see its progress separately.'],
        ['Do push-ups damage the boss?', 'Yes: 1 base point per rep, multiplied by your level, stats and gear.'],
      ],
    },
  },

  dips: {
    posts: ['fondos-paralelas-guia', 'progresion-fondos-paralelas', 'ejercicios-hombros-calistenia', 'descanso-entre-series'],
    related: ['pushups', 'muscleups', 'pullups', 'challenge', 'app'],
    es: {
      eyebrow: 'Contador',
      title: 'Contador de fondos en paralelas',
      intro: 'Los fondos progresan de dos formas: más repeticiones o más kilos colgando. Aquí apuntas las dos cosas y ves si tu volumen sube de una semana a otra.',
      facts: facts('es', '1,2 puntos por repetición', '2 por repetición', 'Fuerza y Resistencia', '+1 punto por cada 20 kg'),
      note: 'El golpe base se multiplica después por tu nivel, tus atributos y tu equipo.',
      sections: [
        { title: 'Por qué un fondo vale más que una dominada', body: [
          'Dentro del juego, cada fondo pega un 20 % más que una dominada o una flexión y da el doble de monedas. Es la forma más rápida de juntar monedas si aún no haces muscle-ups ni dominadas con lastre.',
        ] },
        { title: 'Paralelas, anillas, banco o con lastre', body: [
          'En paralelas y con lastre, usa el ejercicio Fondos y añade los kilos si llevas. En anillas la inestabilidad cambia mucho la dificultad: crea un ejercicio propio si quieres comparar unas semanas con otras.',
          'Los fondos en banco son otro movimiento, con los hombros más forzados y menos carga. No los mezcles en el mismo contador que las paralelas.',
        ] },
        { title: 'Técnica en tres puntos', list: [
          'Hombros abajo, lejos de las orejas, antes de empezar a bajar.',
          'Baja con control hasta que el brazo quede más o menos paralelo al suelo, sin forzar si el hombro molesta.',
          'Tronco algo inclinado para cargar más pecho; vertical para cargar más tríceps.',
        ] },
      ],
      faqs: [
        ['¿El contador de fondos es gratis?', 'Sí. No hay plan de pago ni anuncios.'],
        ['¿Puedo registrar fondos con lastre?', 'Sí. Añade los kilos al registrar: suman a tu volumen y cada 20 kg añaden 1 punto de daño base por repetición.'],
        ['¿Cuántas repeticiones debería hacer?', 'Depende de tu nivel. Una pauta sencilla: cuando completes 3 series de 10 a 12 limpias, añade peso o pasa a una variante más difícil.'],
        ['¿Hay ranking de fondos?', 'Sí. El ranking global se filtra por ejercicio y por periodo: hoy, semana, mes, año o total.'],
      ],
    },
    en: {
      eyebrow: 'Counter',
      title: 'Dips counter',
      intro: 'Dips progress in two ways: more reps or more weight hanging from you. Log both here and see whether your volume goes up from one week to the next.',
      facts: facts('en', '1.2 points per rep', '2 per rep', 'Strength and Endurance', '+1 point for every 20 kg (44 lb)'),
      note: 'The base hit is then multiplied by your level, your stats and your gear.',
      sections: [
        { title: 'Why a dip is worth more than a pull-up', body: [
          'In the game, each dip hits 20% harder than a pull-up or a push-up and pays twice the coins. It’s the quickest way to earn coins if you don’t do muscle-ups or weighted pull-ups yet.',
        ] },
        { title: 'Parallel bars, rings, bench or weighted', body: [
          'For parallel bars, with or without weight, use the Dips exercise and add the kilos if you’re loaded. On rings the instability changes the difficulty a lot: create your own exercise if you want to compare weeks.',
          'Bench dips are a different movement, with more strain on the shoulders and less load. Don’t mix them into the same counter as bar dips.',
        ] },
        { title: 'Form in three points', list: [
          'Shoulders down, away from your ears, before you start to lower.',
          'Lower under control until your upper arm is roughly parallel to the floor, and don’t force it if your shoulder complains.',
          'Lean forward a little to load the chest more; stay upright to load the triceps more.',
        ] },
      ],
      faqs: [
        ['Is the dips counter free?', 'Yes. There’s no paid plan and no ads.'],
        ['Can I log weighted dips?', 'Yes. Add the kilos when you log: they count toward your volume, and every 20 kg adds 1 base damage point per rep.'],
        ['How many reps should I do?', 'It depends on your level. A simple rule: once you complete 3 clean sets of 10 to 12, add weight or move to a harder variation.'],
        ['Is there a dips leaderboard?', 'Yes. The global leaderboard can be filtered by exercise and by period: today, week, month, year or all time.'],
      ],
    },
  },

  muscleups: {
    posts: ['muscle-up-progresion-tecnica', 'psicologia-del-muscle-up', 'orden-aprender-trucos', 'front-lever-guia-fuerza'],
    related: ['pullups', 'dips', 'chinups', 'pushups', 'app'],
    es: {
      eyebrow: 'Contador',
      title: 'Contador de muscle-ups',
      intro: 'En el muscle-up el volumen es bajo y cada repetición cuenta. Apúntalas una a una y verás el paso de «me ha salido uno» a series de tres o cuatro limpias.',
      facts: facts('es', '2 puntos por repetición', '5 por repetición', 'Destreza, Fuerza y Resistencia', '+1 punto por cada 20 kg'),
      note: 'El golpe base se multiplica después por tu nivel, tus atributos y tu equipo.',
      sections: [
        { title: 'El ejercicio que mejor paga', body: [
          'Cada muscle-up pega el doble que una dominada y da cinco veces más monedas. También es uno de los dos ejercicios que suben Destreza, que decide la probabilidad de golpe crítico. El otro son las dominadas con lastre.',
        ] },
        { title: 'Cuándo empezar a intentarlo', body: [
          'Una referencia habitual son unas 10 dominadas y 15 fondos estrictos seguidos. Con esa base el problema suele ser de técnica: tirar rápido y alto, y pasar los codos por encima de la barra.',
          'Mientras llega, apunta por separado lo que lo construye: dominadas explosivas al pecho, fondos en barra recta y negativas de transición. Puedes crear un ejercicio para cada uno.',
        ] },
        { title: 'Qué apuntar y qué no', list: [
          'Cuenta la repetición si acabas arriba con los brazos estirados.',
          'Con goma, usa un ejercicio aparte: es una herramienta de aprendizaje, no la misma repetición.',
          'Si solo entra un codo primero, apúntalo, pero trabaja la transición: esa asimetría carga más un hombro.',
        ] },
      ],
      faqs: [
        ['¿El contador de muscle-ups es gratis?', 'Sí, como todo Reppy: sin plan de pago y sin anuncios.'],
        ['¿Tienen su propio registro?', 'Sí. El muscle-up es un ejercicio aparte, con su historial y su progreso.'],
        ['¿Cuántas dominadas necesito para mi primer muscle-up?', 'No hay un número exacto. Alrededor de 10 dominadas y 15 fondos estrictos es una base habitual; a partir de ahí pesa más la técnica.'],
      ],
    },
    en: {
      eyebrow: 'Counter',
      title: 'Muscle-up counter',
      intro: 'Muscle-up volume is low and every rep matters. Log them one by one and watch “I got one” turn into clean sets of three or four.',
      facts: facts('en', '2 points per rep', '5 per rep', 'Dexterity, Strength and Endurance', '+1 point for every 20 kg (44 lb)'),
      note: 'The base hit is then multiplied by your level, your stats and your gear.',
      sections: [
        { title: 'The exercise that pays best', body: [
          'Each muscle-up hits twice as hard as a pull-up and pays five times the coins. It’s also one of the two exercises that raise Dexterity, which sets your chance of a critical hit. The other one is weighted pull-ups.',
        ] },
        { title: 'When to start trying', body: [
          'A common reference is around 10 strict pull-ups and 15 strict dips in a row. From there the problem is usually technique: pulling fast and high, and getting your elbows over the bar.',
          'Until it comes, log what builds it separately: explosive chest-to-bar pull-ups, straight bar dips and slow transition negatives. You can create an exercise for each.',
        ] },
        { title: 'What to log and what not to', list: [
          'Count the rep if you finish on top with straight arms.',
          'Using a band? Use a separate exercise: it’s a learning tool, not the same rep.',
          'If one elbow goes over first, log it, but work on the transition: that asymmetry loads one shoulder more.',
        ] },
      ],
      faqs: [
        ['Is the muscle-up counter free?', 'Yes, like all of Reppy: no paid plan and no ads.'],
        ['Do muscle-ups have their own log?', 'Yes. The muscle-up is a separate exercise with its own history and progress.'],
        ['How many pull-ups do I need for my first muscle-up?', 'There’s no exact number. Around 10 strict pull-ups and 15 strict dips is a common base; after that technique matters more.'],
      ],
    },
  },

  chinups: {
    posts: ['guia-definitiva-dominadas', 'cinco-dominadas-entrenamiento-minimo', 'error-mas-dominadas', 'beneficios-de-colgarse'],
    related: ['pullups', 'muscleups', 'dips', 'pushups', 'app'],
    es: {
      eyebrow: 'Contador',
      title: 'Contador de dominadas supinas (chin-ups)',
      intro: 'La dominada supina, con las palmas mirando hacia ti, reparte más trabajo al bíceps y a mucha gente le sale antes que la prona. Llevarla en su propio contador te dice si un agarre va por delante del otro.',
      facts: facts('es', '1 punto por repetición', '1 por repetición', 'Fuerza y Resistencia', '+1 punto por cada 20 kg'),
      note: 'Son los valores de un ejercicio propio, que es como recomendamos seguirlas.',
      sections: [
        { title: 'Cómo llevar las supinas aparte', list: [
          'En el selector de ejercicio, entra en Favoritos y pulsa «Crear ejercicio personalizado».',
          'Llámalo «Dominadas supinas» y elige repeticiones como unidad.',
          'Añádelo a tus favoritos: lo tendrás a un toque, junto a las dominadas normales.',
        ] },
        { title: '¿Y si no me importa separarlas?', body: [
          'Entonces apúntalas como Dominadas y listo: suman igual. Si importas tus entrenos desde Hevy, sus chin-ups también entran como dominadas.',
        ] },
        { title: 'Supinas o pronas', body: [
          'Las supinas implican más el bíceps; las pronas, con las palmas hacia fuera, dejan más trabajo a la espalda y son las que se piden en la mayoría de pruebas y en el muscle-up. Si te cuesta la primera dominada, empieza por las supinas y ve metiendo pronas.',
          'Si te molesta la muñeca o el codo con las supinas, prueba el agarre neutro, con las palmas enfrentadas.',
        ] },
      ],
      faqs: [
        ['¿Qué diferencia hay entre dominadas supinas y pronas?', 'El agarre. En las supinas (chin-ups) las palmas miran hacia ti y trabaja más el bíceps; en las pronas (pull-ups) miran hacia fuera y la espalda se lleva más parte.'],
        ['¿Reppy trae las dominadas supinas en el catálogo?', 'No por separado. Puedes apuntarlas como dominadas o crear un ejercicio propio en menos de un minuto para tener su historial aparte.'],
        ['¿Puedo registrar supinas con lastre?', 'Sí. Añade los kilos al registrar y cuentan en tu volumen.'],
      ],
    },
    en: {
      eyebrow: 'Counter',
      title: 'Chin-up counter',
      intro: 'The chin-up, with your palms facing you, gives more of the work to the biceps, and many people get it before the pull-up. Keeping it in its own counter tells you whether one grip is ahead of the other.',
      facts: facts('en', '1 point per rep', '1 per rep', 'Strength and Endurance', '+1 point for every 20 kg (44 lb)'),
      note: 'These are the values of a custom exercise, which is how we recommend tracking them.',
      sections: [
        { title: 'How to track chin-ups separately', list: [
          'In the exercise picker, open Favorites and tap “Create custom exercise”.',
          'Name it “Chin-ups” and choose reps as the unit.',
          'Add it to your favorites: it’ll be one tap away, next to regular pull-ups.',
        ] },
        { title: 'What if I don’t care about splitting them?', body: [
          'Then log them as Pull-ups and you’re done: they count the same. If you import your workouts from Hevy, its chin-ups come in as pull-ups too.',
        ] },
        { title: 'Chin-ups or pull-ups', body: [
          'Chin-ups involve the biceps more; pull-ups, with your palms facing away, leave more of the work to your back and are what most tests and the muscle-up ask for. If the first pull-up won’t come, start with chin-ups and work pull-ups in.',
          'If chin-ups bother your wrist or elbow, try a neutral grip with your palms facing each other.',
        ] },
      ],
      faqs: [
        ['What’s the difference between chin-ups and pull-ups?', 'The grip. In chin-ups your palms face you and the biceps work more; in pull-ups they face away and your back takes a bigger share.'],
        ['Does Reppy have chin-ups in its catalog?', 'Not as a separate entry. You can log them as pull-ups or create your own exercise in under a minute to keep a separate history.'],
        ['Can I log weighted chin-ups?', 'Yes. Add the kilos when you log and they count toward your volume.'],
      ],
    },
  },

  app: {
    shots: ['log', 'history', 'timed', 'routines', 'gear'],
    posts: ['registrar-boxeo-gimnasio-reppy', 'manual-inicio-calistenia', 'rutina-calistenia-semanal-principiantes', 'gamificacion-fitness-ciencia'],
    related: ['pullups', 'pushups', 'dips', 'muscleups', 'chinups', 'challenge', 'vsApps', 'vsRpg'],
    es: {
      eyebrow: 'Qué puedes registrar',
      title: 'App de calistenia para llevar tu diario de entreno',
      intro: 'Reppy guarda lo que entrenas: calistenia, gimnasio y deportes por tiempo. Lo usas desde el navegador del móvil o del ordenador, en español o en inglés, sin pagar y sin instalar nada. Encima de ese diario hay un juego de rol con armas, armaduras y jefes.',
      sections: [
        { title: 'Tres formas de apuntar', list: [
          'Por repeticiones: dominadas, flexiones, fondos, muscle-ups, pierna o cualquier ejercicio que crees, con los kilos que añadas.',
          'Por tiempo: plancha, colgarse, boxeo, correr o bici, en horas, minutos y segundos.',
          'Con una rutina: abres la sesión del día y vas marcando los ejercicios.',
        ] },
        { title: 'Rutinas', body: [
          'Hay cuatro planes guiados: «Mi primera dominada», «Mis primeras 5 dominadas», «Mis primeras 10 dominadas» y «Primeras 20 flexiones». También puedes montar tu rutina con los días y ejercicios que quieras.',
        ] },
        { title: 'Historial', body: [
          'Ves las repeticiones por semana, el calendario de días entrenados, el volumen en kilos, tus récords y tu racha. Cada ejercicio tiene su propia ficha con su progreso, y si te equivocas al anotar puedes editar o borrar el registro.',
        ] },
        { title: 'Si entrenas en el gimnasio', body: [
          'Puedes crear press de banca, remo o lo que hagas y apuntarlo con su peso. Si prefieres anotar serie a serie, usa Hevy y conéctalo: Reppy importa cada entreno con sus repeticiones, su peso y su tiempo. Para eso Hevy pide su plan Pro, que es el que da la clave de API.',
        ] },
        { title: 'El juego: armas, armaduras y jefes', body: [
          'Cada registro sube los atributos de tu personaje, da monedas y hace daño a un jefe que comparte toda la comunidad. Con las monedas compras casco, arma, armadura y botas. No son cosméticos: cada pieza suma atributos y cambia cuánto pegas. También hay una campaña de jefes para jugar por tu cuenta.',
        ] },
      ],
      table: {
        title: 'Qué suma cada ejercicio',
        columns: ['Golpe base', 'Monedas', 'Atributos'],
        rows: [
          ['Dominadas', ['1 por repetición', '1', 'Fuerza, Resistencia']],
          ['Flexiones', ['1 por repetición', '1', 'Fuerza, Resistencia']],
          ['Pierna', ['1 por repetición', '1', 'Fuerza, Resistencia']],
          ['Fondos', ['1,2 por repetición', '2', 'Fuerza, Resistencia']],
          ['Dominadas con lastre', ['1,5 por repetición, +1 por cada 20 kg', '3', 'Destreza, Fuerza, Resistencia']],
          ['Muscle-ups', ['2 por repetición', '5', 'Destreza, Fuerza, Resistencia']],
          ['Ejercicios por tiempo', ['30 segundos equivalen a una repetición', '1 cada 30 s', 'Vigor, por racha y variedad']],
        ],
        note: 'Tu nivel, tus atributos y tu equipo multiplican el golpe base. La Inteligencia sube leyendo las guías del blog y la Fe con el daño que haces a los jefes.',
      },
      after: [
        { title: 'Lo que no hace', list: [
          'No está en App Store ni en Google Play. Es una web que puedes añadir a la pantalla de inicio.',
          'Guarda el total del día por ejercicio, no cada serie por separado.',
          'No cuenta repeticiones con la cámara ni trae un entrenador con IA.',
          'La comunidad es pequeña.',
        ] },
      ],
      faqs: [
        ['¿Reppy es gratis?', 'Sí, entera. No tiene plan de pago ni anuncios, y el código es abierto.'],
        ['¿Tengo que descargar una app?', 'No. Funciona en el navegador del móvil y del ordenador. Si quieres, puedes añadirla a la pantalla de inicio y se abre como una app.'],
        ['¿Sirve para el gimnasio o solo para calistenia?', 'Sirve para las dos cosas. Puedes crear cualquier ejercicio y apuntarlo con peso, o importar tus entrenos desde Hevy.'],
        ['¿Las armas y armaduras hacen algo?', 'Sí. Cada pieza suma atributos como Fuerza o Destreza, y esos atributos cambian el daño que haces a los jefes con tus repeticiones.'],
        ['¿Está en español?', 'Sí. La app y el blog están completos en español y en inglés.'],
      ],
    },
    en: {
      eyebrow: 'What you can log',
      title: 'A calisthenics app that keeps your workout log',
      intro: 'Reppy stores what you train: calisthenics, gym work and timed sports. You use it in your phone or computer browser, in English or Spanish, without paying or installing anything. On top of that log sits a role-playing game with weapons, armor and bosses.',
      sections: [
        { title: 'Three ways to log', list: [
          'By reps: pull-ups, push-ups, dips, muscle-ups, legs or any exercise you create, with whatever weight you add.',
          'By time: planks, hangs, boxing, running or cycling, in hours, minutes and seconds.',
          'With a routine: open today’s session and tick the exercises off.',
        ] },
        { title: 'Routines', body: [
          'There are four guided plans: “My first pull-up”, “My first 5 pull-ups”, “My first 10 pull-ups” and “First 20 push-ups”. You can also build your own routine with the days and exercises you want.',
        ] },
        { title: 'History', body: [
          'You see reps per week, a calendar of training days, volume in kilos, your records and your streak. Every exercise has its own page with its progress, and if you log something wrong you can edit or delete it.',
        ] },
        { title: 'If you train at the gym', body: [
          'You can create a bench press, a row or whatever you do and log it with its weight. If you’d rather record set by set, use Hevy and connect it: Reppy imports each workout with its reps, weight and time. Hevy asks for its Pro plan for that, since it’s the one that gives you an API key.',
        ] },
        { title: 'The game: weapons, armor and bosses', body: [
          'Every log raises your character’s stats, pays coins and damages a boss the whole community shares. Coins buy a helmet, weapon, armor and boots. They aren’t cosmetic: each piece adds stats and changes how hard you hit. There’s also a boss campaign to play on your own.',
        ] },
      ],
      table: {
        title: 'What each exercise is worth',
        columns: ['Base hit', 'Coins', 'Stats'],
        rows: [
          ['Pull-ups', ['1 per rep', '1', 'Strength, Endurance']],
          ['Push-ups', ['1 per rep', '1', 'Strength, Endurance']],
          ['Legs', ['1 per rep', '1', 'Strength, Endurance']],
          ['Dips', ['1.2 per rep', '2', 'Strength, Endurance']],
          ['Weighted pull-ups', ['1.5 per rep, +1 for every 20 kg (44 lb)', '3', 'Dexterity, Strength, Endurance']],
          ['Muscle-ups', ['2 per rep', '5', 'Dexterity, Strength, Endurance']],
          ['Timed exercises', ['30 seconds equal one rep', '1 every 30 s', 'Vigor, from streak and variety']],
        ],
        note: 'Your level, stats and gear multiply the base hit. Intelligence grows by reading the blog guides, and Faith with the damage you deal to bosses.',
      },
      after: [
        { title: 'What it doesn’t do', list: [
          'It isn’t in the App Store or Google Play. It’s a website you can add to your home screen.',
          'It saves the day’s total per exercise, not each set separately.',
          'It doesn’t count reps with the camera and has no AI coach.',
          'The community is small.',
        ] },
      ],
      faqs: [
        ['Is Reppy free?', 'Yes, all of it. There’s no paid plan and no ads, and the code is open source.'],
        ['Do I need to download an app?', 'No. It runs in your phone or computer browser. If you want, you can add it to your home screen and it opens like an app.'],
        ['Is it only for calisthenics, or for the gym too?', 'Both. You can create any exercise and log it with weight, or import your workouts from Hevy.'],
        ['Do the weapons and armor do anything?', 'Yes. Each piece adds stats such as Strength or Dexterity, and those stats change the damage your reps deal to bosses.'],
        ['Is it available in English?', 'Yes. The app and the blog are fully available in English and Spanish.'],
      ],
    },
  },

  challenge: {
    posts: ['rutina-calistenia-semanal-principiantes', 'errores-comunes-principiantes', 'calistenia-en-casa-sin-equipo', 'descanso-entre-series'],
    related: ['pullups', 'pushups', 'dips', 'app'],
    es: {
      eyebrow: 'Reto',
      title: 'Reto de calistenia de 30 días',
      intro: 'Tres ejercicios, cuatro semanas y un registro diario. Haces dominadas, flexiones y fondos, subes el volumen cada semana y acabas midiendo tus máximos. Es gratis y puedes empezar hoy.',
      table: {
        title: 'El plan, semana a semana',
        columns: ['Dominadas', 'Flexiones', 'Fondos'],
        rows: [
          ['Semana 1: arrancar', ['3 × 5', '3 × 10', '3 × 8']],
          ['Semana 2: construir', ['4 × 6', '4 × 12', '4 × 10']],
          ['Semana 3: apretar', ['5 × 7', '5 × 15', '5 × 12']],
          ['Semana 4: medir', ['Máximo', 'Máximo', 'Máximo']],
        ],
        note: 'Series × repeticiones. En la semana 4 haz el test una vez, descansado, y el resto de días vuelve a los números de la semana 1.',
      },
      sections: [],
      after: [
        { title: 'Si aún no llegas a esos números', list: [
          'Dominadas: cámbialas por remo invertido, dominadas con goma o negativas lentas.',
          'Flexiones: apoya las manos en un banco o en una mesa firme.',
          'Fondos: hazlos con goma o haz más flexiones.',
          'Mantén las series y baja las repeticiones. El plan funciona igual.',
        ] },
        { title: 'Los días suaves también cuentan', body: [
          'Si te levantas con muchas agujetas o la técnica se rompe, haz un día suave: colgarte de la barra, plancha o movilidad. Apúntalo por tiempo y tu racha sigue viva. Si algo duele de verdad, para.',
        ] },
        { title: 'Qué esperar en un mes', body: [
          'En cuatro semanas lo que más mejora es la técnica y la soltura con el movimiento, y por eso suelen subir las repeticiones. El cambio visible en el cuerpo pide más tiempo. Lo más útil que te llevas es la costumbre de entrenar.',
        ] },
        { title: 'Cómo seguirlo en Reppy', body: [
          'Apunta cada serie desde el registro rápido o crea una rutina con los tres ejercicios. Verás el mes en el calendario, y cada repetición hará daño al jefe que esté activo en la comunidad.',
        ] },
      ],
      faqs: [
        ['¿Pueden hacerlo principiantes?', 'Sí, con las variantes más fáciles de la lista: remo invertido, flexiones inclinadas y fondos con goma.'],
        ['¿Tengo que entrenar los 30 días?', 'La idea es registrar algo cada día, no ir al límite cada día. Los días de colgarte, plancha o movilidad mantienen la racha.'],
        ['¿Qué material necesito?', 'Una barra de dominadas y unas paralelas, o un parque de calistenia. Sin paralelas, cambia los fondos por flexiones.'],
        ['¿Cuánto cuesta?', 'Nada. El reto y la app son gratis.'],
      ],
    },
    en: {
      eyebrow: 'Challenge',
      title: '30-day calisthenics challenge',
      intro: 'Three exercises, four weeks and one log a day. You do pull-ups, push-ups and dips, add volume every week and finish by testing your max. It’s free and you can start today.',
      table: {
        title: 'The plan, week by week',
        columns: ['Pull-ups', 'Push-ups', 'Dips'],
        rows: [
          ['Week 1: get going', ['3 × 5', '3 × 10', '3 × 8']],
          ['Week 2: build', ['4 × 6', '4 × 12', '4 × 10']],
          ['Week 3: push', ['5 × 7', '5 × 15', '5 × 12']],
          ['Week 4: test', ['Max', 'Max', 'Max']],
        ],
        note: 'Sets × reps. In week 4, take the test once, rested, and go back to the week 1 numbers on the other days.',
      },
      sections: [],
      after: [
        { title: 'If you can’t hit those numbers yet', list: [
          'Pull-ups: swap them for inverted rows, band-assisted pull-ups or slow negatives.',
          'Push-ups: put your hands on a bench or a sturdy table.',
          'Dips: use a band or do more push-ups.',
          'Keep the sets and lower the reps. The plan works just the same.',
        ] },
        { title: 'Easy days count too', body: [
          'If you wake up very sore or your form breaks down, take an easy day: hang from the bar, hold a plank or do some mobility. Log it by time and your streak stays alive. If something really hurts, stop.',
        ] },
        { title: 'What to expect in a month', body: [
          'Over four weeks, what improves most is technique and ease with the movement, which is why reps usually go up. Visible changes in your body take longer. The most useful thing you’ll keep is the habit of training.',
        ] },
        { title: 'How to follow it in Reppy', body: [
          'Log each set from quick log or create a routine with the three exercises. You’ll see the month on your calendar, and every rep will damage whichever boss the community is fighting.',
        ] },
      ],
      faqs: [
        ['Can beginners do this challenge?', 'Yes, using the easier options on the list: inverted rows, incline push-ups and band-assisted dips.'],
        ['Do I have to train all 30 days?', 'The idea is to log something every day, not to go to the limit every day. Hangs, planks or mobility keep the streak alive.'],
        ['What equipment do I need?', 'A pull-up bar and parallel bars, or a calisthenics park. Without parallel bars, swap dips for push-ups.'],
        ['How much does it cost?', 'Nothing. The challenge and the app are free.'],
      ],
    },
  },
};
