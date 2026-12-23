<template>
  <article class="relative overflow-hidden rounded-[2rem] border transition-all duration-300"
    :class="isActive
      ? 'border-primary-500/40 shadow-[0_0_40px_rgba(99,102,241,0.10)]'
      : 'border-white/10'">

    <!-- Fondo -->
    <div class="absolute inset-0 z-0">
      <img :src="background" alt="" loading="lazy" decoding="async" class="w-full h-full object-cover" />
      <div class="absolute inset-0 bg-black/80"></div>
      <!-- Extra gradient at edges for depth -->
      <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/40"></div>
    </div>

    <div class="relative z-10 p-6 space-y-5">

      <!-- Header -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest backdrop-blur-sm"
          :class="isActive
            ? 'bg-primary-500/20 border-primary-500/40 text-primary-400 animate-pulse'
            : 'bg-white/10 border-white/20 text-white/60'">
          <Swords class="w-3 h-3" />
          {{ i18n.t(isActive ? 'ch24_card_active' : 'ch24_card_finished') }}
        </div>
        <span v-if="isActive" class="text-[10px] font-black text-primary-400 font-mono tabular-nums bg-black/40 px-2 py-1 rounded-lg backdrop-blur-sm">{{ countdown }}</span>
        <span v-else class="text-[10px] text-white/60">{{ goalLabel }}</span>
      </div>

      <!-- VS section -->
      <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <template v-for="(side, index) in sides" :key="side.id">
          <!-- Center -->
          <div v-if="index === 1" class="flex flex-col items-center gap-1.5">
            <Swords class="w-6 h-6 text-white/30" />
            <span class="text-xs font-black text-white/50 uppercase tracking-widest">{{ goalLabel }}</span>
            <span class="text-xs text-white/40 font-semibold whitespace-nowrap">
              {{ i18n.t('ch24_target') }}: <span class="text-white/70 font-black">{{ number(c.goal_value) }}</span>
            </span>
            <span v-if="!isActive && !c.winner_id"
              class="text-[10px] font-black text-amber-400 uppercase tracking-widest">{{ i18n.t('pvp_draw') }}</span>
          </div>

          <div class="flex flex-col items-center gap-2 min-w-0 text-center"
            :class="{ 'opacity-40 grayscale': c.winner_id && !side.won }">
            <div class="relative">
              <div v-if="side.won" class="absolute -inset-2 bg-amber-500/30 blur-lg rounded-full"></div>
              <UserAvatar :src="side.avatar" :name="side.name"
                class="relative w-14 h-14 rounded-full border-2 text-lg !text-white"
                :class="side.won ? 'border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.5)]' : 'border-white/20'" />
              <div v-if="side.won" class="absolute -top-1.5 -right-1.5 w-5 h-5 bg-amber-400 rounded-full flex items-center justify-center border-2 border-black">
                <Trophy class="w-2.5 h-2.5 text-black" />
              </div>
            </div>
            <span class="text-xs font-black text-white uppercase italic truncate max-w-full" style="text-shadow:0 1px 8px rgba(0,0,0,0.9)">{{ side.name }}</span>
            <span class="text-3xl font-black tabular-nums" style="text-shadow:0 2px 12px rgba(0,0,0,0.9)"
              :class="side.ahead ? side.textClass : 'text-white'">
              {{ number(side.score) }}
            </span>
          </div>
        </template>
      </div>

      <!-- Progress bars toward goal -->
      <div class="space-y-2 bg-black/30 rounded-2xl px-4 py-3 backdrop-blur-sm">
        <div v-for="side in sides" :key="side.id" class="space-y-1">
          <div class="flex justify-between gap-3 text-xs font-black uppercase tracking-widest">
            <span class="text-white/60 truncate">{{ side.name }}</span>
            <span class="shrink-0" :class="side.textClass">{{ number(side.score) }} / {{ number(c.goal_value) }}</span>
          </div>
          <div class="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div class="h-full rounded-full transition-all duration-700" :class="side.barClass"
              :style="{ width: Math.min(100, Math.round((side.score / c.goal_value) * 100)) + '%' }"></div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex items-center justify-between gap-3 text-[10px] text-white/40 pt-1 border-t border-white/10">
        <span v-if="isActive">{{ i18n.t('ch24_prize', { prize }) }}</span>
        <span v-else-if="winner">{{ prize }} → {{ winner.name }}</span>
        <span v-else>{{ i18n.t('x_draw') }}</span>
        <span v-if="!isActive" class="shrink-0 font-mono">{{ formattedDate }}</span>
      </div>

      <!-- Share (finished challenges → viral image) -->
      <div v-if="!isActive" class="relative">
        <button @click="showShareMenu = !showShareMenu" :disabled="generating" :aria-expanded="showShareMenu"
          class="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 backdrop-blur-sm">
          <Loader2 v-if="generating" class="w-4 h-4 animate-spin" />
          <Share2 v-else class="w-4 h-4" />
          {{ i18n.t(generating ? 'ch24_generating' : 'ch24_share') }}
        </button>
        <Transition
          enter-active-class="transition duration-150 ease-out" enter-from-class="opacity-0 translate-y-2"
          leave-active-class="transition duration-100 ease-in" leave-to-class="opacity-0 translate-y-2">
          <div v-if="showShareMenu"
            class="absolute bottom-full mb-2 inset-x-0 bg-surface/95 backdrop-blur-xl border border-white/15 rounded-xl p-1.5 z-30 shadow-2xl space-y-1">
            <button @click="doShare('story')"
              class="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-foreground text-[11px] font-black uppercase tracking-widest hover:bg-foreground/10 transition-all">
              <span class="flex items-center gap-2"><Smartphone class="w-3.5 h-3.5 text-primary-400" /> Stories</span>
              <span class="text-muted font-mono normal-case">9:16</span>
            </button>
            <button @click="doShare('square')"
              class="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-foreground text-[11px] font-black uppercase tracking-widest hover:bg-foreground/10 transition-all">
              <span class="flex items-center gap-2"><Square class="w-3.5 h-3.5 text-primary-400" /> Post</span>
              <span class="text-muted font-mono normal-case">1:1</span>
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useNow } from '@vueuse/core';
import { Swords, Trophy, Share2, Loader2, Smartphone, Square } from 'lucide-vue-next';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';
import { useChallengeShare } from '@/composables/useChallengeShare';
import { formatClock } from '@/utils/duration';
import { ARENAS, arenaImage } from '@/utils/pvpArenas';

const props = defineProps({ activity: { type: Object, required: true } });

const i18n = useI18nStore();
const { share, generating } = useChallengeShare();

const c = computed(() => props.activity.pvp_data);
const isActive = computed(() => c.value.status === 'active');

const sides = computed(() => {
  const { challenger_score: a, challenged_score: b, winner_id: winnerId } = c.value;
  return [
    { id: c.value.challenger_id, name: c.value.challenger_name, avatar: c.value.challenger_avatar, score: a, ahead: a > b,
      textClass: 'text-primary-400', barClass: 'bg-primary-500' },
    { id: c.value.challenged_id, name: c.value.challenged_name, avatar: c.value.challenged_avatar, score: b, ahead: b > a,
      textClass: 'text-amber-400', barClass: 'bg-amber-500' },
  ].map(side => ({ ...side, won: Boolean(winnerId) && winnerId === side.id }));
});
const winner = computed(() => sides.value.find(side => side.won));

const number = (value) => Number(value || 0).toLocaleString(i18n.locale === 'es' ? 'es-ES' : 'en-GB');
const goalLabel = computed(() => i18n.t(c.value.goal_type === 'damage' ? 'x_boss_damage' : 'pvp_reps'));
const prize = computed(() => `🏆 ${number(c.value.reward_coins)} RC + ${c.value.reward_gems} 💎`);

const now = useNow({ interval: 1000 });
const countdown = computed(() => formatClock((new Date(c.value.expires_at) - now.value) / 1000));
const formattedDate = computed(() => new Date(props.activity.created_at)
  .toLocaleDateString(i18n.locale === 'es' ? 'es-ES' : 'en-GB', { day: '2-digit', month: '2-digit' }));

// Siempre la misma arena para el mismo reto.
const background = computed(() => arenaImage(ARENAS[c.value.id % ARENAS.length]));

const showShareMenu = ref(false);
const doShare = (format) => {
  showShareMenu.value = false;
  share(c.value, format, background.value);
};
</script>
