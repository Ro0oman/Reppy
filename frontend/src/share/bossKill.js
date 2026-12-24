import { useI18nStore } from '@/stores/i18n';
import { bossArt } from '@/utils/enemyArt';
import { COLORS, MARGIN, createCard, loadImage, shareFile } from './card';

/** Imagen vertical (para una historia) de un jefe derrotado: `kill` es la fila de boss_kill_posts. */
export async function shareBossKill(kill) {
  const i18n = useI18nStore();
  const art = bossArt({ image_url: kill.boss_image });
  const top = kill.top3 || [];
  const [picture, drawing, ...faces] = await Promise.all([art.image, art.icon, ...top.map((person) => person.avatar_url)].map(loadImage));

  const card = await createCard(1080, 1920);
  card.scene(picture, 1180, art.focus);
  if (!picture && drawing) {
    card.ctx.globalAlpha = 0.5;
    card.ctx.drawImage(drawing, 300, 330, 480, 480);
    card.ctx.globalAlpha = 1;
  }
  card.brand(120);
  card.text(i18n.t('kill_title'), MARGIN, 1010, { size: 40, color: COLORS.muted });
  card.text(kill.boss_name, MARGIN, 1110, { size: 104, weight: 600, min: 56 });
  card.text(i18n.t('kill_last_hit', { name: kill.killer_name }), MARGIN, 1184, { size: 40 });

  if (top.length) {
    card.text(i18n.t('kill_top'), MARGIN, 1300, { size: 36, weight: 600 });
    top.forEach((person, i) => {
      const y = 1346 + i * 128;
      const damage = card.text(i18n.n(person.damage_dealt, 0), 1080 - MARGIN, y + 44, { size: 40, weight: 600, align: 'right' });
      card.avatar(faces[i], person.name, MARGIN + 40, y + 40, 40);
      card.text(person.name, MARGIN + 104, y + 44, { size: 40, weight: 500, max: 1080 - MARGIN * 2 - 104 - damage - 32 });
      card.bar(MARGIN + 104, y + 66, 1080 - MARGIN * 2 - 104, (person.damage_dealt / top[0].damage_dealt) * 100);
    });
  }
  card.footer(1810);
  await shareFile(await card.toFile('reppy-jefe.png'), i18n.t('share_kill_text', { boss: kill.boss_name, name: kill.killer_name }));
}
