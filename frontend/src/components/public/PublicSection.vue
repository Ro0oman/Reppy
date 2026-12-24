<template>
  <section :class="tinted ? 'border-y border-border bg-surface/40' : ''" class="w-full">
    <div class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-5 py-16 md:px-8 md:py-24" :class="stacked ? '' : 'lg:grid-cols-[0.8fr_1.2fr] lg:gap-16'">
      <header class="space-y-3">
        <h2 class="max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.02em] md:text-[40px]">{{ title }}</h2>
        <p v-if="text" class="max-w-xl text-lg leading-[1.6] text-muted">{{ text }}</p>
      </header>
      <div class="min-w-0"><slot /></div>
    </div>
  </section>
</template>

<script setup>
// Una sección de una página pública: el título a la izquierda y el contenido a la derecha, o
// (`stacked`) el contenido debajo y a todo lo ancho.
defineProps({
  title: { type: String, required: true },
  text: { type: String, default: '' },
  tinted: { type: Boolean, default: false },
  stacked: { type: Boolean, default: false },
});
</script>
