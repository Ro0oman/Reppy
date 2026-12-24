<template>
  <div class="os-page">
    <PageHead :title="i18n.t('bestiary_title')" :subtitle="bestiary ? i18n.t('bestiary_count', { done: bestiary.discovered, total: bestiary.total }) : ''"
      :back="{ name: 'campaign-map', params: { lang: i18n.locale } }" />

    <EmptyState v-if="failed && !bestiary" :icon="CloudOff" :title="i18n.t('bestiary_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="!bestiary" class="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
      <div v-for="n in 12" :key="n" class="aspect-[3/4] animate-pulse rounded-xl bg-[var(--os-panel)]"></div>
    </div>

    <section v-for="zone in zones" v-else :key="zone.slug">
      <div class="mb-3 flex items-baseline justify-between gap-3">
        <h2 class="os-section">{{ i18n.pick(zone.name) }}</h2>
        <p class="shrink-0 text-sm text-muted">{{ i18n.t('campaign_kills_short', { n: zone.found, total: zone.enemies.length }) }}</p>
      </div>
      <p v-if="zone.path" class="-mt-2 mb-3 text-sm text-muted">{{ i18n.t('bestiary_path', { path: i18n.t(`campaign_path_${zone.path}`) }) }}</p>
      <ul class="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
        <li v-for="enemy in zone.enemies" :key="enemy.slug" class="flex">
          <component :is="enemy.discovered ? 'button' : 'div'" :type="enemy.discovered ? 'button' : undefined" class="os-card beast" @click="enemy.discovered && (open = enemy)">
            <span class="beast__face" :class="{ 'beast__face--hidden': !enemy.discovered }">
              <img v-if="artOf(enemy).image" :src="artOf(enemy).image" alt="" loading="lazy" class="h-full w-full object-cover" :style="{ objectPosition: artOf(enemy).focus }" />
              <img v-else :src="artOf(enemy).icon" alt="" width="56" height="56" loading="lazy" />
            </span>
            <span class="block px-2.5 pb-2.5 pt-2 text-sm leading-snug">
              <span class="block font-medium" :class="enemy.discovered ? 'text-foreground' : 'text-muted'">{{ enemy.discovered ? i18n.pick(enemy.name) : i18n.t('bestiary_undiscovered') }}</span>
              <span class="block text-muted">{{ enemy.discovered ? i18n.tn('bestiary_kills', enemy.kills) : i18n.t(`enemy_family_${enemy.family}`) }}</span>
            </span>
          </component>
        </li>
      </ul>
    </section>

    <OsSheet :open="!!open" :title="open ? i18n.pick(open.name) : ''" :subtitle="open ? i18n.t(`enemy_family_${open.family}`) : ''" @close="open = null">
      <template v-if="open">
        <span class="os-arena beast__face beast__face--large">
          <img v-if="artOf(open).image" :src="artOf(open).image" alt="" class="h-full w-full object-cover" :style="{ objectPosition: artOf(open).focus }" />
          <img v-else :src="artOf(open).icon" alt="" width="112" height="112" />
        </span>
        <p v-if="i18n.pick(open.description)" class="mt-4 text-foreground">{{ i18n.pick(open.description) }}</p>
        <dl class="os-rows my-4 text-sm">
          <div class="flex justify-between gap-3 py-2.5"><dt class="text-muted">{{ i18n.t('bestiary_defeated') }}</dt><dd class="os-num text-foreground">{{ i18n.n(open.kills, 0) }}</dd></div>
          <div class="flex items-center justify-between gap-3 py-2.5">
            <dt class="text-muted">{{ i18n.t('bestiary_danger') }}</dt>
            <dd class="flex gap-1" role="img" :aria-label="`${open.tier} / 5`"><i v-for="n in 5" :key="n" class="h-2 w-4 rounded-full" :class="n <= open.tier ? 'bg-[var(--os-danger)]' : 'bg-[var(--os-panel-raised)]'"></i></dd>
          </div>
          <div v-if="open.zone" class="flex justify-between gap-3 py-2.5"><dt class="text-muted">{{ i18n.t('bestiary_lives') }}</dt><dd class="text-right text-foreground">{{ i18n.pick(open.zone.name) }}</dd></div>
        </dl>
        <EnemyTraits :enemy="open" />
      </template>
    </OsSheet>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { CloudOff } from 'lucide-vue-next';
import EnemyTraits from '@/components/battle/EnemyTraits.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import PageHead from '@/components/os/PageHead.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { enemyArt as artOf } from '@/utils/enemyArt';

// Todos los enemigos de la campaña, por zonas: los que aún no se han derrotado salen en sombra.
const campaign = useCampaignStore();
const i18n = useI18nStore();

const open = ref(null);
const failed = ref(false);
const bestiary = computed(() => campaign.bestiary);
const load = async () => { failed.value = !(await campaign.fetchBestiary()); };

const zones = computed(() => {
  const bySlug = {};
  for (const enemy of bestiary.value.enemies) (bySlug[enemy.zone?.slug || ''] ||= []).push(enemy);
  return Object.entries(bySlug).map(([slug, enemies]) => ({ slug, ...enemies[0].zone, enemies, found: enemies.filter((enemy) => enemy.discovered).length }));
});

onMounted(load);
</script>

<style scoped>
.beast { display: flex; width: 100%; flex-direction: column; overflow: hidden; text-align: left; transition: border-color 0.16s var(--os-ease); }
button.beast:hover { border-color: var(--os-line-strong); }
.beast__face { display: grid; width: 100%; aspect-ratio: 1; place-items: center; overflow: hidden; background: var(--os-panel-raised); }
.beast__face--hidden { background: transparent; }
.beast__face--hidden img { opacity: 0.16; }
.beast__face--large { aspect-ratio: 16 / 9; border-radius: 12px; }
</style>
