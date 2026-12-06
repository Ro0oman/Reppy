<template>
  <div class="relative mt-3">
    <div ref="track" class="track flex snap-x snap-mandatory overflow-x-auto rounded-md" @scroll.passive="onScroll">
      <figure v-for="(photo, i) in photos" :key="photo.id" class="relative h-48 w-full shrink-0 snap-center overflow-hidden bg-black sm:h-72">
        <img :src="`/api/photos/${photo.token}`" alt="" aria-hidden="true" loading="lazy" class="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-xl" />
        <img :src="`/api/photos/${photo.token}`" :alt="i18n.t('photo_alt', { n: i + 1 })" loading="lazy" class="relative h-full w-full object-contain" />
      </figure>
    </div>
    <template v-if="photos.length > 1">
      <button v-if="index > 0" type="button" class="arrow left-2" :aria-label="i18n.t('photo_prev')" @click="go(index - 1)"><ChevronLeft class="h-5 w-5" /></button>
      <button v-if="index < photos.length - 1" type="button" class="arrow right-2" :aria-label="i18n.t('photo_next')" @click="go(index + 1)"><ChevronRight class="h-5 w-5" /></button>
      <div class="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5" aria-hidden="true">
        <span v-for="(photo, i) in photos" :key="photo.id" class="h-2 w-2 rounded-full" :class="i === index ? 'bg-primary-500' : 'bg-white/50'"></span>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

defineProps({ photos: { type: Array, required: true } });
const i18n = useI18nStore();
const track = ref(null);
const index = ref(0);
const onScroll = () => { index.value = Math.round(track.value.scrollLeft / Math.max(1, track.value.clientWidth)); };
const go = (i) => track.value.scrollTo({ left: i * track.value.clientWidth, behavior: 'smooth' });
</script>

<style scoped>
.track { scrollbar-width: none; }
.track::-webkit-scrollbar { display: none; }
.arrow { position: absolute; top: 50%; display: grid; height: 36px; width: 36px; transform: translateY(-50%); place-items: center; border-radius: 9999px; background: rgba(0, 0, 0, 0.65); color: #fff; }
</style>
