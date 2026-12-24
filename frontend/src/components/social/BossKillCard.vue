<template>
  <BattleScene :art="bossArt({ image_url: kill.boss_image })" :name="kill.boss_name" heading="h3" :animated="false">
    <template #top>
      <span class="os-chip os-chip--scene">{{ i18n.t('kill_title') }}</span>
      <span class="os-chip os-chip--scene">{{ timeAgo(kill.created_at || activity.created_at, i18n.locale) }}</span>
    </template>
    <template #info><p class="mt-1 text-sm text-white/80">{{ i18n.t('kill_last_hit', { name: kill.killer_name }) }}</p></template>

    <div v-if="top.length" class="mb-4">
      <p class="os-section">{{ i18n.t('kill_top') }}</p>
      <ol class="os-rows mt-1">
        <li v-for="(person, i) in top" :key="person.id" class="flex items-center gap-3 py-2.5">
          <span class="os-num w-4 text-center text-muted">{{ i + 1 }}</span>
          <UserAvatar :src="person.avatar_url" :name="person.name" class="h-8 w-8 shrink-0 rounded-full" />
          <span class="min-w-0 flex-1 truncate font-medium text-foreground">{{ person.name }}</span>
          <span class="shrink-0 text-sm text-muted"><b class="os-num font-semibold text-foreground">{{ i18n.n(person.damage_dealt, 0) }}</b> {{ i18n.t('pvp_damage') }}</span>
        </li>
      </ol>
    </div>
    <button type="button" class="os-command os-command--secondary w-full" :disabled="generating" @click="share"><Share2 class="h-4 w-4" />{{ i18n.t(generating ? 'ch24_generating' : 'ch24_share') }}</button>
  </BattleScene>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Share2 } from 'lucide-vue-next';
import BattleScene from '@/components/battle/BattleScene.vue';
import UserAvatar from '@/components/ui/UserAvatar.vue';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { bossArt } from '@/utils/enemyArt';
import { timeAgo } from '@/utils/timeAgo';

// Ha caído un jefe de la comunidad: quién le dio el último golpe y quién hizo más daño.
const props = defineProps({ activity: { type: Object, required: true } });
const i18n = useI18nStore();
const notifications = useNotificationStore();
const generating = ref(false);
const kill = computed(() => props.activity.pvp_data);
const top = computed(() => kill.value.top3 || []);

const share = async () => {
  generating.value = true;
  try {
    const { useBossKillShare } = await import('@/composables/useBossKillShare.js');
    await useBossKillShare().share(kill.value, top.value);
  } catch (error) {
    console.error('[boss kill] share failed', error);
    notifications.notify(i18n.t('share_image_failed'), 'error');
  } finally {
    generating.value = false;
  }
};
</script>
