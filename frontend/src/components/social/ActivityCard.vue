<template>
  <article :id="`activity-${activity.user_id}-${activity.date}`" class="social-card" :class="{ 'has-custom-bg': activity.post_background_css, 'social-card--linked': highlighted }">
    <div v-if="activity.post_background_css" class="pointer-events-none absolute inset-0 opacity-50"><PostBackgroundPreview :css-class="activity.post_background_css" class="!rounded-none !border-0 !bg-transparent" /></div>

    <div class="relative flex flex-col p-4 sm:p-6">
      <!-- Quién y cuándo -->
      <div class="flex items-center justify-between gap-3">
        <button type="button" class="flex min-w-0 items-center gap-4 text-left" @click="emit('viewProfile', activity.user_id)">
          <AvatarFrame :src="activity.avatar_url" :border-css="activity.border_css" :avatar-css="activity.avatar_css" :size="68" :prestige="activity.prestige_level || 0" />
          <span class="flex min-w-0 flex-col">
            <span class="flex items-center gap-1.5">
              <span class="truncate text-xl font-bold leading-tight text-foreground sm:text-2xl">{{ activity.user_name }}</span>
              <Crown v-if="Number(activity.global_rank) === 1" class="h-4 w-4 shrink-0 text-amber-500" :aria-label="i18n.t('feed_top_one')" />
              <span v-if="isDeveloper(activity.user_id)" class="os-chip">DEV</span>
              <PrestigeBadge v-if="activity.prestige_level > 0" :level="activity.prestige_level" />
            </span>
            <span v-if="activity.title_name" class="truncate text-sm font-semibold" style="color: var(--os-gold)">{{ activity.title_name }}</span>
            <span class="flex flex-wrap items-center gap-x-2 text-sm text-muted">
              {{ [whenLabel, i18n.t('lb_level_n', { n: activity.current_level })].filter(Boolean).join(' · ') }}
              <span v-if="streak > 1" class="inline-flex items-center gap-0.5 tabular-nums" :title="i18n.t('community_streak', { n: streak })"><Flame class="h-3.5 w-3.5 text-[var(--os-orange)]" aria-hidden="true" />{{ streak }}<span class="sr-only">{{ i18n.t('community_streak', { n: '' }) }}</span></span>
            </span>
          </span>
        </button>
        <button v-if="isMine" type="button" class="os-iconbtn shrink-0" :aria-label="i18n.t('workout_edit')" :title="i18n.t('workout_edit')" @click="editing = true"><Pencil class="h-5 w-5" /></button>
      </div>

      <div v-if="activity.title || activity.description" class="mt-4 space-y-1">
        <h3 v-if="activity.title" class="break-words text-lg font-semibold leading-snug text-foreground">{{ activity.title }}</h3>
        <p v-if="activity.description" class="break-words text-sm leading-relaxed text-muted">{{ activity.description }}</p>
      </div>

      <!-- Cifras de la sesión -->
      <dl class="mt-4 flex flex-wrap gap-x-6 gap-y-3 border-b sm:gap-x-8 border-[var(--os-line)] pb-4">
        <div v-for="stat in sessionStats" :key="stat.key">
          <dt class="text-xs text-muted">{{ stat.label }}</dt>
          <dd class="mt-0.5 flex items-center gap-1 text-base font-semibold tabular-nums" :class="stat.key === 'damage' ? 'text-primary-500' : 'text-foreground'"><Trophy v-if="stat.key === 'records'" class="h-4 w-4 text-amber-500" />{{ stat.value }}</dd>
        </div>
      </dl>

      <PhotoCarousel v-if="activity.photos?.length" :key="activity.photos.length" :photos="activity.photos" />

      <!-- Ejercicios -->
      <ul class="mt-2">
        <li v-for="exercise in visibleExercises" :key="exercise.exercise_type" class="flex items-center gap-3 py-2">
          <ExerciseSigil :exercise="exercise" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm text-foreground"><span class="font-semibold tabular-nums">{{ amountOf(exercise) }}</span> · {{ labelOf(exercise) }}</p>
            <p v-if="notesOf(exercise)" class="text-sm tabular-nums text-muted">{{ notesOf(exercise) }}</p>
          </div>
          <Trophy v-if="exercise.is_pr" class="h-4 w-4 shrink-0 text-amber-500" :aria-label="i18n.t('feed_record_badge')" />
        </li>
      </ul>
      <div class="flex items-center justify-between gap-3">
        <button v-if="exercises.length > 3 && !showDetails" type="button" class="min-h-[40px] text-sm text-muted transition-colors hover:text-foreground" @click="showAll = !showAll">
          {{ showAll ? i18n.t('feed_less_exercises') : i18n.t('feed_more_exercises', { count: exercises.length - 3 }) }}
        </button>
        <button type="button" class="ml-auto flex min-h-[40px] items-center gap-1 text-sm text-muted transition-colors hover:text-foreground" :aria-expanded="showDetails" @click="showDetails = !showDetails">
          {{ i18n.t('feed_details') }}<ChevronDown class="h-4 w-4 transition-transform" :class="{ 'rotate-180': showDetails }" />
        </button>
      </div>

      <!-- Músculos, puestos y equipo -->
      <div v-if="showDetails" class="mt-2 space-y-5 border-t border-[var(--os-line)] pt-4">
        <BodyMuscleMap v-if="Object.keys(muscles).length" :activation="muscles" />
        <ul class="space-y-2 text-sm text-foreground">
          <li v-for="fact in facts" :key="fact.text" class="flex items-start gap-2"><component :is="fact.icon" class="mt-0.5 h-4 w-4 shrink-0 text-muted" />{{ fact.text }}</li>
        </ul>
        <div v-if="gear.length">
          <p class="text-sm text-muted">{{ i18n.t('feed_gear') }}</p>
          <div class="mt-2 flex flex-wrap gap-2">
            <button v-for="item in gear" :key="item.id" type="button" class="os-tile border" :style="{ borderColor: rarityColor(item.rarity) }" :aria-label="item.name" :title="item.name" @click="shownItem = item"><ItemVisual :item="item" small /></button>
          </div>
        </div>
      </div>

      <!-- Acciones -->
      <div class="mt-2 flex items-center gap-1 border-t border-[var(--os-line)] pt-2">
        <button type="button" class="action -ml-2.5" :class="{ 'action--on': activity.user_has_liked }" :aria-pressed="Boolean(activity.user_has_liked)" :aria-label="i18n.t('feed_like')" @click="like">
          <BicepsFlexed class="h-5 w-5" :class="{ 'fill-current': activity.user_has_liked }" /><span class="tabular-nums">{{ activity.like_count }}</span>
        </button>
        <button type="button" class="action" :aria-expanded="showComments" :aria-label="i18n.t('feed_comments')" @click="showComments = !showComments"><MessageSquare class="h-5 w-5" /><span class="tabular-nums">{{ activity.comment_count }}</span></button>
        <button type="button" class="action" :aria-label="i18n.t('ui_share')" @click="share"><Share2 class="h-5 w-5" /></button>
        <button v-if="isMine" type="button" class="action ml-auto -mr-2.5" @click="editing = true"><Camera class="h-5 w-5" />{{ i18n.t(activity.photos?.length ? 'photo_word' : 'photo_add') }}</button>
        <button v-else type="button" class="action ml-auto -mr-2.5" @click="challenge"><Swords class="h-5 w-5" />{{ i18n.t('ui_challenge') }}</button>
      </div>

      <!-- Comentarios: todos al abrirlos; si no, el último -->
      <ul v-if="showComments && comments.length" class="mt-2 max-h-60 space-y-3 overflow-y-auto">
        <li v-for="comment in comments" :key="comment.id" class="flex items-start gap-2">
          <AvatarFrame :src="comment.avatar_url" :size="24" class="mt-0.5 shrink-0" />
          <p class="min-w-0 flex-1 break-words text-sm text-foreground"><b class="font-semibold">{{ comment.user_name }}</b> {{ comment.content }}</p>
        </li>
      </ul>
      <p v-else-if="comments.length" class="mt-2 truncate text-sm text-muted"><b class="font-semibold text-foreground">{{ comments.at(-1).user_name }}</b> {{ comments.at(-1).content }}</p>

      <form v-if="auth.isAuthenticated" class="mt-2 flex items-center gap-2" @submit.prevent="comment">
        <AvatarFrame :src="auth.user?.avatar_url" :size="32" class="shrink-0" />
        <input v-model="draft" maxlength="1000" enterkeyhint="send" class="comment-field" :placeholder="i18n.t('ui_comment_placeholder')" :aria-label="i18n.t('ui_comment_placeholder')" />
        <button v-if="draft.trim()" type="submit" class="os-command os-command--sm os-command--quiet shrink-0" :disabled="sending">{{ i18n.t('feed_publish') }}</button>
      </form>
    </div>

    <EditWorkoutModal v-if="editing" :activity="activity" :label-for="labelOf" @close="editing = false" />
    <ItemSheet :item="shownItem" @close="shownItem = null" />
  </article>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';
import { BicepsFlexed, Camera, ChevronDown, Crown, Flame, Medal, MessageSquare, Pencil, Share2, Swords, Trophy, Zap } from 'lucide-vue-next';
import ItemSheet from '@/components/items/ItemSheet.vue';
import ItemVisual from '@/components/items/ItemVisual.vue';
import PostBackgroundPreview from '@/components/shop/PostBackgroundPreview.vue';
import PhotoCarousel from '@/components/social/PhotoCarousel.vue';
import BodyMuscleMap from '@/components/training/BodyMuscleMap.vue';
import EditWorkoutModal from '@/components/training/EditWorkoutModal.vue';
import ExerciseSigil from '@/components/training/ExerciseSigil.vue';
import AvatarFrame from '@/components/ui/AvatarFrame.vue';
import PrestigeBadge from '@/components/ui/PrestigeBadge.vue';
import { useAuthStore } from '@/stores/auth';
import { useI18nStore } from '@/stores/i18n';
import { useNotificationStore } from '@/stores/notification';
import { isDeveloper } from '@/utils/developers';
import { formatDuration, workoutSeconds } from '@/utils/duration';
import { exerciseName } from '@/utils/exerciseName';
import { aggregateMuscleActivation } from '@/utils/muscleMap';
import { rarityColor } from '@/utils/rarity';

// El entreno de un día de una persona, en el feed o en su perfil.
const props = defineProps({
  activity: { type: Object, required: true },
  highlighted: { type: Boolean, default: false }, // es el que enlazaba un aviso
});
const emit = defineEmits(['toggleLike', 'viewProfile', 'challenge']);
const auth = useAuthStore();
const i18n = useI18nStore();
const notifications = useNotificationStore();
const router = useRouter();

const showAll = ref(false);
const showDetails = ref(false);
const editing = ref(false);
const shownItem = ref(null);
const isMine = computed(() => props.activity.user_id === auth.user?.id);
const streak = computed(() => Number(props.activity.real_streak) || 0);

const whenLabel = computed(() => {
  const date = new Date(props.activity.created_at || props.activity.date);
  if (Number.isNaN(date.getTime())) return '';
  const locale = i18n.locale === 'es' ? 'es-ES' : 'en-GB';
  const time = date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (days === 0) return i18n.t('feed_today_at', { time });
  if (days === 1) return i18n.t('feed_yesterday_at', { time });
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
});

// ── El entreno ───────────────────────────────────────────────
const exercises = computed(() => props.activity.exercises || []);
const visibleExercises = computed(() => (showAll.value || showDetails.value ? exercises.value : exercises.value.slice(0, 3)));
const labelOf = (exercise) => exerciseName(i18n.t, exercise.title_key, exercise.exercise_type);
const amountOf = (exercise) => (exercise.unit === 'seconds' ? formatDuration(exercise.count) : i18n.tn('people_reps', exercise.count));
const notesOf = (exercise) => [
  Number(exercise.added_weight) > 0 && i18n.t('feed_ballast', { kg: i18n.n(exercise.added_weight) }),
  exercise.active_multiplier > 1 && i18n.t('feed_potion', { n: i18n.n(exercise.active_multiplier) }),
  showDetails.value && Number(exercise.boss_damage) > 0 && i18n.t('feed_damage', { n: i18n.n(exercise.boss_damage, 0) }),
].filter(Boolean).join(' · ');

const sessionStats = computed(() => {
  const { total_reps_today: reps, total_damage_today: damage } = props.activity;
  const timed = (exercise) => exercise.unit === 'seconds';
  const volume = exercises.value.reduce((sum, exercise) => sum + (timed(exercise) ? 0 : Number(exercise.count || 0) * Number(exercise.added_weight || 0)), 0);
  const records = exercises.value.filter((exercise) => exercise.is_pr).length;
  // Si parte de la duración sale de estimar repeticiones, se redondea y se avisa con «≈».
  const seconds = workoutSeconds(exercises.value);
  const duration = exercises.value.every(timed) ? formatDuration(seconds) : `≈ ${formatDuration(seconds < 60 ? seconds : Math.round(seconds / 60) * 60)}`;
  return [
    exercises.value.length && { key: 'duration', label: i18n.t('feed_duration'), value: duration },
    Number(reps) > 0 && { key: 'reps', label: i18n.t('session_reps'), value: i18n.n(reps, 0) },
    volume > 0 && { key: 'volume', label: i18n.t('feed_volume'), value: `${i18n.n(volume, 0)} kg` },
    Number(damage) > 0 && { key: 'damage', label: i18n.t('ui_dmg'), value: i18n.n(damage, 0) },
    records > 0 && { key: 'records', label: i18n.t('feed_records'), value: records },
  ].filter(Boolean);
});

// ── Detalles ─────────────────────────────────────────────────
const muscles = computed(() => aggregateMuscleActivation(exercises.value));
const gear = computed(() => Object.values(props.activity.equipment || {}).filter((item) => item?.id));
const facts = computed(() => {
  const { has_crit: crit, global_rank: rank, exercise_ranks: ranks, next_rank_rival: rival } = props.activity;
  return [
    crit && { icon: Zap, text: i18n.t('feed_crit') },
    rank && { icon: Trophy, text: i18n.t('ui_rank_global', { rank: i18n.n(rank, 0) }) },
    ...(ranks || []).slice(0, 2).map((row) => ({ icon: Medal, text: i18n.t('ui_rank_exercise', { rank: i18n.n(row.rank, 0), exercise: labelOf(exercises.value.find((exercise) => exercise.exercise_type === row.exercise_type) || row) }) })),
    rival && { icon: Swords, text: i18n.tn('feed_rival', rival.reps_diff, { name: rival.name }) },
  ].filter(Boolean);
});

// ── Acciones ─────────────────────────────────────────────────
/** Hace falta una cuenta: sin ella se va a entrar. */
const signedIn = () => {
  if (!auth.isAuthenticated) router.push({ name: 'login', params: { lang: i18n.locale } });
  return auth.isAuthenticated;
};
const like = () => {
  if (!signedIn()) return;
  navigator.vibrate?.(8);
  emit('toggleLike');
};
const challenge = () => { if (signedIn()) emit('challenge', props.activity); };

const share = async () => {
  const text = i18n.t('feed_share_text', { name: props.activity.user_name });
  const url = `${window.location.origin}/${i18n.locale}/social?user=${props.activity.user_id}&date=${props.activity.date}`;
  // Con el dibujo de los músculos trabajados, si se puede hacer.
  const file = await import('@/composables/useMuscleShare').then(({ buildMuscleShareImage }) => buildMuscleShareImage(props.activity, i18n.locale)).catch(() => null);
  try {
    // Al ir con una imagen muchas apps ignoran `url`: el enlace va también en el texto.
    if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: 'Reppy', text: `${text} ${url}`, url });
    if (navigator.share) return await navigator.share({ title: 'Reppy', text, url });
  } catch (error) {
    if (error?.name === 'AbortError') return; // ha cerrado el menú sin compartir
  }
  // Sin menú para compartir: se baja la imagen y se copia el enlace.
  if (file) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  const copied = await navigator.clipboard?.writeText(`${text} ${url}`).then(() => true, () => false);
  if (copied || file) notifications.notify(i18n.t(!file ? 'ui_link_copied' : copied ? 'feed_shared_image' : 'share_image_saved'), 'success');
};

// ── Comentarios ──────────────────────────────────────────────
const showComments = ref(false);
const comments = ref([]);
const draft = ref('');
const sending = ref(false);

const loadComments = async () => {
  if (!props.activity.summary_id) return;
  try {
    comments.value = (await axios.get(`/api/social-feed/comments/${props.activity.summary_id}`)).data; // del más antiguo al más nuevo
  } catch (error) {
    console.error('[feed] comments failed', error);
  }
};
watch(showComments, (open) => { if (open && !comments.value.length) loadComments(); });
onMounted(() => { if (Number(props.activity.comment_count) > 0) loadComments(); });

const comment = async () => {
  if (!draft.value.trim() || sending.value) return;
  sending.value = true;
  try {
    const { data } = await axios.post('/api/social-feed/comment', { targetUserId: props.activity.user_id, date: props.activity.date, content: draft.value });
    if (!comments.value.some(({ id }) => id === data.id)) comments.value.push(data);
    draft.value = '';
    props.activity.comment_count = (Number(props.activity.comment_count) || 0) + 1;
    notifications.notify(i18n.t(data.rewarded ? 'feed_comment_reward' : 'x_comment_saved'), 'success');
    if (data.rewarded) auth.fetchProfile(true).catch(() => {});
  } catch (error) {
    notifications.notify(error.response?.data?.message || i18n.t('feed_comment_failed'), 'error');
  } finally {
    sending.value = false;
  }
};
</script>

<style scoped>
.social-card { position: relative; overflow: hidden; border: 1px solid var(--os-line); border-radius: var(--os-radius-card); background: var(--os-panel); }
.social-card--linked { border-color: var(--os-blue); box-shadow: 0 0 0 1px var(--os-blue); }

.action { display: flex; min-height: 44px; align-items: center; gap: 6px; padding: 0 10px; border-radius: var(--os-radius); color: var(--os-muted); font: 500 0.875rem / 1.2 var(--os-font-body); transition: color var(--os-dur-fast) var(--os-ease); }
.action:hover { color: var(--os-text); }
.action--on { color: var(--os-blue); }

.comment-field { height: 40px; min-width: 0; flex: 1; padding: 0 12px; border: 1px solid var(--os-line); border-radius: var(--os-radius); background: var(--os-panel-raised); color: var(--os-text); font: 400 1rem / 1.4 var(--os-font-body); outline: none; }
.comment-field:focus { border-color: var(--os-blue); }
.comment-field::placeholder { color: var(--os-muted); }

/* Con un fondo de publicación la tarjeta es oscura en cualquier tema. Acotado a .social-card:
   App.vue también pone `has-custom-bg` en el contenedor raíz cuando el perfil tiene fondo. */
.social-card.has-custom-bg { background: rgba(0, 0, 0, 0.9); color: #fff; }
.social-card.has-custom-bg .text-foreground { color: #fff; }
.social-card.has-custom-bg .text-muted { color: rgba(255, 255, 255, 0.68); }
</style>
