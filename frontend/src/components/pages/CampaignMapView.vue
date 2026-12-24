<template>
  <div class="os-page">
    <PageHead :title="i18n.t('campaign_title')" :subtitle="summary" :back="{ name: 'battle', params: { lang: i18n.locale } }" />

    <EmptyState v-if="failed && !map" :icon="CloudOff" :title="i18n.t('campaign_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="!map" class="h-96 animate-pulse rounded-xl bg-[var(--os-panel)]"></div>
    <template v-else>
      <OsTabs v-if="acts.length > 1" v-model="actId" :tabs="actTabs" :label="i18n.t('campaign_acts')" />

      <EmptyState v-if="!act.open" :icon="Lock" :title="i18n.t('campaign_act_locked', { act: act.label })" :text="act.reason" />
      <section v-for="zone in act.open ? act.zones : []" :key="zone.id" class="os-card overflow-hidden">
        <header class="relative flex min-h-[64px] items-center gap-3 px-4 py-3">
          <div class="min-w-0 flex-1">
            <h2 class="os-section"><button type="button" class="zone-toggle" :aria-expanded="isExpanded(zone)" @click="toggle(zone)">{{ i18n.pick(zone.name) }}</button></h2>
            <p class="mt-0.5 text-sm text-muted">{{ zoneStatus(zone) }}</p>
          </div>
          <Check v-if="zone.done === zone.nodes.length" class="h-5 w-5 shrink-0 text-[var(--os-success)]" />
          <ChevronDown class="h-5 w-5 shrink-0 text-muted transition-transform" :class="{ 'rotate-180': isExpanded(zone) }" />
        </header>
        <template v-if="isExpanded(zone)">
          <ZoneMap :zone="zone" :nodes="zone.nodes" :edges="map.edges" :node-name="nodeName" @select="onSelect" />
          <ul class="os-rows px-4">
            <li v-for="node in inOrder(zone.nodes)" :id="`nodo-${node.id}`" :key="node.id" class="node" :class="{ 'node--shown': shown === node.id }">
              <span class="os-tile overflow-hidden" :class="{ 'opacity-40': node.status === 'locked' }"><img v-if="nodeArt(node).image" :src="nodeArt(node).image" alt="" class="h-full w-full object-cover" :style="{ objectPosition: nodeArt(node).focus }" loading="lazy" /><img v-else :src="nodeArt(node).icon" alt="" width="26" height="26" /></span>
              <span class="min-w-0 flex-1">
                <span class="block font-medium" :class="node.status === 'locked' ? 'text-muted' : 'text-foreground'">{{ nodeName(node) }}</span>
                <span class="block text-sm" :class="hasReward(node) ? 'text-[var(--os-success)]' : 'text-muted'">{{ nodeNote(node) }}</span>
              </span>
              <button v-if="actionOf(node)" type="button" class="os-command os-command--sm" :class="{ 'os-command--secondary': node.type === 'npc' }" :disabled="campaign.engaging" @click="start(node)">{{ actionOf(node) }}</button>
              <Lock v-else-if="node.status === 'locked'" class="h-4 w-4 shrink-0 text-muted" />
              <Check v-else class="h-5 w-5 shrink-0 text-[var(--os-success)]" />
            </li>
          </ul>
        </template>
      </section>

      <section v-if="running.length">
        <h2 class="os-section mb-3">{{ i18n.t('campaign_quests') }}</h2>
        <ul class="space-y-2.5"><QuestCard v-for="quest in running" :key="quest.id" :quest="quest" :busy="busy" @claim="claim" /></ul>
      </section>

      <nav class="os-card os-rows px-4">
        <router-link :to="{ name: 'campaign-bestiary', params: { lang: i18n.locale } }" class="link"><BookOpen class="h-5 w-5 text-muted" /><span class="flex-1">{{ i18n.t('bestiary_title') }}</span><ChevronRight class="h-5 w-5 text-muted" /></router-link>
        <router-link :to="{ name: 'achievements', params: { lang: i18n.locale } }" class="link"><Trophy class="h-5 w-5 text-muted" /><span class="flex-1">{{ i18n.t('ach_title') }}</span><ChevronRight class="h-5 w-5 text-muted" /></router-link>
        <button v-if="prestige" type="button" class="link" :disabled="!prestige.eligible" @click="prestigeModal.openModal()">
          <Flame class="h-5 w-5" :class="prestige.eligible ? 'text-[var(--os-orange)]' : 'text-muted'" />
          <span class="min-w-0 flex-1 text-left"><span class="block">{{ i18n.t('prestige_title') }}</span><span class="block text-sm text-muted">{{ prestige.eligible ? i18n.t('prestige_ready') : i18n.t('prestige_locked', { required: prestige.required_level, level: prestige.level }) }}</span></span>
          <ChevronRight v-if="prestige.eligible" class="h-5 w-5 text-muted" /><Lock v-else class="h-4 w-4 text-muted" />
        </button>
      </nav>
    </template>

    <NpcDialogModal ref="npcModal" @changed="load" />
    <PathChoiceModal ref="pathModal" @chosen="load" />
    <PrestigeModal ref="prestigeModal" @prestiged="onPrestiged" />
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { BookOpen, Check, ChevronDown, ChevronRight, CloudOff, Flame, Lock, Trophy } from 'lucide-vue-next';
import NpcDialogModal from '@/components/battle/NpcDialogModal.vue';
import PathChoiceModal from '@/components/battle/PathChoiceModal.vue';
import PrestigeModal from '@/components/battle/PrestigeModal.vue';
import QuestCard from '@/components/campaign/QuestCard.vue';
import ZoneMap from '@/components/campaign/ZoneMap.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import PageHead from '@/components/os/PageHead.vue';
import { useQuestActions } from '@/composables/useQuestActions';
import { useAuthStore } from '@/stores/auth';
import { useCampaignStore } from '@/stores/campaign';
import { useFeatureSeenStore } from '@/stores/featureSeen';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { nodeArt } from '@/utils/enemyArt';
import { statLabel } from '@/utils/items';
import { toRoman } from '@/utils/roman';

// El mapa de la campaña: tres actos con sus zonas, qué hay en cada parada y qué falta para abrirla.
const router = useRouter();
const auth = useAuthStore();
const campaign = useCampaignStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const npcModal = ref(null);
const pathModal = ref(null);
const prestigeModal = ref(null);
const failed = ref(false);
const map = computed(() => campaign.map);
const run = computed(() => campaign.run);
const prestige = computed(() => campaign.prestigeStatus);

const load = async () => { failed.value = !(await campaign.fetchMap(true)); };
const { busy, claim } = useQuestActions(load);

const nodeName = (node) => {
  if (node.enemy) return i18n.pick(node.enemy.name);
  return node.npc ? i18n.pick(node.npc.name) : i18n.t('path_crossroads');
};
const bySlug = computed(() => Object.fromEntries(map.value.nodes.map((node) => [node.slug, node])));

/** Qué falta para abrir un nodo, en frases cortas. Las reglas son las de isNodeUnlocked, en el servidor. */
const missingFor = (node) => {
  const { min_level: level, nodes: before = [], path, stat = {} } = node.requires;
  const missing = before.map((slug) => bySlug.value[slug]).filter((other) => other && other.status !== 'cleared');
  // Además de lo suyo, hay que haber pasado por alguna de las paradas que llevan hasta aquí.
  const roads = map.value.edges.filter((edge) => edge.to_slug === node.slug).sort((a, b) => (a.kind === 'side') - (b.kind === 'side')).map((edge) => bySlug.value[edge.from_slug]);
  if (!missing.length && roads.length && !roads.some((other) => other.status === 'cleared')) missing.push(roads[0]);
  return [
    path && path !== run.value?.path && i18n.t('campaign_need_path'),
    ...missing.map((other) => i18n.t({ npc: 'campaign_need_talk', crossroads: 'campaign_need_path' }[other.type] || 'campaign_need_defeat', { name: nodeName(other) })),
    level > (auth.user?.current_level || 1) && i18n.t('campaign_need_level', { n: level }),
    ...Object.entries(stat).filter(([key, min]) => (auth.user?.[`${key}_lvl`] || 1) < min).map(([key, min]) => i18n.t('campaign_need_stat', { stat: statLabel(key), n: min })),
  ].filter(Boolean);
};

// ── Actos y zonas ──
const zones = computed(() => map.value.zones
  .filter((zone) => !zone.path_required || zone.path_required === (run.value?.path || 'light'))
  .map((zone) => {
    const nodes = map.value.nodes.filter((node) => node.zone_id === zone.id).sort((a, b) => a.map_x - b.map_x);
    return { ...zone, nodes, done: nodes.filter((node) => node.status === 'cleared').length, open: nodes.some((node) => node.status !== 'locked') };
  }));
const acts = computed(() => [...new Set(zones.value.map((zone) => zone.act))].sort().map((n) => {
  const own = zones.value.filter((zone) => zone.act === n);
  const open = own.some((zone) => zone.open);
  return { id: String(n), label: i18n.t('campaign_act_n', { n: toRoman(n) }), zones: own, open, reason: open ? '' : missingFor(own[0].nodes[0]).join(' · ') };
}));
const actTabs = computed(() => acts.value.map(({ id, label, open }) => ({ id, label, icon: open ? undefined : Lock })));
const chosenAct = ref(null);
const actId = computed({
  // Se entra por el acto más avanzado de los abiertos.
  get: () => chosenAct.value || acts.value.filter((item) => item.open).at(-1)?.id || '1',
  set: (id) => { chosenAct.value = id; },
});
const act = computed(() => acts.value.find((item) => item.id === actId.value) || acts.value[0]);

// Las zonas con algo que hacer salen abiertas; las terminadas y las que aún no, plegadas.
const flipped = ref({});
const isExpanded = (zone) => flipped.value[zone.id] ?? zone.nodes.some((node) => ['engaged', 'available'].includes(node.status));
const toggle = (zone) => { flipped.value[zone.id] = !isExpanded(zone); };
const zoneStatus = (zone) => {
  if (zone.done === zone.nodes.length) return i18n.t('campaign_zone_done');
  return zone.open ? i18n.t('campaign_zone_progress', { done: zone.done, total: zone.nodes.length }) : missingFor(zone.nodes[0]).join(' · ');
};

const summary = computed(() => {
  if (!map.value) return '';
  const fights = zones.value.flatMap((zone) => zone.nodes).filter((node) => node.enemy);
  return [
    i18n.t('campaign_progress', { done: fights.filter((node) => node.status === 'cleared').length, total: fights.length }),
    run.value?.path && i18n.t(`campaign_path_${run.value.path}`),
    run.value?.prestige_level > 0 && i18n.t('prestige_progress_title', { roman: toRoman(run.value.prestige_level) }),
  ].filter(Boolean).join(' · ');
});

// ── Cada parada ──
const ORDER = { engaged: 0, available: 1, locked: 2, cleared: 3 };
const inOrder = (nodes) => [...nodes].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
const questsOf = (node) => map.value.quests.filter((quest) => quest.npc_slug === node.npc?.slug);
const hasReward = (node) => node.status !== 'locked' && questsOf(node).some((quest) => quest.state === 'completed');
const running = computed(() => map.value.quests.filter((quest) => ['accepted', 'completed'].includes(quest.state)));

const nodeNote = (node) => {
  if (node.status === 'locked') return missingFor(node).join(' · ');
  if (node.npc) {
    const states = questsOf(node).map((quest) => quest.state);
    if (states.includes('completed')) return i18n.t('campaign_npc_reward');
    if (states.includes('available')) return i18n.t('campaign_npc_offer');
    return i18n.t(states.length ? 'campaign_npc_running' : 'campaign_npc_nothing');
  }
  if (!node.enemy) return run.value?.path ? i18n.t(`campaign_path_${run.value.path}`) : i18n.t('path_choice_title');
  if (node.status === 'cleared') return i18n.t('campaign_status_cleared');
  const pack = node.pack.count || 1, kills = node.progress?.kills || 0;
  if (node.status === 'engaged') return [i18n.t('campaign_life_left', { n: i18n.n(node.progress.current_hp, 0) }), pack > 1 && i18n.t('campaign_pack', { n: Math.min(kills + 1, pack), total: pack })].filter(Boolean).join(' · ');
  return [
    { elite: i18n.t('campaign_type_elite'), boss: i18n.t('campaign_type_boss') }[node.type],
    pack > 1 && (kills ? i18n.t('campaign_kills', { n: kills, total: pack }) : i18n.t('campaign_enemies', { n: pack })),
    node.rewards.coins && i18n.t('replog_coins', { n: i18n.n(node.rewards.coins, 0) }),
  ].filter(Boolean).join(' · ') || i18n.t(`campaign_status_${node.status}`);
};
const actionOf = (node) => {
  if (node.status === 'locked') return '';
  if (node.npc) return i18n.t('campaign_talk');
  if (!node.enemy) return run.value?.path ? '' : i18n.t('path_choose');
  return { engaged: i18n.t('campaign_continue'), available: i18n.t('campaign_engage') }[node.status] || '';
};

const toBattle = () => router.push({ name: 'campaign-battle', params: { lang: i18n.locale } });
const engage = async (node) => {
  const { ok, body } = await campaign.engage(node.id);
  if (ok) toBattle();
  else notifications.notify(body.message, 'error');
};
const start = (node) => {
  if (node.npc) return npcModal.value.openFor(node.npc.slug);
  if (!node.enemy) return pathModal.value.openModal();
  if (node.status === 'engaged') return toBattle();
  // Dejar una pelea a medias cura al enemigo.
  const other = map.value.nodes.find((n) => n.status === 'engaged' && n.progress.current_hp < n.progress.total_hp);
  if (!other) return engage(node);
  return notifications.confirm(i18n.t('campaign_switch_title'), i18n.t('campaign_switch_text'), () => engage(node), { label: i18n.t('campaign_engage') });
};

// Desde el dibujo: se hace lo que toque, y si no hay nada que hacer se señala su fila.
const shown = ref(null);
const onSelect = async (node) => {
  if (actionOf(node)) return start(node);
  shown.value = null;
  await nextTick();
  shown.value = node.id;
  document.getElementById(`nodo-${node.id}`)?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};

const onPrestiged = () => {
  chosenAct.value = null;
  flipped.value = {};
  load();
  campaign.fetchPrestigeStatus();
  auth.fetchProfile(true);
};

onMounted(() => {
  load();
  campaign.fetchPrestigeStatus();
  useFeatureSeenStore().markSeen('campaign_v1');
});
</script>

<style scoped>
/* Toda la cabecera abre y cierra la zona. */
.zone-toggle { text-align: left; }
.zone-toggle::after { content: ''; position: absolute; inset: 0; }
.node { display: flex; min-height: 64px; align-items: center; gap: 12px; margin-inline: -16px; padding: 10px 16px; scroll-margin-block: 120px; }
.node--shown { animation: node-shown 1.6s var(--os-ease); }
@keyframes node-shown { from, 30% { background: var(--os-panel-raised); } }
.link { display: flex; min-height: 56px; width: 100%; align-items: center; gap: 12px; padding-block: 8px; font-weight: 500; color: var(--os-text); }
.link .text-sm { font-weight: 400; }
</style>
