<template>
  <OsSheet :title="i18n.t('profile_rpg_title')" :subtitle="rank" @close="emit('close')">
    <dl class="grid grid-cols-2 gap-2">
      <div v-for="item in totals" :key="item.label" class="rounded-lg bg-[var(--os-panel-raised)] px-3 py-2.5">
        <dt class="text-sm text-muted">{{ item.label }}</dt>
        <dd class="os-num text-lg font-semibold text-foreground">{{ item.value }}</dd>
      </div>
    </dl>
    <AttributeList class="mt-3" :user="user" @select="selected = $event" />
    <CodexModal :selected="selected" :user="user" :own="own" @close="selected = ''" />
  </OsSheet>
</template>

<script setup>
import { computed, ref } from 'vue';
import CodexModal from '@/components/modals/CodexModal.vue';
import OsSheet from '@/components/os/OsSheet.vue';
import AttributeList from '@/components/profile/AttributeList.vue';
import { useI18nStore } from '@/stores/i18n';

// Totales y atributos de una persona, desde su perfil.
const props = defineProps({
  user: { type: Object, required: true },
  stats: { type: Object, required: true },
  own: { type: Boolean, default: false },
});
const emit = defineEmits(['close']);
const i18n = useI18nStore();
const selected = ref('');

const rank = computed(() => `${props.user.title_name || i18n.t(`title_dynamic_${props.user.title_dynamic}`)} · ${i18n.t('comp_level_short')} ${props.user.current_level || 1}`);
const totals = computed(() => [
  { label: i18n.t('profile_total_xp'), value: i18n.n(props.user.total_xp, 0) },
  { label: i18n.t('profile_streak'), value: i18n.tn('days_count', props.stats.streak || 0) },
  { label: i18n.t('session_reps'), value: i18n.n(props.stats.totalReps, 0) },
  { label: i18n.t('profile_tonnage'), value: `${i18n.n((props.stats.totalVolume || 0) / 1000)} t` },
]);
</script>
