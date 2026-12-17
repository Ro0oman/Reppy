<template>
  <div class="battle-view relative min-h-screen">
    <div class="bg-dungeon fixed inset-0 -z-10"></div>

    <div class="mx-auto w-full max-w-md space-y-3 px-3 pb-24 pt-3 lg:max-w-3xl lg:px-6">
      <RpgTopBar />

      <header class="text-center">
        <h1 class="bg-gradient-to-b from-amber-200 to-orange-500 bg-clip-text text-2xl font-black uppercase tracking-tight text-transparent">
          {{ i18n.t('ach_title') }}
        </h1>
        <p v-if="list.length" class="mt-0.5 text-[11px] font-semibold uppercase tracking-widest text-white/40">
          {{ i18n.t('ach_count', { done: doneCount, total: list.length }) }}
        </p>
      </header>

      <p v-if="loading && !list.length" class="py-16 text-center text-sm text-white/50">{{ i18n.t('ach_loading') }}</p>

      <div v-else class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div v-for="a in list" :key="a.key"
          :class="['relative overflow-hidden rounded-2xl border p-3 transition-all', a.unlocked_at ? 'border-white/15 bg-black/45' : 'border-white/5 bg-black/20']">
          <div class="flex items-start gap-3">
            <div :class="['tier-medal mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full', `tier-${a.tier}`, a.unlocked_at ? '' : 'opacity-30 grayscale']">
              <Trophy class="h-5 w-5 text-white" />
            </div>
            <div class="min-w-0 flex-1">
              <p :class="['truncate text-sm font-bold', a.unlocked_at ? 'text-white' : 'text-white/45']">{{ i18n.t('ach_name_' + a.key) }}</p>
              <p class="text-[11px] text-white/50">{{ i18n.t('ach_desc_' + a.metric, { n: fmt(a.target) }) }}</p>
              <div v-if="!a.unlocked_at" class="mt-1.5">
                <div class="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div class="h-full rounded-full bg-orange-400/80" :style="{ width: pct(a) + '%' }"></div>
                </div>
                <p class="mt-0.5 text-[10px] tabular-nums text-white/35">{{ fmt(a.progress) }} / {{ fmt(a.target) }}</p>
              </div>
              <p v-else class="mt-1 text-[10px] text-emerald-300/80">{{ i18n.t('ach_unlocked_on', { date: dateOf(a.unlocked_at) }) }}</p>
              <p v-if="a.title" :class="['mt-1 text-[11px] font-bold', a.unlocked_at ? '' : 'opacity-40']">
                🏷️ {{ i18n.t('ach_reward_title', { name: '' }) }}<span :class="a.title.css_value">{{ a.title.name }}</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { Trophy } from 'lucide-vue-next';
import RpgTopBar from '@/components/battle/RpgTopBar.vue';
import { useI18nStore } from '@/stores/i18n';

const i18n = useI18nStore();
const list = ref([]);
const loading = ref(true);
const doneCount = computed(() => list.value.filter((a) => a.unlocked_at).length);
const fmt = (n) => Number(n).toLocaleString(i18n.locale === 'en' ? 'en' : 'es');
const pct = (a) => Math.round((a.progress / a.target) * 100);
const dateOf = (iso) => new Date(iso).toLocaleDateString(i18n.locale === 'en' ? 'en' : 'es');

onMounted(async () => {
  try {
    const { data } = await axios.get('/api/achievements');
    // Primero los desbloqueados (recientes arriba), luego los más cercanos a cumplirse.
    list.value = [...data.achievements].sort((a, b) => {
      if (!!a.unlocked_at !== !!b.unlocked_at) return a.unlocked_at ? -1 : 1;
      if (a.unlocked_at) return new Date(b.unlocked_at) - new Date(a.unlocked_at);
      return pct(b) - pct(a);
    });
  } catch (e) {
    console.error('[achievements] load failed', e);
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.bg-dungeon {
  background:
    radial-gradient(120% 80% at 50% 0%, rgba(124, 45, 18, 0.45), transparent 60%),
    linear-gradient(180deg, #14100c 0%, #0a0705 60%, #050303 100%);
}
.tier-medal { background: #7c4a20; box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.15); }
.tier-1 { background: #a8672a; }
.tier-2 { background: #8a9199; }
.tier-3 { background: #d4a017; }
.tier-4 { background: #c0262d; }
.tier-5 { background: conic-gradient(from 0deg, #a78bfa, #38bdf8, #34d399, #fbbf24, #f472b6, #a78bfa); }
</style>
