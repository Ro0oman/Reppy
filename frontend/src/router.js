import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useI18nStore } from './stores/i18n'
import { trackPageview } from './utils/analytics'

// Lazy load components to optimize the landing performance
const Landing = () => import('./components/pages/Landing.vue')
const Dashboard = () => import('./components/pages/Dashboard.vue')
const BattleView = () => import('./components/pages/BattleView.vue')
const CampaignMapView = () => import('./components/pages/CampaignMapView.vue')
const NodeBattleView = () => import('./components/pages/NodeBattleView.vue')
const BestiaryView = () => import('./components/pages/BestiaryView.vue')
const AchievementsView = () => import('./components/pages/AchievementsView.vue')
const RoutinesView = () => import('./components/pages/RoutinesView.vue')
const Social = () => import('./components/pages/Social.vue')
const Shop = () => import('./components/pages/Shop.vue')
const Inventory = () => import('./components/pages/Inventory.vue')
const Profile = () => import('./components/pages/Profile.vue')
const Login = () => import('./components/pages/Login.vue')
const AdminPanel = () => import('./components/pages/AdminPanel.vue')
const ExerciseLanding = () => import('./components/pages/ExerciseLanding.vue')
const Notifications = () => import('./components/pages/Notifications.vue')
const BlogList = () => import('./components/pages/BlogList.vue')
const Codex = () => import('./components/pages/Codex.vue')
const PvpBattleView = () => import('./components/pages/PvpBattleView.vue')
const Missions = () => import('./components/pages/Missions.vue')
const NotFound = () => import('./components/pages/NotFound.vue')
const ChallengeLanding = () => import('./components/pages/ChallengeLanding.vue')
const ComparisonLanding = () => import('./components/pages/ComparisonLanding.vue')
const RpgComparisonLanding = () => import('./components/pages/RpgComparisonLanding.vue')
const RpgPullupCounterLanding = () => import('./components/pages/RpgPullupCounterLanding.vue')
const PublicProfile = () => import('./components/pages/PublicProfile.vue')

export const routes = [
  // Redirección adaptativa de la raíz basada en detección de idioma
  {
    path: '/',
    redirect: () => {
      const i18n = useI18nStore();
      return `/${i18n.locale || 'es'}`;
    }
  },
  // Referral join link — /join?ref=CODE → login in signup mode preserving ref
  {
    path: '/join',
    redirect: (to) => {
      const i18n = useI18nStore();
      return { path: `/${i18n.locale || 'es'}/login`, query: { mode: 'signup', ref: to.query.ref } };
    }
  },
  {
    path: '/:lang(es|en)',
    children: [
      { 
        path: '', 
        component: Landing, 
        name: 'landing',
        meta: { 
          titleKey: 'landing_title',
          descriptionKey: 'landing_hero_subtitle'
        }
      },
      { 
        path: 'login', 
        component: Login, 
        name: 'login',
        meta: { title: 'Login | Reppy' }
      },
      {
        path: 'dashboard',
        component: Dashboard,
        name: 'dashboard',
        meta: { requiresAuth: true, titleKey: 'nav_dashboard' }
      },
      {
        path: 'rutinas',
        component: RoutinesView,
        name: 'routines',
        meta: { requiresAuth: true, titleKey: 'nav_routines' }
      },
      {
        path: 'batalla',
        component: BattleView,
        name: 'battle',
        meta: { requiresAuth: true, titleKey: 'nav_train', immersive: true }
      },
      {
        path: 'campana',
        component: CampaignMapView,
        name: 'campaign-map',
        meta: { requiresAuth: true, titleKey: 'campaign_title', immersive: true }
      },
      {
        path: 'campana/batalla',
        component: NodeBattleView,
        name: 'campaign-battle',
        meta: { requiresAuth: true, titleKey: 'campaign_title', immersive: true }
      },
      {
        path: 'campana/bestiario',
        component: BestiaryView,
        name: 'campaign-bestiary',
        meta: { requiresAuth: true, titleKey: 'bestiary_title', immersive: true }
      },
      {
        path: 'logros',
        component: AchievementsView,
        name: 'achievements',
        meta: { requiresAuth: true, titleKey: 'ach_title', immersive: true }
      },
      { 
        path: 'social', 
        component: Social, 
        name: 'social',
        meta: {
          titleKey: 'nav_social',
          description: 'Explore public Reppy routines, workout posts, athlete profiles, and community rankings.'
        }
      },
      { 
        path: 'shop', 
        component: Shop, 
        name: 'shop',
        meta: { requiresAuth: true, titleKey: 'nav_shop' }
      },
      { 
        path: 'codex', 
        component: Codex, 
        name: 'codex',
        meta: { requiresAuth: true, titleKey: 'nav_codex' }
      },
      { 
        path: 'inventory', 
        component: Inventory, 
        name: 'inventory',
        meta: { requiresAuth: true, titleKey: 'nav_inventory' }
      },
      { 
        path: 'profile/:userId?', 
        component: Profile, 
        name: 'profile', 
        props: true,
        meta: { titleKey: 'nav_profile' }
      },
      { 
        path: 'admin', 
        component: AdminPanel, 
        name: 'admin',
        meta: { requiresAuth: true, requiresAdmin: true, title: 'Admin Panel | Reppy' }
      },
      { 
        path: 'notifications', 
        component: Notifications, 
        name: 'notifications',
        meta: { requiresAuth: true, title: 'Notificaciones | Reppy' }
      },
      { 
        path: 'pvp/:id', 
        component: PvpBattleView, 
        name: 'pvp',
        meta: { requiresAuth: true, title: 'PvP Battle | Reppy' }
      },
      { 
        path: 'missions', 
        component: Missions, 
        name: 'missions',
        meta: { requiresAuth: true, titleKey: 'nav_missions' }
      },
      // SEO Routes
      { 
        path: 'contador-dominadas', 
        alias: 'pull-up-counter',
        component: ExerciseLanding, 
        name: 'seo-dominadas',
        props: { type: 'dominadas' },
        meta: { 
          titleKey: 'pullup_seo_title',
          descriptionKey: 'pullup_seo_desc'
        }
      },
      { 
        path: 'contador-flexiones', 
        alias: 'push-up-counter',
        component: ExerciseLanding, 
        name: 'seo-flexiones',
        props: { type: 'flexiones' },
        meta: { 
          titleKey: 'pushup_seo_title',
          descriptionKey: 'pushup_seo_desc'
        }
      },
      {
        path: 'app-calistenia',
        alias: 'calisthenics-app',
        component: Landing,
        name: 'seo-calistenia',
        meta: { titleKey: 'hero_eyebrow' }
      },
      {
        path: 'app-dominadas',
        alias: 'pull-up-app',
        component: ExerciseLanding,
        name: 'seo-app-dominadas',
        props: { type: 'dominadas', appFocus: true },
        meta: { titleKey: 'app_dominadas_seo_title', descriptionKey: 'app_dominadas_seo_desc' }
      },
      {
        path: 'app-flexiones',
        alias: 'push-up-app',
        component: ExerciseLanding,
        name: 'seo-app-flexiones',
        props: { type: 'flexiones', appFocus: true },
        meta: { titleKey: 'app_flexiones_seo_title', descriptionKey: 'app_flexiones_seo_desc' }
      },
      {
        path: 'app-fondos',
        alias: 'dips-app',
        component: ExerciseLanding,
        name: 'seo-app-fondos',
        props: { type: 'fondos', appFocus: true },
        meta: { titleKey: 'app_fondos_seo_title', descriptionKey: 'app_fondos_seo_desc' }
      },
      {
        path: 'contador-fondos',
        alias: 'dips-counter',
        component: ExerciseLanding,
        name: 'seo-contador-fondos',
        props: { type: 'fondos' },
        meta: { titleKey: 'contador_fondos_seo_title', descriptionKey: 'contador_fondos_seo_desc' }
      },
      {
        path: 'contador-muscle-ups',
        alias: 'muscle-up-counter',
        component: ExerciseLanding,
        name: 'seo-contador-muscleups',
        props: { type: 'muscleups' },
        meta: { titleKey: 'contador_muscleups_seo_title', descriptionKey: 'contador_muscleups_seo_desc' }
      },
      {
        path: 'contador-dominadas-supinas',
        alias: 'chin-up-counter',
        component: ExerciseLanding,
        name: 'seo-contador-chinups',
        props: { type: 'chinups' },
        meta: { titleKey: 'contador_chinups_seo_title', descriptionKey: 'contador_chinups_seo_desc' }
      },
      {
        path: 'reto-calistenia-30-dias',
        alias: '30-day-calisthenics-challenge',
        component: ChallengeLanding,
        name: 'seo-reto-30',
        meta: { titleKey: 'challenge_seo_title', descriptionKey: 'challenge_seo_desc' }
      },
      {
        path: 'reppy-vs-otras-apps-calistenia',
        alias: 'reppy-vs-calisthenics-apps',
        component: ComparisonLanding,
        name: 'seo-vs',
        meta: { titleKey: 'vs_seo_title', descriptionKey: 'vs_seo_desc' }
      },
      {
        path: 'alternativa-habitica-entrenar',
        alias: 'habitica-alternative-for-workouts',
        component: RpgComparisonLanding,
        name: 'seo-vs-habitica',
        props: { variant: 'habitica' },
        meta: { titleKey: 'vs_habitica_seo_title', descriptionKey: 'vs_habitica_seo_desc' }
      },
      {
        path: 'apps-fitness-rpg-comparativa',
        alias: 'rpg-fitness-apps-compared',
        component: RpgComparisonLanding,
        name: 'seo-vs-rpg-apps',
        props: { variant: 'rpgApps' },
        meta: { titleKey: 'vs_rpg_seo_title', descriptionKey: 'vs_rpg_seo_desc' }
      },
      {
        path: 'free-rpg-pull-up-counter',
        component: RpgPullupCounterLanding,
        name: 'seo-free-rpg-pullup',
        meta: {
          title: 'Free RPG Pull-up Counter | Reppy',
          description: 'Reppy is a free RPG pull-up counter and gamified calisthenics app. Track pull-ups, earn XP, level up attributes, keep streaks, and join boss fights.'
        }
      },
      { 
        path: 'blog', 
        component: BlogList, 
        name: 'blog-list',
        meta: { 
          titleKey: 'blog_list_title',
          descriptionKey: 'blog_list_subtitle'
        }
      },
      {
        // Post consolidado en la guía pilar (nginx devuelve el 301 real para crawlers)
        path: 'blog/rutina-pike-pushups',
        redirect: to => `/${to.params.lang || 'es'}/blog/pike-push-ups-guia-definitiva`
      },
      {
        // URL huérfana indexada por Google (/en/blog/Manual) → guía real
        path: 'blog/Manual',
        redirect: to => `/${to.params.lang || 'es'}/blog/manual-inicio-calistenia`
      },
      {
        path: 'blog/:slug',
        component: () => import('./components/pages/BlogView.vue'),
        name: 'blog-post',
        meta: { title: 'Blog | Reppy' }
      },
      {
        path: 'atleta/:username',
        alias: 'athlete/:username',
        component: PublicProfile,
        name: 'public-profile',
        props: true,
        meta: { title: 'Atleta | Reppy' }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    component: NotFound,
    name: 'not-found',
    meta: { titleKey: 'not_found_title' }
  }
];

// Route Guards
export function setupRouterGuards(router) {
  router.beforeEach(async (to, from, next) => {
    const authStore = useAuthStore()
    const i18n = useI18nStore()
    
    // 0. Redirect paths without locale prefix (e.g., /social -> /es/social)
    // This allows using generic paths in redirects or code while maintaining localization
    if (!to.params.lang && to.path !== '/') {
      const currentLang = i18n.locale || 'es';
      const knownPaths = [
        'dashboard', 'social', 'shop', 'codex', 'inventory', 
        'profile', 'admin', 'notifications', 'blog', 'login', 'missions',
        'contador-dominadas', 'contador-flexiones', 'app-calistenia',
        'app-dominadas', 'app-flexiones', 'app-fondos', 'contador-fondos',
        'contador-muscle-ups', 'contador-dominadas-supinas',
        'reto-calistenia-30-dias', 'reppy-vs-otras-apps-calistenia',
        'alternativa-habitica-entrenar', 'apps-fitness-rpg-comparativa',
        'free-rpg-pull-up-counter'
      ];
      
      const firstPart = to.path.split('/')[1];
      if (knownPaths.includes(firstPart)) {
        return next({ 
          path: `/${currentLang}${to.path}`, 
          query: to.query, 
          hash: to.hash 
        });
      }
    }

    // 1. Sync language from URL if present
    if (to.params.lang) {
      await i18n.setLocale(to.params.lang)
    }

    // 2. Sincronizar Etiquetas SEO Globales (Canonical, Hreflang)
    const baseUrl = 'https://reppy.romandev.app'
    const currentPath = to.path
    const currentLang = to.params.lang || 'es'
    
    // Canonical
    if (typeof document !== 'undefined') {
      let canonical = document.querySelector('link[rel="canonical"]')
      if (canonical) {
        canonical.setAttribute('href', `${baseUrl}${currentPath}`)
      }
    }

    // Hreflang alternates
    if (typeof document !== 'undefined') {
      const langs = ['es', 'en']
      langs.forEach(l => {
        let alt = document.querySelector(`link[hreflang="${l}"]`)
        if (alt) {
          const altPath = currentPath.replace(/^\/(es|en)/, `/${l}`)
          alt.setAttribute('href', `${baseUrl}${altPath}`)
        }
      })
    }

    // x-default
    if (typeof document !== 'undefined') {
      let xDefault = document.querySelector('link[hreflang="x-default"]')
      if (xDefault) {
        const esPath = currentPath.replace(/^\/(es|en)/, '/es')
        xDefault.setAttribute('href', `${baseUrl}${esPath}`)
      }
    }

    // 3. Configurar el título y descripción de la página
    const defaultDescriptions = {
      es: 'Registra tus dominadas y flexiones, sube de nivel tus atributos RPG, participa en bosses y recibe notificaciones en tiempo real.',
      en: 'Track pull-ups and push-ups, level up RPG stats, join boss fights, and get real-time notifications.'
    };

    const title = to.meta.titleKey ? `${i18n.t(to.meta.titleKey)} | Reppy` : (to.meta.title || 'Reppy');
    const description = to.meta.descriptionKey
      ? i18n.t(to.meta.descriptionKey)
      : (to.meta.description || defaultDescriptions[currentLang] || defaultDescriptions.es);
    
    // Meta tags dinámicos para descripción y redes sociales
    const metas = {
      'description': description,
      'og:title': title,
      'og:description': description,
      'og:url': `${baseUrl}${currentPath}`,
      'twitter:title': title,
      'twitter:description': description,
      'og:locale': currentLang === 'en' ? 'en_US' : 'es_ES'
    };

    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', currentLang);
      document.title = title;
      Object.entries(metas).forEach(([name, content]) => {
        let el = document.querySelector(`meta[name="${name}"]`) || document.querySelector(`meta[property="${name}"]`);
        if (el) el.setAttribute('content', content);
      });

      // Soft-404 fix (auditoría 2026-07, SEO): la ruta catch-all (`not-found`)
      // se sirve con HTTP 200 vía el fallback SPA, así que sin esto Google podría
      // indexar URLs inventadas. Marcamos la not-found como `noindex` y
      // restauramos el `index` por defecto en cualquier otra ruta. (El 404 real
      // por status HTTP sigue necesitando la config de Traefik/Coolify.)
      const robotsEl = document.querySelector('meta[name="robots"]');
      if (robotsEl) {
        robotsEl.setAttribute('content', to.name === 'not-found'
          ? 'noindex, follow'
          : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
      }
    }

    const isAuthenticated = authStore.isAuthenticated

    if (to.name === 'profile' && !to.params.userId && !isAuthenticated) {
      next({ name: 'login', params: { lang: currentLang } })
    } else if (to.meta.requiresAuth && !isAuthenticated) {
      next({ name: 'login', params: { lang: currentLang } })
    } else if (to.name === 'landing' && isAuthenticated) {
      // Con sesión, la raíz abre Entrenar (decisión de producto, oct 2026): lo primero es registrar.
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else if (to.name === 'login' && isAuthenticated) {
      // Fresh login / signup → Dashboard, where logging + onboarding live (activation).
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else if (to.name === 'dashboard' && !isAuthenticated) {
      next()
    } else if (to.meta.requiresAdmin && (!authStore.user || !authStore.user.is_admin)) {
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else {
      next()
    }
  })

  // GA4: una vista por navegación (incluida la primera). El tag de index.html va con
  // `send_page_view: false`, así que sin esto la SPA solo mediría la carga inicial.
  router.afterEach((to) => {
    trackPageview(to.fullPath);
  });

  // Handle dynamic import failures (chunk loading errors)
  router.onError((error) => {
    const errorMessages = [
      'Failed to fetch dynamically imported module',
      'Importing a module script failed',
      'error loading dynamically imported module'
    ];
    
    if (errorMessages.some(msg => error.message?.includes(msg))) {
      // Check if we already tried to reload recently to avoid infinite loops
      const lastReload = sessionStorage.getItem('last-chunk-error-reload');
      const now = Date.now();
      
      // If we reloaded less than 10 seconds ago, don't reload again to avoid infinite loops
      if (lastReload && (now - parseInt(lastReload)) < 10000) {
        console.error('Dynamic import failed repeatedly. Please check your connection.');
        return;
      }
      
      sessionStorage.setItem('last-chunk-error-reload', now.toString());
      
      // Show a small notification before reloading if possible, or just reload
      // Given we are in the router guard, we might not have easy access to the store here
      // but a simple reload is the most robust fix for this specific issue.
      window.location.reload();
    }
  });
}


