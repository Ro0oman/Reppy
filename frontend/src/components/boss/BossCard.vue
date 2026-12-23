<template>
  <section v-if="boss" class="boss">
    <div class="relative overflow-hidden" :class="{ shake: hit }">
      <span v-if="hit" :key="hit.id" class="damage" aria-live="polite">−{{ number(hit.damage) }}</span>
      <img v-if="boss.image_url && !imageFailed" :src="boss.image_url" :alt="boss.name" referrerpolicy="no-referrer"
        class="art" :class="defeated ? 'grayscale' : ''" @error="imageFailed = true" />
      <Skull v-else class="art-fallback" aria-hidden="true" />

      <div class="relative z-10 flex min-h-[11rem] flex-col justify-end gap-1 p-4 pr-32 sm:min-h-[14rem] sm:p-6 sm:pr-64">
        <p class="text-xs font-semibold" style="color: #ff8a7a">
          {{ defeated ? i18n.t('boss_card_defeated') : i18n.t('boss_card_current') }}
          <span v-if="weakness" class="text-white/70"> · {{ i18n.t('boss_card_weak', { stat: weakness }) }}</span>
        </p>
        <h2 class="break-words text-3xl font-bold leading-tight text-white sm:text-4xl">{{ boss.name }}</h2>
        <p class="text-sm text-white/80 tabular-nums">{{ i18n.t('boss_card_your_damage', { today: number(today), total: number(total) }) }}</p>
      </div>
    </div>

    <div class="space-y-3 p-4 sm:px-6">
      <div>
        <div class="flex items-baseline justify-between gap-3">
          <span class="text-lg font-bold tabular-nums text-white">{{ number(boss.current_hp) }} <span class="text-sm font-normal text-white/60">/ {{ number(boss.total_hp) }} HP</span></span>
          <span class="text-lg font-bold tabular-nums" style="color: #ff6b57">{{ percentLabel }}</span>
        </div>
        <div class="mt-1.5 h-4 overflow-hidden rounded-full bg-white/10" role="progressbar" :aria-valuenow="Math.round(percent)" aria-valuemin="0" aria-valuemax="100" :aria-label="i18n.t('boss_card_life')">
          <div class="hp" :style="{ width: percent + '%' }"></div>
        </div>
      </div>

      <!-- Lo que pegas, y de dónde sale -->
      <div v-if="power" class="flex flex-wrap items-center gap-2 text-sm text-white/70">
        <button type="button" class="flex min-h-[32px] items-center gap-2 text-left hover:text-white" @click="damageOpen = true">
          <Sword class="h-4 w-4 shrink-0" style="color: #ff8a7a" />
          <span>{{ i18n.t('boss_card_hit') }} <b class="font-semibold tabular-nums text-white">{{ i18n.n(power.average, 0) }}</b></span>
          <ChevronRight class="h-4 w-4 shrink-0" />
        </button>
        <span v-for="boost in boosts" :key="boost.type" class="chip tabular-nums !text-emerald-300">{{ boost.effect }} · {{ boost.timeLeft }}</span>
      </div>

      <button v-if="canClaim" type="button" class="claim" :disabled="claiming" @click="claim">
        <Gift class="h-5 w-5" /> {{ i18n.t('boss_claim_loot') }}
      </button>

      <router-link :to="{ name: 'battle', params: { lang: i18n.locale } }" class="battle">
        <Swords class="h-6 w-6 shrink-0" />
        <span class="flex-1 text-left">
          <span class="block text-base font-bold leading-tight">{{ i18n.t('boss_card_fight') }}</span>
          <span class="block text-xs font-medium opacity-80">{{ i18n.t('boss_card_fight_hint') }}</span>
        </span>
        <NewBadge feature-key="battle_view" />
        <ChevronRight class="arrow h-6 w-6 shrink-0" />
      </router-link>

      <button type="button" class="flex w-full items-center justify-center gap-1 py-1 text-sm text-white/60 hover:text-white" :aria-expanded="details" @click="details = !details">
        {{ details ? i18n.t('feed_less_exercises') : i18n.t('boss_card_details') }}
        <ChevronDown class="h-4 w-4 transition-transform" :class="details ? 'rotate-180' : ''" />
      </button>
    </div>
  </section>
  <!-- Botín, fases, historial y siguiente jefe -->
  <BossHealth v-if="details" />
  <DamageSheet v-if="power" :open="damageOpen" :power="power" @close="damageOpen = false" />
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import axios from 'axios';
import { ChevronDown, ChevronRight, Gift, Skull, Sword, Swords } from 'lucide-vue-next';
import BossHealth from '@/components/boss/BossHealth.vue';
import DamageSheet from '@/components/battle/DamageSheet.vue';
import NewBadge from '@/components/battle/NewBadge.vue';
import { useActiveBoosts } from '@/composables/useActiveBoosts';
import { useBossStore } from '@/stores/boss';
import { lastHit } from '@/utils/lastLog';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

defineProps({
  power: { type: Object, default: null }, // stats.combatPower
});

const i18n = useI18nStore();
const bossStore = useBossStore();
const notifications = useNotificationStore();
const { boosts } = useActiveBoosts();
const details = ref(false);
const damageOpen = ref(false);
const claiming = ref(false);
const imageFailed = ref(false);

// Cada registro se ve como un golpe: sacudida y el daño flotando.
const hit = ref(null);
let hitTimer = null;
watch(lastHit, (value) => {
  if (!value) return;
  hit.value = value;
  clearTimeout(hitTimer);
  hitTimer = setTimeout(() => { hit.value = null; }, 1800);
});

const boss = computed(() => bossStore.activeBoss?.boss || null);
const today = computed(() => bossStore.activeBoss?.daily_damage || 0);
const total = computed(() => bossStore.activeBoss?.personal_damage || 0);
const defeated = computed(() => !!boss.value && (boss.value.current_hp <= 0 || boss.value.status === 'defeated'));
const canClaim = computed(() => defeated.value && (bossStore.activeBoss?.chests_claimed || 0) < 1 && total.value > 0);
const percent = computed(() => {
  const b = boss.value;
  return b?.total_hp ? Math.max(0, Math.min(100, (b.current_hp / b.total_hp) * 100)) : 0;
});
// Sin redondear a 100 % un jefe ya tocado.
const percentLabel = computed(() => {
  const value = percent.value;
  const text = value > 0 && (value < 10 || value > 99) && value !== 100 ? (Math.floor(value * 10) / 10).toFixed(1) : String(Math.round(value));
  return `${i18n.locale === 'es' ? text.replace('.', ',') : text} %`;
});
const weakness = computed(() => String(boss.value?.weakness_stat || '').replace(/_xp$/i, '').toUpperCase());
const number = (v) => Math.round(Number(v) || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB');

watch(() => boss.value?.image_url, () => { imageFailed.value = false; });

const refresh = () => bossStore.fetchActiveBoss(true).catch(() => {});

const claim = async () => {
  claiming.value = true;
  try {
    const res = await axios.post(`/api/boss/claim-chest/${boss.value.id}`);
    notifications.notify(res.data.message, 'success');
    await refresh();
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('dash_update_failed'), 'error');
  } finally {
    claiming.value = false;
  }
};

// La vida baja también con los golpes de otros: se refresca mientras se mira.
let timer = null;
onMounted(() => {
  refresh();
  timer = setInterval(() => { if (!document.hidden) refresh(); }, 30000);
});
onUnmounted(() => { clearInterval(timer); clearTimeout(hitTimer); });
defineExpose({ refresh });
</script>

<style scoped>
.damage { position: absolute; right: 12%; top: 30%; z-index: 20; font-size: 2.25rem; font-weight: 800; color: #ffd0c4; text-shadow: 0 2px 12px #e0392b, 0 0 2px #000; animation: rise 1.8s ease-out forwards; }
.shake .art { animation: shake 0.5s ease-in-out; filter: drop-shadow(0 0 36px #ff3b2f) brightness(1.4); }
@keyframes rise { 0% { opacity: 0; transform: translateY(20px) scale(0.7); } 15% { opacity: 1; transform: translateY(0) scale(1.15); } 100% { opacity: 0; transform: translateY(-50px) scale(1); } }
@keyframes shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-10px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(3px); } }
@media (prefers-reduced-motion: reduce) { .shake .art { animation: none; } .damage { animation-duration: 0.01s; animation-delay: 1.7s; opacity: 1; } }
/* Isla oscura en cualquier tema: es la escena del jefe. */
.boss { overflow: hidden; border-radius: var(--os-radius-card); border: 1px solid rgba(255, 90, 70, 0.28); background: #121012; }
.art { position: absolute; right: 0; top: 0; height: 100%; width: 62%; object-fit: contain; object-position: right center; filter: drop-shadow(0 0 28px rgba(255, 80, 60, 0.35)); }
.art-fallback { position: absolute; right: 1.5rem; top: 50%; height: 6rem; width: 6rem; transform: translateY(-50%); color: rgba(255, 255, 255, 0.18); }
.hp { height: 100%; border-radius: 9999px; background: linear-gradient(90deg, #8f1111, #e0392b 70%, #ff7a4d); transition: width 0.8s ease; }
.chip { border-radius: 9999px; background: rgba(255, 255, 255, 0.08); padding: 0.15rem 0.6rem; font-size: 0.75rem; font-weight: 600; }
.battle { display: flex; min-height: 64px; align-items: center; gap: 0.9rem; border-radius: var(--os-radius-card); padding: 0.6rem 1rem; color: #fff; background: linear-gradient(100deg, #8f1111, #d9362b 60%, #e8642c); box-shadow: 0 8px 24px -10px rgba(224, 57, 43, 0.8); transition: transform 0.15s ease, filter 0.15s ease; }
.battle:hover { filter: brightness(1.1); }
.battle:active { transform: scale(0.98); }
.arrow { transition: transform 0.15s ease; }
.battle:hover .arrow { transform: translateX(4px); }
.claim { display: flex; width: 100%; min-height: 48px; align-items: center; justify-content: center; gap: 0.5rem; border-radius: var(--os-radius); background: #f5b942; color: #1a1205; font-weight: 700; }
.claim:disabled { opacity: 0.5; }
</style>
