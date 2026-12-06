import { query } from '../db.js';
import { ACHIEVEMENTS, TIER_TITLE_CSS, TIER_TITLE_RARITY } from '../data/achievements.js';

// Siembra los títulos-recompensa de los logros en `items` (exclusivos: ni tienda ni cofres).
// Idempotente. Uso: node backend/scripts/seed_achievement_titles.js
async function seed() {
  await query('ALTER TABLE items ADD COLUMN IF NOT EXISTS is_exclusive BOOLEAN DEFAULT FALSE');
  for (const a of ACHIEVEMENTS.filter((x) => x.title)) {
    await query(
      `INSERT INTO items (name, description, type, rarity, css_value, price, price_gems, is_exclusive, is_customizable)
       VALUES ($1, $2, 'title', $3, $4, 0, 0, TRUE, TRUE)
       ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description, rarity = EXCLUDED.rarity,
         css_value = EXCLUDED.css_value, price = 0, price_gems = 0, is_exclusive = TRUE`,
      [a.title.name, a.title.description, TIER_TITLE_RARITY[a.tier], TIER_TITLE_CSS[a.tier]]);
    console.log(`✅ ${a.key} → "${a.title.name}"`);
  }
}
seed().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
