<template>
  <div class="os-page os-page--wide">
    <PageHead :title="i18n.t('adm_title')" />
    <OsTabs v-model="tab" :tabs="tabs" :label="i18n.t('adm_title')" />
    <AdminStats v-if="tab === 'stats'" />
    <AdminBosses v-else-if="tab === 'bosses'" />
    <AdminCosmetics v-else />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { ChartColumn, ShoppingBag, Skull } from 'lucide-vue-next';
import AdminBosses from '@/components/admin/AdminBosses.vue';
import AdminCosmetics from '@/components/admin/AdminCosmetics.vue';
import AdminStats from '@/components/admin/AdminStats.vue';
import OsTabs from '@/components/os/OsTabs.vue';
import PageHead from '@/components/os/PageHead.vue';
import { useI18nStore } from '@/stores/i18n';

// Panel de quien lleva la app: cómo va, los jefes que vienen y los cosméticos de la tienda.
const i18n = useI18nStore();
const tab = ref('stats');
const tabs = computed(() => [
  { id: 'stats', label: i18n.t('adm_tab_stats'), icon: ChartColumn },
  { id: 'bosses', label: i18n.t('adm_tab_bosses'), icon: Skull },
  { id: 'cosmetics', label: i18n.t('dock_shop'), icon: ShoppingBag },
]);
</script>
