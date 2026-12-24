import { useI18nStore } from '@/stores/i18n';
import { challengeSides } from '@/utils/versus';
import { COLORS, MARGIN, createCard, loadImage, shareFile } from './card';

const FORMATS = {
  story: { height: 1920, scene: 1180, brand: 120, title: 1090, rows: 1240, gap: 236, footer: 1810 },
  square: { height: 1080, scene: 560, brand: 64, title: 446, rows: 560, gap: 206, footer: 1016 },
};

/** Imagen de un reto de 24 horas ya terminado. `background`: la arena que lleva de fondo. */
export async function shareChallenge(challenge, format, background) {
  const i18n = useI18nStore();
  const at = FORMATS[format];
  const sides = challengeSides(challenge, i18n);
  const winner = sides.find((side) => side.won);
  const [arena, ...faces] = await Promise.all([background, ...sides.map((side) => side.avatar)].map(loadImage));

  const card = await createCard(1080, at.height);
  card.scene(arena, at.scene);
  card.brand(at.brand);
  const title = winner ? i18n.t('ch24_won_by', { name: winner.name }) : i18n.t('ch24_drawn');
  card.text(title, MARGIN, at.title, { size: 76, weight: 600, min: 48 });
  card.text(i18n.t('ch24_title'), MARGIN, at.title + 58, { size: 38, color: COLORS.muted });

  sides.forEach((side, i) => {
    const y = at.rows + i * at.gap;
    const score = card.text(side.value, 1080 - MARGIN, y + 74, { size: 84, weight: 600, align: 'right' });
    card.avatar(faces[i], side.name, MARGIN + 56, y + 56, 56);
    const max = 1080 - MARGIN * 2 - 140 - score - 32;
    card.text(side.name, MARGIN + 140, y + 48, { size: 46, weight: 600, max });
    card.text(side.unit, MARGIN + 140, y + 98, { size: 34, color: COLORS.muted, max });
    card.bar(MARGIN, y + 136, 1080 - MARGIN * 2, side.percent, side.won || !winner ? COLORS.accent : '#6b6b72');
  });
  card.footer(at.footer);
  const score = sides.map((side) => `${side.name} ${side.value}`).join(' · ');
  await shareFile(await card.toFile('reppy-reto.png'), `${title}. ${score}\n${window.location.origin}`);
}
