<template>
  <OsSheet :title="i18n.t(auth.isAuthenticated ? 'people_title' : 'people_find')" @close="emit('close')">
    <PeopleSearch v-slot="{ person, friend }" @pick="view">
      <button v-if="friend" type="button" class="os-iconbtn shrink-0" :aria-label="i18n.t('friend_remove_title', { name: person.name })" @click="remove(person)"><UserMinus class="h-5 w-5" /></button>
      <button v-else-if="auth.isAuthenticated" type="button" class="os-command os-command--sm os-command--secondary shrink-0" @click="add(person)"><UserPlus class="h-4 w-4" />{{ i18n.t('friend_add') }}</button>
    </PeopleSearch>
  </OsSheet>
</template>

<script setup>
import { UserMinus, UserPlus } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import OsSheet from '@/components/os/OsSheet.vue';
import PeopleSearch from './PeopleSearch.vue';
import { useFriends } from '@/composables/useFriends';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';

// Tus amigos, y buscar a alguien más.
const emit = defineEmits(['close']);
const auth = useAuthStore();
const i18n = useI18nStore();
const router = useRouter();
const { add, remove } = useFriends();

const view = (person) => {
  emit('close');
  router.push({ name: 'profile', params: { lang: i18n.locale, userId: person.id } });
};
</script>
