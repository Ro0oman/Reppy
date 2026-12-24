import { useI18nStore } from '@/stores/i18n';
import { BACK, BODY, FRONT, muscleOpacity } from '@/utils/bodyShapes';
import { MUSCLE_LABELS, aggregateMuscleActivation } from '@/utils/muscleMap';
import { COLORS, MARGIN, createCard } from './card';

const SCALE = 3.5;

/** Imagen con los músculos trabajados en un entreno del feed, o null si no se sabe cuáles son. */
export async function muscleImage(activity) {
  const i18n = useI18nStore();
  const activation = aggregateMuscleActivation(activity.exercises);
  const muscles = Object.entries(activation).sort((a, b) => b[1] - a[1]);
  if (!muscles.length) return null;

  const card = await createCard(1080, 1350);
  const { ctx } = card;
  card.brand(64);
  card.text(activity.user_name, MARGIN, 236, { size: 64, weight: 600, min: 44 });
  if (activity.total_reps_today) card.text(`${i18n.n(activity.total_reps_today, 0)} ${i18n.tn('lb_unit_reps', activity.total_reps_today)}`, MARGIN, 292, { size: 38, color: COLORS.muted });

  [[FRONT, 'muscles_front', 0], [BACK, 'muscles_back', 1]].forEach(([shapes, label, i]) => {
    const middle = 540 + (i ? 1 : -1) * 228;
    ctx.save();
    ctx.translate(middle - 75 * SCALE, 300);
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = '#242428';
    BODY.forEach((path) => ctx.fill(new Path2D(path)));
    ctx.fillStyle = COLORS.accent;
    Object.entries(shapes).filter(([key]) => activation[key]).forEach(([key, path]) => {
      ctx.globalAlpha = muscleOpacity(activation[key]);
      ctx.fill(new Path2D(path));
    });
    ctx.restore();
    card.text(i18n.t(label), middle, 1176, { size: 30, color: COLORS.muted, align: 'center' });
  });

  const names = muscles.slice(0, 4).map(([key], i) => (i ? i18n.pick(MUSCLE_LABELS[key]).toLowerCase() : i18n.pick(MUSCLE_LABELS[key])));
  card.text(i18n.list(names), MARGIN, 1246, { size: 42, weight: 600, min: 30 });
  card.footer(1298);
  return card.toFile('reppy-musculos.png');
}
