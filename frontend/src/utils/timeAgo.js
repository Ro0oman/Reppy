const DAY = 24 * 60 * 60 * 1000;
const LONG = [['year', 365], ['month', 30], ['week', 7]];
const formats = {};

/** «hace 20 min», «ayer», «hace 2 semanas»… según el idioma ('es' o 'en'). */
export const timeAgo = (date, locale) => {
  const tag = locale === 'en' ? 'en-GB' : 'es-ES';
  // «auto» dice «ahora», «ayer» o «anteayer»; en semanas y meses se prefiere el número.
  formats[tag] ??= { auto: new Intl.RelativeTimeFormat(tag, { numeric: 'auto' }), always: new Intl.RelativeTimeFormat(tag) };
  const { auto, always } = formats[tag];

  const then = new Date(date), now = new Date();
  const minutes = Math.floor((now - then) / 60000);
  if (minutes < 1) return auto.format(0, 'second');
  if (minutes < 60) return always.format(-minutes, 'minute');
  if (minutes < 24 * 60) return always.format(-Math.floor(minutes / 60), 'hour');
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY);
  const [unit, size] = LONG.find(([, length]) => days >= length) || [];
  return unit ? always.format(-Math.floor(days / size), unit) : auto.format(-days, 'day');
};
