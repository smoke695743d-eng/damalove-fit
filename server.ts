import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, UPLOADS_DIR } from './server/db.ts';
import {
  attachOptionalAuth,
  canUserAccessTier,
  clearSessionCookie,
  hashPassword,
  requireAdmin,
  requireAuth,
  resolveAuthUser,
  setSessionCookie,
  signSessionToken,
  verifyMutationOrigin,
  verifyPassword,
  type AuthRequest,
} from './server/auth.ts';
import type { AccessTier, UserRole } from './src/types/index.ts';

initDatabase();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));
app.use('/api', verifyMutationOrigin);
app.use('/api', attachOptionalAuth);

// Configure Multer for real video and image uploads stored privately outside public static dir
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
  'video/3gpp',
  'video/ogg',
]);
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeExt = ext && ext.length <= 8 ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 250 * 1024 * 1024, // 250 MB max
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_VIDEO_MIMES.has(file.mimetype) || ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Неподдерживаемый формат файла. Допустимы видео (MP4, MOV, WebM) и фото (JPG, PNG, WebP).'));
    }
  },
});

function isSafeMediaPath(filePath: string): string | null {
  const baseName = path.basename(filePath);
  const resolved = path.resolve(UPLOADS_DIR, baseName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function getExerciseMediaRows(exerciseId: number) {
  const rows = db.prepare(`
    SELECT id, exercise_id, media_type, title, file_name, mime_type, file_size, is_private, sort_order, created_at
    FROM exercise_media
    WHERE exercise_id = ?
    ORDER BY sort_order ASC, id ASC
  `).all(exerciseId) as Array<Record<string, unknown>>;

  return rows.map((m) => ({
    id: Number(m.id),
    exerciseId: Number(m.exercise_id),
    mediaType: m.media_type as 'video' | 'image',
    title: String(m.title || ''),
    fileName: String(m.file_name),
    mimeType: String(m.mime_type),
    fileSize: Number(m.file_size),
    isPrivate: Boolean(m.is_private),
    sortOrder: Number(m.sort_order),
    url: `/api/media/stream/${m.id}`,
    createdAt: String(m.created_at),
  }));
}

function mapExerciseRow(row: Record<string, unknown>) {
  let steps: string[] = [];
  try {
    const parsed = JSON.parse(String(row.technique_steps || '[]'));
    if (Array.isArray(parsed)) steps = parsed.map(String);
  } catch {
    steps = [];
  }
  return {
    id: Number(row.id),
    categoryId: Number(row.category_id),
    categoryName: row.category_name ? String(row.category_name) : undefined,
    subcategoryId: row.subcategory_id !== null && row.subcategory_id !== undefined ? Number(row.subcategory_id) : null,
    subcategoryName: row.subcategory_name ? String(row.subcategory_name) : null,
    title: String(row.title),
    primaryMuscle: String(row.primary_muscle),
    secondaryMuscles: String(row.secondary_muscles || ''),
    equipment: String(row.equipment),
    exerciseType: String(row.exercise_type),
    difficulty: String(row.difficulty),
    coverUrl: String(row.cover_url || ''),
    startingPosition: String(row.starting_position || ''),
    techniqueSteps: steps,
    breathing: String(row.breathing || ''),
    amplitude: String(row.amplitude || ''),
    commonMistakes: String(row.common_mistakes || ''),
    trainerTips: String(row.trainer_tips || ''),
    accessTier: String(row.access_tier || 'FREE') as AccessTier,
    sortOrder: Number(row.sort_order || 0),
    isPublished: Boolean(row.is_published),
    media: getExerciseMediaRows(Number(row.id)),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function getFullProgram(programId: number) {
  const prog = db.prepare('SELECT * FROM programs WHERE id = ?').get(programId) as Record<string, unknown> | undefined;
  if (!prog) return null;

  const days = db.prepare(`
    SELECT * FROM program_days
    WHERE program_id = ?
    ORDER BY week_number ASC, day_number ASC, sort_order ASC, id ASC
  `).all(programId) as Array<Record<string, unknown>>;

  const mappedDays = days.map((day) => {
    const exRows = db.prepare(`
      SELECT pe.*, e.title as exercise_title, e.cover_url as exercise_cover_url,
             e.primary_muscle, e.equipment
      FROM program_exercises pe
      JOIN exercises e ON e.id = pe.exercise_id
      WHERE pe.program_day_id = ?
      ORDER BY pe.sort_order ASC, pe.id ASC
    `).all(Number(day.id)) as Array<Record<string, unknown>>;

    return {
      id: Number(day.id),
      programId: Number(day.program_id),
      weekNumber: Number(day.week_number),
      dayNumber: Number(day.day_number),
      title: String(day.title),
      notes: String(day.notes || ''),
      sortOrder: Number(day.sort_order || 0),
      exercises: exRows.map((pe) => ({
        id: Number(pe.id),
        programDayId: Number(pe.program_day_id),
        exerciseId: Number(pe.exercise_id),
        exerciseTitle: String(pe.exercise_title),
        exerciseCoverUrl: String(pe.exercise_cover_url || ''),
        primaryMuscle: String(pe.primary_muscle || ''),
        equipment: String(pe.equipment || ''),
        setsCount: Number(pe.sets_count),
        repsRange: String(pe.reps_range),
        workingWeight: String(pe.working_weight || ''),
        restSeconds: Number(pe.rest_seconds),
        trainerComment: String(pe.trainer_comment || ''),
        sortOrder: Number(pe.sort_order || 0),
        videos: getExerciseMediaRows(Number(pe.exercise_id)).filter((m) => m.mediaType === 'video'),
      })),
    };
  });

  return {
    id: Number(prog.id),
    title: String(prog.title),
    description: String(prog.description || ''),
    durationWeeks: Number(prog.duration_weeks || 4),
    goal: String(prog.goal || ''),
    accessTier: String(prog.access_tier || 'CLIENT_ACTIVE') as AccessTier,
    isTemplate: Boolean(prog.is_template),
    days: mappedDays,
    createdAt: String(prog.created_at),
    updatedAt: String(prog.updated_at),
  };
}

// ==========================================
// 1. AUTHENTICATION & ADMIN BOOTSTRAP
// ==========================================

app.get('/api/auth/status', (req: AuthRequest, res) => {
  const adminCountRow = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'ADMIN'").get() as { cnt: number };
  const hasEnvAdmin = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const needsAdminSetup = adminCountRow.cnt === 0 && !hasEnvAdmin;
  res.json({
    needsAdminSetup,
    user: req.user || null,
  });
});

app.post('/api/auth/bootstrap-admin', (req, res) => {
  const adminCountRow = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'ADMIN'").get() as { cnt: number };
  const hasEnvAdmin = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  if (adminCountRow.cnt > 0 || hasEnvAdmin) {
    return res.status(403).json({ error: 'Аккаунт администратора уже создан. Используйте стандартный вход.' });
  }

  const login = String(req.body?.login || '').trim().toLowerCase();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const fullName = String(req.body?.fullName || '').trim();
  const password = String(req.body?.password || '');

  if (login.length < 3 || password.length < 6 || fullName.length < 2) {
    return res.status(400).json({ error: 'Укажите имя, логин (от 3 символов) и пароль (от 6 символов).' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE login = ?').get(login);
  if (existing) {
    return res.status(409).json({ error: 'Этот логин уже занят.' });
  }

  const result = db.prepare(`
    INSERT INTO users (login, email, full_name, password_hash, role, access_tier, is_active, notes)
    VALUES (?, ?, ?, ?, 'ADMIN', 'VIP', 1, 'Основатель и персональный тренер DAMALOVE FIT')
  `).run(login, email || login, fullName, hashPassword(password));

  const userId = Number(result.lastInsertRowid);
  const token = signSessionToken(userId, 'ADMIN');
  setSessionCookie(req, res, token);

  res.status(201).json({
    token,
    user: {
      id: userId,
      login,
      email: email || login,
      fullName,
      role: 'ADMIN' as UserRole,
      accessTier: 'VIP' as AccessTier,
      isActive: true,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const identifier = String(req.body?.login || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Введите логин (или email) и пароль.' });
  }

  // Check optional environment-configured admin override
  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
  const envAdminLogin = (process.env.ADMIN_LOGIN || process.env.ADMIN_EMAIL || 'admin@damalove.fit').trim().toLowerCase();
  if (envAdminPass && (identifier === envAdminLogin || identifier === 'admin')) {
    const passA = Buffer.from(password);
    const passB = Buffer.from(envAdminPass);
    if (passA.length === passB.length && crypto.timingSafeEqual(passA, passB)) {
      let adminRow = db.prepare("SELECT * FROM users WHERE role = 'ADMIN' LIMIT 1").get() as Record<string, unknown> | undefined;
      if (!adminRow) {
        const resInsert = db.prepare(`
          INSERT INTO users (login, email, full_name, password_hash, role, access_tier, is_active)
          VALUES (?, ?, 'Тренер DAMALOVE FIT', ?, 'ADMIN', 'VIP', 1)
        `).run(envAdminLogin, envAdminLogin, hashPassword(envAdminPass));
        adminRow = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(resInsert.lastInsertRowid)) as Record<string, unknown>;
      }
      const token = signSessionToken(Number(adminRow.id), 'ADMIN');
      setSessionCookie(req, res, token);
      return res.json({
        token,
        user: {
          id: Number(adminRow.id),
          login: String(adminRow.login),
          email: String(adminRow.email),
          fullName: String(adminRow.full_name),
          role: 'ADMIN' as UserRole,
          accessTier: 'VIP' as AccessTier,
          isActive: true,
        },
      });
    }
  }

  const row = db.prepare(`
    SELECT * FROM users
    WHERE lower(login) = ? OR (email != '' AND lower(email) = ?)
    LIMIT 1
  `).get(identifier, identifier) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(password, String(row.password_hash))) {
    return res.status(401).json({ error: 'Неверный логин или пароль.' });
  }

  if (!row.is_active) {
    return res.status(403).json({ error: 'Доступ к этому аккаунту временно приостановлен тренером.' });
  }

  const user = {
    id: Number(row.id),
    login: String(row.login),
    email: String(row.email || ''),
    fullName: String(row.full_name),
    role: String(row.role) as UserRole,
    accessTier: String(row.access_tier) as AccessTier,
    isActive: Boolean(row.is_active),
  };

  const token = signSessionToken(user.id, user.role);
  setSessionCookie(req, res, token);
  res.json({ token, user });
});

app.post('/api/auth/register-student', (req, res) => {
  const login = String(req.body?.login || '').trim().toLowerCase();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const fullName = String(req.body?.fullName || '').trim();
  const password = String(req.body?.password || '');

  if (login.length < 3 || fullName.length < 2 || password.length < 6) {
    return res.status(400).json({ error: 'Укажите имя, логин (от 3 символов) и пароль (от 6 символов).' });
  }

  const exists = db.prepare('SELECT id FROM users WHERE lower(login) = ?').get(login);
  if (exists) {
    return res.status(409).json({ error: 'Пользователь с таким логином уже существует.' });
  }

  const result = db.prepare(`
    INSERT INTO users (login, email, full_name, password_hash, role, access_tier, is_active, notes)
    VALUES (?, ?, ?, ?, 'FUTURE_STUDENT', 'FREE', 1, 'Самостоятельная регистрация (будущий ученик)')
  `).run(login, email, fullName, hashPassword(password));

  const userId = Number(result.lastInsertRowid);
  const token = signSessionToken(userId, 'FUTURE_STUDENT');
  setSessionCookie(req, res, token);

  res.status(201).json({
    token,
    user: {
      id: userId,
      login,
      email,
      fullName,
      role: 'FUTURE_STUDENT' as UserRole,
      accessTier: 'FREE' as AccessTier,
      isActive: true,
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

// ==========================================
// 2. CATEGORIES & SUBCATEGORIES
// ==========================================

app.get('/api/categories', (_req, res) => {
  const cats = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;
  const subs = db.prepare('SELECT * FROM subcategories ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;

  const result = cats.map((c) => ({
    id: Number(c.id),
    name: String(c.name),
    slug: String(c.slug),
    description: String(c.description || ''),
    sortOrder: Number(c.sort_order || 0),
    subcategories: subs
      .filter((s) => Number(s.category_id) === Number(c.id))
      .map((s) => ({
        id: Number(s.id),
        categoryId: Number(s.category_id),
        name: String(s.name),
        sortOrder: Number(s.sort_order || 0),
      })),
  }));
  res.json(result);
});

app.post('/api/categories', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim().toUpperCase();
  const description = String(req.body?.description || '').trim();
  const sortOrder = Number(req.body?.sortOrder || 99);
  if (!name) return res.status(400).json({ error: 'Укажите название категории.' });

  const slug = name
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`;

  try {
    const info = db.prepare('INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)').run(
      name,
      `${slug}-${Math.floor(Math.random() * 1000)}`,
      description,
      sortOrder
    );
    res.status(201).json({ id: Number(info.lastInsertRowid), name, description, sortOrder, subcategories: [] });
  } catch {
    res.status(409).json({ error: 'Категория с таким названием уже существует.' });
  }
});

app.put('/api/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body?.name || '').trim().toUpperCase();
  const description = String(req.body?.description || '').trim();
  const sortOrder = Number(req.body?.sortOrder || 0);
  if (!name) return res.status(400).json({ error: 'Название категории обязательно.' });

  const info = db.prepare('UPDATE categories SET name = ?, description = ?, sort_order = ? WHERE id = ?').run(
    name,
    description,
    sortOrder,
    id
  );
  if (info.changes === 0) return res.status(404).json({ error: 'Категория не найдена.' });
  res.json({ ok: true });
});

app.delete('/api/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) as cnt FROM exercises WHERE category_id = ?').get(id) as { cnt: number };
  if (used.cnt > 0) {
    return res.status(400).json({ error: 'Нельзя удалить категорию, пока в ней есть упражнения. Сначала переместите или удалите упражнения.' });
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/subcategories', requireAdmin, (req, res) => {
  const categoryId = Number(req.body?.categoryId);
  const name = String(req.body?.name || '').trim();
  const sortOrder = Number(req.body?.sortOrder || 99);
  if (!categoryId || !name) return res.status(400).json({ error: 'Выберите категорию и укажите название подкатегории.' });

  try {
    const info = db.prepare('INSERT INTO subcategories (category_id, name, sort_order) VALUES (?, ?, ?)').run(
      categoryId,
      name,
      sortOrder
    );
    res.status(201).json({ id: Number(info.lastInsertRowid), categoryId, name, sortOrder });
  } catch {
    res.status(409).json({ error: 'Такая подкатегория уже существует в этой категории.' });
  }
});

app.put('/api/subcategories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body?.name || '').trim();
  const sortOrder = Number(req.body?.sortOrder || 0);
  if (!name) return res.status(400).json({ error: 'Название подкатегории обязательно.' });
  db.prepare('UPDATE subcategories SET name = ?, sort_order = ? WHERE id = ?').run(name, sortOrder, id);
  res.json({ ok: true });
});

app.delete('/api/subcategories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM subcategories WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// 3. EXERCISES
// ==========================================

app.get('/api/exercises', (req: AuthRequest, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
  const subcategoryId = req.query.subcategoryId ? Number(req.query.subcategoryId) : null;
  const equipment = String(req.query.equipment || '').trim().toLowerCase();
  const exerciseType = String(req.query.exerciseType || '').trim().toLowerCase();
  const difficulty = String(req.query.difficulty || '').trim().toLowerCase();
  const sort = String(req.query.sort || 'order');

  let orderClause = 'e.sort_order ASC, e.id DESC';
  if (sort === 'newest') orderClause = 'e.created_at DESC, e.id DESC';
  if (sort === 'title') orderClause = 'e.title ASC';

  const isAdmin = req.user?.role === 'ADMIN';
  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (!isAdmin) {
    whereClauses.push('e.is_published = 1');
  }
  if (categoryId) {
    whereClauses.push('e.category_id = ?');
    params.push(categoryId);
  }
  if (subcategoryId) {
    whereClauses.push('e.subcategory_id = ?');
    params.push(subcategoryId);
  }

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT e.*, c.name as category_name, s.name as subcategory_name
    FROM exercises e
    JOIN categories c ON c.id = e.category_id
    LEFT JOIN subcategories s ON s.id = e.subcategory_id
    ${whereSql}
    ORDER BY ${orderClause}
  `).all(...params) as Array<Record<string, unknown>>;

  let items = rows.map(mapExerciseRow);

  if (search) {
    items = items.filter(
      (ex) =>
        ex.title.toLowerCase().includes(search) ||
        ex.primaryMuscle.toLowerCase().includes(search) ||
        ex.secondaryMuscles.toLowerCase().includes(search) ||
        ex.equipment.toLowerCase().includes(search) ||
        ex.exerciseType.toLowerCase().includes(search) ||
        (ex.categoryName || '').toLowerCase().includes(search) ||
        (ex.subcategoryName || '').toLowerCase().includes(search)
    );
  }
  if (equipment) {
    items = items.filter((ex) => ex.equipment.toLowerCase().includes(equipment));
  }
  if (exerciseType) {
    items = items.filter((ex) => ex.exerciseType.toLowerCase() === exerciseType);
  }
  if (difficulty) {
    items = items.filter((ex) => ex.difficulty.toLowerCase() === difficulty);
  }

  res.json(items);
});

app.get('/api/exercises/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare(`
    SELECT e.*, c.name as category_name, s.name as subcategory_name
    FROM exercises e
    JOIN categories c ON c.id = e.category_id
    LEFT JOIN subcategories s ON s.id = e.subcategory_id
    WHERE e.id = ?
  `).get(id) as Record<string, unknown> | undefined;

  if (!row) return res.status(404).json({ error: 'Упражнение не найдено.' });
  if (!row.is_published && req.user?.role !== 'ADMIN') {
    return res.status(404).json({ error: 'Упражнение недоступно.' });
  }
  res.json(mapExerciseRow(row));
});

app.post('/api/exercises', requireAdmin, (req, res) => {
  const b = req.body || {};
  const categoryId = Number(b.categoryId);
  const subcategoryId = b.subcategoryId ? Number(b.subcategoryId) : null;
  const title = String(b.title || '').trim();
  const primaryMuscle = String(b.primaryMuscle || '').trim();
  const equipment = String(b.equipment || '').trim();

  if (!categoryId || !title || !primaryMuscle || !equipment) {
    return res.status(400).json({ error: 'Заполните обязательные поля: категория, название, основная мышца и оборудование.' });
  }

  const maxSortRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as max_sort FROM exercises').get() as { max_sort: number };
  const steps = Array.isArray(b.techniqueSteps) ? b.techniqueSteps.map(String).filter((s: string) => s.trim()) : [];

  const result = db.prepare(`
    INSERT INTO exercises (
      category_id, subcategory_id, title, primary_muscle, secondary_muscles,
      equipment, exercise_type, difficulty, cover_url, starting_position,
      technique_steps, breathing, amplitude, common_mistakes, trainer_tips,
      access_tier, sort_order, is_published
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    categoryId,
    subcategoryId,
    title,
    primaryMuscle,
    String(b.secondaryMuscles || '').trim(),
    equipment,
    String(b.exerciseType || 'Базовое').trim(),
    String(b.difficulty || 'Средний').trim(),
    String(b.coverUrl || '').trim(),
    String(b.startingPosition || '').trim(),
    JSON.stringify(steps),
    String(b.breathing || '').trim() || 'Выдох на усилие (на сокращённую позицию), вдох на растяжение.',
    String(b.amplitude || '').trim(),
    String(b.commonMistakes || '').trim(),
    String(b.trainerTips || '').trim(),
    String(b.accessTier || 'FREE'),
    Number(b.sortOrder ?? maxSortRow.max_sort + 1),
    b.isPublished === false ? 0 : 1
  );

  const newId = Number(result.lastInsertRowid);
  const created = db.prepare(`
    SELECT e.*, c.name as category_name, s.name as subcategory_name
    FROM exercises e
    JOIN categories c ON c.id = e.category_id
    LEFT JOIN subcategories s ON s.id = e.subcategory_id
    WHERE e.id = ?
  `).get(newId) as Record<string, unknown>;

  res.status(201).json(mapExerciseRow(created));
});

app.put('/api/exercises/reorder', requireAdmin, (req, res) => {
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
  const stmt = db.prepare('UPDATE exercises SET sort_order = ?, updated_at = datetime(\'now\') WHERE id = ?');
  orderedIds.forEach((id: number, idx: number) => {
    stmt.run(idx + 1, id);
  });
  res.json({ ok: true });
});

app.put('/api/exercises/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const steps = Array.isArray(b.techniqueSteps) ? b.techniqueSteps.map(String).filter((s: string) => s.trim()) : [];

  const info = db.prepare(`
    UPDATE exercises SET
      category_id = ?, subcategory_id = ?, title = ?, primary_muscle = ?,
      secondary_muscles = ?, equipment = ?, exercise_type = ?, difficulty = ?,
      cover_url = ?, starting_position = ?, technique_steps = ?, breathing = ?,
      amplitude = ?, common_mistakes = ?, trainer_tips = ?, access_tier = ?,
      sort_order = ?, is_published = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    Number(b.categoryId),
    b.subcategoryId ? Number(b.subcategoryId) : null,
    String(b.title || '').trim(),
    String(b.primaryMuscle || '').trim(),
    String(b.secondaryMuscles || '').trim(),
    String(b.equipment || '').trim(),
    String(b.exerciseType || 'Базовое').trim(),
    String(b.difficulty || 'Средний').trim(),
    String(b.coverUrl || '').trim(),
    String(b.startingPosition || '').trim(),
    JSON.stringify(steps),
    String(b.breathing || '').trim() || 'Выдох на усилие (на сокращённую позицию), вдох на растяжение.',
    String(b.amplitude || '').trim(),
    String(b.commonMistakes || '').trim(),
    String(b.trainerTips || '').trim(),
    String(b.accessTier || 'FREE'),
    Number(b.sortOrder || 0),
    b.isPublished === false ? 0 : 1,
    id
  );

  if (info.changes === 0) return res.status(404).json({ error: 'Упражнение не найдено.' });
  const updated = db.prepare(`
    SELECT e.*, c.name as category_name, s.name as subcategory_name
    FROM exercises e
    JOIN categories c ON c.id = e.category_id
    LEFT JOIN subcategories s ON s.id = e.subcategory_id
    WHERE e.id = ?
  `).get(id) as Record<string, unknown>;
  res.json(mapExerciseRow(updated));
});

app.delete('/api/exercises/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const mediaList = db.prepare('SELECT storage_path FROM exercise_media WHERE exercise_id = ?').all(id) as Array<{ storage_path: string }>;
  for (const m of mediaList) {
    const safePath = isSafeMediaPath(m.storage_path);
    if (safePath && fs.existsSync(safePath)) {
      fs.unlinkSync(safePath);
    }
  }
  db.prepare('DELETE FROM exercises WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// 4. REAL VIDEO & PHOTO UPLOAD + PROTECTED STREAMING
// ==========================================

app.post('/api/upload', requireAdmin, (req, res) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка загрузки файла на сервер.';
      return res.status(400).json({ error: msg });
    }
    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: 'Файл не был передан.' });
    }

    const mediaType: 'video' | 'image' = ALLOWED_VIDEO_MIMES.has(file.mimetype) ? 'video' : 'image';
    const exerciseId = req.body?.exerciseId ? Number(req.body.exerciseId) : null;
    const title = String(req.body?.title || file.originalname || '').trim();
    const isPrivate = req.body?.isPrivate === 'false' ? 0 : 1;

    // Decode UTF-8 original filename cleanly (multer often decodes latin1)
    let decodedOriginal = file.originalname;
    try {
      decodedOriginal = Buffer.from(file.originalname, 'latin1').toString('utf8');
    } catch {
      decodedOriginal = file.originalname;
    }

    if (exerciseId) {
      const info = db.prepare(`
        INSERT INTO exercise_media (exercise_id, media_type, title, file_name, storage_path, mime_type, file_size, is_private)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        exerciseId,
        mediaType,
        title || decodedOriginal,
        decodedOriginal,
        file.filename,
        file.mimetype,
        file.size,
        isPrivate
      );
      const mediaId = Number(info.lastInsertRowid);

      // If image uploaded as cover, optionally set coverUrl if exercise has none
      if (mediaType === 'image' && req.body?.setAsCover === 'true') {
        db.prepare('UPDATE exercises SET cover_url = ? WHERE id = ?').run(`/api/media/stream/${mediaId}`, exerciseId);
      }

      return res.status(201).json({
        id: mediaId,
        exerciseId,
        mediaType,
        title: title || decodedOriginal,
        fileName: decodedOriginal,
        mimeType: file.mimetype,
        fileSize: file.size,
        isPrivate: Boolean(isPrivate),
        url: `/api/media/stream/${mediaId}`,
      });
    }

    // Standalone upload (e.g., cover image or temporary attachment before exercise creation)
    // Store in exercise_media only when linked, OR return standalone secure file handle
    // To keep all media access-controlled, let's support cover uploads via /api/media/cover/:filename (images only)
    res.status(201).json({
      mediaType,
      fileName: decodedOriginal,
      storageFile: file.filename,
      mimeType: file.mimetype,
      fileSize: file.size,
      url: mediaType === 'image' ? `/api/media/cover/${file.filename}` : null,
    });
  });
});

app.post('/api/exercises/:id/attach-media', requireAdmin, (req, res) => {
  const exerciseId = Number(req.params.id);
  const { storageFile, fileName, mimeType, fileSize, mediaType, title, isPrivate } = req.body || {};
  if (!storageFile || !fileName) {
    return res.status(400).json({ error: 'Отсутствуют данные загруженного файла.' });
  }
  const safePath = isSafeMediaPath(String(storageFile));
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'Загруженный файл не найден на сервере.' });
  }

  const info = db.prepare(`
    INSERT INTO exercise_media (exercise_id, media_type, title, file_name, storage_path, mime_type, file_size, is_private)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    exerciseId,
    mediaType === 'image' ? 'image' : 'video',
    String(title || fileName),
    String(fileName),
    path.basename(safePath),
    String(mimeType || 'video/mp4'),
    Number(fileSize || 0),
    isPrivate === false ? 0 : 1
  );

  const mediaId = Number(info.lastInsertRowid);
  res.status(201).json({
    id: mediaId,
    exerciseId,
    mediaType: mediaType === 'image' ? 'image' : 'video',
    title: String(title || fileName),
    fileName: String(fileName),
    mimeType: String(mimeType || 'video/mp4'),
    fileSize: Number(fileSize || 0),
    isPrivate: isPrivate !== false,
    url: `/api/media/stream/${mediaId}`,
  });
});

app.get('/api/admin/media', requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT em.*, e.title as exercise_title, c.name as category_name
    FROM exercise_media em
    JOIN exercises e ON e.id = em.exercise_id
    JOIN categories c ON c.id = e.category_id
    ORDER BY em.created_at DESC, em.id DESC
  `).all() as Array<Record<string, unknown>>;

  res.json(
    rows.map((m) => ({
      id: Number(m.id),
      exerciseId: Number(m.exercise_id),
      exerciseTitle: String(m.exercise_title),
      categoryName: String(m.category_name),
      mediaType: m.media_type,
      title: String(m.title || ''),
      fileName: String(m.file_name),
      mimeType: String(m.mime_type),
      fileSize: Number(m.file_size),
      isPrivate: Boolean(m.is_private),
      url: `/api/media/stream/${m.id}`,
      createdAt: String(m.created_at),
    }))
  );
});

app.delete('/api/media/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT storage_path FROM exercise_media WHERE id = ?').get(id) as { storage_path: string } | undefined;
  if (!row) return res.status(404).json({ error: 'Медиафайл не найден.' });
  const safePath = isSafeMediaPath(row.storage_path);
  if (safePath && fs.existsSync(safePath)) {
    fs.unlinkSync(safePath);
  }
  db.prepare('DELETE FROM exercise_media WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Serve cover images safely (only image files inside UPLOADS_DIR)
app.get('/api/media/cover/:filename', (req, res) => {
  const safePath = isSafeMediaPath(req.params.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'Изображение не найдено.' });
  }
  const ext = path.extname(safePath).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    return res.status(403).json({ error: 'Доступ разрешён только для изображений.' });
  }
  res.sendFile(safePath);
});

// Protected video/media streaming endpoint with HTTP Range (206 Partial Content) + access control
app.get('/api/media/stream/:id', (req, res) => {
  const id = Number(req.params.id);
  const media = db.prepare(`
    SELECT em.*, e.access_tier
    FROM exercise_media em
    JOIN exercises e ON e.id = em.exercise_id
    WHERE em.id = ?
  `).get(id) as Record<string, unknown> | undefined;

  if (!media) {
    return res.status(404).json({ error: 'Видео или материал не найден.' });
  }

  const user = resolveAuthUser(req) || undefined;
  const requiredTier = String(media.access_tier || 'FREE') as AccessTier;
  const isPrivate = Boolean(media.is_private);

  // Enforce private media & tier protection:
  // If media is marked private (default for videos), require an authenticated user with valid tier OR assigned program
  if (isPrivate) {
    if (!user) {
      return res.status(401).json({ error: 'Войдите в личный кабинет для просмотра защищённых видеоматериалов.' });
    }
    let hasAccess = canUserAccessTier(user, requiredTier);
    if (!hasAccess && user.role === 'CLIENT') {
      // Check if this exercise is in any of the client's assigned programs
      const assigned = db.prepare(`
        SELECT 1 FROM program_assignments pa
        JOIN program_days pd ON pd.program_id = pa.program_id
        JOIN program_exercises pe ON pe.program_day_id = pd.id
        WHERE pa.client_id = ? AND pe.exercise_id = ?
        LIMIT 1
      `).get(user.id, Number(media.exercise_id));
      if (assigned) hasAccess = true;
    }
    if (!hasAccess) {
      return res.status(403).json({ error: 'Ваш текущий тариф не включает доступ к этому видеоматериалу.' });
    }
  }

  const safePath = isSafeMediaPath(String(media.storage_path));
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'Файл на диске не найден.' });
  }

  const stat = fs.statSync(safePath);
  const fileSize = stat.size;
  const mimeType = String(media.mime_type || 'video/mp4');
  const range = req.headers.range;

  res.setHeader('Cache-Control', 'private, no-store');

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    if (Number.isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': mimeType,
    });
    fs.createReadStream(safePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': mimeType,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(safePath).pipe(res);
  }
});

// ==========================================
// 5. WORKOUT PROGRAMS & BUILDER
// ==========================================

app.get('/api/programs', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT id FROM programs ORDER BY updated_at DESC, id DESC').all() as Array<{ id: number }>;
  const programs = rows.map((r) => getFullProgram(r.id)).filter(Boolean);
  res.json(programs);
});

app.post('/api/programs', requireAdmin, (req: AuthRequest, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Укажите название программы.' });

  const info = db.prepare(`
    INSERT INTO programs (title, description, duration_weeks, goal, access_tier, is_template, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    title,
    String(b.description || '').trim(),
    Number(b.durationWeeks || 4),
    String(b.goal || '').trim(),
    String(b.accessTier || 'CLIENT_ACTIVE'),
    b.isTemplate === false ? 0 : 1,
    req.user!.id
  );

  const progId = Number(info.lastInsertRowid);
  const days = Array.isArray(b.days) ? b.days : [];
  saveProgramDays(progId, days);
  res.status(201).json(getFullProgram(progId));
});

app.put('/api/programs/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Название программы обязательно.' });

  const info = db.prepare(`
    UPDATE programs SET
      title = ?, description = ?, duration_weeks = ?, goal = ?, access_tier = ?,
      is_template = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    title,
    String(b.description || '').trim(),
    Number(b.durationWeeks || 4),
    String(b.goal || '').trim(),
    String(b.accessTier || 'CLIENT_ACTIVE'),
    b.isTemplate === false ? 0 : 1,
    id
  );
  if (info.changes === 0) return res.status(404).json({ error: 'Программа не найдена.' });

  if (Array.isArray(b.days)) {
    db.prepare('DELETE FROM program_days WHERE program_id = ?').run(id);
    saveProgramDays(id, b.days);
  }
  res.json(getFullProgram(id));
});

app.delete('/api/programs/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM programs WHERE id = ?').run(id);
  res.json({ ok: true });
});

function saveProgramDays(programId: number, days: Array<Record<string, unknown>>) {
  const insertDay = db.prepare(`
    INSERT INTO program_days (program_id, week_number, day_number, title, notes, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertEx = db.prepare(`
    INSERT INTO program_exercises (
      program_day_id, exercise_id, sets_count, reps_range, working_weight,
      rest_seconds, trainer_comment, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  days.forEach((day, dIdx) => {
    const dayRes = insertDay.run(
      programId,
      Number(day.weekNumber || 1),
      Number(day.dayNumber || dIdx + 1),
      String(day.title || `Тренировка ${dIdx + 1}`).trim(),
      String(day.notes || '').trim(),
      dIdx + 1
    );
    const dayId = Number(dayRes.lastInsertRowid);
    const exercises = Array.isArray(day.exercises) ? day.exercises : [];
    exercises.forEach((ex: Record<string, unknown>, eIdx: number) => {
      if (!ex.exerciseId) return;
      insertEx.run(
        dayId,
        Number(ex.exerciseId),
        Number(ex.setsCount || 3),
        String(ex.repsRange || '10–12').trim(),
        String(ex.workingWeight || 'Подбор по ощущениям').trim(),
        Number(ex.restSeconds || 90),
        String(ex.trainerComment || '').trim(),
        eIdx + 1
      );
    });
  });
}

// ==========================================
// 6. USERS, CLIENTS & ASSIGNMENTS
// ==========================================

app.get('/api/users', requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT id, login, email, full_name, role, access_tier, is_active, notes, invite_token, created_at
    FROM users
    ORDER BY role ASC, created_at DESC
  `).all() as Array<Record<string, unknown>>;

  res.json(
    rows.map((u) => ({
      id: Number(u.id),
      login: String(u.login),
      email: String(u.email || ''),
      fullName: String(u.full_name),
      role: String(u.role) as UserRole,
      accessTier: String(u.access_tier) as AccessTier,
      isActive: Boolean(u.is_active),
      notes: String(u.notes || ''),
      inviteToken: u.invite_token ? String(u.invite_token) : null,
      createdAt: String(u.created_at),
    }))
  );
});

app.post('/api/users', requireAdmin, (req, res) => {
  const b = req.body || {};
  const login = String(b.login || '').trim().toLowerCase();
  const email = String(b.email || '').trim().toLowerCase();
  const fullName = String(b.fullName || '').trim();
  const password = String(b.password || '');
  const role = (['ADMIN', 'CLIENT', 'FUTURE_STUDENT'].includes(b.role) ? b.role : 'CLIENT') as UserRole;
  const accessTier = (['FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP'].includes(b.accessTier)
    ? b.accessTier
    : role === 'CLIENT'
      ? 'CLIENT_ACTIVE'
      : 'FREE') as AccessTier;

  if (login.length < 3 || fullName.length < 2 || password.length < 6) {
    return res.status(400).json({ error: 'Укажите имя, логин (от 3 символов) и пароль (от 6 символов).' });
  }

  const exists = db.prepare('SELECT id FROM users WHERE lower(login) = ?').get(login);
  if (exists) return res.status(409).json({ error: 'Пользователь с таким логином уже существует.' });

  const inviteToken = crypto.randomBytes(6).toString('hex');
  const info = db.prepare(`
    INSERT INTO users (login, email, full_name, password_hash, role, access_tier, is_active, notes, invite_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    login,
    email,
    fullName,
    hashPassword(password),
    role,
    accessTier,
    b.isActive === false ? 0 : 1,
    String(b.notes || '').trim(),
    inviteToken
  );

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    login,
    email,
    fullName,
    role,
    accessTier,
    isActive: b.isActive !== false,
    notes: String(b.notes || '').trim(),
    inviteToken,
    createdAt: new Date().toISOString(),
  });
});

app.put('/api/users/:id', requireAdmin, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({ error: 'Пользователь не найден.' });

  const fullName = String(b.fullName ?? existing.full_name).trim();
  const email = String(b.email ?? existing.email).trim().toLowerCase();
  const role = (['ADMIN', 'CLIENT', 'FUTURE_STUDENT'].includes(b.role) ? b.role : existing.role) as UserRole;
  const accessTier = (['FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP'].includes(b.accessTier)
    ? b.accessTier
    : existing.access_tier) as AccessTier;
  const isActive = b.isActive !== undefined ? (b.isActive ? 1 : 0) : Number(existing.is_active);
  const notes = String(b.notes ?? existing.notes).trim();

  if (id === req.user!.id && (!isActive || role !== 'ADMIN')) {
    return res.status(400).json({ error: 'Нельзя деактивировать собственный аккаунт администратора.' });
  }

  db.prepare(`
    UPDATE users SET full_name = ?, email = ?, role = ?, access_tier = ?, is_active = ?, notes = ?
    WHERE id = ?
  `).run(fullName, email, role, accessTier, isActive, notes, id);

  if (b.newPassword && String(b.newPassword).length >= 6) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(b.newPassword)), id);
  }

  res.json({ ok: true });
});

app.delete('/api/users/:id', requireAdmin, (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) {
    return res.status(400).json({ error: 'Нельзя удалить собственный аккаунт администратора.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/assignments', requireAuth, (req: AuthRequest, res) => {
  const isAdmin = req.user!.role === 'ADMIN';
  const rows = isAdmin
    ? (db.prepare(`
        SELECT pa.*, u.full_name as client_name, u.login as client_login
        FROM program_assignments pa
        JOIN users u ON u.id = pa.client_id
        ORDER BY pa.created_at DESC
      `).all() as Array<Record<string, unknown>>)
    : (db.prepare(`
        SELECT pa.*, u.full_name as client_name, u.login as client_login
        FROM program_assignments pa
        JOIN users u ON u.id = pa.client_id
        WHERE pa.client_id = ?
        ORDER BY pa.created_at DESC
      `).all(req.user!.id) as Array<Record<string, unknown>>);

  const mapped = rows.map((row) => {
    const program = getFullProgram(Number(row.program_id));
    const completions = db.prepare(`
      SELECT * FROM workout_completions
      WHERE assignment_id = ?
      ORDER BY completed_at DESC
    `).all(Number(row.id)) as Array<Record<string, unknown>>;

    return {
      id: Number(row.id),
      programId: Number(row.program_id),
      clientId: Number(row.client_id),
      clientName: String(row.client_name),
      clientLogin: String(row.client_login),
      status: String(row.status) as 'active' | 'completed' | 'paused',
      startDate: String(row.start_date),
      trainerNote: String(row.trainer_note || ''),
      createdAt: String(row.created_at),
      program,
      completions: completions.map((c) => ({
        id: Number(c.id),
        assignmentId: Number(c.assignment_id),
        programDayId: Number(c.program_day_id),
        clientId: Number(c.client_id),
        completedAt: String(c.completed_at),
        clientComment: String(c.client_comment || ''),
        feelingRating: Number(c.feeling_rating || 5),
      })),
    };
  }).filter((a) => a.program !== null);

  res.json(mapped);
});

app.post('/api/assignments', requireAdmin, (req: AuthRequest, res) => {
  const programId = Number(req.body?.programId);
  const clientId = Number(req.body?.clientId);
  const startDate = String(req.body?.startDate || new Date().toISOString().slice(0, 10));
  const trainerNote = String(req.body?.trainerNote || '').trim();

  if (!programId || !clientId) {
    return res.status(400).json({ error: 'Выберите клиента и программу.' });
  }

  const info = db.prepare(`
    INSERT INTO program_assignments (program_id, client_id, assigned_by, status, start_date, trainer_note)
    VALUES (?, ?, ?, 'active', ?, ?)
  `).run(programId, clientId, req.user!.id, startDate, trainerNote);

  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.delete('/api/assignments/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM program_assignments WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/completions', requireAuth, (req: AuthRequest, res) => {
  const assignmentId = Number(req.body?.assignmentId);
  const programDayId = Number(req.body?.programDayId);
  const clientComment = String(req.body?.clientComment || '').trim();
  const feelingRating = Math.min(5, Math.max(1, Number(req.body?.feelingRating || 5)));

  const assignment = db.prepare('SELECT client_id FROM program_assignments WHERE id = ?').get(assignmentId) as
    | { client_id: number }
    | undefined;
  if (!assignment) return res.status(404).json({ error: 'Назначение не найдено.' });
  if (assignment.client_id !== req.user!.id && req.user!.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Вы можете отмечать только свои тренировки.' });
  }

  const info = db.prepare(`
    INSERT INTO workout_completions (assignment_id, program_day_id, client_id, client_comment, feeling_rating)
    VALUES (?, ?, ?, ?, ?)
  `).run(assignmentId, programDayId, assignment.client_id, clientComment, feelingRating);

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    assignmentId,
    programDayId,
    clientId: assignment.client_id,
    completedAt: new Date().toISOString(),
    clientComment,
    feelingRating,
  });
});

// ==========================================
// 7. KNOWLEDGE BASE, MEMOS & MONETIZATION ARCHITECTURE
// ==========================================

app.get('/api/articles', (req: AuthRequest, res) => {
  const isAdmin = req.user?.role === 'ADMIN';
  const rows = (isAdmin
    ? db.prepare('SELECT * FROM articles ORDER BY sort_order ASC, created_at DESC').all()
    : db.prepare('SELECT * FROM articles WHERE is_published = 1 ORDER BY sort_order ASC, created_at DESC').all()) as Array<Record<string, unknown>>;

  res.json(
    rows.map((a) => ({
      id: Number(a.id),
      category: String(a.category),
      title: String(a.title),
      summary: String(a.summary || ''),
      content: String(a.content),
      coverUrl: String(a.cover_url || ''),
      accessTier: String(a.access_tier || 'FREE') as AccessTier,
      isPublished: Boolean(a.is_published),
      sortOrder: Number(a.sort_order || 0),
      createdAt: String(a.created_at),
      updatedAt: String(a.updated_at),
    }))
  );
});

app.post('/api/articles', requireAdmin, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const category = String(b.category || '').trim();
  const content = String(b.content || '').trim();
  if (!title || !category || !content) {
    return res.status(400).json({ error: 'Заполните категорию, заголовок и текст статьи.' });
  }
  const info = db.prepare(`
    INSERT INTO articles (category, title, summary, content, cover_url, access_tier, is_published, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    category,
    title,
    String(b.summary || '').trim(),
    content,
    String(b.coverUrl || '').trim(),
    String(b.accessTier || 'FREE'),
    b.isPublished === false ? 0 : 1,
    Number(b.sortOrder || 99)
  );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/articles/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  db.prepare(`
    UPDATE articles SET category = ?, title = ?, summary = ?, content = ?, cover_url = ?, access_tier = ?, is_published = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(b.category || '').trim(),
    String(b.title || '').trim(),
    String(b.summary || '').trim(),
    String(b.content || '').trim(),
    String(b.coverUrl || '').trim(),
    String(b.accessTier || 'FREE'),
    b.isPublished === false ? 0 : 1,
    id
  );
  res.json({ ok: true });
});

app.delete('/api/articles/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM articles WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/memos', (_req, res) => {
  const rows = db.prepare('SELECT * FROM memos ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;
  res.json(
    rows.map((m) => ({
      id: Number(m.id),
      title: String(m.title),
      category: String(m.category),
      content: String(m.content),
      accessTier: String(m.access_tier || 'FREE') as AccessTier,
      sortOrder: Number(m.sort_order || 0),
      createdAt: String(m.created_at),
      updatedAt: String(m.updated_at),
    }))
  );
});

app.post('/api/memos', requireAdmin, (req, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const content = String(b.content || '').trim();
  if (!title || !content) return res.status(400).json({ error: 'Укажите заголовок и текст памятки.' });
  const info = db.prepare(`
    INSERT INTO memos (title, category, content, access_tier, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `).run(title, String(b.category || 'Инструкции').trim(), content, String(b.accessTier || 'FREE'), Number(b.sortOrder || 99));
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/memos/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  db.prepare(`
    UPDATE memos SET title = ?, category = ?, content = ?, access_tier = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(String(b.title || '').trim(), String(b.category || 'Инструкции').trim(), String(b.content || '').trim(), String(b.accessTier || 'FREE'), id);
  res.json({ ok: true });
});

app.delete('/api/memos/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM memos WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/monetization/products', (_req, res) => {
  const rows = db.prepare('SELECT * FROM monetization_products ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  res.json(
    rows.map((p) => ({
      id: Number(p.id),
      title: String(p.title),
      productType: String(p.product_type),
      description: String(p.description || ''),
      priceRub: Number(p.price_rub || 0),
      tierCode: String(p.tier_code) as AccessTier,
      isActive: Boolean(p.is_active),
    }))
  );
});

// ==========================================
// 8. VITE / PRODUCTION STATIC SERVING
// ==========================================

async function startServer() {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DAMALOVE FIT server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
