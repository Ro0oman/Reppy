// Los textos de los planes de serie se guardaron en español, sin tildes y con anglicismos
// («Backoff tecnico»). Aquí está cada uno bien escrito y en inglés: la clave es el texto guardado.
// Los de las rutinas propias salen tal como los escribió quien las creó.

/** texto guardado: [español, inglés] */
const TITLES = {
  '10x3 rest reduction': ['10 × 3 con menos descanso', '10 × 3 with shorter rests'],
  'Activacion escapular': ['Activación escapular', 'Scapular activation'],
  'Activacion pull': ['Activación de tracción', 'Pull activation'],
  'Backoff tecnico': ['Series suaves de técnica', 'Easy technique sets'],
  'Dead hang activo': ['Dead hang activo', 'Active dead hang'],
  'Dead hang final': ['Dead hang final', 'Final dead hang'],
  'Dead hang suave': ['Dead hang suave', 'Easy dead hang'],
  'Dominada asistida': ['Dominadas asistidas', 'Assisted pull-ups'],
  'Dominada asistida facil': ['Dominadas asistidas fáciles', 'Easy assisted pull-ups'],
  'Dominadas asistidas': ['Dominadas asistidas', 'Assisted pull-ups'],
  'Dominadas con pausa arriba': ['Dominadas con pausa arriba', 'Pull-ups with a pause at the top'],
  'Dominadas fuerza 4-6': ['Dominadas de fuerza', 'Strength pull-ups'],
  'Dominadas submaximas': ['Dominadas submáximas', 'Submaximal pull-ups'],
  'Flexion lenta': ['Flexiones lentas', 'Slow push-ups'],
  'Flexiones inclinadas': ['Flexiones inclinadas', 'Incline push-ups'],
  'Flexiones limpias': ['Flexiones limpias', 'Clean push-ups'],
  'Flexiones tecnicas': ['Flexiones de técnica', 'Technique push-ups'],
  'Hangs y escapulas': ['Cuelgues y escápulas', 'Hangs and scapular work'],
  'Hangs y movilidad': ['Cuelgues y movilidad', 'Hangs and mobility'],
  'Intentos de dominada estricta': ['Intentos de dominada estricta', 'Strict pull-up attempts'],
  'Movilidad de hombros': ['Movilidad de hombros', 'Shoulder mobility'],
  'Movilidad de munecas': ['Movilidad de muñecas', 'Wrist mobility'],
  'Negativas controladas': ['Negativas controladas', 'Controlled negatives'],
  'Negativas lentas': ['Negativas lentas', 'Slow negatives'],
  'Negativas limpias': ['Negativas limpias', 'Clean negatives'],
  Plancha: ['Plancha', 'Plank'],
  'Plancha abdominal': ['Plancha', 'Plank'],
  'Plancha alta': ['Plancha alta', 'High plank'],
  'Push-up escapular': ['Flexiones escapulares', 'Scapular push-ups'],
  'Remo invertido': ['Remo invertido', 'Inverted rows'],
  'Remos faciles': ['Remo invertido fácil', 'Easy inverted rows'],
  'Remos invertidos': ['Remo invertido', 'Inverted rows'],
  'Scapular pulls': ['Dominadas escapulares', 'Scapular pull-ups'],
  'Series faciles': ['Series fáciles', 'Easy sets'],
  'Set controlado': ['Serie controlada', 'Controlled set'],
  'Set de 10 dominadas': ['Serie de 10 dominadas', 'Set of 10 pull-ups'],
  'Set de 20 flexiones': ['Serie de 20 flexiones', 'Set of 20 push-ups'],
  'Set de 5 dominadas': ['Serie de 5 dominadas', 'Set of 5 pull-ups'],
  'Set tecnico del dia': ['Serie técnica del día', 'Technique set of the day'],
};

const INSTRUCTIONS = {
  'Activa hombros antes de acumular volumen.': ['Activa los hombros antes de acumular volumen.', 'Wake up the shoulders before adding volume.'],
  'Activa hombros y dorsales antes de tirar fuerte.': ['Activa hombros y dorsales antes de tirar fuerte.', 'Wake up shoulders and lats before pulling hard.'],
  'Activa serrato y hombros antes del set fuerte.': ['Activa el serrato y los hombros antes de la serie fuerte.', 'Wake up the serratus and shoulders before the hard set.'],
  'Acumula muchas series pequenas. En EMOM empieza cada set al inicio del minuto; en 10x3 reduce descanso solo si todas las reps son limpias.': ['Acumula muchas series pequeñas. Si es un EMOM, empieza cada serie al inicio del minuto; en el 10 × 3, acorta el descanso solo si todas las repeticiones salen limpias.', 'Stack up many small sets. In an EMOM, start each set at the top of the minute; in the 10 × 3, shorten the rest only if every rep is clean.'],
  'Acumula reps con rango completo y respiracion constante.': ['Acumula repeticiones con rango completo y respiración constante.', 'Add up reps with full range and steady breathing.'],
  'Acumula tiempo sin perder agarre ni bloquear la respiracion.': ['Acumula tiempo sin perder el agarre ni aguantar la respiración.', 'Add up time without losing grip or holding your breath.'],
  'Agarre firme y hombros estables.': ['Agarre firme y hombros estables.', 'Firm grip and stable shoulders.'],
  'Agarre firme, cuello largo y escapulas ligeramente deprimidas. Para si hay dolor.': ['Agarre firme, cuello largo y escápulas un poco hacia abajo. Para si hay dolor.', 'Firm grip, long neck and shoulder blades slightly down. Stop if it hurts.'],
  'Aprieta gluteos y abdomen para aprender a no balancearte en la barra.': ['Aprieta glúteos y abdomen: así aprendes a no balancearte en la barra.', 'Squeeze glutes and abs: it teaches you not to swing on the bar.'],
  'Baja en 3 segundos, pausa breve abajo y sube sin perder linea corporal.': ['Baja en 3 segundos, haz una pausa breve abajo y sube sin perder la línea del cuerpo.', 'Lower for 3 seconds, pause briefly at the bottom and push up keeping your body in line.'],
  'Bajada de 4 segundos para reforzar el tramo donde fallas.': ['Baja en 4 segundos para reforzar el tramo donde fallas.', 'Lower for 4 seconds to strengthen the part where you fail.'],
  'Bloquea abdomen y gluteos como si fueras una tabla.': ['Aprieta abdomen y glúteos como si fueras una tabla.', 'Brace abs and glutes as if you were a board.'],
  'Busca tu mejor set limpio del dia, sin balanceo ni media repeticion.': ['Busca tu mejor serie limpia del día, sin balanceo ni medias repeticiones.', 'Go for your best clean set of the day: no swinging, no half reps.'],
  'Calienta agarre, hombros y dorsal sin fatigar.': ['Calienta agarre, hombros y dorsales sin cansarte.', 'Warm up grip, shoulders and lats without getting tired.'],
  'Calienta hombros, agarre y dorsal con reps faciles.': ['Calienta hombros, agarre y dorsales con repeticiones fáciles.', 'Warm up shoulders, grip and lats with easy reps.'],
  'Carga peso poco a poco y manten dedos abiertos.': ['Carga peso poco a poco y mantén los dedos abiertos.', 'Load your weight little by little and keep your fingers spread.'],
  'Cierra con abdomen y gluteos activos.': ['Termina con el abdomen y los glúteos activos.', 'Finish with abs and glutes switched on.'],
  'Cierra con agarre activo y respiracion controlada.': ['Termina con agarre activo y respiración controlada.', 'Finish with an active grip and controlled breathing.'],
  'Cierra con agarre activo y respiracion tranquila.': ['Termina con agarre activo y respiración tranquila.', 'Finish with an active grip and calm breathing.'],
  'Cierra con traccion horizontal limpia.': ['Termina con tracción horizontal limpia.', 'Finish with clean horizontal pulling.'],
  'Compensa con traccion horizontal y pecho abierto.': ['Compensa con tracción horizontal y el pecho abierto.', 'Balance it out with horizontal pulling, chest open.'],
  'Consolida volumen con reps lejos del fallo.': ['Consolida volumen con repeticiones lejos del fallo.', 'Build volume with reps well away from failure.'],
  'Cuelgate activo: hombros abajo, costillas cerradas y codos largos.': ['Cuélgate activo: hombros abajo, costillas cerradas y codos estirados.', 'Hang actively: shoulders down, ribs closed and elbows straight.'],
  'Cuelgate con hombros lejos de las orejas y abdomen activo.': ['Cuélgate con los hombros lejos de las orejas y el abdomen activo.', 'Hang with shoulders away from your ears and abs switched on.'],
  'Cuerpo en linea, codos a unos 45 grados y pecho cerca del suelo.': ['Cuerpo en línea, codos a unos 45 grados y el pecho cerca del suelo.', 'Body in line, elbows at about 45 degrees and chest close to the floor.'],
  'Deja 1-2 reps en reserva. Si la tecnica cae, usa asistencia.': ['Deja 1 o 2 repeticiones en reserva. Si la técnica cae, usa asistencia.', 'Keep 1 or 2 reps in reserve. If technique drops, use assistance.'],
  'Desde colgado, sube y baja las escapulas sin doblar los codos.': ['Sin soltarte de la barra, sube y baja las escápulas con los codos estirados.', 'Hanging from the bar, raise and lower your shoulder blades with straight elbows.'],
  'Despierta dorsales antes de las negativas.': ['Despierta los dorsales antes de las negativas.', 'Wake up the lats before the negatives.'],
  'Dos o tres reps menos que el test, pero perfectas.': ['Dos o tres repeticiones menos que en el test, pero perfectas.', 'Two or three reps fewer than in the test, but perfect ones.'],
  'Empieza arriba y baja lento. Si caes rapido, usa mas apoyo.': ['Empieza arriba y baja lento. Si caes rápido, usa más apoyo.', 'Start at the top and lower slowly. If you drop fast, use more support.'],
  'Empieza desde brazos estirados, tira con dorsales y busca barbilla sobre la barra sin patada.': ['Empieza con los brazos estirados, tira con los dorsales y pasa la barbilla por encima de la barra sin patada.', 'Start with straight arms, pull with your lats and get your chin over the bar without kicking.'],
  'Empuja el suelo y aleja hombros de las orejas.': ['Empuja el suelo y aleja los hombros de las orejas.', 'Push the floor away and keep shoulders away from your ears.'],
  'Empuja el suelo, separa escapulas y manten codos estirados.': ['Empuja el suelo, separa las escápulas y mantén los codos estirados.', 'Push the floor, spread your shoulder blades and keep elbows straight.'],
  'Entra en calor sin llegar a fatiga.': ['Entra en calor sin llegar a cansarte.', 'Warm up without reaching fatigue.'],
  'Estabiliza agarre y hombros.': ['Estabiliza el agarre y los hombros.', 'Steady your grip and shoulders.'],
  'Hangs activos y escapulas controladas antes del intento.': ['Cuelgues activos y escápulas controladas antes del intento.', 'Active hangs and controlled shoulder blades before the attempt.'],
  'Haz 5 reps estrictas: brazos largos abajo, barbilla arriba, sin balanceo.': ['Haz 5 repeticiones estrictas: brazos estirados abajo, barbilla arriba y sin balanceo.', 'Do 5 strict reps: straight arms at the bottom, chin over at the top, no swinging.'],
  'Haz cada serie al inicio del minuto. Debe sentirse facil: si pierdes tecnica, usa asistencia o baja 1 rep.': ['Haz cada serie al inicio del minuto. Debe sentirse fácil: si pierdes técnica, usa asistencia o quita una repetición.', 'Start each set at the top of the minute. It should feel easy: if technique slips, use assistance or drop one rep.'],
  'Haz este peldano estricto y lejos del fallo. Descansa, repite el mismo patron y no sacrifiques rango.': ['Haz este peldaño estricto y lejos del fallo. Descansa, repite igual en el siguiente y no recortes el recorrido.', 'Do this rung strict and well away from failure. Rest, repeat the same on the next one and do not cut the range.'],
  'Haz reps lentas, sin dolor y con control total.': ['Haz repeticiones lentas, sin dolor y con control total.', 'Do slow, pain-free reps with full control.'],
  'Haz un set limpio y para antes de arquear la espalda.': ['Haz una serie limpia y para antes de arquear la espalda.', 'Do one clean set and stop before your back arches.'],
  'Manos bajo hombros, abdomen duro, codos en diagonal y pecho baja con control.': ['Manos bajo los hombros, abdomen duro y codos en diagonal. Baja el pecho con control.', 'Hands under your shoulders, abs tight and elbows at an angle. Lower your chest with control.'],
  'Manten pecho abierto y cuerpo firme.': ['Mantén el pecho abierto y el cuerpo firme.', 'Keep your chest open and your body tight.'],
  'Mueve solo escapulas: no dobles codos ni hundas pecho.': ['Mueve solo las escápulas: no dobles los codos ni hundas el pecho.', 'Move only your shoulder blades: do not bend your elbows or let your chest sink.'],
  'Pausa 1 segundo con barbilla sobre la barra y baja controlado.': ['Aguanta 1 segundo con la barbilla sobre la barra y baja con control.', 'Hold for 1 second with your chin over the bar and lower with control.'],
  'Pecho hacia barra y escapulas atras.': ['Pecho hacia la barra y escápulas atrás.', 'Chest to the bar and shoulder blades back.'],
  'Pecho hacia la barra, cuerpo recto y codos atras. Ajusta la inclinacion para no llegar al fallo.': ['Pecho hacia la barra, cuerpo recto y codos atrás. Ajusta la inclinación para no llegar al fallo.', 'Chest to the bar, body straight and elbows back. Adjust the angle so you do not reach failure.'],
  'Pocas reps perfectas, sin hundir cadera.': ['Pocas repeticiones y perfectas, sin hundir la cadera.', 'Few but perfect reps, without letting your hips sag.'],
  'Practica el camino correcto: pecho hacia barra, piernas quietas, bajada tranquila.': ['Practica el recorrido correcto: pecho hacia la barra, piernas quietas y bajada tranquila.', 'Practise the right path: chest to the bar, legs still, calm way down.'],
  'Prepara el patron sin cansarte.': ['Prepara el movimiento sin cansarte.', 'Rehearse the movement without getting tired.'],
  'Prepara hombros y codos antes del set fuerte.': ['Prepara hombros y codos antes de la serie fuerte.', 'Get shoulders and elbows ready before the hard set.'],
  'Reps faciles, mismo rango y hombros activos para sumar volumen sin castigar codos.': ['Repeticiones fáciles, con el mismo rango y los hombros activos, para sumar volumen sin castigar los codos.', 'Easy reps with the same range and active shoulders, to add volume without punishing your elbows.'],
  'Reps limpias con la minima ayuda que permita llegar arriba.': ['Repeticiones limpias con la mínima ayuda que te permita llegar arriba.', 'Clean reps with the least help that gets you to the top.'],
  'Reps solidas para consolidar volumen.': ['Repeticiones sólidas para consolidar volumen.', 'Solid reps to build volume.'],
  'Reps suaves para cerrar sin reventar codos.': ['Repeticiones suaves para terminar sin castigar los codos.', 'Gentle reps to finish without punishing your elbows.'],
  'Si ya puedes 6+ limpias, usa lastre ligero. Si no, usa tempo: 3 segundos de bajada. Nunca al fallo.': ['Si ya haces 6 o más limpias, usa un lastre ligero. Si no, baja en 3 segundos. Nunca al fallo.', 'If you can already do 6 or more clean ones, add a light weight. If not, lower for 3 seconds. Never to failure.'],
  'Sube con salto o apoyo y baja en 4-5 segundos manteniendo hombros activos.': ['Sube con un salto o apoyo y baja en 4 o 5 segundos con los hombros activos.', 'Get up with a jump or support and lower for 4 to 5 seconds with active shoulders.'],
  'Suma reps de calidad manteniendo el mismo recorrido.': ['Suma repeticiones de calidad con el mismo recorrido.', 'Add quality reps with the same range.'],
  'Termina con rango completo usando una inclinacion que mantenga buena forma.': ['Termina con rango completo, con una inclinación que te deje mantener la forma.', 'Finish with full range, at an angle that lets you keep good form.'],
  'Termina con traccion horizontal sin quemar el agarre.': ['Termina con tracción horizontal sin quemar el agarre.', 'Finish with horizontal pulling without burning out your grip.'],
  'Un solo set limpio. No sacrifiques rango por perseguir el numero.': ['Una sola serie limpia. No recortes el recorrido por perseguir el número.', 'One clean set. Do not cut the range to chase the number.'],
  'Usa banda, salto suave o apoyo de pies. Manten cuerpo firme y baja controlado.': ['Usa una banda, un salto suave o los pies apoyados. Mantén el cuerpo firme y baja con control.', 'Use a band, a gentle jump or your feet for support. Keep your body tight and lower with control.'],
  'Usa mesa, banco o pared baja. Baja el apoyo con el tiempo para hacerlo mas dificil.': ['Usa una mesa, un banco o un muro bajo. Con el tiempo, baja el apoyo para hacerlo más difícil.', 'Use a table, a bench or a low wall. Over time, lower the support to make it harder.'],
};

// Los que llevan números dentro.
const PATTERNS = [
  [/^EMOM (\d+)x(\d+)$/, (_, sets, reps) => [`EMOM ${sets} × ${reps}`, `EMOM ${sets} × ${reps}`]],
  [/^Escalera fighter (\d+): \d+ reps$/, (_, rung) => [`Escalera fighter, peldaño ${rung}`, `Fighter ladder, rung ${rung}`]],
];

function translate(table, text) {
  if (Object.hasOwn(table, text)) return table[text];
  for (const [pattern, build] of PATTERNS) {
    const match = pattern.exec(text);
    if (match) return build(...match);
  }
  return null;
}

/** Título e indicaciones de un bloque, en los dos idiomas. `null` en inglés: solo está el original. */
export function blockTexts({ title, instructions }) {
  const [titleEs, titleEn] = translate(TITLES, title || '') || [title, null];
  const [howEs, howEn] = translate(INSTRUCTIONS, instructions || '') || [instructions, null];
  return { title: titleEs, titleEn, instructions: howEs, instructionsEn: howEn };
}
