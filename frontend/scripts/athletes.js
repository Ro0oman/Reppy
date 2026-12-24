// Perfiles públicos que se prerenderizan y van al sitemap. Lo usan
// generate-sitemap.js, vite.config.js (SSG) y fix-ssg-seo.js, que corren uno
// detrás de otro en el mismo build: el primero pide los datos a la API y los
// deja en caché, así los tres trabajan con la MISMA lista. Antes cada uno la
// pedía por su cuenta (y vite, a localhost): el sitemap anunciaba perfiles cuyo
// HTML no existía y Google recibía la portada en su lugar.
//
// SSG_ATHLETES=0 los desactiva (CI).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BASE_URL } from '../src/data/seoMeta.js';

const CACHE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../node_modules/.cache/reppy-athletes.json');
const MAX_AGE_MS = 60 * 60 * 1000;
const API = process.env.VITE_API_URL || BASE_URL;

const isTestAthlete = (username) =>
  /^guided-test-\d+$/.test(username) || ['roman-test', 'test-user', 'tester', 'test'].includes(username);

const get = async (url) => {
  const res = await fetch(`${API}${url}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
};

export const loadAthletes = async () => {
  if (process.env.SSG_ATHLETES === '0') return [];
  try {
    const { savedAt, api, athletes } = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (api === API && Date.now() - savedAt < MAX_AGE_MS) return athletes;
  } catch { /* sin caché */ }

  try {
    const [top, ranking] = await Promise.all([
      get('/api/profile/top-public?limit=100'),
      get('/api/leaderboard/global?type=all'),
    ]);
    const users = top.filter((u) => u.username && !isTestAthlete(u.username.toLowerCase()));
    // De uno en uno: cada perfil son nueve consultas y pedirlos a la vez agotaba
    // las conexiones de la BD de producción (HTTP 500).
    const athletes = [];
    for (const u of users) {
      const url = `/api/profile/${u.id}?type=all`;
      try {
        const profile = await get(url).catch(() => get(url));
        const rank = ranking.findIndex((r) => r.id === u.id);
        athletes.push({ username: u.username, profile, rank: rank < 0 ? null : rank + 1 });
      } catch (e) {
        console.warn(`[athletes] ${u.username} se queda fuera: ${e.message}`);
      }
    }
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, JSON.stringify({ savedAt: Date.now(), api: API, athletes }));
    return athletes;
  } catch (e) {
    console.warn(`[athletes] Sin perfiles públicos en este build: ${e.message}`);
    return [];
  }
};

// Último día con entreno registrado (para el <lastmod> del sitemap).
export const lastTrained = ({ profile }) =>
  (profile.heatmap || []).reduce((max, d) => (d.date > max ? d.date : max), '') || null;
