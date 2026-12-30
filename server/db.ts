import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { seedExtendedCatalog } from './seedCatalog.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.resolve(DATA_DIR, 'damalove.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      login TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'CLIENT', 'FUTURE_STUDENT')),
      access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP')),
      is_active INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      invite_token TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subcategories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (category_id, name)
    );

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      subcategory_id INTEGER REFERENCES subcategories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      primary_muscle TEXT NOT NULL,
      secondary_muscles TEXT NOT NULL DEFAULT '',
      equipment TEXT NOT NULL,
      exercise_type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      cover_url TEXT NOT NULL DEFAULT '',
      starting_position TEXT NOT NULL DEFAULT '',
      technique_steps TEXT NOT NULL DEFAULT '[]',
      breathing TEXT NOT NULL DEFAULT '',
      amplitude TEXT NOT NULL DEFAULT '',
      common_mistakes TEXT NOT NULL DEFAULT '',
      trainer_tips TEXT NOT NULL DEFAULT '',
      access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS exercise_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
      media_type TEXT NOT NULL CHECK (media_type IN ('video', 'image')),
      title TEXT NOT NULL DEFAULT '',
      file_name TEXT NOT NULL,
      storage_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      is_private INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      duration_weeks INTEGER NOT NULL DEFAULT 4,
      goal TEXT NOT NULL DEFAULT '',
      access_tier TEXT NOT NULL DEFAULT 'CLIENT_ACTIVE' CHECK (access_tier IN ('FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP')),
      is_template INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS program_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      week_number INTEGER NOT NULL DEFAULT 1,
      day_number INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS program_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_day_id INTEGER NOT NULL REFERENCES program_days(id) ON DELETE CASCADE,
      exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
      sets_count INTEGER NOT NULL DEFAULT 3,
      reps_range TEXT NOT NULL DEFAULT '10-12',
      working_weight TEXT NOT NULL DEFAULT 'Подбор по ощущениям',
      rest_seconds INTEGER NOT NULL DEFAULT 90,
      trainer_comment TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS program_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
      start_date TEXT NOT NULL DEFAULT (date('now')),
      trainer_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workout_completions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER NOT NULL REFERENCES program_assignments(id) ON DELETE CASCADE,
      program_day_id INTEGER NOT NULL REFERENCES program_days(id) ON DELETE CASCADE,
      client_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      client_comment TEXT NOT NULL DEFAULT '',
      feeling_rating INTEGER NOT NULL DEFAULT 5
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      cover_url TEXT NOT NULL DEFAULT '',
      access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP')),
      is_published INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS memos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Инструкции',
      content TEXT NOT NULL,
      access_tier TEXT NOT NULL DEFAULT 'FREE' CHECK (access_tier IN ('FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP')),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS monetization_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      product_type TEXT NOT NULL CHECK (product_type IN ('COURSE', 'SUBSCRIPTION', 'LIBRARY_ACCESS', 'PROGRAM_PACK')),
      description TEXT NOT NULL DEFAULT '',
      price_rub INTEGER NOT NULL DEFAULT 0,
      tier_code TEXT NOT NULL CHECK (tier_code IN ('FREE', 'CLIENT_ACTIVE', 'COURSE_PRO', 'VIP')),
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  const catCount = (db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as { cnt: number }).cnt;
  if (catCount === 0) {
    const taxonomy: Array<{ name: string; slug: string; description: string; subs: string[] }> = [
      {
        name: 'СПИНА',
        slug: 'spina',
        description: 'Формирование красивой осанки, проработка широчайших мышц и разгибателей спины.',
        subs: ['Вертикальные тяги', 'Горизонтальные тяги', 'Изоляция широчайших', 'Разгибатели спины'],
      },
      {
        name: 'ГРУДЬ',
        slug: 'grud',
        description: 'Укрепление грудных мышц и стабильности плечевого пояса.',
        subs: ['Жимовые упражнения', 'Сведения рук', 'Отжимания'],
      },
      {
        name: 'ПЛЕЧИ',
        slug: 'plechi',
        description: 'Скульптурирование переднего, среднего и заднего пучков дельтовидных мышц.',
        subs: ['Передняя дельта', 'Средняя дельта', 'Задняя дельта'],
      },
      {
        name: 'БИЦЕПС',
        slug: 'biceps',
        description: 'Прицельная проработка сгибателей плеча и предплечья.',
        subs: ['Сгибания с гантелями', 'Сгибания со штангой', 'Упражнения на блоках', 'Упражнения на скамье Скотта'],
      },
      {
        name: 'ТРИЦЕПС',
        slug: 'triceps',
        description: 'Тонус и рельеф задней поверхности руки.',
        subs: ['Разгибания на блоках', 'Разгибания из-за головы', 'Французские жимы', 'Жимовые упражнения'],
      },
      {
        name: 'ЯГОДИЦЫ',
        slug: 'yagodicy',
        description: 'Биомеханически выверенная работа на большую, среднюю и малую ягодичные мышцы.',
        subs: ['Разгибание бедра', 'Отведение бедра', 'Приседания', 'Выпады', 'Ягодичный мост', 'Тяговые упражнения'],
      },
      {
        name: 'КВАДРИЦЕПС',
        slug: 'kvadriceps',
        description: 'Силовые и изолированные движения для передней поверхности бедра.',
        subs: ['Приседания', 'Жимовые упражнения', 'Разгибания ног', 'Выпады'],
      },
      {
        name: 'БИЦЕПС БЕДРА',
        slug: 'biceps-bedra',
        description: 'Эстетика и сила задней цепи бедра.',
        subs: ['Сгибания ног', 'Румынская тяга', 'Становая тяга', 'Другие упражнения на заднюю поверхность бедра'],
      },
      {
        name: 'ПРИВОДЯЩИЕ И ОТВОДЯЩИЕ МЫШЦЫ',
        slug: 'privodyashie-otvodyashie',
        description: 'Баланс тазобедренного сустава, внутренняя и внешняя поверхность бедра.',
        subs: ['Приведение бедра', 'Отведение бедра'],
      },
      {
        name: 'ИКРЫ',
        slug: 'ikry',
        description: 'Проработка икроножной и камбаловидной мышц голени.',
        subs: ['Подъёмы на носки стоя', 'Подъёмы на носки сидя', 'Подъёмы на носки в тренажёре'],
      },
      {
        name: 'ПРЕСС И КОР',
        slug: 'press-i-kor',
        description: 'Функциональная стабильность корпуса, глубокие мышцы живота и антиротация.',
        subs: ['Скручивания', 'Подъёмы ног', 'Стабилизационные упражнения', 'Антиротационные упражнения'],
      },
    ];

    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)'
    );
    const insertSub = db.prepare(
      'INSERT INTO subcategories (category_id, name, sort_order) VALUES (?, ?, ?)'
    );

    const catMap = new Map<string, number>();
    const subMap = new Map<string, number>();

    taxonomy.forEach((cat, idx) => {
      const res = insertCat.run(cat.name, cat.slug, cat.description, idx + 1);
      const catId = Number(res.lastInsertRowid);
      catMap.set(cat.name, catId);
      cat.subs.forEach((subName, sIdx) => {
        const subRes = insertSub.run(catId, subName, sIdx + 1);
        subMap.set(`${cat.name}::${subName}`, Number(subRes.lastInsertRowid));
      });
    });

    // Seed initial foundational exercises with full Russian methodology
    const insertEx = db.prepare(`
      INSERT INTO exercises (
        category_id, subcategory_id, title, primary_muscle, secondary_muscles,
        equipment, exercise_type, difficulty, cover_url, starting_position,
        technique_steps, breathing, amplitude, common_mistakes, trainer_tips,
        access_tier, sort_order, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const ex1 = insertEx.run(
      catMap.get('ЯГОДИЦЫ')!,
      subMap.get('ЯГОДИЦЫ::Ягодичный мост')!,
      'Ягодичный мост со штангой от скамьи (Hip Thrust)',
      'Большая ягодичная мышца',
      'Задняя поверхность бедра, квадрицепсы, мышцы кора',
      'Штанга, горизонтальная скамья, мягкий валик',
      'Базовое',
      'Средний',
      '/src/assets/images/exercise_glutes_cover_1795450895314.jpg',
      'Сядьте на пол спиной к скамье, опора лопатками на край скамьи. Стопы на ширине плеч, носки слегка развёрнуты. В верхней точке голень должна быть строго вертикальна.',
      JSON.stringify([
        'Расположите штангу с мягким валиком в складке тазобедренного сустава и придерживайте гриф руками.',
        'Напрягите мышцы кора, слегка подкрутите таз в нейтраль и сфокусируйтесь на взгляде вперёд (подбородок слегка прижат к груди).',
        'Отталкиваясь пятками от пола, вытолкните таз вверх за счёт сокращения ягодичных мышц до полной прямой линии корпус–бёдра.',
        'Сделайте осознанную паузу в верхней точке на 1–2 секунды, максимально сжимая ягодицы без прогиба в пояснице.',
        'Подконтрольно опустите таз вниз до лёгкого растяжения ягодичных, сохраняя напряжение в рабочей мышце.'
      ]),
      'Вдох на опускании таза вниз, мощный контролируемый выдох при подъёме штанги вверх.',
      'Полная контролируемая амплитуда до параллели корпуса с полом. Избегайте переразгибания в поясничном отделе.',
      'Переразгибание поясницы вместо работы тазом; запрокидывание головы назад; завал коленей внутрь; отрыв пяток от пола.',
      'Представьте, что вы толкаете пол вниз пятками, а не поднимаете вес поясницей. Подложите резиновую ленту выше колен для дополнительного контроля отведения.',
      'FREE',
      1
    );

    const ex2 = insertEx.run(
      catMap.get('СПИНА')!,
      subMap.get('СПИНА::Вертикальные тяги')!,
      'Вертикальная тяга верхнего блока широким хватом',
      'Широчайшие мышцы спины',
      'Большая и малая круглые мышцы, ромбовидные, средняя и нижняя трапеция, бицепс',
      'Тренажёр верхний блок, широкая рукоять',
      'Базовое',
      'Начальный',
      '/src/assets/images/exercise_back_cover_1795450896121.jpg',
      'Сядьте в тренажёр, плотно зафиксируйте бёдра под валиками. Возьмитесь за рукоять чуть шире плеч закрытым или открытым хватом, грудная клетка раскрыта.',
      JSON.stringify([
        'Опустите и слегка сведите лопатки вниз (депрессия лопаток) до начала сгибания рук.',
        'Направляйте локти строго вниз и немного вперёд к бокам корпуса, тяните рукоять к верхней части груди.',
        'В нижней точке задержитесь на 1 секунду, ощущая плотное сокращение широчайших мышц без подъёма плеч к ушам.',
        'Медленно верните рукоять вверх в исходное положение, позволяя широчайшим плавно растянуться в верхней точке.'
      ]),
      'Выдох на тяговом усилии вниз, плавный вдох при возврате рукояти наверх.',
      'От полного контролируемого вытяжения рук сверху до уровня ключиц/верхней части груди снизу.',
      'Использование инерции корпуса (сильное раскачивание назад); тяга за счёт бицепсов при поднятых плечах; заведение грифа за голову.',
      'Думайте о кистях как о крюках, а движение начинайте с опускания плеч и локтей к тазовым костям.',
      'FREE',
      2
    );

    const ex3 = insertEx.run(
      catMap.get('БИЦЕПС БЕДРА')!,
      subMap.get('БИЦЕПС БЕДРА::Румынская тяга')!,
      'Румынская тяга с гантелями',
      'Двуглавая мышца бедра (бицепс бедра)',
      'Большая ягодичная мышца, полусухожильная, разгибатели спины',
      'Гантели',
      'Базовое',
      'Средний',
      '/src/assets/images/hero_damalove_studio_1795450895158.jpg',
      'Встаньте прямо, стопы на ширине таза, колени мягкие (слегка согнуты и зафиксированы под одним углом). Гантели держите перед бёдрами, плечи отведены назад.',
      JSON.stringify([
        'Начните движение строго с отведения таза назад, будто хотите коснуться ягодицами стены позади вас.',
        'Опускайте гантели вдоль передней поверхности бёдер и голеней, сохраняя спину идеально нейтральной.',
        'Дойдите до точки максимального растяжения задней поверхности бедра (обычно середина голени) без округления поясницы.',
        'Почувствовав натяжение бицепса бедра, за счёт сжатия ягодиц и задней цепи верните таз вперёд в исходное положение.'
      ]),
      'Плавный вдох при отведении таза назад и наклоне, уверенный выдох при выпрямлении корпуса.',
      'Индивидуальная амплитуда до момента, пока таз продолжает двигаться назад без потери нейтрали поясницы.',
      'Слишком глубокий наклон с округлением спины; приседание в коленях вместо тазобедренного сгибания; отведение гантелей далеко от ног.',
      'Гантели всегда «скользят» близко к ногам. В верхней точке не переразгибайте поясницу — просто сожмите ягодицы.',
      'FREE',
      3
    );

    const ex4 = insertEx.run(
      catMap.get('ПЛЕЧИ')!,
      subMap.get('ПЛЕЧИ::Средняя дельта')!,
      'Отведение гантелей в стороны (махи на среднюю дельту)',
      'Средний пучок дельтовидной мышцы',
      'Надостная мышца, верхняя трапеция (стабилизация)',
      'Гантели',
      'Изолирующее',
      'Начальный',
      '/src/assets/images/trainer_portrait_1795450895257.jpg',
      'Встаньте прямо, стопы на ширине таза, корпус слегка наклонён вперёд (на 5–10 градусов). Гантели в руках у бёдер, локти мягко согнуты.',
      JSON.stringify([
        'Зафиксируйте лопатки в нейтральном положении без задирания плеч к ушам.',
        'Выводите гантели через стороны в плоскости лопаток (примерно 30 градусов вперёд от линии корпуса) до уровня чуть ниже плеч.',
        'Представьте, что вы вытягиваете руки в стороны, а не поднимаете их вверх.',
        'Медленно и подконтрольно опускайте гантели вниз в течение 2–3 секунд, не бросая руки в нижней точке.'
      ]),
      'Выдох при отведении рук в стороны, спокойный вдох на опускании.',
      'До параллели плечевой кости с полом (выше включается верхняя трапеция).',
      'Подъём трапецией и раскачка корпусом; разворот кисти мизинцем слишком высоко вверх с дискомфортом в плечевом суставе.',
      'Берите лёгкий и средний вес, чтобы работать чисто в целевой мышце без читинга.',
      'FREE',
      4
    );

    const ex5 = insertEx.run(
      catMap.get('ПРЕСС И КОР')!,
      subMap.get('ПРЕСС И КОР::Антиротационные упражнения')!,
      'Жим Паллофа в блочном тренажёре (Антиротация кора)',
      'Косые и поперечная мышцы живота',
      'Прямая мышца живота, стабилизаторы таза и позвоночника',
      'Кроссовер (блочный тренажёр), D-образная рукоять',
      'Стабилизационное',
      'Начальный',
      '/src/assets/images/knowledge_anatomy_cover_1795450896350.jpg',
      'Встаньте боком к блоку, удерживая рукоять обеими руками на уровне центра груди. Отойдите на шаг, создав натяжение троса. Колени слегка мягкие, корпус ровный.',
      JSON.stringify([
        'Выровняйте таз и грудную клетку, напрягите пресс так, словно удерживаете цилиндр стабильности.',
        'Медленно выжмите рукоять строго вперёд перед грудью на вытянутые руки, сопротивляясь вращению корпуса в сторону блока.',
        'Задержитесь в вытянутом положении на 2 секунды, контролируя абсолютно неподвижный корпус.',
        'Плавно верните кисти к центру груди.'
      ]),
      'Выдох на выжимании рук вперёд и удержании паузы, вдох при возврате к груди.',
      'Полное выпрямление рук вперёд по центральной линии тела без отклонения в сторону тяги.',
      'Поворот грудной клетки к тренажёру; поднятые плечи; перенос веса тела на одну ногу.',
      'Отличное упражнение для плоского, функционального живота и защиты поясницы в базовых тягах и приседаниях.',
      'FREE',
      5
    );

    // Seed sample program template
    const progRes = db.prepare(`
      INSERT INTO programs (title, description, duration_weeks, goal, access_tier, is_template)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(
      'Скульптурный силуэт: акцент на ягодицы и красивую осанку',
      'Сбалансированная 4-недельная программа для девушек: 3 силовые тренировки в неделю с акцентом на ягодичные, заднюю цепь, спину и глубокий кор.',
      4,
      'Тонус, гипертрофия ягодичных и формирование осанки',
      'CLIENT_ACTIVE'
    );
    const progId = Number(progRes.lastInsertRowid);

    const day1 = db.prepare(`
      INSERT INTO program_days (program_id, week_number, day_number, title, notes, sort_order)
      VALUES (?, 1, 1, ?, ?, 1)
    `).run(progId, 'День 1: Ягодицы и задняя поверхность бедра', 'Сфокусируйтесь на контроле негативной фазы и ощущении работы ягодиц.',);

    const day2 = db.prepare(`
      INSERT INTO program_days (program_id, week_number, day_number, title, notes, sort_order)
      VALUES (?, 1, 2, ?, ?, 2)
    `).run(progId, 'День 2: Спина, плечи и осанка', 'Следите за опусканием лопаток и плавным дыханием без задирания плеч.');

    const insertProgEx = db.prepare(`
      INSERT INTO program_exercises (program_day_id, exercise_id, sets_count, reps_range, working_weight, rest_seconds, trainer_comment, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProgEx.run(Number(day1.lastInsertRowid), Number(ex1.lastInsertRowid), 4, '10–12', '40–50 кг', 120, 'Пауза 2 сек в верхней точке каждого повторения.', 1);
    insertProgEx.run(Number(day1.lastInsertRowid), Number(ex3.lastInsertRowid), 3, '10–12', '2 × 12 кг', 90, 'Плавное опускание на 3 счета, нейтральная спина.', 2);
    insertProgEx.run(Number(day1.lastInsertRowid), Number(ex5.lastInsertRowid), 3, '12 на сторону', '7.5 кг', 60, 'Удерживайте рёбра закрытыми.', 3);

    insertProgEx.run(Number(day2.lastInsertRowid), Number(ex2.lastInsertRowid), 4, '12', '30–35 кг', 90, 'Тяните локтями вниз, не раскачивайте корпус.', 1);
    insertProgEx.run(Number(day2.lastInsertRowid), Number(ex4.lastInsertRowid), 4, '15', '2 × 4 кг', 60, 'Чистая техника без инерции.', 2);
    insertProgEx.run(Number(day2.lastInsertRowid), Number(ex5.lastInsertRowid), 3, '12 на сторону', '7.5 кг', 60, 'Спокойный выдох в точке максимального натяжения.', 3);
  }

  // Seed Knowledge Base Articles if empty
  const artCount = (db.prepare('SELECT COUNT(*) as cnt FROM articles').get() as { cnt: number }).cnt;
  if (artCount === 0) {
    const insertArticle = db.prepare(`
      INSERT INTO articles (category, title, summary, content, cover_url, access_tier, is_published, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);

    const seedArticles: Array<[string, string, string, string, string, string, number]> = [
      [
        'Основы тренировочного процесса',
        'Как строится гармоничная тренировочная неделя без переутомления',
        'Оптимальная частота нагрузок, баланс толкающих и тянущих движений и роль регулярности.',
        'Регулярность важнее разовых рекордов. Для большинства девушек оптимальным ритмом являются 3–4 силовые тренировки в неделю длительностью 50–65 минут.\n\nКаждая неделя должна включать работу на все основные двигательные паттерны: тазовое сгибание, приседания, вертикальные и горизонтальные тяги, жимы и антиротационную стабилизацию кора.\n\nНе стремитесь тренироваться «до отказа» в каждом подходе: оставляйте 1–2 повторения в запасе (RIR 1–2) для стабильного прогресса и бережного отношения к нервной системе.',
        '/src/assets/images/hero_damalove_studio_1795450895158.jpg',
        'FREE',
        1,
      ],
      [
        'Анатомия',
        'Анатомия ягодичной группы: большая, средняя и малая ягодичные мышцы',
        'Почему одного приседания недостаточно и как сочетать векторы нагрузки для округлой формы.',
        'Ягодичный комплекс состоит из трёх основных мышц, каждая из которых отвечает за свой вектор движения:\n\n1. Большая ягодичная — мощнейший разгибатель бедра. Лучше всего откликается на ягодичный мост (Hip Thrust), румынскую тягу и выпады с глубоким сгибанием тазобедренного сустава.\n2. Средняя ягодичная — стабилизирует таз и формирует верхнюю и боковую линию ягодиц. Её включают отведения бедра, работа в тренажёре сидя и односторонние упражнения.\n3. Малая ягодичная — работает совместно со средней, обеспечивая ротацию и стабильность сустава.',
        '/src/assets/images/exercise_glutes_cover_1795450895314.jpg',
        'FREE',
        2,
      ],
      [
        'Биомеханика',
        'Вектор нагрузки и рычаги: как направить упражнение точно в целевую мышцу',
        'Понимание углов суставов и положения корпуса для максимальной эффективности.',
        'Биомеханика — это ключ к ощущению целевой мышцы без боли в коленях или пояснице.\n\nВ выпадах и приседаниях небольшой наклон корпуса вперёд увеличивает угол сгибания в тазобедренном суставе и смещает акцент на ягодичные, тогда как вертикальный корпус и выведение колена вперёд больше нагружают квадрицепс.\n\nВсегда выравнивайте суставы по линии сопротивления троса или вектору гравитации — это снижает паразитную нагрузку на связки.',
        '/src/assets/images/exercise_back_cover_1795450896121.jpg',
        'FREE',
        3,
      ],
      [
        'Принципы прогрессии нагрузок',
        'Двойная прогрессия: как безопасно повышать рабочие веса и повторения',
        'Пошаговая система роста результатов без потери техники.',
        'Чтобы мышцы меняли тонус и форму, нагрузка должна постепенно расти. Метод двойной прогрессии — самый надёжный инструмент:\n\n1. Тренер задаёт диапазон, например 3 подхода по 10–12 повторений.\n2. Вы берёте рабочий вес, с которым можете уверенно выполнить 10 чистых повторений.\n3. От недели к неделе доводите все 3 подхода до верхней границы (12 повторений) с идеальной техникой.\n4. Только после этого увеличиваете вес на 2.5–5 кг и возвращаетесь к нижней границе (10 повторений).',
        '/src/assets/images/knowledge_anatomy_cover_1795450896350.jpg',
        'FREE',
        4,
      ],
      [
        'Восстановление',
        'Сон, кортизол и активное восстановление: почему тело меняется вне зала',
        'Как 7–8 часов сна и контроль бытовой активности влияют на жиросжигание и тонус.',
        'Тренировка лишь даёт стимул; адаптация и формирование красивых линий происходят во время восстановления.\n\nПри хроническом недосыпе (менее 6.5 часов) повышается уровень кортизола, задерживается жидкость, падает сила и усиливается тяга к быстрым углеводам.\n\nВключайте 8–10 тысяч шагов спокойной ходьбы ежедневно, выделяйте минимум 1–2 полных дня отдыха от силовых нагрузок и соблюдайте режим сна.',
        '/src/assets/images/knowledge_anatomy_cover_1795450896350.jpg',
        'FREE',
        5,
      ],
      [
        'Основы питания',
        'Гибкий рацион без жёстких запретов: структура здоровой тарелки',
        'Как выстроить комфортное питание, которое легко поддерживать годами.',
        'Любая диета со строгими запретами приводит к срывам. Основа метода DAMALOVE FIT — правило 80/20: 80% рациона составляют цельные, богатые нутриентами продукты (белок, крупы, овощи, полезные жиры, фрукты), а до 20% остаётся на любимые блюда для психологического комфорта.\n\nНаполняйте половину тарелки овощами и зеленью, четверть — качественным белком и четверть — сложными углеводами.',
        '/src/assets/images/knowledge_anatomy_cover_1795450896350.jpg',
        'FREE',
        6,
      ],
      [
        'КБЖУ',
        'Баланс белков, жиров и углеводов для женского здоровья и рельефа',
        'Ориентиры по норме белка, минимальному порогу жиров и энергии углеводов.',
        'Понимание макронутриентов освобождает от страха перед едой:\n\n• Белок (1.6–2.0 г на кг целевого веса) — строительный материал для мышц, кожи, волос и длительного чувства сытости.\n• Жиры (не менее 0.8–1.0 г на кг веса) — критически важны для женской гормональной системы, цикла и усвоения витаминов.\n• Углеводы — главное топливо для качественных силовых тренировок и бодрого самочувствия.',
        '/src/assets/images/knowledge_anatomy_cover_1795450896350.jpg',
        'FREE',
        7,
      ],
      [
        'Работа с техникой упражнений',
        'Темп, дыхание и нейромышечная связь в каждом повторении',
        'Как превратить механическое движение в осознанную работу с телом.',
        'Качество повторения всегда важнее цифры на блинах. Контролируйте эксцентрическую (негативную) фазу движения — опускайте вес за 2–3 секунды, не бросая его под действием гравитации.\n\nВыдыхайте в момент максимального усилия и не задерживайте дыхание на мелких изолированных движениях. Снимайте свои подходы на видео сбоку или под углом 45°, чтобы сверять технику с эталоном в библиотеке DAMALOVE FIT.',
        '/src/assets/images/trainer_portrait_1795450895257.jpg',
        'FREE',
        8,
      ],
    ];

    seedArticles.forEach((a) => insertArticle.run(...a));
  }

  // Seed Client Memos if empty
  const memoCount = (db.prepare('SELECT COUNT(*) as cnt FROM memos').get() as { cnt: number }).cnt;
  if (memoCount === 0) {
    const insertMemo = db.prepare(`
      INSERT INTO memos (title, category, content, access_tier, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);

    const seedMemos: Array<[string, string, string, string, number]> = [
      [
        'Памятка по ведению дневника питания',
        'Питание',
        '1. Записывайте каждый приём пищи сразу после еды или заранее планируйте день с утра.\n2. Учитывайте масло для жарки, соусы, молоко в кофе и небольшие перекусы (орехи, дольки шоколада).\n3. Не пытайтесь «подгонять» день под идеальную цифру — честная картина за 7 дней помогает тренеру точно скорректировать рацион.\n4. Ориентируйтесь на среднюю калорийность за неделю, а не на колебания одного дня.',
        'FREE',
        1,
      ],
      [
        'Как взвешивать продукты',
        'Питание',
        '1. Все крупы, макароны, мясо, птицу и рыбу взвешивайте в СУХОМ и СЫРОМ виде до приготовления.\n2. Если готовите на несколько дней, взвесьте сухие ингредиенты до варки и разделите готовое блюдо на равные порции.\n3. Овощи и фрукты без несъедобной кожуры или косточек взвешивайте в очищенном виде.\n4. Для жидкостей и масел удобнее использовать кухонные весы в граммах, поставив бутылку на весы и фиксируя разницу («минус тара»).',
        'FREE',
        2,
      ],
      [
        'Как вести отчётность',
        'Сопровождение',
        '1. Еженедельный отчёт отправляется в выбранный контрольный день до 12:00.\n2. Включайте в отчёт: утренний вес (натощак после туалета), замеры (талия, живот, бёдра раз в 2 недели), среднее количество шагов и КБЖУ за неделю.\n3. Кратко отметьте самочувствие, качество сна, уровень стресса и день цикла.\n4. Прикрепите 1–2 видео сложных упражнений для проверки техники.',
        'FREE',
        3,
      ],
      [
        'Как отслеживать прогресс',
        'Прогресс',
        '1. Вес на весах меняется ежедневно из-за воды, соли, фазы цикла и гликогена — оценивайте тренд по среднему значению за 7 дней.\n2. Делайте контрольные фото раз в 2–4 недели в одном и том же освещении, одежде и ракурсе (спереди, сбоку, сзади).\n3. Фиксируйте рабочие веса и повторения в личном кабинете: рост силы при стабильной технике — верный признак прогресса.',
        'FREE',
        4,
      ],
      [
        'Как работать с тренировочной программой',
        'Тренировки',
        '1. Перед тренировкой изучите видеоинструкции новых упражнений в своей программе.\n2. Начните с 5–7 минут суставной разминки и 1–2 разминочных подходов с лёгким весом в первом базовом упражнении.\n3. Соблюдайте время отдыха, указанное тренером (используйте таймер).\n4. После завершения тренировки отметьте день выполненным в личном кабинете и оставьте комментарий по ощущениям.',
        'FREE',
        5,
      ],
      [
        'Общие рекомендации по восстановлению',
        'Восстановление',
        '1. Спите не менее 7–8 часов в прохладной тёмной комнате, откладывая телефон за 40 минут до сна.\n2. Пейте 30–35 мл чистой воды на 1 кг массы тела в течение дня.\n3. Поддерживайте бытовую активность (шаги), но избегайте хаотичного дополнительного кардио без согласования с тренером.\n4. При сильной крепатуре или усталости используйте лёгкую растяжку, МФР и тёплый душ.',
        'FREE',
        6,
      ],
    ];

    seedMemos.forEach((m) => insertMemo.run(...m));
  }

  // Seed future monetization catalog (prepared architecture, inactive until payments are connected)
  const prodCount = (db.prepare('SELECT COUNT(*) as cnt FROM monetization_products').get() as { cnt: number }).cnt;
  if (prodCount === 0) {
    const insertProd = db.prepare(`
      INSERT INTO monetization_products (title, product_type, description, price_rub, tier_code, is_active)
      VALUES (?, ?, ?, ?, ?, 0)
    `);
    insertProd.run('Подписка на видеобиблиотеку DAMALOVE FIT', 'LIBRARY_ACCESS', 'Полный доступ ко всем видеоразборам техники и обновлениям базы упражнений.', 1990, 'COURSE_PRO');
    insertProd.run('Авторский курс «Идеальная техника и биомеханика»', 'COURSE', 'Пошаговый образовательный модуль по построению тренировок и питания.', 7900, 'COURSE_PRO');
    insertProd.run('Персональное ведение тренером', 'SUBSCRIPTION', 'Индивидуальная программа, корректировка техники по видео и еженедельная отчётность.', 14900, 'CLIENT_ACTIVE');
  }

  seedExtendedCatalog(db);
}
