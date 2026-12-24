<template>
  <OsSheet :open="open" :title="i18n.t('path_choice_title')" :subtitle="i18n.t('path_choice_warning')" :dismissible="!busy" @close="open = false">
    <ul class="space-y-3">
      <li v-for="path in paths" :key="path.id" class="os-card p-4">
        <h3 class="flex items-center gap-3 text-lg font-semibold text-foreground"><span class="os-tile"><img :src="path.icon" alt="" width="28" height="28" /></span>{{ i18n.t(`campaign_path_${path.id}`) }}</h3>
        <ul class="mt-3 space-y-2 text-sm text-muted">
          <li v-for="line in path.lines" :key="line.text" class="flex items-start gap-2">
            <component :is="line.bad ? Minus : Plus" class="mt-0.5 h-4 w-4 shrink-0" :class="line.bad ? 'text-[var(--os-danger)]' : 'text-[var(--os-success)]'" />{{ line.text }}
          </li>
        </ul>
        <button type="button" class="os-command mt-4 w-full" :disabled="busy" @click="ask(path.id)">{{ i18n.t(`path_choose_${path.id}`) }}</button>
      </li>
    </ul>
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Minus, Plus } from 'lucide-vue-next';
import OsSheet from '@/components/os/OsSheet.vue';
import { useCampaignStore } from '@/stores/campaign';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

// La encrucijada: con qué senda se sigue hasta el siguiente prestigio.
const emit = defineEmits(['chosen']);
const campaign = useCampaignStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();

const open = ref(false);
const busy = ref(false);
const openModal = () => { open.value = true; };
defineExpose({ openModal });

const paths = computed(() => {
  const { light = {}, dark = {} } = campaign.map?.paths || {};
  const blessing = Number(light.blessing_damage_mult) || 1, curse = Number(dark.curse_damage_multiplier) || 1;
  return [
    { id: 'light', icon: '/game-icons/angel-wings.svg', lines: [
      blessing > 1 && { text: i18n.t('path_light_blessing', { n: i18n.pct((blessing - 1) * 100, 0), time: `${light.blessing_hours || 24} h` }) },
      { text: i18n.t('path_light_quests') },
    ].filter(Boolean) },
    { id: 'dark', icon: '/game-icons/devil-mask.svg', lines: [
      { text: i18n.t('path_dark_quests') },
      { text: i18n.t('path_dark_limit'), bad: true },
      curse < 1 && { text: i18n.t('path_dark_curse', { n: i18n.pct((1 - curse) * 100, 0) }), bad: true },
    ].filter(Boolean) },
  ];
});

const ask = (path) => notifications.confirm(i18n.t(`campaign_path_${path}`), i18n.t('path_choice_warning'), () => choose(path), { label: i18n.t(`path_choose_${path}`) });
const choose = async (path) => {
  busy.value = true;
  const { ok, body } = await campaign.choosePath(path);
  busy.value = false;
  if (!ok) return notifications.notify(body.message, 'error');
  open.value = false;
  notifications.notify(i18n.t(`path_chose_${path}`), 'success');
  emit('chosen', path);
};
</script>
