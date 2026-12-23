<template>
  <span class="relative grid h-full w-full place-items-center overflow-hidden" aria-hidden="true">
    <!-- Título: como se verá en el perfil y en las publicaciones -->
    <span v-if="item.type === 'title'" class="px-3 text-center">
      <span class="block truncate font-semibold text-foreground" :class="large ? 'text-lg' : 'text-sm'">{{ auth.user?.name || auth.user?.username }}</span>
      <span class="line-clamp-2 font-semibold" :class="large ? 'text-base' : 'text-xs'" style="color: var(--os-gold)">{{ item.name }}</span>
    </span>
    <AvatarFrame v-else-if="item.type === 'border'" :src="auth.user?.avatar_url" :border-css="item.css_value" :size="large ? 132 : 72" />
    <AvatarFrame v-else-if="item.type === 'avatar'" :src="auth.user?.avatar_url" :border-css="auth.user?.border_css || ''" :avatar-css="item.css_value" :size="large ? 132 : 72" />
    <BackgroundEffect v-else-if="item.type === 'background'" :background-css="item.css_value" is-preview class="!absolute !inset-0 !h-full !w-full" />
    <span v-else-if="item.type === 'post_background'" class="absolute inset-0"><PostBackgroundPreview :css-class="item.css_value" /></span>
    <ItemIcon v-else :name="item.svg_key || ''" :type="item.type" :class-name="large ? 'h-24 w-24' : 'h-14 w-14'" />
  </span>
</template>

<script setup>
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import ItemIcon from '@/components/ui/ItemIcon.vue';
import PostBackgroundPreview from '@/components/shop/PostBackgroundPreview.vue';
import BackgroundEffect from '@/components/system/BackgroundEffect.vue';
import { useAuthStore } from '@/stores/auth';

// Vista previa de cualquier objeto; ocupa todo el hueco que se le dé.
defineProps({
  item: { type: Object, required: true },
  large: { type: Boolean, default: false },
});
const auth = useAuthStore();
</script>
