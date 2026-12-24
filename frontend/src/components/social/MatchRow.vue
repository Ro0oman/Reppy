<template>
  <li class="px-4 py-3">
    <div class="flex items-center gap-3">
      <UserAvatar :src="person.avatar" :name="person.name" class="h-10 w-10 shrink-0 rounded-full" />
      <div class="min-w-0 flex-1">
        <p class="truncate font-medium text-foreground">{{ person.name }}</p>
        <p class="text-sm text-muted">{{ text }}</p>
      </div>
      <slot name="aside" />
    </div>
    <div v-if="$slots.default" class="mt-3 flex gap-2 [&>*]:flex-1"><slot /></div>
  </li>
</template>

<script setup>
import UserAvatar from '@/components/ui/UserAvatar.vue';

// Un duelo o un reto en una lista: con quién, lo que hay que saber y qué se puede hacer.
defineProps({
  person: { type: Object, required: true }, // { name, avatar }
  text: { type: String, default: '' },
});
</script>
