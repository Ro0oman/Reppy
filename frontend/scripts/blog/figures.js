// Infografías de los artículos. En el texto se ponen con <!--INFOGRAPHIC:clave-->. Son HTML y no una
// imagen para que se lean en el móvil; sus estilos están en src/components/public/article.css.
const figure = (kind, title, items, link) =>
  `<figure class="figure figure--${kind}"><figcaption>${title}</figcaption><ol>${items.join('')}</ol><a href="${link[0]}">${link[1]}</a></figure>`;

const steps = (title, items, link) =>
  figure('steps', title, items.map(([name, text]) => `<li><strong>${name}</strong><span>${text}</span></li>`), link);
const bars = (title, items, link) =>
  figure('bars', title, items.map(([when, what, share]) => `<li><span>${when}</span><i style="width:${share}%"></i><strong>${what}</strong></li>`), link);
const week = (title, items, link) =>
  figure('week', title, items.map(([day, what, detail = '', time = '']) => `<li${time ? '' : ' class="rest"'}><span>${day}</span><strong>${what}</strong><span>${detail}</span><span>${time}</span></li>`), link);

export const FIGURES = {
  'pullup-steps-es': steps('La dominada en cuatro pasos', [
    ['Cuelgue activo', 'Agarra la barra a la anchura de los hombros, con los brazos extendidos y el cuerpo recto.'],
    ['Retracción escapular', 'Lleva los hombros hacia abajo y atrás para activar el dorsal antes de tirar.'],
    ['Tirar y subir', 'Los codos van hacia abajo y al cuerpo, sin balanceo y con el core tenso.'],
    ['Barbilla arriba', 'Pasa la barbilla por encima de la barra y baja despacio hasta extenderte del todo.'],
  ], ['/es/contador-dominadas', 'Cuenta tus dominadas']),
  'pullup-steps-en': steps('The pull-up in four steps', [
    ['Dead hang', 'Grip the bar at shoulder width, with your arms fully extended and your body straight.'],
    ['Scapular retraction', 'Bring your shoulders down and back to switch on your lats before you pull.'],
    ['Pull and rise', 'Drive your elbows down and toward your body, with no swinging and a tight core.'],
    ['Chin over the bar', 'Get your chin over the bar and lower slowly until your arms are straight again.'],
  ], ['/en/pull-up-counter', 'Count your pull-ups']),

  'progression-es': bars('De 0 a 10 dominadas en ocho semanas', [
    ['Semanas 1-2', 'Base', 4], ['Semanas 3-4', '1 dominada', 10], ['Semanas 5-6', '3-5', 50], ['Semanas 7-8', '8-10', 100],
  ], ['/es/contador-dominadas', 'Cuenta tus dominadas']),
  'progression-en': bars('From 0 to 10 pull-ups in eight weeks', [
    ['Weeks 1-2', 'Base', 4], ['Weeks 3-4', '1 pull-up', 10], ['Weeks 5-6', '3-5', 50], ['Weeks 7-8', '8-10', 100],
  ], ['/en/pull-up-counter', 'Count your pull-ups']),

  'weekly-plan-es': week('Tu semana de calistenia', [
    ['Lunes', 'Tren superior A', 'Flexiones, remos y fondos', '45-60 min'],
    ['Martes', 'Descanso', 'Movilidad'],
    ['Miércoles', 'Piernas y core', 'Sentadillas, zancadas y core', '45-55 min'],
    ['Jueves', 'Descanso'],
    ['Viernes', 'Tren superior B', 'Dominadas, fondos y remos', '45-60 min'],
    ['Sábado', 'Cardio', 'Correr suave o habilidades', '20-40 min'],
    ['Domingo', 'Descanso'],
  ], ['/es/app-calistenia', 'Registra tu semana en Reppy']),
  'weekly-plan-en': week('Your calisthenics week', [
    ['Monday', 'Upper body A', 'Push-ups, rows and dips', '45-60 min'],
    ['Tuesday', 'Rest', 'Mobility'],
    ['Wednesday', 'Legs and core', 'Squats, lunges and core', '45-55 min'],
    ['Thursday', 'Rest'],
    ['Friday', 'Upper body B', 'Pull-ups, dips and rows', '45-60 min'],
    ['Saturday', 'Cardio', 'Easy run or skills', '20-40 min'],
    ['Sunday', 'Rest'],
  ], ['/en/calisthenics-app', 'Log your week in Reppy']),
};
