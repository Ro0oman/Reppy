<template>
  <Teleport to="body">
    <Transition name="os-sheet" appear @after-enter="emit('opened')">
      <div v-if="open" class="os-sheet-layer" :style="{ zIndex }" @click.self="close">
        <section ref="panel" :role="role" aria-modal="true" :aria-labelledby="title ? titleId : undefined" :aria-label="title ? undefined : label"
          tabindex="-1" class="os-sheet" :class="`os-sheet--${size}`" v-bind="$attrs">
          <header v-if="title || closeButton" class="os-sheet__head">
            <div class="min-w-0 flex-1 pt-1">
              <h2 v-if="title" :id="titleId" class="os-sheet__title">{{ title }}</h2>
              <p v-if="subtitle" class="mt-0.5 text-sm text-muted">{{ subtitle }}</p>
            </div>
            <slot name="actions" />
            <button v-if="closeButton" type="button" class="os-iconbtn" :aria-label="i18n.t('x_close')" @click="close"><X class="h-5 w-5" /></button>
          </header>
          <div class="os-sheet__body"><slot /></div>
          <footer v-if="$slots.footer" class="os-sheet__foot"><slot name="footer" /></footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
// Las hojas abiertas, en orden (de cada una, su manejador de teclado). El teclado es de la de
// arriba esté donde esté el foco: el botón que lo tenía puede haber desaparecido. Y la página
// vuelve a desplazarse al cerrar la última.
const openSheets = [];
let sheetCount = 0;
const onKeydown = (event) => { if (!event.defaultPrevented && !event.isComposing) openSheets.at(-1)?.(event); };
</script>

<script setup>
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import { useI18nStore } from '@/stores/i18n';

// Ventana común: sale desde abajo en el móvil y centrada en pantallas grandes.
// Bloquea el fondo, se cierra con Escape o tocando fuera y devuelve el foco a donde estaba.
defineOptions({ inheritAttrs: false });
const props = defineProps({
  open: { type: Boolean, default: true },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  label: { type: String, default: undefined },
  size: { type: String, default: 'md' }, // sm | md | lg | xl | full
  role: { type: String, default: 'dialog' },
  // Mientras se guarda o gira la ruleta no se puede cerrar.
  dismissible: { type: Boolean, default: true },
  closeButton: { type: Boolean, default: true },
  zIndex: { type: Number, default: 100 },
});
const emit = defineEmits(['close', 'opened']);

const i18n = useI18nStore();
const panel = ref(null);
const titleId = `os-sheet-${++sheetCount}`;
let returnFocusTo = null;
let locked = false;

const close = () => { if (props.dismissible) emit('close'); };

const lock = async () => {
  returnFocusTo = document.activeElement;
  locked = true;
  if (openSheets.push(onKey) === 1) {
    window.addEventListener('keydown', onKeydown);
    document.body.style.overflow = 'hidden';
  }
  await nextTick();
  // Un campo con autofocus dentro de la hoja tiene prioridad.
  if (!panel.value?.contains(document.activeElement)) panel.value?.focus({ preventScroll: true });
};

const unlock = () => {
  if (!locked) return;
  locked = false;
  openSheets.splice(openSheets.indexOf(onKey), 1);
  if (!openSheets.length) {
    window.removeEventListener('keydown', onKeydown);
    document.body.style.overflow = '';
  }
  returnFocusTo?.focus?.({ preventScroll: true });
  returnFocusTo = null;
};

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const trapFocus = (event) => {
  const items = [...(panel.value?.querySelectorAll(FOCUSABLE) || [])].filter((el) => el.offsetParent !== null);
  const [first, last] = [items[0], items.at(-1)];
  const focused = document.activeElement;
  const leaving = event.shiftKey ? focused === first || focused === panel.value : focused === last;
  if (items.length && !leaving && panel.value.contains(focused)) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
};
const onKey = (event) => {
  if (event.key === 'Escape') close();
  else if (event.key === 'Tab') trapFocus(event);
};

watch(() => props.open, (isOpen) => {
  if (import.meta.env.SSR) return;
  if (isOpen) lock(); else unlock();
}, { immediate: true });
onBeforeUnmount(unlock);
</script>
