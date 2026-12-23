import express from 'express';
import { query, withTransaction } from './db.js';
import { authenticate } from './middleware.js';
import { getLocalDateString } from './utils/date.js';
import { isTimedExerciseUnit } from './utils/exerciseUnits.js';
import { parseId, RequestError, sendError, toInt } from './utils/input.js';
import { finishLog, MAX_COUNT, recordSet } from './utils/logSet.js';
import { repsLimiter } from './utils/rateLimiters.js';
import { lockUserWithGear } from './utils/user.js';

const router = express.Router();

const clampInt = (value, fallback = 0) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
};

const normalizeJson = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value;
};

const SOCIAL_PLAN_NAME_MAP = {
  plan_first_pullup_title: 'Primera Dominada',
  plan_five_pullups_title: '5 Dominadas',
  plan_ten_pullups_title: '10 Dominadas',
  plan_twenty_pushups_title: '20 Flexiones',
};

const SOCIAL_EXERCISE_NAME_MAP = {
  pullups: 'Dominadas',
  pushups: 'Flexiones',
  dips: 'Fondos',
  muscleups: 'Muscle Ups',
  weighted_pullups: 'Dominadas lastradas',
  legs: 'Pierna',
  scapular_pulls: 'Escapulares',
  dead_hang: 'Dead Hang',
  negative_pullups: 'Negativas de dominada',
  inverted_rows: 'Remos invertidos',
  assisted_pullups: 'Dominadas asistidas',
  incline_pushups: 'Flexiones inclinadas',
  scapular_pushups: 'Push-up escapular',
  plank: 'Plancha',
};

const toReadableSlug = (slug = '') =>
  String(slug)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());

const shapePlan = (row) => ({
  id: row.id,
  slug: row.slug,
  titleKey: row.title_key,
  descriptionKey: row.description_key,
  goalType: row.goal_type,
  durationDays: Number(row.duration_days || 0),
  difficulty: row.difficulty,
  // Custom plans store literal text in title_key/description_key (not i18n keys).
  isCustom: !!row.is_custom,
  exercises: Array.isArray(row.exercises) ? row.exercises : [],
});

const shapeWorkout = (row, blocks = []) => ({
  plan: {
    id: row.plan_id,
    slug: row.slug,
    titleKey: row.plan_title_key,
    descriptionKey: row.description_key,
    durationDays: Number(row.duration_days || 0),
    currentDay: Number(row.current_day || 1),
    daysPerWeek: Number(row.days_per_week || 3),
  },
  day: {
    id: row.plan_day_id,
    dayNumber: Number(row.day_number || 1),
    titleKey: row.day_title_key,
    focus: row.focus,
    estimatedMinutes: Number(row.estimated_minutes || 12),
    rewardXp: Number(row.reward_xp || 0),
    rewardCoins: Number(row.reward_coins || 0),
  },
  blocks: blocks.map(block => ({
    id: block.id,
    orderIndex: Number(block.order_index || 0),
    blockType: block.block_type,
    title: block.title,
    instructions: block.instructions,
    exerciseType: block.exercise_type,
    unit: block.exercise_unit || 'reps',
    exerciseTitleKey: block.exercise_title_key || block.exercise_type,
    targetSets: Number(block.target_sets || 1),
    targetReps: Number(block.target_reps || 1),
    restSeconds: Number(block.rest_seconds || 60),
  })),
});

async function getActivePlanBundle(userId) {
  const activeResult = await query(
    `SELECT
       uap.*,
       TO_CHAR(uap.last_completed_date, 'YYYY-MM-DD') AS last_completed_date_str,
       tp.slug,
       tp.title_key AS plan_title_key,
       tp.description_key,
       tp.goal_type,
       tp.duration_days,
       tp.difficulty,
       tp.is_custom,
       tpd.id AS plan_day_id,
       tpd.day_number,
       tpd.title_key AS day_title_key,
       tpd.focus,
       tpd.estimated_minutes,
       tpd.reward_xp,
       tpd.reward_coins
     FROM user_active_plans uap
     JOIN training_plans tp ON tp.id = uap.plan_id
     LEFT JOIN training_plan_days tpd
       ON tpd.plan_id = tp.id
      AND tpd.day_number = LEAST(uap.current_day, tp.duration_days)
     WHERE uap.user_id = $1
       AND uap.status IN ('active', 'paused')
       AND tp.is_active = TRUE
     LIMIT 1`,
    [userId]
  );

  if (activeResult.rows.length === 0) {
    return { activePlan: null, todayWorkout: null };
  }

  const row = activeResult.rows[0];
  const blocksResult = await query(
    `SELECT tpb.*,
            e.unit AS exercise_unit,
            e.title_key AS exercise_title_key
     FROM training_plan_blocks tpb
     LEFT JOIN exercises e ON e.slug = tpb.exercise_type
     WHERE tpb.plan_day_id = $1
     ORDER BY tpb.order_index ASC`,
    [row.plan_day_id]
  );

  return {
    activePlan: {
      slug: row.slug,
      titleKey: row.plan_title_key,
      descriptionKey: row.description_key,
      goalType: row.goal_type,
      isCustom: !!row.is_custom,
      durationDays: Number(row.duration_days || 0),
      currentDay: Number(row.current_day || 1),
      daysPerWeek: Number(row.days_per_week || 3),
      baseline: row.baseline || {},
      equipment: row.equipment || {},
      status: row.status,
      startedAt: row.started_at,
      lastCompletedDateStr: row.last_completed_date_str,
      lastCompletedDay: Number(row.last_completed_day || 0),
    },
    todayWorkout: row.status === 'active' && row.plan_day_id ? shapeWorkout(row, blocksResult.rows) : null,
  };
}

router.get('/plans', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT tp.*, (SELECT COALESCE(json_agg(slug), '[]'::json) FROM (
           SELECT b.exercise_type AS slug
             FROM training_plan_days d JOIN training_plan_blocks b ON b.plan_day_id = d.id
            WHERE d.plan_id = tp.id AND b.exercise_type IS NOT NULL
            GROUP BY b.exercise_type ORDER BY MIN(d.day_number), MIN(b.order_index) LIMIT 6) x) AS exercises
       FROM training_plans tp
       WHERE tp.is_active = TRUE
         AND tp.owner_user_id IS NULL
       ORDER BY tp.id ASC`
    );

    res.json({ plans: result.rows.map(shapePlan) });
  } catch (error) {
    console.error('Error fetching training plans:', error);
    res.status(500).json({ message: 'Error fetching training plans' });
  }
});

// Una rutina propia es UNA sesión: 50 ejercicios ya son más de los que caben en un día.
const MAX_CUSTOM_BLOCKS = 50;

const sanitizeText = (value, maxLen) => String(value ?? '').trim().slice(0, maxLen);

// Normalize a builder payload into a validated single-session routine.
// A custom routine = ONE day (a list of exercise blocks). The user cannot set
// XP/coin rewards (kept at 0 server-side to avoid farming).
async function normalizeCustomPlanPayload(body = {}) {
  const title = sanitizeText(body.title, 120);
  if (!title) throw new RequestError(400, 'Plan title is required');

  const rawBlocks = (Array.isArray(body.blocks) ? body.blocks : []).filter(block => block && typeof block === 'object');
  if (rawBlocks.length > MAX_CUSTOM_BLOCKS) {
    throw new RequestError(400, `Una rutina puede tener como mucho ${MAX_CUSTOM_BLOCKS} ejercicios`);
  }

  // Validate every referenced exercise against the exercises catalog.
  const allSlugs = new Set();
  const units = new Map();
  for (const block of rawBlocks) {
    const slug = sanitizeText(block.exerciseType ?? block.exercise_type, 80);
    if (slug) allSlugs.add(slug);
  }
  if (allSlugs.size > 0) {
    const exRes = await query('SELECT slug, unit FROM exercises WHERE slug = ANY($1::text[])', [Array.from(allSlugs)]);
    const known = new Set(exRes.rows.map(r => r.slug));
    for (const r of exRes.rows) units.set(r.slug, r.unit);
    for (const slug of allSlugs) {
      if (!known.has(slug)) throw new RequestError(400, `Unknown exercise: ${slug}`);
    }
  }

  const blocks = rawBlocks
    .map((block, blockIdx) => {
      const exerciseType = sanitizeText(block.exerciseType ?? block.exercise_type, 80);
      if (!exerciseType) return null;
      return {
        orderIndex: blockIdx,
        blockType: 'work',
        // Title defaults to the exercise (the builder no longer has a separate title field).
        title: sanitizeText(block.title, 120) || exerciseType,
        instructions: sanitizeText(block.instructions, 500),
        exerciseType,
        targetSets: Math.min(20, Math.max(1, clampInt(block.targetSets ?? block.target_sets, 1))),
        // Los ejercicios por tiempo guardan segundos: hasta 2 h; el resto, hasta 1000 repeticiones.
        targetReps: Math.min(units.get(exerciseType) === 'seconds' ? 7200 : 1000, Math.max(1, clampInt(block.targetReps ?? block.target_reps, 1))),
        restSeconds: Math.min(600, Math.max(0, clampInt(block.restSeconds ?? block.rest_seconds, 60))),
      };
    })
    .filter(Boolean);

  if (blocks.length === 0) throw new RequestError(400, 'A routine needs at least one exercise');

  // Wrap the routine as a single day; rewards are forced to 0 (not user-settable).
  const days = [{
    dayNumber: 1,
    title,
    focus: sanitizeText(body.focus, 80) || 'custom',
    estimatedMinutes: 15,
    rewardXp: 0,
    rewardCoins: 0,
    blocks,
  }];

  return {
    title,
    description: sanitizeText(body.description, 120),
    difficulty: sanitizeText(body.difficulty, 40) || 'custom',
    goalType: sanitizeText(body.goalType ?? body.goal_type, 80) || 'custom',
    days,
  };
}

// Persist days + blocks for a plan inside an existing transaction client.
async function writeCustomPlanDays(client, planId, days) {
  for (const day of days) {
    const dayRes = await client.query(
      `INSERT INTO training_plan_days
         (plan_id, day_number, title_key, focus, estimated_minutes, reward_xp, reward_coins)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [planId, day.dayNumber, day.title, day.focus, day.estimatedMinutes, day.rewardXp, day.rewardCoins]
    );
    const planDayId = dayRes.rows[0].id;
    for (const block of day.blocks) {
      await client.query(
        `INSERT INTO training_plan_blocks
           (plan_day_id, order_index, block_type, title, instructions, exercise_type, target_sets, target_reps, rest_seconds)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [planDayId, block.orderIndex, block.blockType, block.title, block.instructions, block.exerciseType, block.targetSets, block.targetReps, block.restSeconds]
      );
    }
  }
}

// Full detail (days + blocks) of a single plan owned by the user — used to populate the editor.
async function getCustomPlanDetail(planId, userId) {
  const planRes = await query(
    `SELECT * FROM training_plans WHERE id = $1 AND owner_user_id = $2`,
    [planId, userId]
  );
  if (planRes.rows.length === 0) return null;

  const daysRes = await query(
    `SELECT tpd.*,
            COALESCE(json_agg(
              json_build_object(
                'id', tpb.id,
                'orderIndex', tpb.order_index,
                'blockType', tpb.block_type,
                'title', tpb.title,
                'instructions', tpb.instructions,
                'exerciseType', tpb.exercise_type,
                'targetSets', tpb.target_sets,
                'targetReps', tpb.target_reps,
                'restSeconds', tpb.rest_seconds
              ) ORDER BY tpb.order_index ASC
            ) FILTER (WHERE tpb.id IS NOT NULL), '[]') AS blocks
     FROM training_plan_days tpd
     LEFT JOIN training_plan_blocks tpb ON tpb.plan_day_id = tpd.id
     WHERE tpd.plan_id = $1
     GROUP BY tpd.id
     ORDER BY tpd.day_number ASC`,
    [planId]
  );

  const firstDay = daysRes.rows[0];
  return {
    ...shapePlan(planRes.rows[0]),
    title: planRes.rows[0].title_key,
    description: planRes.rows[0].description_key,
    // A custom routine is a single session: expose its blocks directly for the builder.
    blocks: firstDay ? firstDay.blocks : [],
  };
}

router.get('/custom-plans', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT tp.*, (SELECT COALESCE(json_agg(slug), '[]'::json) FROM (
           SELECT b.exercise_type AS slug
             FROM training_plan_days d JOIN training_plan_blocks b ON b.plan_day_id = d.id
            WHERE d.plan_id = tp.id AND b.exercise_type IS NOT NULL
            GROUP BY b.exercise_type ORDER BY MIN(d.day_number), MIN(b.order_index) LIMIT 6) x) AS exercises FROM training_plans tp
       WHERE tp.owner_user_id = $1 AND tp.is_active = TRUE
       ORDER BY tp.id DESC`,
      [req.user.id]
    );
    res.json({
      plans: result.rows.map(row => ({
        ...shapePlan(row),
        title: row.title_key,
        description: row.description_key,
      })),
    });
  } catch (error) {
    console.error('Error fetching custom plans:', error);
    res.status(500).json({ message: 'Error fetching custom plans' });
  }
});

router.get('/custom-plans/:id', authenticate, async (req, res) => {
  const planId = parseId(req.params.id);
  if (!planId) return res.status(400).json({ message: 'Invalid plan id' });
  try {
    const detail = await getCustomPlanDetail(planId, req.user.id);
    if (!detail) return res.status(404).json({ message: 'Custom plan not found' });
    res.json({ plan: detail });
  } catch (error) {
    console.error('Error fetching custom plan detail:', error);
    res.status(500).json({ message: 'Error fetching custom plan detail' });
  }
});

router.post('/custom-plans', authenticate, async (req, res) => {
  try {
    const plan = await normalizeCustomPlanPayload(req.body);
    const planId = await withTransaction(async (client) => {
      const slug = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const { rows: [{ id }] } = await client.query(
        `INSERT INTO training_plans
           (slug, title_key, description_key, goal_type, duration_days, difficulty, is_active, owner_user_id, is_custom)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, TRUE)
         RETURNING id`,
        [slug, plan.title, plan.description, plan.goalType, plan.days.length, plan.difficulty, req.user.id]
      );
      await writeCustomPlanDays(client, id, plan.days);
      return id;
    });
    res.status(201).json({ ok: true, plan: await getCustomPlanDetail(planId, req.user.id) });
  } catch (error) {
    sendError(res, error, 'Error creating custom plan');
  }
});

router.put('/custom-plans/:id', authenticate, async (req, res) => {
  try {
    const planId = parseId(req.params.id);
    if (!planId) throw new RequestError(400, 'Invalid plan id');
    const plan = await normalizeCustomPlanPayload(req.body);

    await withTransaction(async (client) => {
      const owned = await client.query(
        'SELECT id FROM training_plans WHERE id = $1 AND owner_user_id = $2 FOR UPDATE', [planId, req.user.id]);
      if (owned.rowCount === 0) throw new RequestError(404, 'Custom plan not found');

      await client.query(
        `UPDATE training_plans
         SET title_key = $1, description_key = $2, goal_type = $3, duration_days = $4, difficulty = $5
         WHERE id = $6`,
        [plan.title, plan.description, plan.goalType, plan.days.length, plan.difficulty, planId]
      );
      // Se sustituyen los días y sus bloques. Las sesiones ya hechas se conservan, sin enlace.
      await client.query('DELETE FROM training_plan_days WHERE plan_id = $1', [planId]);
      await writeCustomPlanDays(client, planId, plan.days);
      // If the user is mid-plan, clamp current_day so it stays valid.
      await client.query(
        'UPDATE user_active_plans SET current_day = LEAST(current_day, $1) WHERE plan_id = $2',
        [plan.days.length, planId]
      );
    });
    res.json({ ok: true, plan: await getCustomPlanDetail(planId, req.user.id) });
  } catch (error) {
    sendError(res, error, 'Error updating custom plan');
  }
});

router.delete('/custom-plans/:id', authenticate, async (req, res) => {
  const planId = parseId(req.params.id);
  if (!planId) return res.status(400).json({ message: 'Invalid plan id' });
  try {
    // Soft-delete: keep the row so historical sessions/active enrollments don't break,
    // but hide it from listings.
    const result = await query(
      `UPDATE training_plans
       SET is_active = FALSE
       WHERE id = $1 AND owner_user_id = $2
       RETURNING id`,
      [planId, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Custom plan not found' });
    // Drop any active enrollment on this plan so the dashboard doesn't point at a hidden plan.
    await query(
      `UPDATE user_active_plans SET status = 'abandoned'
       WHERE user_id = $1 AND plan_id = $2 AND status IN ('active', 'paused')`,
      [req.user.id, planId]
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Error deleting custom plan:', error);
    res.status(500).json({ message: 'Error deleting custom plan' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  try {
    const userResult = await query(
      `SELECT id, total_reps, onboarding_mode, goal_onboarding_completed
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = userResult.rows[0];
    const bundle = await getActivePlanBundle(req.user.id);
    const onboardingCompleted = !!user.goal_onboarding_completed;

    const todayResult = await query(`SELECT TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AS today, TO_CHAR(CURRENT_DATE + INTERVAL '1 day', 'YYYY-MM-DD') AS tomorrow`);
    const todayStr = todayResult.rows[0].today;
    const completedToday = !!(bundle.activePlan && bundle.activePlan.lastCompletedDateStr === todayStr);

    const isPlanPaused = bundle.activePlan?.status === 'paused';
    const isTrainingLockedToday = completedToday || isPlanPaused;
    let lockedUntilDate = null;
    let todayWorkout = bundle.todayWorkout;
    let nextWorkoutPreview = null;

    if (completedToday) {
      nextWorkoutPreview = bundle.todayWorkout;
      todayWorkout = null;
      lockedUntilDate = todayResult.rows[0].tomorrow;
    } else if (isPlanPaused) {
      nextWorkoutPreview = null;
      todayWorkout = null;
    }

    res.json({
      activePlan: bundle.activePlan,
      todayWorkout,
      isTrainingLockedToday,
      lockedUntilDate,
      completedToday,
      isPlanPaused,
      nextWorkoutPreview,
      onboardingMode: user.onboarding_mode || null,
      onboardingCompleted,
      canShowOnboarding: !onboardingCompleted && Number(user.total_reps || 0) <= 20,
    });
  } catch (error) {
    console.error('Error fetching training state:', error);
    res.status(500).json({ message: 'Error fetching training state' });
  }
});

router.post('/select', authenticate, async (req, res) => {
  const { planSlug, daysPerWeek = 3, baseline = {}, equipment = {} } = req.body ?? {};
  if (!planSlug) return res.status(400).json({ message: 'planSlug is required' });

  try {
    await withTransaction(async (client) => {
      // Las rutinas propias son privadas: solo las puede elegir quien las creó.
      const { rows: [plan] } = await client.query(
        `SELECT id FROM training_plans
         WHERE slug = $1 AND is_active = TRUE AND (owner_user_id IS NULL OR owner_user_id = $2)`,
        [String(planSlug), req.user.id]
      );
      if (!plan) throw new RequestError(404, 'Training plan not found');

      await client.query(
        `INSERT INTO user_active_plans (
          user_id, plan_id, current_day, days_per_week, baseline, equipment, status
        )
        VALUES ($1, $2, 1, $3, $4, $5, 'active')
        ON CONFLICT (user_id)
        DO UPDATE SET
          plan_id = EXCLUDED.plan_id,
          current_day = 1,
          days_per_week = EXCLUDED.days_per_week,
          baseline = EXCLUDED.baseline,
          equipment = EXCLUDED.equipment,
          status = 'active',
          started_at = CURRENT_DATE,
          last_completed_date = NULL,
          last_completed_day = NULL`,
        [
          req.user.id,
          plan.id,
          Math.min(7, Math.max(1, clampInt(daysPerWeek, 3))),
          JSON.stringify(normalizeJson(baseline)),
          JSON.stringify(normalizeJson(equipment)),
        ]
      );
      await client.query(
        `UPDATE users SET onboarding_mode = 'guided', goal_onboarding_completed = TRUE WHERE id = $1`,
        [req.user.id]
      );
    });
    res.json({ ok: true, ...await getActivePlanBundle(req.user.id) });
  } catch (error) {
    sendError(res, error, 'Error selecting training plan');
  }
});

router.post('/free-mode', authenticate, async (req, res) => {
  try {
    await query(
      `UPDATE users
       SET onboarding_mode = 'free',
           goal_onboarding_completed = TRUE
       WHERE id = $1`,
      [req.user.id]
    );

    res.json({ ok: true });
  } catch (error) {
    console.error('Error setting free mode:', error);
    res.status(500).json({ message: 'Error setting free mode' });
  }
});

router.post('/abandon', authenticate, async (req, res) => {
  try {
    await query(
      `UPDATE user_active_plans
       SET status = 'abandoned'
       WHERE user_id = $1 AND status IN ('active', 'paused')`,
      [req.user.id]
    );

    res.json({ ok: true });
  } catch (error) {
    console.error('Error abandoning training plan:', error);
    res.status(500).json({ message: 'Error abandoning training plan' });
  }
});

router.post('/pause', authenticate, async (req, res) => {
  try {
    await query(
      `UPDATE user_active_plans
       SET status = 'paused'
       WHERE user_id = $1 AND status = 'active'`,
      [req.user.id]
    );

    res.json({ ok: true });
  } catch (error) {
    console.error('Error pausing training plan:', error);
    res.status(500).json({ message: 'Error pausing training plan' });
  }
});

router.post('/resume', authenticate, async (req, res) => {
  try {
    await query(
      `UPDATE user_active_plans
       SET status = 'active'
       WHERE user_id = $1 AND status = 'paused'`,
      [req.user.id]
    );

    res.json({ ok: true });
  } catch (error) {
    console.error('Error resuming training plan:', error);
    res.status(500).json({ message: 'Error resuming training plan' });
  }
});

router.post('/sessions/start', authenticate, async (req, res) => {
  const planDayId = parseId(req.body?.planDayId);
  if (!planDayId) return res.status(400).json({ message: 'planDayId is required' });

  try {
    const checkCompletedToday = await query(
      `SELECT TO_CHAR(last_completed_date, 'YYYY-MM-DD') AS last_completed_date_str,
              TO_CHAR(CURRENT_DATE, 'YYYY-MM-DD') AS today,
              TO_CHAR(CURRENT_DATE + INTERVAL '1 day', 'YYYY-MM-DD') AS tomorrow
       FROM user_active_plans
       WHERE user_id = $1 AND status = 'active'`,
      [req.user.id]
    );

    if (checkCompletedToday.rows.length > 0) {
      const row = checkCompletedToday.rows[0];
      const todayStr = row.today;
      if (row.last_completed_date_str === todayStr) {
        return res.status(409).json({ message: 'Training locked until tomorrow', lockedUntilDate: row.tomorrow });
      }
    }

    const validation = await query(
      `SELECT tp.id AS plan_id, tpd.id AS plan_day_id
       FROM user_active_plans uap
       JOIN training_plans tp ON tp.id = uap.plan_id
       JOIN training_plan_days tpd ON tpd.plan_id = tp.id
       WHERE uap.user_id = $1
         AND uap.status = 'active'
         AND tpd.id = $2
         AND tpd.day_number = LEAST(uap.current_day, tp.duration_days)`,
      [req.user.id, planDayId]
    );

    if (validation.rows.length === 0) {
      return res.status(403).json({ message: 'Training day is not available for this user' });
    }

    const sessionResult = await query(
      `INSERT INTO workout_sessions (user_id, plan_id, plan_day_id, status)
       VALUES ($1, $2, $3, 'started')
       RETURNING *`,
      [req.user.id, validation.rows[0].plan_id, validation.rows[0].plan_day_id]
    );

    res.json({ session: sessionResult.rows[0] });
  } catch (error) {
    console.error('Error starting training session:', error);
    res.status(500).json({ message: 'Error starting training session' });
  }
});

router.post('/sessions/:id/cancel', authenticate, async (req, res) => {
  const sessionId = parseId(req.params.id);
  if (!sessionId) {
    return res.status(400).json({ message: 'Invalid session id' });
  }
  try {
    await query(
      `UPDATE workout_sessions
       SET status = 'cancelled'
       WHERE id = $1 AND user_id = $2 AND status = 'started'`,
      [sessionId, req.user.id]
    );
    res.json({ ok: true });
  } catch (error) {
    console.error('Error cancelling workout session:', error);
    res.status(500).json({ message: 'Error cancelling workout session' });
  }
});

/** Cruza lo que manda el cliente con el plan: manda el plan, no el cliente. */
function buildSetLogs(blocks, incomingSets) {
  const incoming = new Map();
  for (const set of incomingSets) {
    const blockId = clampInt(set?.blockId ?? set?.block_id);
    const setIndex = Math.max(1, clampInt(set?.setIndex ?? set?.set_index, 1));
    if (blockId) incoming.set(`${blockId}:${setIndex}`, set);
  }

  return blocks.flatMap(block => {
    const targetSets = Math.max(1, Number(block.target_sets || 1));
    return Array.from({ length: targetSets }, (_, i) => {
      const set = incoming.get(`${block.id}:${i + 1}`) || {};
      return {
        blockId: block.id,
        setIndex: i + 1,
        exerciseType: block.exercise_type || 'pullups',
        unit: block.exercise_unit,
        titleKey: block.exercise_title_key,
        targetReps: Number(block.target_reps || 0),
        actualReps: Math.min(MAX_COUNT, clampInt(set.actualReps ?? set.actual_reps, 0)),
        completed: !!set.completed,
      };
    });
  });
}

/** Resumen para el feed: «30 reps Dominadas (3 sets) | 60s Plancha (1 set)». */
function describeSets(byExercise) {
  return [...byExercise].map(([slug, { sets, total, unit, titleKey }]) => {
    const name = SOCIAL_EXERCISE_NAME_MAP[slug]
      || (titleKey && !titleKey.startsWith('ex_') ? titleKey : toReadableSlug(slug));
    return `${total}${isTimedExerciseUnit(unit) ? 's' : ' reps'} ${name} (${sets} ${sets === 1 ? 'set' : 'sets'})`;
  }).join(' | ');
}

/** Registra la sesión entera (series, premio, publicación y avance del plan) o nada. */
async function completeSession(client, userId, sessionId, incomingSets) {
  const user = await lockUserWithGear(client, userId);

  const { rows: [session] } = await client.query(
    `SELECT
       ws.*,
       tpd.reward_xp,
       tpd.reward_coins,
       tp.duration_days,
       tp.title_key AS plan_title_key,
       tp.is_custom,
       uap.current_day
     FROM workout_sessions ws
     JOIN training_plan_days tpd ON tpd.id = ws.plan_day_id
     JOIN training_plans tp ON tp.id = ws.plan_id
     JOIN user_active_plans uap ON uap.user_id = ws.user_id AND uap.plan_id = ws.plan_id
     WHERE ws.id = $1
       AND ws.user_id = $2
       AND ws.status = 'started'
       AND uap.status = 'active'
       AND tpd.day_number = LEAST(uap.current_day, tp.duration_days)
       AND (
         uap.last_completed_date IS NULL
         OR uap.last_completed_date <> CURRENT_DATE
       )
     FOR UPDATE OF ws, uap`,
    [sessionId, userId]
  );
  if (!session) throw new RequestError(409, 'Workout session is no longer available for the current training day');

  const { rows: blocks } = await client.query(
    `SELECT tpb.*, COALESCE(e.unit, 'reps') AS exercise_unit, e.title_key AS exercise_title_key
     FROM training_plan_blocks tpb
     LEFT JOIN exercises e ON e.slug = tpb.exercise_type
     WHERE tpb.plan_day_id = $1
     ORDER BY tpb.order_index ASC`,
    [session.plan_day_id]
  );
  const sets = buildSetLogs(blocks, incomingSets);
  if (sets.length === 0) {
    throw new RequestError(409, 'Workout has no sets to complete', { code: 'WORKOUT_EMPTY' });
  }
  const incomplete = sets.filter(set => !set.completed || set.actualReps < set.targetReps);
  if (incomplete.length > 0) {
    throw new RequestError(409, 'Complete every set before finishing the workout', {
      code: 'WORKOUT_INCOMPLETE',
      missingSets: incomplete.length,
    });
  }

  await client.query('DELETE FROM workout_set_logs WHERE session_id = $1', [sessionId]);
  await client.query(
    `INSERT INTO workout_set_logs (session_id, block_id, set_index, exercise_type, target_reps, actual_reps, completed)
     SELECT $1, s.block_id, s.set_index, s.exercise_type, s.target_reps, s.actual_reps, TRUE
     FROM unnest($2::int[], $3::int[], $4::text[], $5::int[], $6::int[])
          AS s(block_id, set_index, exercise_type, target_reps, actual_reps)`,
    [sessionId, sets.map(s => s.blockId), sets.map(s => s.setIndex), sets.map(s => s.exerciseType),
      sets.map(s => s.targetReps), sets.map(s => s.actualReps)]
  );

  const byExercise = new Map();
  for (const set of sets) {
    const entry = byExercise.get(set.exerciseType) || { sets: 0, total: 0, unit: set.unit, titleKey: set.titleKey };
    entry.sets += 1;
    entry.total += set.actualReps;
    byExercise.set(set.exerciseType, entry);
  }

  const logs = [];
  for (const [exerciseType, { total }] of byExercise) {
    if (total > 0) logs.push(await recordSet(client, user, { exerciseType, count: total }));
  }

  // El premio del plan, una vez al día. El bloqueo diario se quita al elegir un plan, así
  // que elegir, completar y volver a elegir daba el premio sin límite.
  const { rowCount: rewardedToday } = await client.query(
    `SELECT 1 FROM workout_sessions
     WHERE user_id = $1 AND status = 'completed' AND completed_at >= CURRENT_DATE
       AND (reward_xp > 0 OR reward_coins > 0)
     LIMIT 1`,
    [userId]
  );
  const rewardXp = rewardedToday ? 0 : clampInt(session.reward_xp);
  const rewardCoins = rewardedToday ? 0 : clampInt(session.reward_coins);
  if (rewardXp > 0 || rewardCoins > 0) {
    await client.query(
      `UPDATE users
       SET cha_xp = COALESCE(cha_xp, 0) + $1, reppy_coins = COALESCE(reppy_coins, 0) + $2
       WHERE id = $3`,
      [rewardXp, rewardCoins, userId]
    );
  }

  const sum = (list, pick) => list.reduce((total, entry) => total + pick(entry), 0);
  const totalReps = sum(sets, s => (isTimedExerciseUnit(s.unit) ? 0 : s.actualReps));
  const totalDamage = toInt(sum(logs, log => log.damage));
  const targetTotal = sum(sets, s => s.targetReps);
  const completionRate = targetTotal > 0
    ? Math.min(100, Math.round((sum(sets, s => s.actualReps) / targetTotal) * 100))
    : 0;

  await client.query(
    `UPDATE workout_sessions
     SET status = 'completed',
         total_reps = $1,
         total_damage = $2,
         reward_xp = $3,
         reward_coins = $4,
         completion_rate = $5,
         completed_at = CURRENT_TIMESTAMP
     WHERE id = $6`,
    [totalReps, totalDamage, rewardXp, rewardCoins, completionRate, sessionId]
  );

  const day = Number(session.current_day || 1);
  const days = Number(session.duration_days || 0);
  const planName = SOCIAL_PLAN_NAME_MAP[session.plan_title_key] || session.plan_title_key || 'Plan de entrenamiento';
  await client.query(
    `INSERT INTO daily_summaries (user_id, date, title, description)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, date)
     DO UPDATE SET
       title = EXCLUDED.title,
       description = CASE
         WHEN daily_summaries.description IS NULL OR daily_summaries.description = ''
         THEN EXCLUDED.description
         ELSE daily_summaries.description || E'\n\n' || EXCLUDED.description
       END`,
    [
      userId,
      getLocalDateString(),
      `Dia ${day}/${days} completado - ${planName}`,
      `Quedan ${Math.max(0, days - day)} dias - ${describeSets(byExercise)}`,
    ]
  );

  // Bloqueo hasta mañana y avance. Una rutina propia es una sola sesión que se repite: se
  // queda en el día 1; un plan que llega al final pasa a completado.
  const finished = !session.is_custom && day + 1 > days;
  const nextDay = session.is_custom ? 1 : Math.min(day + 1, days);
  await client.query(
    `UPDATE user_active_plans
     SET last_completed_date = CURRENT_DATE,
         last_completed_day = current_day,
         current_day = $3,
         status = $4
     WHERE user_id = $1 AND plan_id = $2 AND status = 'active'`,
    [userId, session.plan_id, nextDay, finished ? 'completed' : 'active']
  );

  return {
    user,
    logs,
    summary: {
      sessionId,
      total_reps: totalReps,
      totalReps,
      totalDamage,
      earnedCoins: sum(logs, log => log.coins) + rewardCoins,
      completionRate,
      rewardXp,
      rewardCoins,
    },
  };
}

router.post('/sessions/:id/complete', authenticate, repsLimiter, async (req, res) => {
  try {
    const sessionId = parseId(req.params.id);
    if (!sessionId) throw new RequestError(400, 'Invalid session id');
    const sets = Array.isArray(req.body?.sets) ? req.body.sets : [];

    const { user, logs, summary } = await withTransaction(
      client => completeSession(client, req.user.id, sessionId, sets));
    await finishLog(user, logs);
    res.json({ ok: true, ...summary });
  } catch (error) {
    sendError(res, error, 'Error completing training session');
  }
});

export default router;
