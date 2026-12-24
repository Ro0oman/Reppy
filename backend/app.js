// La aplicación Express: seguridad, lectura del cuerpo, rutas y errores. Solo la monta; quien
// prepara la base de datos y se pone a escuchar es index.js.
import './env.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { query } from './db.js';
import { blogData } from './blogData.js';
import { seedBase } from './scripts/seed_base.js';
import { sendError } from './utils/input.js';
import achievementsRoutes from './achievements.js';
import adminRoutes from './admin.js';
import authRoutes from './auth.js';
import blogRoutes from './blog.js';
import bossRoutes from './boss.js';
import campaignRoutes from './campaign.js';
import challengeRoutes from './async_challenges.js';
import exercisesRoutes from './exercises.js';
import featuresRoutes from './features.js';
import hevyRoutes from './hevy.js';
import imagesRoutes from './images.js';
import leaderboardRoutes from './leaderboard.js';
import missionsRoutes from './missions.js';
import notificationRoutes from './notifications.js';
import photosRoutes from './photos.js';
import profileRoutes from './profile.js';
import pushRoutes from './push.js';
import pvpRoutes from './pvp.js';
import realtimeRoutes from './realtime.js';
import referralRoutes from './referral.js';
import repsRoutes from './reps.js';
import rouletteRoutes from './roulette.js';
import shopRoutes from './shop.js';
import skillTreeRoutes from './skilltree.js';
import socialFeedRoutes from './social_feed.js';
import socialRoutes from './social.js';
import streakRoutes from './streak.js';
import testRoutes, { testEndpointsEnabled } from './test.js';
import trainingRoutes from './training.js';
import usersRoutes from './users.js';
import weeklyChallengeRoutes from './weeklyChallenge.js';

const app = express();

// Behind Coolify/Traefik (single reverse-proxy hop). Lets express-rate-limit
// and any IP-based logic read the real client IP from X-Forwarded-For instead
// of treating every request as coming from the proxy.
app.set('trust proxy', 1);

// CORS allowlist: prod origin and localhost dev. In prod the SPA is same-origin
// with the API; the allowlist guards genuine cross-origin calls.
//
// NOTE: the previous `/\.vercel\.app$/` entry was a hole — anyone can deploy for
// free on a *.vercel.app subdomain and would then pass the allowlist with
// credentials. The app runs on Coolify now, so all Vercel origins are removed.
const allowedOrigins = new Set([
  'https://reppy.romandev.app',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5001',
  process.env.FRONTEND_URL,
]);

app.use(cors({
  origin(origin, callback) {
    // No Origin header => same-origin request, curl, mobile webview, server-to-server.
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    callback(Object.assign(new Error(`Origin not allowed by CORS: ${origin}`), { status: 403 }));
  },
  credentials: true,
}));
// Las respuestas JSON del feed y el perfil rondan los 100 KB sin comprimir.
app.use(compression());
// Aquí solo se sirven datos e imágenes, nunca páginas: la CSP de la web está en frontend/index.html.
app.use(helmet({
  contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
}));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'tiny' : 'dev', {
  skip: (req) => req.originalUrl.endsWith('/health'), // la plataforma pregunta cada pocos segundos
}));
// La API no se indexa: robots.txt solo evita el rastreo, no que salga en el buscador.
app.use((req, res, next) => { res.setHeader('X-Robots-Tag', 'noindex'); next(); });
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
// Sin cuerpo, Express 5 deja `req.body` sin definir y leer un campo daría un error interno.
app.use((req, res, next) => { req.body ??= {}; next(); });

const api = express.Router();

api.use('/achievements', achievementsRoutes);
api.use('/admin', adminRoutes);
api.use('/auth', authRoutes);
api.use('/blog-tracking', blogRoutes);
api.use('/boss', bossRoutes);
api.use('/campaign', campaignRoutes);
api.use('/challenges', challengeRoutes);
api.use('/exercises', exercisesRoutes);
api.use('/features', featuresRoutes);
api.use('/hevy', hevyRoutes);
api.use('/images', imagesRoutes);
api.use('/leaderboard', leaderboardRoutes);
api.use('/missions', missionsRoutes);
api.use('/notifications', notificationRoutes);
api.use('/photos', photosRoutes);
api.use('/profile', profileRoutes);
api.use('/push', pushRoutes);
api.use('/pvp', pvpRoutes);
api.use('/referral', referralRoutes);
api.use('/reps', repsRoutes);
api.use('/roulette', rouletteRoutes);
api.use('/shop', shopRoutes);
api.use('/skilltree', skillTreeRoutes);
api.use('/social', socialRoutes);
api.use('/social-feed', socialFeedRoutes);
api.use('/streak', streakRoutes);
api.use('/training', trainingRoutes);
api.use('/users', usersRoutes);
api.use('/weekly-challenge', weeklyChallengeRoutes);
// Test/E2E-only endpoints (coins/gems/items/stats cheats): absent in production
// unless explicitly enabled — see testEndpointsEnabled in test.js.
if (testEndpointsEnabled) api.use('/test', testRoutes);
api.use(realtimeRoutes); // `/pusher/auth` y `/test/ping`

/** Para la plataforma y los monitores: 200 solo si además responde la base de datos. */
api.get('/health', async (req, res) => {
  const db = await query('SELECT 1').then(() => true, () => false);
  res.status(db ? 200 : 503).json({ status: db ? 'healthy' : 'unhealthy', db, timestamp: new Date().toISOString() });
});

api.get('/', (req, res) => res.json({ message: 'Reppy API is running' }));

api.get('/blog', (req, res) => {
  const now = new Date();
  res.json(blogData.filter((post) => new Date(post.date) <= now));
});

// Direcciones antiguas (SEO). El sitemap bueno lo genera la web: frontend/scripts/generate-sitemap.js.
api.get('/sitemap', (req, res) => res.redirect(301, '/sitemap.xml'));
api.get('/blog/:slug', (req, res) => res.redirect(301, `/es/blog/${encodeURIComponent(req.params.slug)}`));
for (const page of ['contador-flexiones', 'contador-dominadas', 'app-calistenia']) {
  api.get(`/${page}`, (req, res) => res.redirect(301, `/es/${page}`));
}

const digest = (text) => createHash('sha256').update(text).digest();

/** Datos de partida (scripts/seed_base.js). Apagado si no se define DB_INIT_SECRET. */
api.get('/db/init', async (req, res) => {
  const expected = process.env.DB_INIT_SECRET;
  // Solo por cabecera: en la dirección (`?secret=…`) quedaría escrito en los registros de acceso.
  const provided = req.get('x-init-secret');
  if (!expected || !provided || !timingSafeEqual(digest(provided), digest(expected))) {
    return res.status(404).json({ message: 'No encontrado' });
  }
  try {
    await seedBase();
    res.json({ message: 'Datos de partida listos.' });
  } catch (error) {
    sendError(res, error, 'No se han podido cargar los datos de partida');
  }
});

// Con y sin prefijo: según el proxy, las peticiones llegan como /api/auth o ya recortadas a /auth.
app.use('/api', api);
app.use('/', api);

app.use((req, res) => res.status(404).json({ message: 'No encontrado' }));

const REQUEST_ERRORS = { 403: 'Origen no permitido', 413: 'El contenido enviado es demasiado grande' };

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  // CORS, el router y el lector del cuerpo marcan con `status` lo que es culpa de la petición.
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ message: REQUEST_ERRORS[error.status] ?? 'Petición no válida' });
  }
  sendError(res, error, 'Algo ha fallado. Inténtalo de nuevo.');
});

export default app;
