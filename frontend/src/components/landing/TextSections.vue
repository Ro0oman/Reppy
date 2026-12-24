<template>
  <section v-if="sections?.length" class="mt-16 space-y-10">
    <div v-for="s in sections" :key="s.title" class="space-y-3">
      <h2 class="text-2xl font-bold tracking-tight">{{ s.title }}</h2>
      <p v-for="p in [].concat(s.body || [])" :key="p" class="text-base leading-relaxed text-muted">{{ p }}</p>
      <ul v-if="s.list" class="list-disc space-y-2 pl-5 text-base leading-relaxed text-muted marker:text-primary-500">
        <li v-for="item in s.list" :key="item">{{ item }}</li>
      </ul>
    </div>
  </section>
</template>

<script setup>
defineProps({ sections: { type: Array, default: () => [] } });
</script>
