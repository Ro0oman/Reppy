<template>
  <div class="os-page">
    <PageHead :title="i18n.t('ach_title')" :subtitle="list.length ? i18n.t('ach_count', { done: done.length, total: list.length }) : ''"
      :back="{ name: 'profile', params: { lang: i18n.locale } }" />

    <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('ach_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="!list.length" class="space-y-3" :aria-label="i18n.t('ach_loading')"><div v-for="n in 6" :key="n" class="h-20 animate-pulse rounded-xl bg-[var(--os-panel)]"></div></div>

    <template v-for="group in groups" v-else :key="group.title">
      <section v-if="group.items.length">
        <div class="mb-3 flex items-center justify-between gap-3">
          <h2 class="os-section">{{ i18n.t(group.title) }}</h2>
          <button v-if="group.more" type="button" class="os-command os-command--sm os-command--quiet -my-2" :aria-expanded="showAll" @click="showAll = !showAll">
            {{ showAll ? i18n.t('ach_less') : i18n.t('ach_all', { n: pending.length }) }}
          </button>
        </div>
        <ul class="os-card os-rows px-4">
          <li v-for="item in group.items" :key="item.key" class="flex items-start gap-3 py-3.5">
            <span class="os-tile medal" :class="`medal--${item.tier}`"><component :is="ICONS[item.metric] || Trophy" class="h-5 w-5" /></span>
            <div class="min-w-0 flex-1">
              <p class="font-medium text-foreground">{{ i18n.t(`ach_name_${item.key}`) }}</p>
              <p class="text-sm text-muted">{{ i18n.tn(`ach_desc_${item.metric}`, item.target) }}</p>
              <div v-if="!item.unlocked_at" class="mt-2 flex items-center gap-3">
                <div class="os-minibar flex-1"><i :style="{ width: `${percent(item)}%` }"></i></div>
                <span class="os-num shrink-0 text-xs text-muted">{{ i18n.n(item.progress, 0) }} / {{ i18n.n(item.target, 0) }}</span>
              </div>
              <p v-if="item.title" class="mt-1.5 flex items-center gap-1.5 text-sm text-muted"><Tag class="h-3.5 w-3.5 shrink-0" />{{ i18n.t(item.unlocked_at ? 'ach_title_won' : 'ach_title_reward', { name: item.title.name }) }}</p>
            </div>
            <time v-if="item.unlocked_at" :datetime="item.unlocked_at" class="shrink-0 pt-0.5 text-sm text-muted">{{ dateOf(item.unlocked_at) }}</time>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { CalendarDays, CloudOff, Dumbbell, Flame, PawPrint, RotateCcw, Swords, Tag, TrendingUp, Trophy, Users } from 'lucide-vue-next';
import EmptyState from '@/components/os/EmptyState.vue';
import PageHead from '@/components/os/PageHead.vue';
import { useI18nStore } from '@/stores/i18n';

// Los logros: el siguiente de cada tipo, del más cercano al más lejano, y luego los conseguidos.
const i18n = useI18nStore();
const list = ref([]);
const failed = ref(false);
const showAll = ref(false);

const ICONS = { total_reps: Dumbbell, level: TrendingUp, prestige: RotateCcw, kills: Swords, species: PawPrint, training_days: CalendarDays, best_streak: Flame, friends: Users };

const percent = ({ progress, target }) => Math.min(100, (progress / target) * 100);
const done = computed(() => list.value.filter((item) => item.unlocked_at).sort((a, b) => new Date(b.unlocked_at) - new Date(a.unlocked_at) || b.tier - a.tier));
const pending = computed(() => list.value.filter((item) => !item.unlocked_at).sort((a, b) => percent(b) - percent(a)));
const groups = computed(() => {
  const next = pending.value.filter((item) => !pending.value.some((other) => other.metric === item.metric && other.target < item.target));
  return [
    { title: 'ach_next', items: showAll.value ? pending.value : next, more: pending.value.length > next.length },
    { title: 'ach_done', items: done.value },
  ];
});
const dateOf = (iso) => new Date(iso).toLocaleDateString(i18n.locale === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

const load = async () => {
  try {
    const { data } = await axios.get('/api/achievements');
    list.value = data.achievements;
    failed.value = false;
  } catch (error) {
    console.error('[achievements] load failed', error);
    failed.value = true;
  }
};
onMounted(load);
</script>

<style scoped>
/* El borde dice la categoría: bronce, plata, oro, carmesí o prismático. */
.medal { border: 2px solid var(--metal); }
.medal--1 { --metal: #a8672a; }
.medal--2 { --metal: #8a9199; }
.medal--3 { --metal: #d4a017; }
.medal--4 { --metal: #c0262d; }
.medal--5 { --metal: #8b7cf6; }
</style>
