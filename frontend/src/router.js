import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useI18nStore } from './stores/i18n'
import { trackPageview } from './utils/analytics'
import { localizedPath } from './utils/localizedPath'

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
const PublicProfile = () => import('./components/pages/PublicProfile.vue')

// Páginas a las que se llega desde un buscador: dirección en español y en inglés, componente y
// nombre. Sus textos, títulos y descripciones están en data/landings.js.
const SEARCH_PAGES = [
  ['contador-dominadas', 'pull-up-counter', ExerciseLanding, 'seo-dominadas'],
  ['contador-flexiones', 'push-up-counter', ExerciseLanding, 'seo-flexiones'],
  ['contador-fondos', 'dips-counter', ExerciseLanding, 'seo-contador-fondos'],
  ['contador-muscle-ups', 'muscle-up-counter', ExerciseLanding, 'seo-contador-muscleups'],
  ['contador-dominadas-supinas', 'chin-up-counter', ExerciseLanding, 'seo-contador-chinups'],
  [undefined, 'free-rpg-pull-up-counter', ExerciseLanding, 'seo-free-rpg-pullup'],
  ['app-calistenia', 'calisthenics-app', Landing, 'seo-calistenia'],
  ['app-dominadas', 'pull-up-app', ExerciseLanding, 'seo-app-dominadas'],
  ['app-flexiones', 'push-up-app', ExerciseLanding, 'seo-app-flexiones'],
  ['app-fondos', 'dips-app', ExerciseLanding, 'seo-app-fondos'],
  ['reto-calistenia-30-dias', '30-day-calisthenics-challenge', ChallengeLanding, 'seo-reto-30'],
  ['reppy-vs-otras-apps-calistenia', 'reppy-vs-calisthenics-apps', ComparisonLanding, 'seo-vs'],
  ['alternativa-habitica-entrenar', 'habitica-alternative-for-workouts', ComparisonLanding, 'seo-vs-habitica'],
  ['apps-fitness-rpg-comparativa', 'rpg-fitness-apps-compared', ComparisonLanding, 'seo-vs-rpg-apps'],
];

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
        name: 'landing'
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
        meta: { requiresAuth: true, titleKey: 'nav_train' }
      },
      {
        path: 'campana',
        component: CampaignMapView,
        name: 'campaign-map',
        meta: { requiresAuth: true, titleKey: 'campaign_title' }
      },
      {
        path: 'campana/batalla',
        component: NodeBattleView,
        name: 'campaign-battle',
        meta: { requiresAuth: true, titleKey: 'campaign_title' }
      },
      {
        path: 'campana/bestiario',
        component: BestiaryView,
        name: 'campaign-bestiary',
        meta: { requiresAuth: true, titleKey: 'bestiary_title' }
      },
      {
        path: 'logros',
        component: AchievementsView,
        name: 'achievements',
        meta: { requiresAuth: true, titleKey: 'ach_title' }
      },
      { 
        path: 'social', 
        component: Social, 
        name: 'social'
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
        meta: { requiresAuth: true, titleKey: 'notif_dropdown_title' }
      },
      { 
        path: 'pvp/:id', 
        component: PvpBattleView, 
        name: 'pvp',
        meta: { requiresAuth: true, titleKey: 'pvp_page_title' }
      },
      { 
        path: 'missions', 
        component: Missions, 
        name: 'missions',
        meta: { requiresAuth: true, titleKey: 'nav_missions' }
      },
      ...SEARCH_PAGES.map(([es, en, component, name]) => ({
        path: es ?? en,
        alias: es ? en : [],
        component,
        name,
        props: component === Landing ? false : { id: en },
        meta: { slugs: { es, en } },
      })),
      { 
        path: 'blog', 
        component: BlogList, 
        name: 'blog-list'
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
        name: 'blog-post'
      },
      {
        path: 'atleta/:username',
        alias: 'athlete/:username',
        component: PublicProfile,
        name: 'public-profile',
        props: true,
        meta: { title: 'Atleta | Reppy', slugs: { es: 'atleta', en: 'athlete' } }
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
    
    // 0. Una dirección sin idioma (/social, la de un aviso…) es la misma página en el suyo.
    if (to.name === 'not-found') {
      const localized = { path: `/${i18n.locale || 'es'}${to.path}`, query: to.query, hash: to.hash };
      if (router.resolve(localized).name !== 'not-found') return next(localized);
    }

    // 1. Sync language from URL if present
    if (to.params.lang) {
      await i18n.setLocale(to.params.lang)
    }

    // 1b. El texto de un artículo se descarga antes de enseñarlo.
    const article = to.name === 'blog-post' ? await (await import('./blogPosts')).openArticle(to.params.slug, to.params.lang || 'es') : null;
    if (article?.redirect) return next({ path: article.redirect, replace: true });
    const pathIn = (lang) => article?.paths[lang] ?? localizedPath(to, lang);

    // 2. Sincronizar Etiquetas SEO Globales (Canonical, Hreflang)
    const baseUrl = 'https://reppy.romandev.app'
    const currentLang = to.params.lang || 'es'
    const currentPath = pathIn(currentLang) ?? to.path
    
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
          alt.setAttribute('href', `${baseUrl}${pathIn(l) ?? currentPath}`)
        }
      })
    }

    // x-default
    if (typeof document !== 'undefined') {
      let xDefault = document.querySelector('link[hreflang="x-default"]')
      if (xDefault) {
        xDefault.setAttribute('href', `${baseUrl}${pathIn('es') ?? currentPath}`)
      }
    }

    // 3. Configurar el título y descripción de la página
    const defaultDescriptions = {
      es: 'Registra tus dominadas y flexiones, sube de nivel tus atributos RPG, participa en bosses y recibe notificaciones en tiempo real.',
      en: 'Track pull-ups and push-ups, level up RPG stats, join boss fights, and get real-time notifications.'
    };

    // Las páginas públicas tienen los suyos en data/landings.js, los mismos que el HTML estático.
    const isPublic = !to.meta.titleKey && !to.meta.title;
    const seo = article?.seo ?? (isPublic ? (await import('./data/landings')).pageForPath(currentPath)?.[currentLang]?.seo : null);
    const title = seo?.title ?? (to.meta.titleKey ? `${i18n.t(to.meta.titleKey)} | Reppy` : (to.meta.title || 'Reppy'));
    const description = seo?.description ?? (defaultDescriptions[currentLang] || defaultDescriptions.es);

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
    const needsAuth = to.meta.requiresAuth || (to.name === 'profile' && !to.params.userId)

    if (needsAuth && !isAuthenticated) {
      // `next`: tras entrar se vuelve a la página que se pedía (un aviso, un duelo…).
      next({ name: 'login', params: { lang: currentLang }, query: { next: to.fullPath } })
    } else if (to.name === 'landing' && isAuthenticated) {
      // Con sesión, la raíz abre Entrenar (decisión de producto, oct 2026): lo primero es registrar.
      next({ name: 'dashboard', params: { lang: currentLang } })
    } else if (to.name === 'login' && isAuthenticated) {
      // Fresh login / signup → Dashboard, where logging + onboarding live (activation).
      next({ name: 'dashboard', params: { lang: currentLang } })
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


