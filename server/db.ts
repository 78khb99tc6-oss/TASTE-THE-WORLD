import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { hashPassword } from './auth.ts';
import type {
  AffiliateGearItem,
  DietaryTag,
  DifficultyLevel,
  Ingredient,
  LanguageCode,
  PrepStep,
  ProfileThemeStyle,
  RecipeCategory,
  RecipeItem,
  RecipeTranslation,
  UserPublic,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'taste-the-world.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    country_code TEXT NOT NULL DEFAULT 'DE',
    city TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    cover_url TEXT NOT NULL DEFAULT '',
    instagram TEXT NOT NULL DEFAULT '',
    tiktok TEXT NOT NULL DEFAULT '',
    youtube TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    profile_color TEXT NOT NULL DEFAULT '#15803D',
    profile_theme TEXT NOT NULL DEFAULT 'editorial',
    is_private INTEGER NOT NULL DEFAULT 0,
    preferred_language TEXT NOT NULL DEFAULT 'de',
    profile_views_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    original_language TEXT NOT NULL DEFAULT 'en',
    country_code TEXT NOT NULL DEFAULT 'INT',
    category TEXT NOT NULL DEFAULT 'main',
    difficulty TEXT NOT NULL DEFAULT 'medium',
    prep_minutes INTEGER NOT NULL DEFAULT 15,
    cook_minutes INTEGER NOT NULL DEFAULT 30,
    servings INTEGER NOT NULL DEFAULT 4,
    cover_image_url TEXT NOT NULL DEFAULT '',
    gallery_json TEXT NOT NULL DEFAULT '[]',
    video_url TEXT NOT NULL DEFAULT '',
    ingredients_json TEXT NOT NULL DEFAULT '[]',
    steps_json TEXT NOT NULL DEFAULT '[]',
    dietary_json TEXT NOT NULL DEFAULT '[]',
    allergens_json TEXT NOT NULL DEFAULT '[]',
    hashtags_json TEXT NOT NULL DEFAULT '[]',
    translations_json TEXT NOT NULL DEFAULT '{}',
    is_sponsored INTEGER NOT NULL DEFAULT 0,
    sponsor_name TEXT NOT NULL DEFAULT '',
    affiliate_gear_json TEXT NOT NULL DEFAULT '[]',
    copyright_confirmed INTEGER NOT NULL DEFAULT 1,
    views_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS likes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, recipe_id)
  );

  CREATE TABLE IF NOT EXISTS saves (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, recipe_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (follower_id, following_id)
  );

  CREATE TABLE IF NOT EXISTS blocks (
    blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (blocker_id, blocked_id)
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    recipe_id INTEGER REFERENCES recipes(id) ON DELETE CASCADE,
    comment_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS recipe_views (
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    viewer_key TEXT NOT NULL,
    bucket INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (recipe_id, viewer_key, bucket)
  );

  CREATE TABLE IF NOT EXISTS profile_views (
    profile_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewer_key TEXT NOT NULL,
    bucket INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (profile_id, viewer_key, bucket)
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_recipes_author ON recipes(author_id);
  CREATE INDEX IF NOT EXISTS idx_recipes_country ON recipes(country_code);
  CREATE INDEX IF NOT EXISTS idx_recipes_created ON recipes(created_at);
  CREATE INDEX IF NOT EXISTS idx_comments_recipe ON comments(recipe_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

  CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_private INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS collection_items (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (collection_id, recipe_id)
  );

  CREATE TABLE IF NOT EXISTS featured_curations (
    key TEXT PRIMARY KEY,
    target_id INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ad_slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_name TEXT NOT NULL,
    partner_name TEXT NOT NULL,
    headline TEXT NOT NULL,
    target_url TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function ensureColumn(table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('users', 'theme_mode', "TEXT NOT NULL DEFAULT 'system'");
ensureColumn('users', 'role', "TEXT NOT NULL DEFAULT 'user'");
ensureColumn('users', 'is_suspended', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'email_verified', 'INTEGER NOT NULL DEFAULT 1');
ensureColumn('users', 'verification_token', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'reset_token_hash', "TEXT NOT NULL DEFAULT ''");
ensureColumn('users', 'reset_token_expires', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'accepted_terms', 'INTEGER NOT NULL DEFAULT 1');

ensureColumn('recipes', 'status', "TEXT NOT NULL DEFAULT 'published'");

// Remove test artifact created during earlier browser smoke test if present
db.prepare("DELETE FROM recipes WHERE title = 'Crispy Matcha Mochi Pancakes'").run();

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapUserRow(row: Record<string, unknown>, viewerId?: number): UserPublic {
  const id = Number(row.id);
  const followersCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM follows WHERE following_id = ?').get(id) as { cnt: number }
  ).cnt;
  const followingCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM follows WHERE follower_id = ?').get(id) as { cnt: number }
  ).cnt;
  const recipesCount = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM recipes WHERE author_id = ? AND status = 'published'")
      .get(id) as { cnt: number }
  ).cnt;
  const totalLikesReceived = (
    db
      .prepare(
        "SELECT COUNT(*) as cnt FROM likes l JOIN recipes r ON l.recipe_id = r.id WHERE r.author_id = ? AND r.status = 'published'"
      )
      .get(id) as { cnt: number }
  ).cnt;

  const isFollowing = viewerId
    ? Boolean(
        db
          .prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
          .get(viewerId, id)
      )
    : false;
  const isBlocked = viewerId
    ? Boolean(
        db
          .prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?')
          .get(viewerId, id)
      )
    : false;
  const isPrivate = Boolean(row.is_private);
  const canViewFullProfile = !isPrivate || viewerId === id || isFollowing;

  const rawThemeMode = String(row.theme_mode || 'system');
  const themeMode =
    rawThemeMode === 'light' || rawThemeMode === 'dark' || rawThemeMode === 'system'
      ? rawThemeMode
      : 'system';

  return {
    id,
    username: String(row.username),
    displayName: String(row.display_name),
    bio: canViewFullProfile ? String(row.bio || '') : '',
    countryCode: String(row.country_code || 'DE'),
    city: canViewFullProfile ? String(row.city || '') : '',
    avatarUrl: String(row.avatar_url || ''),
    coverUrl: canViewFullProfile ? String(row.cover_url || '') : '',
    instagram: canViewFullProfile ? String(row.instagram || '') : '',
    tiktok: canViewFullProfile ? String(row.tiktok || '') : '',
    youtube: canViewFullProfile ? String(row.youtube || '') : '',
    website: canViewFullProfile ? String(row.website || '') : '',
    profileColor: String(row.profile_color || '#15803D'),
    profileTheme: (String(row.profile_theme || 'editorial') as ProfileThemeStyle),
    isPrivate,
    preferredLanguage: (String(row.preferred_language || 'de') as LanguageCode),
    themeMode,
    role: String(row.role || 'user') === 'admin' ? 'admin' : 'user',
    isSuspended: Boolean(row.is_suspended),
    emailVerified: Boolean(row.email_verified ?? 1),
    profileViewsCount: Number(row.profile_views_count || 0),
    followersCount,
    followingCount,
    recipesCount,
    totalLikesReceived,
    isFollowing,
    isBlocked,
    canViewFullProfile,
    createdAt: String(row.created_at),
  };
}

export function mapRecipeRow(row: Record<string, unknown>, viewerId?: number): RecipeItem {
  const id = Number(row.id);
  const authorId = Number(row.author_id);

  const likesCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM likes WHERE recipe_id = ?').get(id) as { cnt: number }
  ).cnt;
  const savesCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM saves WHERE recipe_id = ?').get(id) as { cnt: number }
  ).cnt;
  const commentsCount = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM comments WHERE recipe_id = ? AND is_hidden = 0')
      .get(id) as { cnt: number }
  ).cnt;

  const isLiked = viewerId
    ? Boolean(db.prepare('SELECT 1 FROM likes WHERE user_id = ? AND recipe_id = ?').get(viewerId, id))
    : false;
  const isSaved = viewerId
    ? Boolean(db.prepare('SELECT 1 FROM saves WHERE user_id = ? AND recipe_id = ?').get(viewerId, id))
    : false;

  return {
    id,
    authorId,
    author: {
      id: authorId,
      username: String(row.author_username || ''),
      displayName: String(row.author_display_name || ''),
      avatarUrl: String(row.author_avatar_url || ''),
      countryCode: String(row.author_country_code || 'DE'),
      profileColor: String(row.author_profile_color || '#15803D'),
    },
    title: String(row.title),
    summary: String(row.summary || ''),
    originalLanguage: (String(row.original_language || 'en') as LanguageCode),
    countryCode: String(row.country_code || 'INT'),
    category: (String(row.category || 'main') as RecipeCategory),
    difficulty: (String(row.difficulty || 'medium') as DifficultyLevel),
    status: String(row.status || 'published') === 'draft' ? 'draft' : 'published',
    prepMinutes: Number(row.prep_minutes || 15),
    cookMinutes: Number(row.cook_minutes || 30),
    servings: Number(row.servings || 4),
    coverImageUrl: String(row.cover_image_url || ''),
    galleryImages: safeParseJson<string[]>(String(row.gallery_json || '[]'), []),
    videoUrl: String(row.video_url || ''),
    ingredients: safeParseJson<Ingredient[]>(String(row.ingredients_json || '[]'), []),
    steps: safeParseJson<PrepStep[]>(String(row.steps_json || '[]'), []),
    dietary: safeParseJson<DietaryTag[]>(String(row.dietary_json || '[]'), []),
    allergens: safeParseJson<string[]>(String(row.allergens_json || '[]'), []),
    hashtags: safeParseJson<string[]>(String(row.hashtags_json || '[]'), []),
    translations: safeParseJson<Record<string, RecipeTranslation>>(
      String(row.translations_json || '{}'),
      {}
    ),
    isSponsored: Boolean(row.is_sponsored),
    sponsorName: String(row.sponsor_name || ''),
    affiliateGear: safeParseJson<AffiliateGearItem[]>(
      String(row.affiliate_gear_json || '[]'),
      []
    ),
    copyrightConfirmed: Boolean(row.copyright_confirmed),
    viewsCount: Number(row.views_count || 0),
    likesCount,
    savesCount,
    commentsCount,
    isLiked,
    isSaved,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function seedDatabase(): void {
  const existing = (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
  if (existing > 0) return;

  const demoPassHash = hashPassword('TasteWorld2026!');

  const insertUser = db.prepare(`
    INSERT INTO users (
      username, display_name, email, password_hash, bio, country_code, city,
      avatar_url, cover_url, instagram, tiktok, youtube, website,
      profile_color, profile_theme, is_private, preferred_language, profile_views_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const u1 = insertUser.run(
    'sakura_kitchen',
    'Sakura Takahashi',
    'sakura@tastetheworld.demo',
    demoPassHash,
    'Ramen-Liebhaberin und Ramen-Brühe-Enthusiastin aus Tokio. Authentische japanische Hausmannskost mit Geduld und Herz.',
    'JP',
    'Tokyo',
    '',
    '/src/assets/images/recipe_ramen_tokyo_1796151484727.jpg',
    'https://instagram.com/sakura_kitchen',
    'https://tiktok.com/@sakura_ramen',
    'https://youtube.com/@sakurakitchen',
    '',
    '#B91C1C',
    'editorial',
    0,
    'de',
    428
  ).lastInsertRowid as number;

  const u2 = insertUser.run(
    'nonna_clara',
    'Clara Esposito',
    'clara@tastetheworld.demo',
    demoPassHash,
    'Pasta fresca fatta a mano in Neapel. Drei Generationen Familienrezepte, viel frisches Basilikum und gutes Olivenöl.',
    'IT',
    'Napoli',
    '',
    '/src/assets/images/recipe_pasta_napoli_1796151485428.jpg',
    'https://instagram.com/nonna_clara_napoli',
    '',
    'https://youtube.com/@claracucina',
    '',
    '#15803D',
    'botanical',
    0,
    'en',
    391
  ).lastInsertRowid as number;

  const u3 = insertUser.run(
    'youssef_spices',
    'Youssef Benali',
    'youssef@tastetheworld.demo',
    demoPassHash,
    'Gewürze aus Marrakesch, Tajines über Holzkohle und traditionelle nordafrikanische Gastfreundschaft.',
    'MA',
    'Marrakech',
    '',
    '/src/assets/images/recipe_tagine_marrakech_1796151486672.jpg',
    'https://instagram.com/youssef_spices',
    'https://tiktok.com/@youssef_tagine',
    '',
    '',
    '#B45309',
    'warm-stone',
    0,
    'de',
    315
  ).lastInsertRowid as number;

  const u4 = insertUser.run(
    'mateo_masa',
    'Mateo Morales',
    'mateo@tastetheworld.demo',
    demoPassHash,
    'Nixtamalisierter blauer Mais, rauchige Chilis und echtes Street Food aus Oaxaca.',
    'MX',
    'Oaxaca',
    '',
    '/src/assets/images/recipe_tacos_oaxaca_1796151485812.jpg',
    'https://instagram.com/mateo_masa',
    'https://tiktok.com/@mateo_tacos',
    '',
    '',
    '#1D4ED8',
    'midnight',
    0,
    'en',
    289
  ).lastInsertRowid as number;

  const u5 = insertUser.run(
    'lena_backstube',
    'Lena Hofer',
    'lena@tastetheworld.demo',
    demoPassHash,
    'Wiener Mehlspeisen & deutsche Brotkultur. Gezogener Strudelteig, Sauerteig und saisonales Obst.',
    'AT',
    'Wien',
    '',
    '/src/assets/images/recipe_strudel_vienna_1796151487347.jpg',
    'https://instagram.com/lena_backstube',
    '',
    '',
    '',
    '#047857',
    'editorial',
    0,
    'de',
    244
  ).lastInsertRowid as number;

  const u6 = insertUser.run(
    'aaron_greenbowl',
    'Aaron Lindqvist',
    'aaron@tastetheworld.demo',
    demoPassHash,
    'Pflanzenbasierte Küche inspiriert von Südostasien und Skandinavien. Frisch, fermentiert und alltagstauglich.',
    'SE',
    'Stockholm',
    '',
    '/src/assets/images/hero_world_table_1796151484482.jpg',
    '',
    '',
    'https://youtube.com/@aarongreenbowl',
    '',
    '#0F766E',
    'botanical',
    0,
    'en',
    198
  ).lastInsertRowid as number;

  const insertRecipe = db.prepare(`
    INSERT INTO recipes (
      author_id, title, summary, original_language, country_code, category, difficulty,
      prep_minutes, cook_minutes, servings, cover_image_url, gallery_json, video_url,
      ingredients_json, steps_json, dietary_json, allergens_json, hashtags_json,
      translations_json, is_sponsored, sponsor_name, affiliate_gear_json,
      copyright_confirmed, views_count, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, datetime('now', ?))
  `);

  const r1 = insertRecipe.run(
    u1,
    'Authentische Tonkotsu Ramen mit Ajitama-Ei',
    'Cremige, stundenlang gekochte Schweineknochenbrühe mit zartem Chashu-Schweinebauch, mariniertem Wachsei und frischen Frühlingszwiebeln.',
    'de',
    'JP',
    'soup',
    'hard',
    35,
    240,
    4,
    '/src/assets/images/recipe_ramen_tokyo_1796151484727.jpg',
    JSON.stringify(['/src/assets/images/recipe_ramen_tokyo_1796151484727.jpg']),
    '',
    JSON.stringify([
      { name: 'Schweineknochen (Mark & Rippen)', amount: '1.5', unit: 'kg' },
      { name: 'Ramen-Nudeln (frisch)', amount: '480', unit: 'g' },
      { name: 'Schweinebauch (Chashu)', amount: '500', unit: 'g' },
      { name: 'Eier (Größe M, für Ajitama)', amount: '4', unit: 'Stück' },
      { name: 'Sojasauce', amount: '80', unit: 'ml' },
      { name: 'Mirin', amount: '60', unit: 'ml' },
      { name: 'Frühlingszwiebeln & Nori-Blätter', amount: '4', unit: 'Portionen' },
    ]),
    JSON.stringify([
      {
        stepNumber: 1,
        instruction:
          'Knochen kurz blanchieren, gründlich abspülen und danach mit frischem Wasser, Ingwer und Knoblauch 4 Stunden sprudelnd kochen, bis eine milchige Emulsion entsteht.',
        durationMinutes: 240,
      },
      {
        stepNumber: 2,
        instruction:
          'Eier genau 6 Minuten 30 Sekunden kochen, in Eiswasser abschrecken und mindestens 4 Stunden in Sojasauce und Mirin marinieren.',
        durationMinutes: 15,
      },
      {
        stepNumber: 3,
        instruction:
          'Chashu-Schweinebauch rundherum anbraten und in der Tare-Sauce schmoren, dann in Scheiben schneiden und kurz abflämmen.',
        durationMinutes: 45,
      },
      {
        stepNumber: 4,
        instruction:
          'Ramen-Nudeln 90 Sekunden al dente kochen, in vorgewärmte Schüsseln geben, heiße Brühe angießen und mit Ei, Chashu, Nori und Frühlingszwiebeln anrichten.',
        durationMinutes: 5,
      },
    ]),
    JSON.stringify([]),
    JSON.stringify(['Gluten', 'Soja', 'Ei']),
    JSON.stringify(['#Ramen', '#JapanischeKüche', '#Tonkotsu', '#Homemade']),
    JSON.stringify({
      en: {
        language: 'en',
        title: 'Authentic Tonkotsu Ramen with Ajitama Egg',
        summary:
          'Rich, slow-simmered pork bone broth topped with braised chashu belly, marinated jammy egg, crisp scallions, and roasted nori.',
        ingredients: [
          { name: 'Pork bones (marrow & neck)', amount: '1.5', unit: 'kg' },
          { name: 'Fresh ramen noodles', amount: '480', unit: 'g' },
          { name: 'Pork belly (chashu)', amount: '500', unit: 'g' },
          { name: 'Eggs (medium, for ajitama)', amount: '4', unit: 'pcs' },
          { name: 'Soy sauce', amount: '80', unit: 'ml' },
          { name: 'Mirin', amount: '60', unit: 'ml' },
          { name: 'Scallions & nori sheets', amount: '4', unit: 'servings' },
        ],
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Blanch pork bones briefly, rinse clean, and boil vigorously with ginger and garlic for 4 hours until a creamy emulsion forms.',
            durationMinutes: 240,
          },
          {
            stepNumber: 2,
            instruction:
              'Boil eggs for exactly 6 minutes 30 seconds, shock in ice water, peel, and marinate in soy sauce and mirin for at least 4 hours.',
            durationMinutes: 15,
          },
          {
            stepNumber: 3,
            instruction:
              'Sear pork belly, braise in tare glaze until tender, slice, and lightly torch before serving.',
            durationMinutes: 45,
          },
          {
            stepNumber: 4,
            instruction:
              'Cook ramen noodles for 90 seconds, place in warmed bowls, ladle steaming broth over top, and garnish with egg, chashu, nori, and scallions.',
            durationMinutes: 5,
          },
        ],
      },
    }),
    0,
    '',
    JSON.stringify([
      {
        name: 'Handcrafted Japanese Ceramic Ramen Bowl Set',
        partner: 'Kyoto Tableware Partner',
        url: 'https://example.com/partner/ramen-bowls',
        priceHint: '€48',
      },
    ]),
    842,
    '-3 hours'
  ).lastInsertRowid as number;

  const r2 = insertRecipe.run(
    u2,
    'Handgemachte Tagliatelle al Pomodoro San Marzano',
    'Seidige frische Eiernudeln geschwenkt in sonnengereifter San-Marzano-Tomatensauce mit kaltgepresstem Olivenöl und Parmigiano-Reggiano.',
    'en',
    'IT',
    'main',
    'medium',
    35,
    25,
    4,
    '/src/assets/images/recipe_pasta_napoli_1796151485428.jpg',
    JSON.stringify(['/src/assets/images/recipe_pasta_napoli_1796151485428.jpg']),
    '',
    JSON.stringify([
      { name: 'Tipo 00 pasta flour', amount: '400', unit: 'g' },
      { name: 'Free-range eggs', amount: '4', unit: 'pcs' },
      { name: 'San Marzano tomatoes (whole peeled)', amount: '800', unit: 'g' },
      { name: 'Extra-virgin olive oil', amount: '4', unit: 'tbsp' },
      { name: 'Garlic cloves', amount: '2', unit: 'pcs' },
      { name: 'Fresh basil leaves', amount: '1', unit: 'bunch' },
      { name: 'Aged Parmigiano-Reggiano', amount: '80', unit: 'g' },
    ]),
    JSON.stringify([
      {
        stepNumber: 1,
        instruction:
          'Knead flour and eggs for 10 minutes into a smooth dough, rest 30 minutes wrapped, then roll thin and cut into tagliatelle ribbons.',
        durationMinutes: 40,
      },
      {
        stepNumber: 2,
        instruction:
          'Gently warm crushed garlic in olive oil, add hand-crushed San Marzano tomatoes and basil stems, and simmer 20 minutes until glossy.',
        durationMinutes: 20,
      },
      {
        stepNumber: 3,
        instruction:
          'Boil fresh tagliatelle for 2 minutes in salted water, transfer directly into the sauce with a splash of pasta water, and finish with shaved Parmigiano and torn basil.',
        durationMinutes: 5,
      },
    ]),
    JSON.stringify(['vegetarian']),
    JSON.stringify(['Gluten', 'Eggs', 'Dairy']),
    JSON.stringify(['#PastaFresca', '#Italia', '#Napoli', '#Vegetarian']),
    JSON.stringify({
      de: {
        language: 'de',
        title: 'Handgemachte Tagliatelle mit San-Marzano-Tomatensauce',
        summary:
          'Frisch geknetete Tagliatelle in samtiger San-Marzano-Tomatensauce, vollendet mit nativem Olivenöl extra, frischem Basilikum und Parmigiano-Reggiano.',
        ingredients: [
          { name: 'Pasta-Mehl Tipo 00', amount: '400', unit: 'g' },
          { name: 'Freilandeier', amount: '4', unit: 'Stück' },
          { name: 'San-Marzano-Tomaten (geschält)', amount: '800', unit: 'g' },
          { name: 'Natives Olivenöl extra', amount: '4', unit: 'EL' },
          { name: 'Knoblauchzehen', amount: '2', unit: 'Stück' },
          { name: 'Frisches Basilikum', amount: '1', unit: 'Bund' },
          { name: 'Parmigiano-Reggiano', amount: '80', unit: 'g' },
        ],
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Mehl und Eier 10 Minuten geschmeidig kneten, 30 Minuten ruhen lassen, dünn ausrollen und in Tagliatelle schneiden.',
            durationMinutes: 40,
          },
          {
            stepNumber: 2,
            instruction:
              'Knoblauch sanft im Olivenöl erwärmen, zerdrückte San-Marzano-Tomaten und Basilikum zugeben und 20 Minuten sämig einkochen.',
            durationMinutes: 20,
          },
          {
            stepNumber: 3,
            instruction:
              'Frische Pasta 2 Minuten in Salzwasser kochen, direkt mit etwas Kochwasser in der Sauce schwenken und mit Parmigiano servieren.',
            durationMinutes: 5,
          },
        ],
      },
    }),
    0,
    '',
    JSON.stringify([
      {
        name: 'Artisan Brass Pasta Cutter Wheel',
        partner: 'Atelier Cucina Partner',
        url: 'https://example.com/partner/pasta-wheel',
        priceHint: '€24',
      },
    ]),
    695,
    '-1 day'
  ).lastInsertRowid as number;

  const r3 = insertRecipe.run(
    u3,
    'Marokkanische Lamm-Tajine mit Aprikosen & Safran-Couscous',
    'Aromatisch geschmortes Lamm aus dem Tontopf mit Ras el Hanout, sonnengetrockneten Aprikosen, gerösteten Mandeln und feinem Safran-Couscous.',
    'de',
    'MA',
    'main',
    'medium',
    25,
    95,
    4,
    '/src/assets/images/recipe_tagine_marrakech_1796151486672.jpg',
    JSON.stringify(['/src/assets/images/recipe_tagine_marrakech_1796151486672.jpg']),
    '',
    JSON.stringify([
      { name: 'Lammschulter (halal, gewürfelt)', amount: '800', unit: 'g' },
      { name: 'Getrocknete Aprikosen', amount: '150', unit: 'g' },
      { name: 'Kichererbsen (gekocht)', amount: '240', unit: 'g' },
      { name: 'Ras el Hanout & Zimt', amount: '2', unit: 'EL' },
      { name: 'Geröstete Mandelstifte', amount: '60', unit: 'g' },
      { name: 'Couscous & Safranfäden', amount: '300', unit: 'g' },
    ]),
    JSON.stringify([
      {
        stepNumber: 1,
        instruction:
          'Lammfleisch mit Ras el Hanout, Kurkuma, Ingwer und Zwiebeln in der Tajine bei mittlerer Hitze rundherum anrösten.',
        durationMinutes: 15,
      },
      {
        stepNumber: 2,
        instruction:
          'Brühe angießen, Deckel schließen und 70 Minuten sanft schmoren. Aprikosen und Kichererbsen in den letzten 20 Minuten zugeben.',
        durationMinutes: 70,
      },
      {
        stepNumber: 3,
        instruction:
          'Couscous mit heißer Safranbrühe übergießen, auflockern und Tajine mit Mandeln, Sesam und Koriander servieren.',
        durationMinutes: 10,
      },
    ]),
    JSON.stringify(['halal', 'dairy_free']),
    JSON.stringify(['Nuts', 'Sesame', 'Gluten (Couscous)']),
    JSON.stringify(['#Tajine', '#Marokko', '#HalalCooking', '#ComfortFood']),
    JSON.stringify({
      en: {
        language: 'en',
        title: 'Moroccan Lamb & Apricot Tagine with Saffron Couscous',
        summary:
          'Slow-braised halal lamb in an earthenware tagine with Ras el Hanout, sweet dried apricots, chickpeas, toasted almonds, and fragrant saffron couscous.',
        ingredients: [
          { name: 'Lamb shoulder (halal, cubed)', amount: '800', unit: 'g' },
          { name: 'Dried apricots', amount: '150', unit: 'g' },
          { name: 'Cooked chickpeas', amount: '240', unit: 'g' },
          { name: 'Ras el Hanout & cinnamon', amount: '2', unit: 'tbsp' },
          { name: 'Toasted slivered almonds', amount: '60', unit: 'g' },
          { name: 'Couscous & saffron threads', amount: '300', unit: 'g' },
        ],
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Sear lamb with Ras el Hanout, turmeric, ginger, and sliced onions inside the clay tagine.',
            durationMinutes: 15,
          },
          {
            stepNumber: 2,
            instruction:
              'Add stock, cover, and simmer gently for 70 minutes, folding in apricots and chickpeas for the final 20 minutes.',
            durationMinutes: 70,
          },
          {
            stepNumber: 3,
            instruction:
              'Steam couscous with hot saffron broth, fluff with a fork, and garnish the tagine with almonds, sesame, and fresh cilantro.',
            durationMinutes: 10,
          },
        ],
      },
    }),
    0,
    '',
    JSON.stringify([
      {
        name: 'Glazed Clay Tagine Pot (28cm)',
        partner: 'Atlas Craft Studio',
        url: 'https://example.com/partner/clay-tagine',
        priceHint: '€64',
      },
    ]),
    538,
    '-2 days'
  ).lastInsertRowid as number;

  const r4 = insertRecipe.run(
    u4,
    'Oaxaca Tacos mit geschmorten Pilzen & Blue Corn Tortillas',
    'Handgepresste blaue Mais-Tortillas gefüllt mit rauchig mariniertem Gemüse, eingelegten roten Zwiebeln, Queso Fresco und gerösteter Tomaten-Salsa.',
    'en',
    'MX',
    'street_food',
    'easy',
    25,
    25,
    4,
    '/src/assets/images/recipe_tacos_oaxaca_1796151485812.jpg',
    JSON.stringify(['/src/assets/images/recipe_tacos_oaxaca_1796151485812.jpg']),
    '',
    JSON.stringify([
      { name: 'Blue corn masa harina', amount: '250', unit: 'g' },
      { name: 'King oyster mushrooms & carrots', amount: '450', unit: 'g' },
      { name: 'Guajillo & ancho chiles', amount: '3', unit: 'pcs' },
      { name: 'Pickled red onions', amount: '120', unit: 'g' },
      { name: 'Fresh cilantro & lime', amount: '2', unit: 'pcs' },
      { name: 'Queso fresco (optional)', amount: '100', unit: 'g' },
    ]),
    JSON.stringify([
      {
        stepNumber: 1,
        instruction:
          'Hydrate blue corn masa with warm water and pinch of salt, press thin tortillas, and toast on a hot comal until puffed.',
        durationMinutes: 15,
      },
      {
        stepNumber: 2,
        instruction:
          'Roast mushrooms and zucchini with smoky guajillo-garlic marinade until caramelized.',
        durationMinutes: 20,
      },
      {
        stepNumber: 3,
        instruction:
          'Char tomatoes and jalapenos, grind in a molcajete with sea salt, and assemble tacos with pickled onions, cilantro, and lime.',
        durationMinutes: 15,
      },
    ]),
    JSON.stringify(['vegetarian', 'gluten_free']),
    JSON.stringify(['Dairy (Queso Fresco)']),
    JSON.stringify(['#Tacos', '#Oaxaca', '#StreetFood', '#GlutenFree']),
    JSON.stringify({
      de: {
        language: 'de',
        title: 'Oaxaca Tacos auf blauen Mais-Tortillas mit Salsa Roja',
        summary:
          'Frisch gepresste blaue Mais-Tortillas mit rauchig gerösteten Austernpilzen, eingelegten roten Zwiebeln, Koriander und Limette.',
        ingredients: [
          { name: 'Blaues Maismehl (Masa Harina)', amount: '250', unit: 'g' },
          { name: 'Kräuterseitlinge & Karotten', amount: '450', unit: 'g' },
          { name: 'Guajillo- & Ancho-Chilis', amount: '3', unit: 'Stück' },
          { name: 'Eingelegte rote Zwiebeln', amount: '120', unit: 'g' },
          { name: 'Frischer Koriander & Limetten', amount: '2', unit: 'Stück' },
          { name: 'Queso Fresco (optional)', amount: '100', unit: 'g' },
        ],
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Masa Harina mit warmem Wasser verkneten, dünne Tortillas pressen und auf einer heißen Pfanne backen.',
            durationMinutes: 15,
          },
          {
            stepNumber: 2,
            instruction:
              'Pilze und Gemüse in rauchiger Guajillo-Marinade scharf anbraten.',
            durationMinutes: 20,
          },
          {
            stepNumber: 3,
            instruction:
              'Geröstete Tomaten im Mörser zu Salsa zerstoßen und die Tacos mit Zwiebeln, Koriander und Limette servieren.',
            durationMinutes: 15,
          },
        ],
      },
    }),
    0,
    '',
    JSON.stringify([]),
    476,
    '-5 days'
  ).lastInsertRowid as number;

  const r5 = insertRecipe.run(
    u5,
    'Alt-Wiener Apfelstrudel mit warmer Vanillesauce',
    'Hauchdünn gezogener Strudelteig gefüllt mit säuerlichen Boskoop-Äpfeln, Zimt, Rumrosinen und in Butter gerösteten Semmelbröseln.',
    'de',
    'AT',
    'bakery',
    'medium',
    40,
    35,
    6,
    '/src/assets/images/recipe_strudel_vienna_1796151487347.jpg',
    JSON.stringify(['/src/assets/images/recipe_strudel_vienna_1796151487347.jpg']),
    '',
    JSON.stringify([
      { name: 'Weizenmehl (glatt)', amount: '250', unit: 'g' },
      { name: 'Boskoop-Äpfel (geschält, dünn geschnitten)', amount: '1', unit: 'kg' },
      { name: 'Butter (geschmolzen)', amount: '90', unit: 'g' },
      { name: 'Semmelbrösel', amount: '80', unit: 'g' },
      { name: 'Rosinen & Zimt', amount: '60', unit: 'g' },
      { name: 'Vanilleschote & Milch (für Sauce)', amount: '400', unit: 'ml' },
    ]),
    JSON.stringify([
      {
        stepNumber: 1,
        instruction:
          'Mehl, lauwarmes Wasser, Öl und Salz zu einem glatten Teig kneten und 30 Minuten unter einer warmen Schüssel ruhen lassen.',
        durationMinutes: 35,
      },
      {
        stepNumber: 2,
        instruction:
          'Teig auf einem bemehlten Tuch hauchdünn über den Handrücken ausziehen, mit Butter bestreichen, geröstete Brösel und gewürzte Äpfel darauf verteilen.',
        durationMinutes: 15,
      },
      {
        stepNumber: 3,
        instruction:
          'Strudel mit Hilfe des Tuchs einrollen, mit Butter bepinseln und bei 190°C ca. 35 Minuten goldbraun backen. Mit warmer Vanillesauce servieren.',
        durationMinutes: 35,
      },
    ]),
    JSON.stringify(['vegetarian']),
    JSON.stringify(['Gluten', 'Milch', 'Ei (Vanillesauce)']),
    JSON.stringify(['#Apfelstrudel', '#Wien', '#Backen', '#Mehlspeise']),
    JSON.stringify({
      en: {
        language: 'en',
        title: 'Classic Viennese Apple Strudel with Warm Vanilla Sauce',
        summary:
          'Paper-thin hand-stretched pastry rolled around spiced Boskoop apples, raisins, and butter-toasted breadcrumbs, served warm with vanilla custard.',
        ingredients: [
          { name: 'All-purpose pastry flour', amount: '250', unit: 'g' },
          { name: 'Tart apples (peeled, thinly sliced)', amount: '1', unit: 'kg' },
          { name: 'Melted butter', amount: '90', unit: 'g' },
          { name: 'Breadcrumbs', amount: '80', unit: 'g' },
          { name: 'Raisins & Ceylon cinnamon', amount: '60', unit: 'g' },
          { name: 'Vanilla bean & milk (for sauce)', amount: '400', unit: 'ml' },
        ],
        steps: [
          {
            stepNumber: 1,
            instruction:
              'Knead flour, lukewarm water, oil, and salt into a silky dough and rest 30 minutes under a warm bowl.',
            durationMinutes: 35,
          },
          {
            stepNumber: 2,
            instruction:
              'Stretch dough paper-thin over a floured cloth, brush with butter, scatter toasted crumbs and spiced apples, and roll up tightly.',
            durationMinutes: 15,
          },
          {
            stepNumber: 3,
            instruction:
              'Bake at 190°C (375°F) for 35 minutes until crisp and golden, dust with powdered sugar, and pour warm vanilla sauce alongside.',
            durationMinutes: 35,
          },
        ],
      },
    }),
    0,
    '',
    JSON.stringify([]),
    389,
    '-8 days'
  ).lastInsertRowid as number;

  // Seeded Partner / Sponsored recipe (clearly labeled!)
  const r6 = insertRecipe.run(
    u6,
    'Nordisch-Asiatische Miso-Sesam Bowl (Vegan)',
    'Knackiger gerösteter Spitzkohl, geschmorte Aubergine in weißer Miso-Glasur, eingelegter Rettich und warmer Jasminreis.',
    'de',
    'SE',
    'main',
    'easy',
    15,
    20,
    2,
    '/src/assets/images/hero_world_table_1796151484482.jpg',
    JSON.stringify(['/src/assets/images/hero_world_table_1796151484482.jpg']),
    '',
    JSON.stringify([
      { name: 'Jasminreis', amount: '200', unit: 'g' },
      { name: 'Auberginen', amount: '2', unit: 'Stück' },
      { name: 'Helle Miso-Paste', amount: '2', unit: 'EL' },
      { name: 'Geröstetes Sesamöl', amount: '2', unit: 'EL' },
      { name: 'Frischer Koriander & Frühlingslauch', amount: '1', unit: 'Bund' },
    ]),
    JSON.stringify([
      {
        stepNumber: 1,
        instruction: 'Jasminreis waschen und 12 Minuten dämpfen.',
        durationMinutes: 15,
      },
      {
        stepNumber: 2,
        instruction:
          'Auberginen rautenförmig einritzen, mit Miso-Sesamöl bestreichen und 20 Minuten bei 210°C karamellisieren lassen.',
        durationMinutes: 20,
      },
      {
        stepNumber: 3,
        instruction: 'In Schalen mit Reis, eingelegtem Gemüse und Sesam anrichten.',
        durationMinutes: 5,
      },
    ]),
    JSON.stringify(['vegan', 'vegetarian', 'halal', 'dairy_free']),
    JSON.stringify(['Soja', 'Sesam']),
    JSON.stringify(['#Vegan', '#Bowl', '#Miso', '#PlantBased']),
    JSON.stringify({
      en: {
        language: 'en',
        title: 'Nordic-Asian Miso Glazed Eggplant Bowl (Vegan)',
        summary:
          'Caramelized white-miso roasted eggplant over steamed jasmine rice with pickled radish, toasted sesame, and crisp herbs.',
        ingredients: [
          { name: 'Jasmine rice', amount: '200', unit: 'g' },
          { name: 'Eggplants', amount: '2', unit: 'pcs' },
          { name: 'White miso paste', amount: '2', unit: 'tbsp' },
          { name: 'Toasted sesame oil', amount: '2', unit: 'tbsp' },
          { name: 'Fresh cilantro & scallions', amount: '1', unit: 'bunch' },
        ],
        steps: [
          { stepNumber: 1, instruction: 'Rinse jasmine rice and steam for 12 minutes.', durationMinutes: 15 },
          {
            stepNumber: 2,
            instruction: 'Score eggplants, brush with miso-sesame glaze, and roast at 210°C for 20 minutes.',
            durationMinutes: 20,
          },
          { stepNumber: 3, instruction: 'Assemble bowls with pickles and sesame.', durationMinutes: 5 },
        ],
      },
    }),
    1,
    'NordicOrganic Kitchen Partner',
    JSON.stringify([
      {
        name: 'Carbon Steel Wok & Bamboo Steamer',
        partner: 'NordicOrganic Kitchen',
        url: 'https://example.com/partner/steamer',
        priceHint: '€59',
      },
    ]),
    312,
    '-14 hours'
  ).lastInsertRowid as number;

  // Additional editorial typographic cards (slots 7 & 8 — zero broken images)
  const r7 = insertRecipe.run(
    u3,
    'Libanesisches Zaatar-Fladenbrot (Manakish)',
    'Knusprig-weiches Ofenfladenbrot aus dem Steinofen mit wildem Thymian, Sumach, geröstetem Sesam und bestem Olivenöl.',
    'de',
    'LB',
    'breakfast',
    'easy',
    20,
    12,
    4,
    '',
    JSON.stringify([]),
    '',
    JSON.stringify([
      { name: 'Weizenmehl Type 550', amount: '400', unit: 'g' },
      { name: 'Zaatar Gewürzmischung', amount: '5', unit: 'EL' },
      { name: 'Natives Olivenöl', amount: '80', unit: 'ml' },
      { name: 'Trockenhefe', amount: '7', unit: 'g' },
    ]),
    JSON.stringify([
      { stepNumber: 1, instruction: 'Hefeteig kneten und 45 Minuten gehen lassen.', durationMinutes: 45 },
      { stepNumber: 2, instruction: 'Teigfladen dünn ausrollen, mit Zaatar-Öl-Paste bestreichen und 10 Minuten bei 240°C backen.', durationMinutes: 12 },
    ]),
    JSON.stringify(['vegan', 'vegetarian', 'halal', 'dairy_free', 'nut_free']),
    JSON.stringify(['Gluten', 'Sesam']),
    JSON.stringify(['#Manakish', '#Zaatar', '#Libanon', '#Vegan']),
    JSON.stringify({}),
    0,
    '',
    JSON.stringify([]),
    210,
    '-2 days'
  ).lastInsertRowid as number;

  const r8 = insertRecipe.run(
    u2,
    'Spanische Safran-Paella Valenciana',
    'Traditionelle Paella aus der flachen Eisenpfanne mit Bomba-Reis, Safranfäden, Zitrone, Erbsen und Meeresfrüchten.',
    'en',
    'ES',
    'main',
    'medium',
    25,
    35,
    4,
    '',
    JSON.stringify([]),
    '',
    JSON.stringify([
      { name: 'Bomba paella rice', amount: '400', unit: 'g' },
      { name: 'Saffron threads', amount: '1', unit: 'pinch' },
      { name: 'Seafood stock', amount: '1.1', unit: 'L' },
      { name: 'Tiger prawns & mussels', amount: '500', unit: 'g' },
    ]),
    JSON.stringify([
      { stepNumber: 1, instruction: 'Build sofrito of garlic, tomato, and smoked paprika in the paella pan.', durationMinutes: 10 },
      { stepNumber: 2, instruction: 'Stir in rice, pour saffron stock, and simmer undisturbed until crisp socarrat forms at the base.', durationMinutes: 25 },
    ]),
    JSON.stringify(['gluten_free', 'dairy_free']),
    JSON.stringify(['Shellfish']),
    JSON.stringify(['#Paella', '#Spain', '#Saffron', '#Seafood']),
    JSON.stringify({}),
    0,
    '',
    JSON.stringify([]),
    194,
    '-4 days'
  ).lastInsertRowid as number;

  // Seed realistic follows
  const insFollow = db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)');
  insFollow.run(u1, u2);
  insFollow.run(u1, u3);
  insFollow.run(u1, u5);
  insFollow.run(u2, u1);
  insFollow.run(u2, u4);
  insFollow.run(u3, u1);
  insFollow.run(u4, u1);
  insFollow.run(u5, u1);
  insFollow.run(u6, u1);
  insFollow.run(u6, u2);

  // Seed realistic likes & saves
  const insLike = db.prepare('INSERT OR IGNORE INTO likes (user_id, recipe_id) VALUES (?, ?)');
  [u2, u3, u4, u5, u6].forEach((uid) => insLike.run(uid, r1));
  [u1, u3, u4, u6].forEach((uid) => insLike.run(uid, r2));
  [u1, u2, u5, u6].forEach((uid) => insLike.run(uid, r3));
  [u1, u2, u3].forEach((uid) => insLike.run(uid, r4));
  [u1, u2, u6].forEach((uid) => insLike.run(uid, r5));
  [u1, u2].forEach((uid) => insLike.run(uid, r6));
  [u1, u5].forEach((uid) => insLike.run(uid, r7));
  [u1, u3].forEach((uid) => insLike.run(uid, r8));

  const insSave = db.prepare('INSERT OR IGNORE INTO saves (user_id, recipe_id) VALUES (?, ?)');
  [u2, u3, u5, u6].forEach((uid) => insSave.run(uid, r1));
  [u1, u4, u6].forEach((uid) => insSave.run(uid, r2));
  [u1, u2, u5].forEach((uid) => insSave.run(uid, r3));
  [u1, u3].forEach((uid) => insSave.run(uid, r4));

  // Seed realistic nested comments
  const insComment = db.prepare(
    'INSERT INTO comments (recipe_id, user_id, parent_id, body) VALUES (?, ?, ?, ?)'
  );
  const c1 = insComment.run(
    r1,
    u2,
    null,
    'Die Brühe sieht unglaublich cremig aus! Wie lange marinierst du das Ajitama-Ei idealerweise?'
  ).lastInsertRowid as number;
  insComment.run(
    r1,
    u1,
    c1,
    'Mindestens 4 Stunden, aber über Nacht im Kühlschrank wird der Geschmack noch intensiver!'
  );
  insComment.run(
    r2,
    u1,
    null,
    'Nothing beats fresh handmade tagliatelle with San Marzano tomatoes. Saving this for Sunday!'
  );
  insComment.run(
    r3,
    u5,
    null,
    'Die Kombination aus Aprikosen und Ras el Hanout duftet schon beim Lesen wunderbar.'
  );

  // Seed initial notification for demo chef u1
  db.prepare(
    `INSERT INTO notifications (user_id, actor_id, type, recipe_id, message) VALUES (?, ?, ?, ?, ?)`
  ).run(u1, u2, 'comment', r1, 'Clara Esposito commented on your Tonkotsu Ramen recipe.');
}

seedDatabase();
