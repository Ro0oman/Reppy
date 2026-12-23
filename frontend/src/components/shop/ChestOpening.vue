<template>
  <OsSheet size="full" :title="chestName(reward.chest)" :subtitle="progress" :z-index="120" @close="emit('close')">
    <div class="scene" @click="stage !== 'summary' && advance()">
      <Transition name="chest" mode="out-in" type="transition">
        <ChestIcon v-if="stage === 'closed'" key="closed" :variant="reward.chest" class-name="chest h-44 w-44 object-contain sm:h-52 sm:w-52" />

        <!-- Cofre de nivel: pasan objetos hasta que la aguja para en el que toca -->
        <div v-else-if="stage === 'reel'" key="reel" class="reel">
          <i class="reel__needle"></i>
          <div ref="strip" class="reel__strip" :class="{ 'reel__strip--on': rolling }" :style="{ transform: `translateX(${shift}px)` }" @transitionend.self="stopReel">
            <div v-for="(item, i) in reel" :key="i" class="reel__item" :class="{ 'reel__item--off': stopped && i !== WINNER }">
              <span class="block h-20 w-full overflow-hidden rounded-lg"><ItemVisual v-if="item" :item="item" /><Coins v-else class="m-auto h-full w-9 text-amber-500" /></span>
              <span class="mt-2 block truncate text-xs text-muted">{{ item?.name || i18n.t('ui_coins') }}</span>
            </div>
          </div>
        </div>

        <!-- Los demás, de uno en uno -->
        <div v-else-if="stage === 'cards'" :key="index" class="w-full max-w-xs text-center" aria-live="polite">
          <div class="h-56 overflow-hidden rounded-xl border bg-[var(--os-panel-raised)]" :style="{ borderColor: card.color }">
            <ItemVisual v-if="card.item" :item="card.item" large />
            <span v-else class="grid h-full place-items-center"><Coins class="h-20 w-20 text-amber-500" /></span>
          </div>
          <p v-if="card.item" class="mt-5 flex items-center justify-center gap-1.5 text-sm text-muted"><i class="os-rarity" :style="{ background: card.color }"></i>{{ kindLabel(card.item) }}</p>
          <p class="mt-1 text-2xl font-semibold leading-tight text-foreground" :class="{ 'mt-5': !card.item }">{{ card.name }}</p>
          <p v-if="card.detail" class="mt-2 text-sm text-muted">{{ card.detail }}</p>
          <p v-if="card.note" class="mt-2 text-sm text-muted">{{ card.note }}</p>
        </div>

        <!-- Todo lo que ha salido -->
        <ul v-else key="summary" class="os-rows w-full self-start">
          <li v-for="(entry, i) in cards" :key="i" class="flex items-center gap-3 py-3">
            <span class="os-tile !h-12 !w-12"><ItemIcon v-if="entry.item" :name="entry.item.svg_key || ''" :type="entry.item.type" class-name="h-8 w-8" /><Coins v-else class="h-6 w-6 text-amber-500" /></span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium text-foreground">{{ entry.name }}</span>
              <span v-if="entry.item" class="mt-0.5 flex items-baseline gap-1.5 text-sm leading-snug text-muted"><i class="os-rarity" :style="{ background: entry.color }"></i>{{ kindLabel(entry.item) }}</span>
              <span v-else-if="entry.note" class="block text-sm text-muted">{{ entry.note }}</span>
            </span>
            <button v-if="entry.item && canWear(entry.item)" type="button" class="os-command os-command--sm os-command--secondary" :disabled="saving || isEquipped(entry.item)" @click="toggleEquip(entry.item)">
              {{ i18n.t(isEquipped(entry.item) ? 'item_equipped' : 'item_equip') }}
            </button>
          </li>
        </ul>
      </Transition>
    </div>
    <template #footer><button type="button" class="os-command" @click="advance">{{ i18n.t(ACTIONS[stage]) }}</button></template>
  </OsSheet>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { Coins } from 'lucide-vue-next';
import ItemVisual from '@/components/items/ItemVisual.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import ChestIcon from '@/components/ui/ChestIcon.vue';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import { useAudio } from '@/composables/useAudio';
import { chestName } from '@/composables/useChests';
import { useEquipment } from '@/composables/useEquipment';
import { useI18nStore } from '@/stores/i18n';
import { celebrate } from '@/utils/celebrate';
import { effectLine, isConsumable, isCosmetic, isGear, kindLabel, statLine } from '@/utils/items';
import { rarityColor, rarityRank } from '@/utils/rarity';

// Lo que devuelve useChests: { chest, item, coins, rewards, reelItems }.
const props = defineProps({ reward: { type: Object, required: true } });
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const { playChest, playClickBlip, playLevelUp } = useAudio();
const { saving, isEquipped, toggleEquip } = useEquipment();

const canWear = (item) => isGear(item) || isCosmetic(item);
const detailOf = (item) => (isConsumable(item) ? effectLine(item) : statLine(item) || item.description);
const cards = computed(() => props.reward.rewards.map(({ type, data, amount, note }) => ({
  item: type === 'item' ? data : null,
  name: type === 'item' ? data.name : `+${i18n.tn('reward_coins', amount)}`,
  detail: type === 'item' ? detailOf(data) : '',
  color: type === 'item' ? rarityColor(data.rarity) : 'var(--os-line-strong)',
  // Por qué ha salido eso (`note` en backend/utils/chests.js). Las monedas de siempre no lo necesitan.
  note: note && note !== 'base' ? i18n.t(`chest_note_${note}`) : '',
})));

// ── Pasos: cerrado → carrete o cartas → todo lo que ha salido ──
const ACTIONS = { closed: 'sup_open', reel: 'chest_skip', cards: 'chest_next', summary: 'x_chest_collect' };
const stage = ref('closed');
const index = ref(0);
const card = computed(() => cards.value[index.value]);
const progress = computed(() => (stage.value === 'cards' ? i18n.t('chest_step', { n: index.value + 1, total: cards.value.length }) : ''));

const reveal = () => {
  const { item, color } = card.value;
  if (item && rarityRank(item.rarity) >= rarityRank('legendary')) {
    playLevelUp();
    celebrate({ particleCount: 140, colors: [color, '#ffffff'] });
  } else {
    playClickBlip();
  }
};
const advance = () => {
  if (stage.value === 'summary') return emit('close');
  if (stage.value === 'reel') { stage.value = 'summary'; return; }
  if (stage.value === 'closed') {
    playChest();
    if (props.reward.chest === 'level') return startReel();
    stage.value = 'cards';
  } else if (index.value < cards.value.length - 1) {
    index.value += 1;
  } else {
    stage.value = 'summary';
    return;
  }
  reveal();
};

// ── Carrete ──
const WINNER = 32;
const strip = ref(null);
const shift = ref(0);
const rolling = ref(false);
const stopped = ref(false);
const reel = computed(() => {
  // Sin objetos que enseñar (`null`) pasan monedas.
  const source = props.reward.reelItems?.length ? props.reward.reelItems : [null];
  const items = Array.from({ length: WINNER + 8 }, (_, i) => source[i % source.length]);
  items[WINNER] = props.reward.item || null;
  return items;
});
const startReel = async () => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { stage.value = 'summary'; return; }
  stage.value = 'reel';
  await nextTick();
  timers.push(setTimeout(() => {
    const winner = strip.value?.children[WINNER];
    if (!winner) return;
    rolling.value = true;
    // La aguja para sobre el premio, en un punto distinto cada vez y nunca en el borde.
    shift.value = strip.value.parentElement.offsetWidth / 2 - winner.offsetLeft - winner.offsetWidth * (0.25 + Math.random() * 0.5);
  }, 320));
};
const stopReel = () => {
  stopped.value = true;
  playChest();
  celebrate();
  timers.push(setTimeout(() => { if (stage.value === 'reel') stage.value = 'summary'; }, 1100));
};

// El cofre se abre solo al poco de salir; tocándolo, antes.
const timers = [];
onMounted(() => timers.push(setTimeout(() => { if (stage.value === 'closed') advance(); }, 1100)));
onUnmounted(() => timers.forEach(clearTimeout));
</script>

<style scoped>
.scene { display: flex; min-height: 100%; align-items: center; justify-content: center; }
.chest { animation: chest-shake 900ms var(--os-ease) 200ms; }
@keyframes chest-shake {
  0%, 60%, 100% { transform: none; }
  15%, 45% { transform: rotate(-3deg); }
  30% { transform: rotate(3deg); }
}
.chest-enter-active { transition: opacity 260ms var(--os-ease), transform 320ms var(--os-ease); }
.chest-leave-active { transition: opacity 120ms var(--os-ease); }
.chest-enter-from { opacity: 0; transform: translateY(16px) scale(0.96); }
.chest-leave-to { opacity: 0; }

.reel { position: relative; width: calc(100% + 40px); margin-inline: -20px; overflow: hidden; padding-block: 12px; }
.reel__needle { position: absolute; inset-block: 0; left: calc(50% - 1px); z-index: 1; width: 2px; background: var(--os-blue); }
.reel__strip { position: relative; display: flex; gap: 8px; width: max-content; }
.reel__strip--on { transition: transform 5s cubic-bezier(0.12, 0, 0.05, 1); }
.reel__item { width: 112px; padding: 8px; border: 1px solid var(--os-line); border-radius: var(--os-radius-card); background: var(--os-panel-raised); text-align: center; transition: opacity 300ms var(--os-ease); }
.reel__item--off { opacity: 0.25; }

@media (prefers-reduced-motion: reduce) {
  .chest { animation: none; }
  .chest-enter-active, .chest-leave-active { transition-duration: 1ms; }
}
</style>
