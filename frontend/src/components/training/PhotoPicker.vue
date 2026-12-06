<template>
  <div>
    <ul v-if="photos.length" class="mb-2 grid grid-cols-4 gap-2">
      <li v-for="photo in photos" :key="photo.id" class="relative aspect-square">
        <img :src="`/api/photos/${photo.token}?thumb=1`" alt="" class="h-full w-full rounded-md object-cover" />
        <button type="button" class="remove" :disabled="busy" :aria-label="i18n.t('photo_delete')" :title="i18n.t('photo_delete')" @click="remove(photo)">
          <X class="h-4 w-4" />
        </button>
      </li>
    </ul>
    <div v-if="photos.length < MAX" class="grid grid-cols-2 gap-2">
      <button type="button" class="pick" :disabled="busy" @click="takePhoto">
        <Camera class="h-4 w-4" /> {{ i18n.t('photo_camera') }}
      </button>
      <button type="button" class="pick" :disabled="busy" @click="fileInput.click()">
        <ImagePlus class="h-4 w-4" /> {{ i18n.t('photo_file') }}
      </button>
    </div>
    <p class="mt-1 text-xs text-muted" aria-live="polite">{{ busy ? i18n.t('photo_uploading') : i18n.t('photo_limit', { n: MAX }) }}</p>

    <input ref="fileInput" type="file" accept="image/*" multiple hidden @change="pick" />
    <!-- En móvil, `capture` abre la cámara del sistema. -->
    <input ref="cameraInput" type="file" accept="image/*" capture="environment" hidden @change="pick" />

    <!-- En ordenador `capture` se ignora: se usa la webcam. -->
    <Teleport to="body">
      <div v-if="stream" class="fixed inset-0 z-[2100] flex flex-col items-center justify-center gap-4 bg-black p-4" role="dialog" aria-modal="true" :aria-label="i18n.t('photo_camera')">
        <video ref="video" autoplay playsinline muted class="max-h-[75vh] w-full max-w-2xl rounded-md"></video>
        <div class="flex gap-3">
          <button type="button" class="os-command os-command--secondary" @click="closeCamera">{{ i18n.t('inv_close') }}</button>
          <button type="button" class="os-command" @click="capture"><Camera class="h-4 w-4" /> {{ i18n.t('photo_shoot') }}</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import axios from 'axios';
import { Camera, ImagePlus, X } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';

const props = defineProps({ date: { type: String, required: true } });
const emit = defineEmits(['change']);

const MAX = 4;
const i18n = useI18nStore();
const notifications = useNotificationStore();
const photos = ref([]);
const busy = ref(false);
const fileInput = ref(null);
const cameraInput = ref(null);
const video = ref(null);
const stream = ref(null);
let alive = true;

const publish = () => {
  emit('change', [...photos.value]);
  window.dispatchEvent(new Event('reppy:photos-changed'));
};

const upload = async (source) => {
  // Se reduce antes de subir: menos datos móviles y el servidor trabaja menos.
  const scale = Math.min(1, 1080 / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  const res = await axios.post('/api/photos', { date: props.date, image: canvas.toDataURL('image/jpeg', 0.82) });
  photos.value.push(res.data);
  publish();
};

const withBusy = async (task) => {
  busy.value = true;
  try {
    await task();
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('photo_error'), 'error');
  } finally {
    busy.value = false;
  }
};

const pick = (event) => {
  const files = [...event.target.files].slice(0, MAX - photos.value.length);
  event.target.value = '';
  if (!files.length) return;
  withBusy(async () => {
    for (const file of files) await upload(await createImageBitmap(file, { imageOrientation: 'from-image' }));
  });
};

const closeCamera = () => {
  stream.value?.getTracks().forEach(track => track.stop());
  stream.value = null;
};

const takePhoto = async () => {
  if (window.matchMedia('(pointer: coarse)').matches || !navigator.mediaDevices?.getUserMedia) {
    cameraInput.value.click();
    return;
  }
  try {
    const media = await navigator.mediaDevices.getUserMedia({ video: true });
    if (!alive) { media.getTracks().forEach(track => track.stop()); return; }
    stream.value = media;
    await nextTick();
    video.value.srcObject = media;
  } catch (error) {
    notifications.notify(i18n.t('photo_no_camera'), 'error');
  }
};

const capture = () => {
  const el = video.value;
  if (!el?.videoWidth) return;
  const frame = document.createElement('canvas');
  frame.width = el.videoWidth;
  frame.height = el.videoHeight;
  frame.getContext('2d').drawImage(el, 0, 0);
  closeCamera();
  withBusy(() => upload(frame));
};

const remove = (photo) => withBusy(async () => {
  await axios.delete(`/api/photos/${photo.id}`);
  photos.value = photos.value.filter(p => p.id !== photo.id);
  publish();
});

onMounted(() => withBusy(async () => {
  const res = await axios.get('/api/photos', { params: { date: props.date } });
  photos.value = Array.isArray(res.data) ? res.data : [];
}));
onUnmounted(() => { alive = false; closeCamera(); });
</script>

<style scoped>
.pick { display: flex; min-height: 44px; align-items: center; justify-content: center; gap: 0.5rem; border-radius: var(--os-radius); border: 1px dashed var(--os-line-strong); font-size: 0.875rem; font-weight: 600; color: hsl(var(--foreground)); }
.pick:disabled { opacity: 0.5; }
.remove { position: absolute; right: 4px; top: 4px; display: grid; height: 28px; width: 28px; place-items: center; border-radius: 9999px; background: rgba(0, 0, 0, 0.7); color: #fff; }
</style>
