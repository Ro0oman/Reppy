<template>
  <img v-if="src && !failed" :src="src" :alt="name" class="object-cover" decoding="async" @error="failed = true" />
  <div v-else role="img" :aria-label="name" class="bg-foreground/10 text-muted flex items-center justify-center font-black uppercase select-none">
    {{ initial }}
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';

// Foto de una persona, o su inicial si no tiene o no carga. El tamaño y el borde los pone
// quien lo usa con `class`.
const props = defineProps({
  src: { type: String, default: '' },
  name: { type: String, default: '' },
});

const failed = ref(false);
watch(() => props.src, () => { failed.value = false; });

// Por caracteres completos: con `name[0]` un nombre que empieza por emoji salía roto.
const initial = computed(() => [...(props.name || '').trim()][0] || '?');
</script>
