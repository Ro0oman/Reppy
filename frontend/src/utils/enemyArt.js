// Qué se ve de cada enemigo: su ilustración y su vídeo, si los tiene, o un dibujo de
// /game-icons (licencia en public/game-icons/LICENSE.txt).
const icon = (name) => `/game-icons/${name}.svg`;

const BY_SLUG = {
  'forest-goblin': 'goblin-head',
  'dire-wolf': 'wolf-head',
  'giant-spider': 'spider-alt',
  'bandit-raider': 'hooded-assassin',
  'goblin-shaman': 'tribal-mask',
  'forest-troll': 'ogre',
  'warlord-grimtusk': 'orc-head',
  'skeleton-warrior': 'skull-crossed-bones',
  'skeleton-archer': 'bowman',
  'rotting-zombie': 'shambling-zombie',
  'plague-zombie': 'raise-zombie',
  'crypt-spider': 'hanging-spider',
  'bog-bandit': 'executioner-hood',
  necromancer: 'skull-staff',
  'lich-mortuus': 'crowned-skull',
  'fallen-knight': 'cracked-helm',
  'holy-inquisitor': 'templar-eye',
  'seraph-guardian': 'angel-wings',
  'imp-swarm': 'imp',
  'hell-hound': 'hound',
  'demon-lord-malphas': 'daemon-skull',
};
// Para enemigos que se añadan a la campaña sin dibujo propio.
const BY_FAMILY = {
  goblin: 'goblin-head', skeleton: 'skull-crossed-bones', zombie: 'shambling-zombie', spider: 'spider-alt',
  bandit: 'hooded-assassin', demon: 'daemon-skull', knight: 'visored-helm', minion: 'ogre',
};
const NPCS = { 'hunter-elara': 'archer', 'old-sage': 'wizard-face', 'sir-aldric': 'mounted-knight', mephisto: 'devil-mask' };

// Dónde está la cara en cada ilustración, para no cortarla al llenar la escena (object-position).
const FOCUS = [
  [/arthas/, '50% 30%'],
  [/baldur|ornstein/, '50% 4%'],
  [/calamity_ganon/, '50% 8%'],
  [/sephiroth|diablo/, '50% 20%'],
  [/rathalos/, '50% 50%'],
];
const focusOf = (image) => FOCUS.find(([name]) => name.test(image))?.[1] || '50% 18%';

const video = (file) => (file ? `/video/${file}` : null);
// Direcciones completas y rutas tal cual; un nombre suelto está en /enemies/.
const imageUrl = (image) => (/^(https?:|\/)/.test(image) ? image : `/enemies/${image}`);

/**
 * @typedef {{image: string|null, focus: string, icon: string, video: string|null, hitVideo: string|null}} Art
 * @param {object} boss Fila de boss_fights.
 * @returns {Art}
 */
export const bossArt = (boss) => ({
  image: boss?.image_url || null,
  focus: focusOf(boss?.image_url || ''),
  icon: icon('daemon-skull'),
  video: video(boss?.boss_gif),
  hitVideo: video(boss?.boss_damaged),
});

/**
 * @param {{slug: string, family?: string, art?: object}} enemy Enemigo de la campaña.
 * @returns {Art}
 */
export const enemyArt = (enemy) => {
  const { image, idle_video: idle, damaged_video: hurt } = enemy?.art || {};
  return {
    image: image ? imageUrl(image) : null,
    focus: focusOf(image || ''),
    icon: icon(BY_SLUG[enemy?.slug] || BY_FAMILY[enemy?.family] || 'ogre'),
    video: video(idle),
    hitVideo: video(hurt),
  };
};

export const npcIcon = (slug) => icon(NPCS[slug] || 'hooded-assassin');

/** Lo que se dibuja de un nodo del mapa: su enemigo, su personaje o la encrucijada. */
export const nodeArt = (node) => {
  if (node.enemy) return enemyArt(node.enemy);
  return { image: null, focus: '', icon: node.npc ? npcIcon(node.npc.slug) : icon('direction-signs') };
};
