<template>
  <OsSheet :open="!!slug" :title="npc ? i18n.pick(npc.name) : ''" :label="i18n.t('campaign_talk')" :subtitle="npc ? i18n.t(`npc_faction_${npc.faction || 'neutral'}`) : ''" @close="slug = null">
    <EmptyState v-if="failed" :icon="CloudOff" :title="i18n.t('npc_load_failed')">
      <button type="button" class="os-command os-command--secondary" @click="load">{{ i18n.t('x_retry') }}</button>
    </EmptyState>
    <div v-else-if="!npc" class="h-48 animate-pulse rounded-xl bg-[var(--os-panel-raised)]"></div>
    <template v-else>
      <div class="flex items-start gap-3">
        <span class="os-tile !h-14 !w-14"><img :src="npcIcon(npc.slug)" alt="" width="36" height="36" /></span>
        <p v-if="i18n.pick(npc.dialogue)" class="min-w-0 flex-1 pt-1 text-foreground">«{{ i18n.pick(npc.dialogue) }}»</p>
      </div>
      <ul v-if="quests.length" class="mt-4 space-y-2.5">
        <QuestCard v-for="quest in quests" :key="quest.id" :quest="quest" :before="blockerOf(quest)" :busy="busy" @accept="accept" @claim="claim" />
      </ul>
      <p v-else class="mt-4 text-sm text-muted">{{ i18n.t('npc_no_quests') }}</p>
    </template>
  </OsSheet>
</template>

<script setup>
import { ref } from 'vue';
import { CloudOff } from 'lucide-vue-next';
import QuestCard from '@/components/campaign/QuestCard.vue';
import EmptyState from '@/components/os/EmptyState.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import { useQuestActions } from '@/composables/useQuestActions';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { npcIcon } from '@/utils/enemyArt';

// Un personaje de la campaña y sus misiones. Hablar con él ya cuenta como pasar por su parada
// y puede abrir la siguiente: por eso el mapa se vuelve a pedir en cada `changed`.
const emit = defineEmits(['changed']);
const campaign = useCampaignStore();
const i18n = useI18nStore();

const slug = ref(null);
const npc = ref(null);
const quests = ref([]);
const failed = ref(false);

const load = async () => {
  const asked = slug.value;
  failed.value = false;
  const data = await campaign.fetchNpc(asked);
  if (slug.value !== asked) return; // ya se ha cerrado o se ha abierto otro
  failed.value = !data;
  npc.value = data?.npc || null;
  quests.value = data?.quests || [];
  if (data) emit('changed');
};
const { busy, accept, claim } = useQuestActions(load);

const blockerOf = ({ requires_quest_slug: before }) => quests.value.find((quest) => quest.slug === before && quest.state !== 'claimed') || null;

const openFor = (npcSlug) => {
  slug.value = npcSlug;
  npc.value = null;
  quests.value = [];
  load();
};
defineExpose({ openFor });
</script>
