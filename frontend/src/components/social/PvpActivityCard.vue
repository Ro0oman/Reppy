<template>
  <div
    class="relative overflow-hidden transition-all duration-300 hover:scale-[1.01] card-stats p-6 md:p-8 space-y-6"
    :class="isLive ? 'border-primary-500/50 shadow-[0_0_40px_rgba(59,130,246,0.1)]' : 'border-white/5 opacity-90'"
  >
    <!-- Battlefield Background -->
    <div class="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-30">
      <img :src="arenaImage(fight.battlefield)" alt="" loading="lazy" decoding="async" class="w-full h-full object-cover" @error="showDefaultArena" />
      <div class="absolute inset-0 bg-background/40 backdrop-blur-[1px]"></div>
    </div>
    <div v-if="isLive" class="absolute -top-24 -right-24 w-48 h-48 bg-primary-500/10 blur-[100px] pointer-events-none"></div>

    <!-- Header: Battle Status -->
    <div class="relative z-10 flex items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div
          class="p-2.5 rounded-xl border"
          :class="isLive ? 'bg-primary-500/20 border-primary-500/30 text-primary-500 animate-pulse' : 'bg-white/5 border-white/10 text-muted'"
        >
          <Swords class="w-5 h-5" />
        </div>
        <div>
          <h3 class="text-xs font-black text-foreground uppercase italic tracking-[0.2em]">{{ i18n.t('ui_pvp_combat') }}</h3>
          <p class="text-xs font-bold text-muted uppercase tracking-widest mt-0.5">
            {{ i18n.t(isLive ? 'pvp_card_live' : fight.status === 'active' ? 'pvp_closing' : 'pvp_card_over') }}
          </p>
        </div>
      </div>

      <!-- Timer (if active) -->
      <div v-if="isLive" class="px-3 py-1.5 bg-black/40 border border-primary-500/30 rounded-lg flex items-center gap-2">
        <span class="w-1.5 h-1.5 rounded-full bg-primary-500 animate-ping"></span>
        <span class="text-[10px] font-black text-white tabular-nums">{{ formatClock(secondsLeft) }}</span>
      </div>
    </div>

    <!-- VS Display -->
    <div class="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-8 py-4">
      <template v-for="(fighter, index) in fighters" :key="fighter.id">
        <span v-if="index === 1" class="text-2xl font-black italic text-foreground opacity-20">{{ i18n.t('pvp_vs') }}</span>
        <div
          class="flex flex-col items-center gap-3 min-w-0 text-center transition-all duration-500"
          :class="{ 'scale-110 z-10': fighter.won, 'opacity-40 grayscale': fight.winner_id && !fighter.won }"
        >
          <div class="relative">
            <div v-if="fighter.won" class="absolute -inset-4 bg-amber-500/20 blur-xl rounded-full animate-pulse"></div>
            <UserAvatar
              :src="fighter.avatar"
              :name="fighter.name"
              class="w-16 h-16 md:w-20 md:h-20 rounded-full border-2 text-xl relative z-10 transition-all"
              :class="fighter.won ? 'border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.4)]' : 'border-white/10'"
            />
            <template v-if="fighter.won">
              <div class="absolute -top-2 -right-2 p-1.5 bg-amber-500 rounded-full border-2 border-surface z-20 shadow-lg">
                <Trophy class="w-4 h-4 text-black" />
              </div>
              <div class="absolute -bottom-2 inset-x-0 flex justify-center z-20">
                <span class="px-2 py-0.5 bg-amber-500 text-[10px] font-black text-black uppercase rounded-full shadow-lg">{{ i18n.t('pvp_card_winner') }}</span>
              </div>
            </template>
          </div>
          <span class="text-[10px] font-black text-foreground uppercase italic truncate max-w-full mt-2">{{ fighter.name }}</span>
        </div>
      </template>
    </div>

    <!-- Health Bars & Damage Stats -->
    <div class="relative z-10 grid grid-cols-2 gap-4">
      <div v-for="(fighter, index) in fighters" :key="fighter.id" class="space-y-1.5">
        <div class="flex justify-between text-xs font-bold text-muted uppercase" :class="{ 'flex-row-reverse': index === 1 }">
          <span>{{ fighter.damage }} {{ i18n.t('pvp_damage') }}</span>
          <span>{{ fighter.hp }} HP</span>
        </div>
        <div class="h-1.5 bg-black/40 rounded-full overflow-hidden flex" :class="{ 'justify-end': index === 1 }">
          <div class="h-full bg-emerald-500 transition-all duration-500" :style="{ width: (fighter.hp / fight.max_hp * 100) + '%' }"></div>
        </div>
      </div>
    </div>

    <!-- Footer: Action -->
    <div class="pt-4 border-t border-white/5 flex justify-end relative z-10">
      <button
        @click="$router.push({ name: 'pvp', params: { id: fight.id } })"
        class="px-5 py-2 bg-foreground/[0.05] hover:bg-foreground/10 text-foreground border border-border rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all"
      >
        {{ i18n.t(!isLive ? 'pvp_card_result' : isParticipant ? 'pvp_card_enter' : 'pvp_card_watch') }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { Swords, Trophy } from 'lucide-vue-next';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useCountdown } from '@/composables/useCountdown';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { formatClock } from '@/utils/duration';
import { arenaImage, showDefaultArena } from '@/utils/pvpArenas';

const props = defineProps({
  activity: { type: Object, required: true }
});

const i18n = useI18nStore();
const authStore = useAuthStore();
const { secondsLeft, start } = useCountdown();

const fight = computed(() => props.activity.pvp_data);
const isLive = computed(() => fight.value.status === 'active' && secondsLeft.value > 0);
const isParticipant = computed(() => [fight.value.challenger_id, fight.value.challenged_id].includes(authStore.user?.id));

const fighters = computed(() => {
  const f = fight.value;
  return [
    { id: f.challenger_id, name: f.challenger_name, avatar: props.activity.avatar_url, damage: f.damage1, hp: f.hp1 },
    { id: f.challenged_id, name: f.challenged_name, avatar: f.challenged_avatar, damage: f.damage2, hp: f.hp2 },
  ].map(fighter => ({ ...fighter, won: Boolean(f.winner_id) && f.winner_id === fighter.id }));
});

onMounted(() => {
  if (fight.value.status === 'active') start(fight.value.seconds_left || 0);
});
</script>

<style scoped>
.card-stats {
  background: rgba(255, 255, 255, 0.03);
  border-radius: 2rem;
}
</style>
