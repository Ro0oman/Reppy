<template>
  <div class="relative">
    <div ref="track" class="track flex h-36 snap-x gap-0.5 overflow-x-auto sm:h-52" @scroll.passive="measure">
      <button v-for="(photo, i) in photos" :key="photo.id" type="button"
        class="h-full shrink-0 snap-start overflow-hidden" :class="widthClass"
        :aria-label="i18n.t('photo_alt', { n: i + 1 })" @click="open = i">
        <img :src="`/api/photos/${photo.token}?thumb=1`" alt="" :loading="i < 5 ? 'eager' : 'lazy'" decoding="async" class="h-full w-full object-cover" />
      </button>
    </div>
    <button v-if="canBack" type="button" class="arrow left-2" :aria-label="i18n.t('photo_prev')" @click="scroll(-1)"><ChevronLeft class="h-5 w-5" /></button>
    <button v-if="canForward" type="button" class="arrow right-2" :aria-label="i18n.t('photo_next')" @click="scroll(1)"><ChevronRight class="h-5 w-5" /></button>

    <Teleport to="body">
      <div v-if="current" class="fixed inset-0 z-[1100] flex items-center justify-center bg-black/95 p-4" role="dialog" aria-modal="true" @click.self="open = null">
        <img :src="`/api/photos/${current.token}`" :alt="i18n.t('photo_alt', { n: open + 1 })" class="max-h-full max-w-full rounded-md object-contain" />
        <button ref="closeButton" type="button" class="arrow !top-6 right-4" :aria-label="i18n.t('inv_close')" @click="open = null"><X class="h-5 w-5" /></button>
        <button v-if="open > 0" type="button" class="arrow left-3" :aria-label="i18n.t('photo_prev')" @click="open--"><ChevronLeft class="h-5 w-5" /></button>
        <button v-if="open < photos.length - 1" type="button" class="arrow right-3" :aria-label="i18n.t('photo_next')" @click="open++"><ChevronRight class="h-5 w-5" /></button>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, X } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

const props = defineProps({ photos: { type: Array, required: true } });
const i18n = useI18nStore();
const track = ref(null);
const closeButton = ref(null);
const open = ref(null);
const canBack = ref(false);
const canForward = ref(false);
const current = computed(() => open.value === null ? null : props.photos[open.value]);

// Con pocas fotos se reparten el ancho; a partir de cinco hay carrusel.
const widthClass = computed(() => ['w-full', 'w-1/2', 'w-1/3', 'w-1/3 sm:w-1/4'][props.photos.length - 1] || 'w-1/3 sm:w-1/5');

const measure = () => {
  const el = track.value;
  if (!el) return;
  canBack.value = el.scrollLeft > 4;
  canForward.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
};
const scroll = (direction) => track.value.scrollBy({ left: direction * track.value.clientWidth, behavior: 'smooth' });

const onKey = (event) => {
  if (open.value === null) return;
  if (event.key === 'Escape') open.value = null;
  if (event.key === 'ArrowLeft' && open.value > 0) open.value--;
  if (event.key === 'ArrowRight' && open.value < props.photos.length - 1) open.value++;
};
watch(open, async (value, previous) => {
  if (previous === null && value !== null) { await nextTick(); closeButton.value?.focus(); }
});
watch(() => props.photos, () => { open.value = null; nextTick(measure); });
onMounted(() => { measure(); window.addEventListener('resize', measure); window.addEventListener('keydown', onKey); });
onUnmounted(() => { window.removeEventListener('resize', measure); window.removeEventListener('keydown', onKey); });
</script>

<style scoped>
.track { scrollbar-width: none; }
.track::-webkit-scrollbar { display: none; }
.arrow { position: absolute; top: 50%; display: grid; height: 40px; width: 40px; transform: translateY(-50%); place-items: center; border-radius: 9999px; background: rgba(0, 0, 0, 0.65); color: #fff; }
</style>
