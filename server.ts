import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { db, mapRecipeRow, mapUserRow, UPLOADS_DIR } from './server/db.ts';
import {
  checkRateLimit,
  extractAuthOptional,
  getViewerKey,
  hashPassword,
  requireAuth,
  sha256Hex,
  signAuthToken,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import { translateRecipeWithGemini } from './server/geminiTranslate.ts';
import {
  calculateChefSpotlightScore,
  calculateTrendingScore,
  detectSpamContent,
  isSafeExternalUrl,
  isSafeMediaUrl,
  scoreRecipeRecommendation,
  validateRecipeInput,
} from './src/lib/cookingLogic.ts';
import type {
  AdSlotItem,
  AdminReportItem,
  CollectionItem,
  CommentItem,
  DietaryTag,
  RecipeItem,
  RecipeStatus,
} from './src/types.ts';
import type { NextFunction, Response } from 'express';

const app = express();
app.use(express.json({ limit: '10mb' }));

// Serve user-uploaded recipe & profile photos safely
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

function requireActiveAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    const row = db
      .prepare('SELECT id, is_suspended FROM users WHERE id = ?')
      .get(req.userId) as { id: number; is_suspended: number } | undefined;
    if (!row) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }
    if (row.is_suspended) {
      res.status(403).json({ error: 'This account has been suspended by moderation.' });
      return;
    }
    next();
  });
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireActiveAuth(req, res, () => {
    const row = db
      .prepare('SELECT role FROM users WHERE id = ?')
      .get(req.userId) as { role: string } | undefined;
    if (!row || row.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

function getBlockedUserIds(viewerId?: number): number[] {
  if (!viewerId) return [];
  const rows = db
    .prepare('SELECT blocked_id FROM blocks WHERE blocker_id = ?')
    .all(viewerId) as Array<{ blocked_id: number }>;
  return rows.map((r) => r.blocked_id);
}

function getTimeWindowClause(windowParam: string): string {
  switch (windowParam) {
    case 'today':
      return "AND r.created_at >= datetime('now', '-1 day')";
    case 'week':
      return "AND r.created_at >= datetime('now', '-7 days')";
    case 'month':
      return "AND r.created_at >= datetime('now', '-30 days')";
    case 'year':
      return "AND r.created_at >= datetime('now', '-365 days')";
    default:
      return '';
  }
}

function notifyFollowersOfNewRecipe(authorId: number, recipeId: number, title: string): void {
  const actor = db
    .prepare('SELECT display_name FROM users WHERE id = ?')
    .get(authorId) as { display_name: string } | undefined;
  if (!actor) return;
  const followers = db
    .prepare('SELECT follower_id FROM follows WHERE following_id = ?')
    .all(authorId) as Array<{ follower_id: number }>;
  const insertNotif = db.prepare(
    `INSERT INTO notifications (user_id, actor_id, type, recipe_id, message)
     VALUES (?, ?, 'new_recipe', ?, ?)`
  );
  for (const f of followers) {
    if (f.follower_id !== authorId) {
      insertNotif.run(
        f.follower_id,
        authorId,
        recipeId,
        `${actor.display_name} published a new recipe: "${title}".`
      );
    }
  }
}

function mapCollectionRow(row: Record<string, unknown>): CollectionItem {
  const collectionId = Number(row.id);
  const itemRows = db
    .prepare(
      `SELECT ci.recipe_id
       FROM collection_items ci
       JOIN recipes r ON ci.recipe_id = r.id
       WHERE ci.collection_id = ? AND r.status = 'published'
       ORDER BY ci.added_at DESC`
    )
    .all(collectionId) as Array<{ recipe_id: number }>;
  return {
    id: collectionId,
    userId: Number(row.user_id),
    title: String(row.title),
    description: String(row.description || ''),
    isPrivate: Boolean(row.is_private),
    recipeCount: itemRows.length,
    recipeIds: itemRows.map((i) => Number(i.recipe_id)),
    createdAt: String(row.created_at),
  };
}

// ---------- AUTH ROUTES ----------
app.post('/api/auth/register', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`reg:${clientIp}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
    return;
  }

  const {
    username,
    displayName,
    email,
    password,
    preferredLanguage,
    countryCode,
    themeMode,
    acceptedTerms,
    websiteTrap,
  } = req.body || {};

  // Honeypot anti-bot field
  if (websiteTrap) {
    res.status(400).json({ error: 'Registration rejected.' });
    return;
  }

  if (!acceptedTerms) {
    res.status(400).json({ error: 'You must accept the Terms of Use and Privacy Policy.' });
    return;
  }

  const cleanUsername = String(username || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
  const cleanDisplay = String(displayName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  const cleanTheme =
    themeMode === 'light' || themeMode === 'dark' || themeMode === 'system'
      ? themeMode
      : 'system';

  if (cleanUsername.length < 3 || cleanUsername.length > 24) {
    res.status(400).json({ error: 'Username must be 3-24 characters (letters, numbers, _).' });
    return;
  }
  if (cleanDisplay.length < 2) {
    res.status(400).json({ error: 'Display name is required.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Valid email address is required.' });
    return;
  }
  if (cleanPassword.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const exists = db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .get(cleanUsername, cleanEmail);
  if (exists) {
    res.status(409).json({ error: 'Username or email is already registered.' });
    return;
  }

  const passwordHash = hashPassword(cleanPassword);
  const verificationToken = crypto.randomBytes(12).toString('hex');
  const result = db
    .prepare(
      `INSERT INTO users (
        username, display_name, email, password_hash, preferred_language, country_code,
        theme_mode, email_verified, verification_token, accepted_terms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 1)`
    )
    .run(
      cleanUsername,
      cleanDisplay,
      cleanEmail,
      passwordHash,
      String(preferredLanguage || 'de'),
      String(countryCode || 'DE').toUpperCase(),
      cleanTheme,
      verificationToken
    );

  const userId = result.lastInsertRowid as number;
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<
    string,
    unknown
  >;
  const token = signAuthToken(userId);
  res.status(201).json({
    token,
    user: { ...mapUserRow(userRow, userId), email: String(userRow.email) },
    verificationTokenPreview: verificationToken,
  });
});

app.post('/api/auth/verify-email', (req, res) => {
  const tokenInput = String(req.body?.token || '').trim();
  if (!tokenInput) {
    res.status(400).json({ error: 'Verification token is required.' });
    return;
  }
  const userRow = db
    .prepare('SELECT * FROM users WHERE verification_token = ?')
    .get(tokenInput) as Record<string, unknown> | undefined;
  if (!userRow) {
    res.status(400).json({ error: 'Invalid or already used verification token.' });
    return;
  }
  const userId = Number(userRow.id);
  db.prepare("UPDATE users SET email_verified = 1, verification_token = '' WHERE id = ?").run(
    userId
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<
    string,
    unknown
  >;
  res.json({
    verified: true,
    user: { ...mapUserRow(updated, userId), email: String(updated.email) },
  });
});

app.post('/api/auth/resend-verification', requireActiveAuth, (req: AuthedRequest, res) => {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as Record<
    string,
    unknown
  >;
  if (Boolean(userRow.email_verified)) {
    res.json({ alreadyVerified: true });
    return;
  }
  const verificationToken =
    String(userRow.verification_token || '') || crypto.randomBytes(12).toString('hex');
  db.prepare('UPDATE users SET verification_token = ? WHERE id = ?').run(
    verificationToken,
    req.userId
  );
  res.json({ verificationTokenPreview: verificationToken });
});

app.post('/api/auth/request-reset', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`reset:${clientIp}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many password reset requests. Please wait.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) {
    res.status(400).json({ error: 'Email address is required.' });
    return;
  }
  const userRow = db
    .prepare('SELECT id FROM users WHERE lower(email) = ?')
    .get(email) as { id: number } | undefined;

  if (!userRow) {
    res.json({
      ok: true,
      message: 'If an account matches this email, a reset token has been generated.',
    });
    return;
  }

  const rawToken = crypto.randomBytes(12).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = Date.now() + 30 * 60 * 1000;
  db.prepare('UPDATE users SET reset_token_hash = ?, reset_token_expires = ? WHERE id = ?').run(
    tokenHash,
    expiresAt,
    userRow.id
  );

  res.json({
    ok: true,
    resetTokenPreview: rawToken,
    message: 'Reset token generated (no external SMTP configured; use the preview token below).',
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const token = String(req.body?.token || '').trim();
  const newPassword = String(req.body?.newPassword || '');
  if (!token || newPassword.length < 6) {
    res.status(400).json({ error: 'Valid reset token and password (min 6 chars) are required.' });
    return;
  }
  const tokenHash = sha256Hex(token);
  const userRow = db
    .prepare('SELECT id, reset_token_expires FROM users WHERE reset_token_hash = ?')
    .get(tokenHash) as { id: number; reset_token_expires: number } | undefined;

  if (!userRow || Number(userRow.reset_token_expires) < Date.now()) {
    res.status(400).json({ error: 'Invalid or expired reset token.' });
    return;
  }
  const newHash = hashPassword(newPassword);
  db.prepare(
    "UPDATE users SET password_hash = ?, reset_token_hash = '', reset_token_expires = 0 WHERE id = ?"
  ).run(newHash, userRow.id);
  res.json({ reset: true });
});

app.post('/api/auth/login', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(`login:${clientIp}`, 20, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
    return;
  }

  const { identifier, password } = req.body || {};
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (!cleanId || !cleanPass) {
    res.status(400).json({ error: 'Username/email and password are required.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ?')
    .get(cleanId, cleanId) as Record<string, unknown> | undefined;

  if (!userRow || !verifyPassword(cleanPass, String(userRow.password_hash))) {
    res.status(401).json({ error: 'Invalid credentials.' });
    return;
  }
  if (Boolean(userRow.is_suspended)) {
    res.status(403).json({ error: 'This account has been suspended.' });
    return;
  }

  const userId = Number(userRow.id);
  const token = signAuthToken(userId);
  res.json({
    token,
    user: { ...mapUserRow(userRow, userId), email: String(userRow.email) },
  });
});

// Quick demo chef sign-in for instant exploration of seeded accounts
app.post('/api/auth/demo', (req, res) => {
  const username = String(req.body?.username || 'sakura_kitchen');
  const userRow = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(username) as Record<string, unknown> | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Demo profile not found.' });
    return;
  }
  if (Boolean(userRow.is_suspended)) {
    res.status(403).json({ error: 'This account has been suspended.' });
    return;
  }
  const userId = Number(userRow.id);
  const token = signAuthToken(userId);
  res.json({
    token,
    user: { ...mapUserRow(userRow, userId), email: String(userRow.email) },
  });
});

app.get('/api/auth/me', requireActiveAuth, (req: AuthedRequest, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({
    user: { ...mapUserRow(row, req.userId), email: String(row.email) },
  });
});

// ---------- UPLOAD ROUTE ----------
app.post('/api/upload', requireActiveAuth, (req: AuthedRequest, res) => {
  if (!checkRateLimit(`upload:${req.userId}`, 30, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Upload rate limit exceeded.' });
    return;
  }
  const { dataUrl } = req.body || {};
  if (typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Missing image payload.' });
    return;
  }
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Only PNG, JPEG, or WEBP image uploads are supported.' });
    return;
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > 5 * 1024 * 1024 || buffer.byteLength < 12) {
    res.status(400).json({ error: 'Image must be between 12 bytes and 5 MB.' });
    return;
  }
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  if ((ext === 'png' && !isPng) || (ext === 'jpg' && !isJpg) || (ext === 'webp' && !isWebp)) {
    res.status(400).json({ error: 'File content does not match declared image format.' });
    return;
  }
  const filename = `${crypto.randomUUID()}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }
  fs.writeFileSync(targetPath, buffer);
  res.json({ url: `/uploads/${filename}` });
});

// ---------- USER & PROFILE ROUTES ----------
app.patch('/api/users/me', requireActiveAuth, (req: AuthedRequest, res) => {
  const body = req.body || {};
  const socialFields = ['instagram', 'tiktok', 'youtube', 'website'] as const;
  for (const field of socialFields) {
    if (body[field] && !isSafeExternalUrl(String(body[field]))) {
      res.status(400).json({ error: `Invalid ${field} URL (must start with https:// or http://).` });
      return;
    }
  }
  if (body.avatarUrl && !isSafeMediaUrl(String(body.avatarUrl))) {
    res.status(400).json({ error: 'Invalid avatar URL.' });
    return;
  }
  if (body.coverUrl && !isSafeMediaUrl(String(body.coverUrl))) {
    res.status(400).json({ error: 'Invalid cover image URL.' });
    return;
  }

  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as
    | Record<string, unknown>
    | undefined;
  if (!current) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const displayName = String(body.displayName ?? current.display_name).trim().slice(0, 60);
  if (displayName.length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }

  const nextThemeMode = ['light', 'dark', 'system'].includes(String(body.themeMode))
    ? String(body.themeMode)
    : String(current.theme_mode || 'system');

  db.prepare(
    `UPDATE users SET
      display_name = ?,
      bio = ?,
      country_code = ?,
      city = ?,
      avatar_url = ?,
      cover_url = ?,
      instagram = ?,
      tiktok = ?,
      youtube = ?,
      website = ?,
      profile_color = ?,
      profile_theme = ?,
      is_private = ?,
      preferred_language = ?,
      theme_mode = ?
     WHERE id = ?`
  ).run(
    displayName,
    String(body.bio ?? current.bio).slice(0, 400),
    String(body.countryCode ?? current.country_code).toUpperCase().slice(0, 4),
    String(body.city ?? current.city).slice(0, 60),
    String(body.avatarUrl ?? current.avatar_url),
    String(body.coverUrl ?? current.cover_url),
    String(body.instagram ?? current.instagram).slice(0, 200),
    String(body.tiktok ?? current.tiktok).slice(0, 200),
    String(body.youtube ?? current.youtube).slice(0, 200),
    String(body.website ?? current.website).slice(0, 200),
    /^#[0-9a-fA-F]{6}$/.test(String(body.profileColor || ''))
      ? String(body.profileColor)
      : String(current.profile_color),
    ['editorial', 'botanical', 'midnight', 'warm-stone'].includes(String(body.profileTheme))
      ? String(body.profileTheme)
      : String(current.profile_theme),
    body.isPrivate !== undefined ? (body.isPrivate ? 1 : 0) : Number(current.is_private),
    String(body.preferredLanguage ?? current.preferred_language).slice(0, 5),
    nextThemeMode,
    req.userId
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as Record<
    string,
    unknown
  >;
  res.json({
    user: { ...mapUserRow(updated, req.userId), email: String(updated.email) },
  });
});

app.get('/api/users/:username', extractAuthOptional, (req: AuthedRequest, res) => {
  const row = db
    .prepare('SELECT * FROM users WHERE lower(username) = ?')
    .get(String(req.params.username).toLowerCase()) as Record<string, unknown> | undefined;
  if (!row || (Boolean(row.is_suspended) && Number(row.id) !== req.userId)) {
    res.status(404).json({ error: 'Chef not found.' });
    return;
  }

  const profileId = Number(row.id);
  const viewerKey = getViewerKey(req);
  const bucket = Math.floor(Date.now() / (6 * 60 * 60 * 1000));

  if (req.userId !== profileId) {
    const inserted = db
      .prepare('INSERT OR IGNORE INTO profile_views (profile_id, viewer_key, bucket) VALUES (?, ?, ?)')
      .run(profileId, viewerKey, bucket);
    if (inserted.changes > 0) {
      db.prepare('UPDATE users SET profile_views_count = profile_views_count + 1 WHERE id = ?').run(
        profileId
      );
      row.profile_views_count = Number(row.profile_views_count || 0) + 1;
    }
  }

  const user = mapUserRow(row, req.userId);

  let recipes: RecipeItem[] = [];
  let drafts: RecipeItem[] = [];
  let savedRecipes: RecipeItem[] = [];
  let collections: CollectionItem[] = [];

  if (user.canViewFullProfile) {
    const recipeRows = db
      .prepare(
        `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
                u.avatar_url as author_avatar_url, u.country_code as author_country_code,
                u.profile_color as author_profile_color
         FROM recipes r JOIN users u ON r.author_id = u.id
         WHERE r.author_id = ? AND r.status = 'published'
         ORDER BY r.created_at DESC`
      )
      .all(profileId) as Array<Record<string, unknown>>;
    recipes = recipeRows.map((r) => mapRecipeRow(r, req.userId));

    const collectionQuery =
      req.userId === profileId
        ? 'SELECT * FROM collections WHERE user_id = ? ORDER BY created_at DESC'
        : 'SELECT * FROM collections WHERE user_id = ? AND is_private = 0 ORDER BY created_at DESC';
    const colRows = db.prepare(collectionQuery).all(profileId) as Array<Record<string, unknown>>;
    collections = colRows.map(mapCollectionRow);

    if (req.userId === profileId) {
      const draftRows = db
        .prepare(
          `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
                  u.avatar_url as author_avatar_url, u.country_code as author_country_code,
                  u.profile_color as author_profile_color
           FROM recipes r JOIN users u ON r.author_id = u.id
           WHERE r.author_id = ? AND r.status = 'draft'
           ORDER BY r.updated_at DESC`
        )
        .all(profileId) as Array<Record<string, unknown>>;
      drafts = draftRows.map((r) => mapRecipeRow(r, req.userId));

      const savedRows = db
        .prepare(
          `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
                  u.avatar_url as author_avatar_url, u.country_code as author_country_code,
                  u.profile_color as author_profile_color
           FROM saves s
           JOIN recipes r ON s.recipe_id = r.id
           JOIN users u ON r.author_id = u.id
           WHERE s.user_id = ? AND r.status = 'published' AND u.is_suspended = 0
           ORDER BY s.created_at DESC`
        )
        .all(profileId) as Array<Record<string, unknown>>;
      savedRecipes = savedRows.map((r) => mapRecipeRow(r, req.userId));
    }
  }

  res.json({ user, recipes, drafts, savedRecipes, collections });
});

app.post('/api/users/:id/follow', requireActiveAuth, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId === req.userId) {
    res.status(400).json({ error: 'Invalid user to follow.' });
    return;
  }
  const target = db.prepare('SELECT id, display_name FROM users WHERE id = ?').get(targetId) as
    | { id: number; display_name: string }
    | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
    .get(req.userId, targetId);

  if (existing) {
    db.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').run(
      req.userId,
      targetId
    );
    res.json({ following: false });
  } else {
    db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)').run(
      req.userId,
      targetId
    );
    const actor = db
      .prepare('SELECT display_name FROM users WHERE id = ?')
      .get(req.userId) as { display_name: string };
    db.prepare(
      `INSERT INTO notifications (user_id, actor_id, type, message) VALUES (?, ?, 'follow', ?)`
    ).run(targetId, req.userId, `${actor.display_name} started following your kitchen.`);
    res.json({ following: true });
  }
});

app.post('/api/users/:id/block', requireActiveAuth, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId === req.userId) {
    res.status(400).json({ error: 'Invalid user to block.' });
    return;
  }
  const existing = db
    .prepare('SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?')
    .get(req.userId, targetId);
  if (existing) {
    db.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').run(
      req.userId,
      targetId
    );
    res.json({ blocked: false });
  } else {
    db.prepare('INSERT INTO blocks (blocker_id, blocked_id) VALUES (?, ?)').run(
      req.userId,
      targetId
    );
    db.prepare(
      'DELETE FROM follows WHERE (follower_id = ? AND following_id = ?) OR (follower_id = ? AND following_id = ?)'
    ).run(req.userId, targetId, targetId, req.userId);
    res.json({ blocked: true });
  }
});

// ---------- GDPR EXPORT & ACCOUNT DELETION ----------
app.get('/api/account/export', requireActiveAuth, (req: AuthedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as Record<
    string,
    unknown
  >;
  const safeUser = { ...user };
  delete safeUser.password_hash;

  const recipes = db.prepare('SELECT * FROM recipes WHERE author_id = ?').all(req.userId);
  const comments = db.prepare('SELECT * FROM comments WHERE user_id = ?').all(req.userId);
  const likes = db.prepare('SELECT recipe_id, created_at FROM likes WHERE user_id = ?').all(req.userId);
  const saves = db.prepare('SELECT recipe_id, created_at FROM saves WHERE user_id = ?').all(req.userId);
  const following = db
    .prepare('SELECT following_id, created_at FROM follows WHERE follower_id = ?')
    .all(req.userId);

  res.setHeader('Content-Disposition', 'attachment; filename="taste-the-world-data-export.json"');
  res.json({
    exportedAt: new Date().toISOString(),
    platform: 'Taste the World',
    profile: safeUser,
    recipes,
    comments,
    likes,
    saves,
    following,
  });
});

app.delete('/api/account', requireActiveAuth, (req: AuthedRequest, res) => {
  const { confirmText } = req.body || {};
  if (String(confirmText || '').trim().toUpperCase() !== 'DELETE') {
    res.status(400).json({ error: 'Please type DELETE to permanently erase your account.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.userId);
  res.json({ deleted: true });
});

// ---------- RECIPES ROUTES ----------
app.get('/api/recipes', extractAuthOptional, (req: AuthedRequest, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const searchMode = String(req.query.searchMode || 'all');
  const country = String(req.query.country || '').trim().toUpperCase();
  const category = String(req.query.category || '').trim();
  const dietary = String(req.query.dietary || '').trim() as DietaryTag | '';
  const difficulty = String(req.query.difficulty || '').trim();
  const feed = String(req.query.feed || 'discover');

  const sort = String(req.query.sort || 'newest');

  const blockedIds = getBlockedUserIds(req.userId);

  const rows = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color, u.is_private as author_is_private
       FROM recipes r
       JOIN users u ON r.author_id = u.id
       WHERE r.status = 'published' AND u.is_suspended = 0
       ORDER BY r.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const followedIds = req.userId
    ? (
        db
          .prepare('SELECT following_id FROM follows WHERE follower_id = ?')
          .all(req.userId) as Array<{ following_id: number }>
      ).map((r) => r.following_id)
    : [];

  let recipes = rows
    .filter((row) => {
      const authorId = Number(row.author_id);
      if (blockedIds.includes(authorId)) return false;
      const authorPrivate = Boolean(row.author_is_private);
      if (authorPrivate && authorId !== req.userId && !followedIds.includes(authorId)) {
        return false;
      }
      return true;
    })
    .map((row) => mapRecipeRow(row, req.userId));

  if (feed === 'following') {
    recipes = recipes.filter((r) => followedIds.includes(r.authorId) || r.authorId === req.userId);
  }

  if (country) {
    recipes = recipes.filter((r) => r.countryCode.toUpperCase() === country);
  }
  if (category) {
    recipes = recipes.filter((r) => r.category === category);
  }
  if (difficulty) {
    recipes = recipes.filter((r) => r.difficulty === difficulty);
  }
  if (dietary) {
    recipes = recipes.filter((r) => r.dietary.includes(dietary));
  }

  if (q) {
    recipes = recipes.filter((r) => {
      const dishMatch =
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.hashtags.some((h) => h.toLowerCase().includes(q));
      const ingredientMatch = r.ingredients.some((i) => i.name.toLowerCase().includes(q));
      const chefMatch =
        r.author.displayName.toLowerCase().includes(q) ||
        r.author.username.toLowerCase().includes(q);
      if (searchMode === 'dish') return dishMatch;
      if (searchMode === 'ingredient') return ingredientMatch;
      if (searchMode === 'chef') return chefMatch;
      return dishMatch || ingredientMatch || chefMatch;
    });
  }

  if (feed === 'recommended' || (feed === 'following' && sort === 'relevance')) {
    let preferredCountries: string[] = [];
    let preferredDietary: DietaryTag[] = [];
    let preferredCategories: string[] = [];

    if (req.userId) {
      const userLikedSaved = db
        .prepare(
          `SELECT r.country_code, r.dietary_json, r.category
           FROM recipes r
           WHERE r.status = 'published' AND r.id IN (
             SELECT recipe_id FROM likes WHERE user_id = ?
             UNION
             SELECT recipe_id FROM saves WHERE user_id = ?
           )`
        )
        .all(req.userId, req.userId) as Array<{
        country_code: string;
        dietary_json: string;
        category: string;
      }>;

      preferredCountries = [...new Set(userLikedSaved.map((x) => x.country_code))];
      preferredCategories = [...new Set(userLikedSaved.map((x) => x.category))];
      const diets = new Set<DietaryTag>();
      for (const item of userLikedSaved) {
        try {
          const parsed = JSON.parse(item.dietary_json) as DietaryTag[];
          parsed.forEach((d) => diets.add(d));
        } catch {
          // ignore
        }
      }
      preferredDietary = [...diets];
    }

    recipes = [...recipes].sort((a, b) => {
      const scoreB = scoreRecipeRecommendation(b, {
        preferredCountries,
        preferredDietary,
        preferredCategories,
        followedAuthorIds: followedIds,
      });
      const scoreA = scoreRecipeRecommendation(a, {
        preferredCountries,
        preferredDietary,
        preferredCategories,
        followedAuthorIds: followedIds,
      });
      return scoreB - scoreA;
    });
  }

  res.json({ recipes });
});

app.get('/api/recipes/countries', extractAuthOptional, (req: AuthedRequest, res) => {
  const blockedIds = getBlockedUserIds(req.userId);
  const followedIds = req.userId
    ? (
        db
          .prepare('SELECT following_id FROM follows WHERE follower_id = ?')
          .all(req.userId) as Array<{ following_id: number }>
      ).map((r) => r.following_id)
    : [];

  const rows = db
    .prepare(
      `SELECT r.country_code, r.author_id, u.is_private
       FROM recipes r
       JOIN users u ON r.author_id = u.id
       WHERE r.status = 'published' AND u.is_suspended = 0`
    )
    .all() as Array<{ country_code: string; author_id: number; is_private: number }>;

  const counts = new Map<string, number>();
  for (const row of rows) {
    if (blockedIds.includes(row.author_id)) continue;
    if (row.is_private && row.author_id !== req.userId && !followedIds.includes(row.author_id)) {
      continue;
    }
    const code = String(row.country_code || '').toUpperCase();
    if (!code) continue;
    counts.set(code, (counts.get(code) || 0) + 1);
  }

  const countries = Array.from(counts.entries())
    .map(([countryCode, recipeCount]) => ({ countryCode, recipeCount }))
    .sort((a, b) => b.recipeCount - a.recipeCount);
  res.json({ countries });
});

app.get('/api/recipes/trending', extractAuthOptional, (req: AuthedRequest, res) => {
  const windowParam = String(req.query.window || 'all');
  const metricParam = String(req.query.metric || 'trending');
  const timeClause = getTimeWindowClause(windowParam);
  const blockedIds = getBlockedUserIds(req.userId);

  const rows = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color, u.is_private as author_is_private
       FROM recipes r
       JOIN users u ON r.author_id = u.id
       WHERE r.status = 'published' AND u.is_private = 0 AND u.is_suspended = 0 ${timeClause}`
    )
    .all() as Array<Record<string, unknown>>;

  const nowMs = Date.now();
  const mapped = rows
    .filter((r) => !blockedIds.includes(Number(r.author_id)))
    .map((r) => {
      const item = mapRecipeRow(r, req.userId);
      const ageHours = Math.max(
        1,
        (nowMs - new Date(item.createdAt + 'Z').getTime()) / (60 * 60 * 1000)
      );
      item.trendingScore = calculateTrendingScore({
        likes: item.likesCount,
        views: item.viewsCount,
        saves: item.savesCount,
        comments: item.commentsCount,
        ageHours: Number.isFinite(ageHours) ? ageHours : 24,
      });
      return item;
    });

  mapped.sort((a, b) => {
    switch (metricParam) {
      case 'likes':
        return b.likesCount - a.likesCount || b.viewsCount - a.viewsCount;
      case 'views':
        return b.viewsCount - a.viewsCount || b.likesCount - a.likesCount;
      case 'saves':
        return b.savesCount - a.savesCount || b.likesCount - a.likesCount;
      case 'comments':
        return b.commentsCount - a.commentsCount || b.likesCount - a.likesCount;
      default:
        return (b.trendingScore || 0) - (a.trendingScore || 0);
    }
  });

  // Top Chefs & Rising New Chefs computed from real engagement
  const userRows = db
    .prepare('SELECT * FROM users WHERE is_private = 0 AND is_suspended = 0')
    .all() as Array<Record<string, unknown>>;
  const activeChefs = userRows
    .filter((u) => !blockedIds.includes(Number(u.id)))
    .map((u) => mapUserRow(u, req.userId));

  const topChefs = [...activeChefs]
    .sort(
      (a, b) =>
        b.followersCount * 3 +
        b.totalLikesReceived * 2 +
        b.profileViewsCount * 0.2 -
        (a.followersCount * 3 + a.totalLikesReceived * 2 + a.profileViewsCount * 0.2)
    )
    .slice(0, 8);

  // Rising New Chefs: newer or smaller-follower chefs with active published recipes and strong engagement per recipe
  const risingChefs = activeChefs
    .filter((u) => u.recipesCount >= 1)
    .map((u) => {
      const likesPerRecipe = u.totalLikesReceived / Math.max(1, u.recipesCount);
      const ageDays = Math.max(
        1,
        (nowMs - new Date(u.createdAt + 'Z').getTime()) / (24 * 60 * 60 * 1000)
      );
      const risingScore = (likesPerRecipe * 3 + u.recipesCount * 2) / Math.pow(ageDays + 1, 0.35);
      return { user: u, risingScore };
    })
    .sort((a, b) => b.risingScore - a.risingScore)
    .slice(0, 6)
    .map((entry) => entry.user);

  // Top Recipes by Country inside the selected time window
  const byCountryMap = new Map<string, { countryCode: string; recipeCount: number; topRecipe: RecipeItem }>();
  for (const r of mapped) {
    const existing = byCountryMap.get(r.countryCode);
    if (!existing) {
      byCountryMap.set(r.countryCode, { countryCode: r.countryCode, recipeCount: 1, topRecipe: r });
    } else {
      existing.recipeCount += 1;
    }
  }
  const topByCountry = Array.from(byCountryMap.values()).slice(0, 8);

  res.json({ recipes: mapped, topChefs, risingChefs, topByCountry });
});

app.get('/api/recipes/:id', extractAuthOptional, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  if (!Number.isInteger(recipeId)) {
    res.status(400).json({ error: 'Invalid recipe ID.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color, u.is_private as author_is_private,
              u.is_suspended as author_is_suspended
       FROM recipes r
       JOIN users u ON r.author_id = u.id
       WHERE r.id = ?`
    )
    .get(recipeId) as Record<string, unknown> | undefined;

  if (!row || Boolean(row.author_is_suspended)) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const authorId = Number(row.author_id);
  if (String(row.status || 'published') === 'draft' && authorId !== req.userId) {
    res.status(404).json({ error: 'Recipe draft not found.' });
    return;
  }

  if (Boolean(row.author_is_private) && authorId !== req.userId) {
    const follows = req.userId
      ? Boolean(
          db
            .prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
            .get(req.userId, authorId)
        )
      : false;
    if (!follows) {
      res.status(403).json({ error: 'This chef profile is private.' });
      return;
    }
  }

  // Anti-spam view deduplication: 6-hour window per viewer fingerprint (published recipes only)
  if (req.userId !== authorId && String(row.status || 'published') === 'published') {
    const viewerKey = getViewerKey(req);
    const bucket = Math.floor(Date.now() / (6 * 60 * 60 * 1000));
    const inserted = db
      .prepare('INSERT OR IGNORE INTO recipe_views (recipe_id, viewer_key, bucket) VALUES (?, ?, ?)')
      .run(recipeId, viewerKey, bucket);
    if (inserted.changes > 0) {
      db.prepare('UPDATE recipes SET views_count = views_count + 1 WHERE id = ?').run(recipeId);
      row.views_count = Number(row.views_count || 0) + 1;
    }
  }

  const recipe = mapRecipeRow(row, req.userId);
  const blockedIds = getBlockedUserIds(req.userId);

  const rawComments = db
    .prepare(
      `SELECT c.*, u.username, u.display_name, u.avatar_url, u.country_code
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.recipe_id = ? AND c.is_hidden = 0
       ORDER BY c.created_at ASC`
    )
    .all(recipeId) as Array<Record<string, unknown>>;

  const commentMap = new Map<number, CommentItem>();
  const roots: CommentItem[] = [];

  for (const c of rawComments) {
    const uid = Number(c.user_id);
    if (blockedIds.includes(uid)) continue;
    const item: CommentItem = {
      id: Number(c.id),
      recipeId,
      userId: uid,
      parentId: c.parent_id ? Number(c.parent_id) : null,
      body: String(c.body),
      createdAt: String(c.created_at),
      author: {
        id: uid,
        username: String(c.username),
        displayName: String(c.display_name),
        avatarUrl: String(c.avatar_url || ''),
        countryCode: String(c.country_code || 'DE'),
      },
      replies: [],
    };
    commentMap.set(item.id, item);
  }

  for (const item of commentMap.values()) {
    if (item.parentId && commentMap.has(item.parentId)) {
      commentMap.get(item.parentId)!.replies!.push(item);
    } else {
      roots.push(item);
    }
  }

  res.json({ recipe, comments: roots });
});

app.post('/api/recipes', requireActiveAuth, (req: AuthedRequest, res) => {
  if (!checkRateLimit(`recipe:${req.userId}`, 15, 60 * 60 * 1000)) {
    res.status(429).json({ error: 'Posting limit reached. Please wait a bit before publishing again.' });
    return;
  }

  const body = req.body || {};
  const status: RecipeStatus = body.status === 'draft' ? 'draft' : 'published';
  const validation = validateRecipeInput({
    title: String(body.title || ''),
    countryCode: String(body.countryCode || ''),
    prepMinutes: Number(body.prepMinutes || 0),
    cookMinutes: Number(body.cookMinutes || 0),
    servings: Number(body.servings || 1),
    status,
    coverImageUrl: String(body.coverImageUrl || ''),
    videoUrl: String(body.videoUrl || ''),
    ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
    steps: Array.isArray(body.steps) ? body.steps : [],
    copyrightConfirmed: Boolean(body.copyrightConfirmed),
  });

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const cleanTitle = String(body.title).trim().slice(0, 140);
  const result = db
    .prepare(
      `INSERT INTO recipes (
        author_id, title, summary, original_language, country_code, category, difficulty, status,
        prep_minutes, cook_minutes, servings, cover_image_url, gallery_json, video_url,
        ingredients_json, steps_json, dietary_json, allergens_json, hashtags_json,
        copyright_confirmed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.userId,
      cleanTitle,
      String(body.summary || '').trim().slice(0, 600),
      String(body.originalLanguage || 'de').slice(0, 5),
      String(body.countryCode).toUpperCase().slice(0, 4),
      String(body.category || 'main'),
      String(body.difficulty || 'medium'),
      status,
      Math.max(0, Math.round(Number(body.prepMinutes || 0))),
      Math.max(0, Math.round(Number(body.cookMinutes || 0))),
      Math.max(1, Math.round(Number(body.servings || 4))),
      String(body.coverImageUrl || ''),
      JSON.stringify(Array.isArray(body.galleryImages) ? body.galleryImages : []),
      String(body.videoUrl || ''),
      JSON.stringify(Array.isArray(body.ingredients) ? body.ingredients : []),
      JSON.stringify(Array.isArray(body.steps) ? body.steps : []),
      JSON.stringify(Array.isArray(body.dietary) ? body.dietary : []),
      JSON.stringify(Array.isArray(body.allergens) ? body.allergens : []),
      JSON.stringify(Array.isArray(body.hashtags) ? body.hashtags : []),
      body.copyrightConfirmed ? 1 : 0
    );

  const id = result.lastInsertRowid as number;
  if (status === 'published' && req.userId) {
    notifyFollowersOfNewRecipe(req.userId, id, cleanTitle);
  }

  const row = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color
       FROM recipes r JOIN users u ON r.author_id = u.id WHERE r.id = ?`
    )
    .get(id) as Record<string, unknown>;

  res.status(201).json({ recipe: mapRecipeRow(row, req.userId) });
});

app.put('/api/recipes/:id', requireActiveAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM recipes WHERE id = ?').get(recipeId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }
  if (Number(existing.author_id) !== req.userId) {
    res.status(403).json({ error: 'You can only edit your own recipes.' });
    return;
  }

  const body = req.body || {};
  const nextStatus: RecipeStatus =
    body.status === 'draft' || body.status === 'published'
      ? body.status
      : existing.status === 'draft'
        ? 'draft'
        : 'published';

  const validation = validateRecipeInput({
    title: String(body.title ?? existing.title),
    countryCode: String(body.countryCode ?? existing.country_code),
    prepMinutes: Number(body.prepMinutes ?? existing.prep_minutes),
    cookMinutes: Number(body.cookMinutes ?? existing.cook_minutes),
    servings: Number(body.servings ?? existing.servings),
    status: nextStatus,
    coverImageUrl: String(body.coverImageUrl ?? existing.cover_image_url),
    videoUrl: String(body.videoUrl ?? existing.video_url),
    ingredients: Array.isArray(body.ingredients)
      ? body.ingredients
      : JSON.parse(String(existing.ingredients_json)),
    steps: Array.isArray(body.steps) ? body.steps : JSON.parse(String(existing.steps_json)),
    copyrightConfirmed:
      body.copyrightConfirmed !== undefined
        ? Boolean(body.copyrightConfirmed)
        : Boolean(existing.copyright_confirmed),
  });

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const cleanTitle = String(body.title ?? existing.title).trim().slice(0, 140);
  db.prepare(
    `UPDATE recipes SET
      title = ?, summary = ?, original_language = ?, country_code = ?, category = ?,
      difficulty = ?, status = ?, prep_minutes = ?, cook_minutes = ?, servings = ?,
      cover_image_url = ?, gallery_json = ?, video_url = ?, ingredients_json = ?,
      steps_json = ?, dietary_json = ?, allergens_json = ?, hashtags_json = ?,
      translations_json = '{}', updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    cleanTitle,
    String(body.summary ?? existing.summary).trim().slice(0, 600),
    String(body.originalLanguage || existing.original_language),
    String(body.countryCode ?? existing.country_code).toUpperCase().slice(0, 4),
    String(body.category || existing.category),
    String(body.difficulty || existing.difficulty),
    nextStatus,
    Math.max(0, Math.round(Number(body.prepMinutes ?? existing.prep_minutes))),
    Math.max(0, Math.round(Number(body.cookMinutes ?? existing.cook_minutes))),
    Math.max(1, Math.round(Number(body.servings ?? existing.servings))),
    String(body.coverImageUrl ?? existing.cover_image_url),
    JSON.stringify(Array.isArray(body.galleryImages) ? body.galleryImages : []),
    String(body.videoUrl ?? existing.video_url),
    JSON.stringify(Array.isArray(body.ingredients) ? body.ingredients : []),
    JSON.stringify(Array.isArray(body.steps) ? body.steps : []),
    JSON.stringify(Array.isArray(body.dietary) ? body.dietary : []),
    JSON.stringify(Array.isArray(body.allergens) ? body.allergens : []),
    JSON.stringify(Array.isArray(body.hashtags) ? body.hashtags : []),
    recipeId
  );

  if (existing.status === 'draft' && nextStatus === 'published' && req.userId) {
    notifyFollowersOfNewRecipe(req.userId, recipeId, cleanTitle);
  }

  const row = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color
       FROM recipes r JOIN users u ON r.author_id = u.id WHERE r.id = ?`
    )
    .get(recipeId) as Record<string, unknown>;

  res.json({ recipe: mapRecipeRow(row, req.userId) });
});

app.delete('/api/recipes/:id', requireActiveAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const existing = db.prepare('SELECT author_id FROM recipes WHERE id = ?').get(recipeId) as
    | { author_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }
  if (existing.author_id !== req.userId) {
    res.status(403).json({ error: 'You can only delete your own recipes.' });
    return;
  }
  db.prepare('DELETE FROM recipes WHERE id = ?').run(recipeId);
  res.json({ deleted: true });
});

function canAccessRecipeInteraction(authorId: number, viewerId?: number): boolean {
  if (!viewerId) return false;
  if (authorId === viewerId) return true;
  const blockedIds = getBlockedUserIds(viewerId);
  if (blockedIds.includes(authorId)) return false;
  const author = db
    .prepare('SELECT is_private, is_suspended FROM users WHERE id = ?')
    .get(authorId) as { is_private: number; is_suspended: number } | undefined;
  if (!author || Boolean(author.is_suspended)) return false;
  if (Boolean(author.is_private)) {
    const follows = db
      .prepare('SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?')
      .get(viewerId, authorId);
    if (!follows) return false;
  }
  return true;
}

// ---------- SOCIAL INTERACTIONS ----------
app.post('/api/recipes/:id/like', requireActiveAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const recipe = db
    .prepare("SELECT id, author_id, title FROM recipes WHERE id = ? AND status = 'published'")
    .get(recipeId) as { id: number; author_id: number; title: string } | undefined;
  if (!recipe || !canAccessRecipeInteraction(recipe.author_id, req.userId)) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT 1 FROM likes WHERE user_id = ? AND recipe_id = ?')
    .get(req.userId, recipeId);

  if (existing) {
    db.prepare('DELETE FROM likes WHERE user_id = ? AND recipe_id = ?').run(req.userId, recipeId);
  } else {
    db.prepare('INSERT INTO likes (user_id, recipe_id) VALUES (?, ?)').run(req.userId, recipeId);
    if (recipe.author_id !== req.userId) {
      const actor = db
        .prepare('SELECT display_name FROM users WHERE id = ?')
        .get(req.userId) as { display_name: string };
      db.prepare(
        `INSERT INTO notifications (user_id, actor_id, type, recipe_id, message)
         VALUES (?, ?, 'like', ?, ?)`
      ).run(
        recipe.author_id,
        req.userId,
        recipeId,
        `${actor.display_name} liked "${recipe.title}".`
      );
    }
  }

  const likesCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM likes WHERE recipe_id = ?').get(recipeId) as {
      cnt: number;
    }
  ).cnt;
  res.json({ liked: !existing, likesCount });
});

app.post('/api/recipes/:id/save', requireActiveAuth, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const pub = db
    .prepare("SELECT id, author_id FROM recipes WHERE id = ? AND status = 'published'")
    .get(recipeId) as { id: number; author_id: number } | undefined;
  if (!pub || !canAccessRecipeInteraction(pub.author_id, req.userId)) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }
  const existing = db
    .prepare('SELECT 1 FROM saves WHERE user_id = ? AND recipe_id = ?')
    .get(req.userId, recipeId);

  if (existing) {
    db.prepare('DELETE FROM saves WHERE user_id = ? AND recipe_id = ?').run(req.userId, recipeId);
  } else {
    db.prepare('INSERT INTO saves (user_id, recipe_id) VALUES (?, ?)').run(req.userId, recipeId);
  }

  const savesCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM saves WHERE recipe_id = ?').get(recipeId) as {
      cnt: number;
    }
  ).cnt;
  res.json({ saved: !existing, savesCount });
});

app.post('/api/recipes/:id/comments', requireActiveAuth, (req: AuthedRequest, res) => {
  if (!checkRateLimit(`comment:${req.userId}`, 25, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Comment limit reached. Please wait before posting again.' });
    return;
  }

  const recipeId = Number(req.params.id);
  const bodyText = String(req.body?.body || '').trim();
  const parentId = req.body?.parentId ? Number(req.body.parentId) : null;

  if (bodyText.length < 2 || bodyText.length > 1000) {
    res.status(400).json({ error: 'Comment must be 2-1000 characters.' });
    return;
  }
  if (detectSpamContent(bodyText)) {
    res.status(400).json({ error: 'Comment blocked by anti-spam filter.' });
    return;
  }

  const recipe = db
    .prepare("SELECT id, author_id, title FROM recipes WHERE id = ? AND status = 'published'")
    .get(recipeId) as { id: number; author_id: number; title: string } | undefined;
  if (!recipe || !canAccessRecipeInteraction(recipe.author_id, req.userId)) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO comments (recipe_id, user_id, parent_id, body) VALUES (?, ?, ?, ?)')
    .run(recipeId, req.userId, parentId, bodyText);
  const commentId = result.lastInsertRowid as number;

  const actor = db
    .prepare('SELECT id, username, display_name, avatar_url, country_code FROM users WHERE id = ?')
    .get(req.userId) as Record<string, unknown>;

  if (parentId) {
    const parentComment = db
      .prepare('SELECT user_id FROM comments WHERE id = ?')
      .get(parentId) as { user_id: number } | undefined;
    if (parentComment && parentComment.user_id !== req.userId) {
      db.prepare(
        `INSERT INTO notifications (user_id, actor_id, type, recipe_id, comment_id, message)
         VALUES (?, ?, 'reply', ?, ?, ?)`
      ).run(
        parentComment.user_id,
        req.userId,
        recipeId,
        commentId,
        `${actor.display_name} replied to your comment on "${recipe.title}".`
      );
    }
  } else if (recipe.author_id !== req.userId) {
    db.prepare(
      `INSERT INTO notifications (user_id, actor_id, type, recipe_id, comment_id, message)
       VALUES (?, ?, 'comment', ?, ?, ?)`
    ).run(
      recipe.author_id,
      req.userId,
      recipeId,
      commentId,
      `${actor.display_name} commented on "${recipe.title}".`
    );
  }

  res.status(201).json({
    comment: {
      id: commentId,
      recipeId,
      userId: req.userId,
      parentId,
      body: bodyText,
      createdAt: new Date().toISOString(),
      author: {
        id: Number(actor.id),
        username: String(actor.username),
        displayName: String(actor.display_name),
        avatarUrl: String(actor.avatar_url || ''),
        countryCode: String(actor.country_code || 'DE'),
      },
      replies: [],
    },
  });
});

app.delete('/api/comments/:id', requireActiveAuth, (req: AuthedRequest, res) => {
  const commentId = Number(req.params.id);
  const comment = db
    .prepare(
      `SELECT c.id, c.user_id, r.author_id as recipe_author_id
       FROM comments c JOIN recipes r ON c.recipe_id = r.id WHERE c.id = ?`
    )
    .get(commentId) as { id: number; user_id: number; recipe_author_id: number } | undefined;

  if (!comment) {
    res.status(404).json({ error: 'Comment not found.' });
    return;
  }
  if (comment.user_id !== req.userId && comment.recipe_author_id !== req.userId) {
    res.status(403).json({ error: 'Not authorized to moderate this comment.' });
    return;
  }
  db.prepare('UPDATE comments SET is_hidden = 1 WHERE id = ?').run(commentId);
  res.json({ deleted: true });
});

// ---------- RECIPE TRANSLATION (GEMINI API + CACHE) ----------
app.post('/api/recipes/:id/translate', async (req, res) => {
  const recipeId = Number(req.params.id);
  const targetLanguage = String(req.body?.targetLanguage || 'en')
    .trim()
    .toLowerCase()
    .slice(0, 5);

  const row = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color
       FROM recipes r JOIN users u ON r.author_id = u.id WHERE r.id = ?`
    )
    .get(recipeId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }

  const recipe = mapRecipeRow(row);
  if (recipe.originalLanguage === targetLanguage) {
    res.json({
      translation: {
        language: recipe.originalLanguage,
        title: recipe.title,
        summary: recipe.summary,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
      },
    });
    return;
  }

  if (recipe.translations[targetLanguage]) {
    res.json({ translation: recipe.translations[targetLanguage], cached: true });
    return;
  }

  try {
    const translation = await translateRecipeWithGemini(recipe, targetLanguage);
    const updatedTranslations = {
      ...recipe.translations,
      [targetLanguage]: translation,
    };
    db.prepare('UPDATE recipes SET translations_json = ? WHERE id = ?').run(
      JSON.stringify(updatedTranslations),
      recipeId
    );
    res.json({ translation, cached: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Translation failed.';
    res.status(503).json({ error: message });
  }
});

// ---------- NOTIFICATIONS & MODERATION REPORTS ----------
app.get('/api/notifications', requireActiveAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT n.*, a.display_name as actor_name, a.username as actor_username,
              a.avatar_url as actor_avatar, r.title as recipe_title
       FROM notifications n
       JOIN users a ON n.actor_id = a.id
       LEFT JOIN recipes r ON n.recipe_id = r.id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC
       LIMIT 40`
    )
    .all(req.userId) as Array<Record<string, unknown>>;

  const notifications = rows.map((r) => ({
    id: Number(r.id),
    type: String(r.type),
    actorId: Number(r.actor_id),
    actorName: String(r.actor_name),
    actorUsername: String(r.actor_username),
    actorAvatar: String(r.actor_avatar || ''),
    recipeId: r.recipe_id ? Number(r.recipe_id) : null,
    recipeTitle: r.recipe_title ? String(r.recipe_title) : null,
    message: String(r.message),
    isRead: Boolean(r.is_read),
    createdAt: String(r.created_at),
  }));

  res.json({ notifications });
});

app.post('/api/notifications/read', requireActiveAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.userId);
  res.json({ ok: true });
});

app.post('/api/reports', requireActiveAuth, (req: AuthedRequest, res) => {
  const { targetType, targetId, reason, details } = req.body || {};
  if (!['recipe', 'comment', 'user'].includes(String(targetType))) {
    res.status(400).json({ error: 'Invalid report target type.' });
    return;
  }
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 3) {
    res.status(400).json({ error: 'Please specify a reason.' });
    return;
  }
  db.prepare(
    `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    req.userId,
    String(targetType),
    Number(targetId || 0),
    cleanReason.slice(0, 120),
    String(details || '').slice(0, 500)
  );
  res.status(201).json({ reported: true });
});

// ---------- PERSONAL COLLECTIONS ROUTES ----------
app.get('/api/collections', requireActiveAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM collections WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.userId) as Array<Record<string, unknown>>;
  res.json({ collections: rows.map(mapCollectionRow) });
});

app.post('/api/collections', requireActiveAuth, (req: AuthedRequest, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 80);
  const description = String(req.body?.description || '').trim().slice(0, 300);
  const isPrivate = Boolean(req.body?.isPrivate) ? 1 : 0;
  if (title.length < 2) {
    res.status(400).json({ error: 'Collection title must be at least 2 characters.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO collections (user_id, title, description, is_private) VALUES (?, ?, ?, ?)')
    .run(req.userId, title, description, isPrivate);
  const row = db
    .prepare('SELECT * FROM collections WHERE id = ?')
    .get(result.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({ collection: mapCollectionRow(row) });
});

app.get('/api/collections/:id', extractAuthOptional, (req: AuthedRequest, res) => {
  const colId = Number(req.params.id);
  const row = db.prepare('SELECT * FROM collections WHERE id = ?').get(colId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Collection not found.' });
    return;
  }
  if (Boolean(row.is_private) && Number(row.user_id) !== req.userId) {
    res.status(403).json({ error: 'This collection is private.' });
    return;
  }
  const recipeRows = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color
       FROM collection_items ci
       JOIN recipes r ON ci.recipe_id = r.id
       JOIN users u ON r.author_id = u.id
       WHERE ci.collection_id = ? AND r.status = 'published' AND u.is_suspended = 0
       ORDER BY ci.added_at DESC`
    )
    .all(colId) as Array<Record<string, unknown>>;
  res.json({
    collection: mapCollectionRow(row),
    recipes: recipeRows.map((r) => mapRecipeRow(r, req.userId)),
  });
});

app.delete('/api/collections/:id', requireActiveAuth, (req: AuthedRequest, res) => {
  const colId = Number(req.params.id);
  const row = db.prepare('SELECT user_id FROM collections WHERE id = ?').get(colId) as
    | { user_id: number }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Collection not found.' });
    return;
  }
  if (row.user_id !== req.userId) {
    res.status(403).json({ error: 'You can only delete your own collections.' });
    return;
  }
  db.prepare('DELETE FROM collections WHERE id = ?').run(colId);
  res.json({ deleted: true });
});

app.post('/api/collections/:id/items', requireActiveAuth, (req: AuthedRequest, res) => {
  const colId = Number(req.params.id);
  const recipeId = Number(req.body?.recipeId);
  const col = db.prepare('SELECT * FROM collections WHERE id = ?').get(colId) as
    | Record<string, unknown>
    | undefined;
  if (!col) {
    res.status(404).json({ error: 'Collection not found.' });
    return;
  }
  if (Number(col.user_id) !== req.userId) {
    res.status(403).json({ error: 'You can only modify your own collections.' });
    return;
  }
  const recipe = db
    .prepare("SELECT id FROM recipes WHERE id = ? AND status = 'published'")
    .get(recipeId);
  if (!recipe) {
    res.status(404).json({ error: 'Published recipe not found.' });
    return;
  }
  const existing = db
    .prepare('SELECT 1 FROM collection_items WHERE collection_id = ? AND recipe_id = ?')
    .get(colId, recipeId);
  if (existing) {
    db.prepare('DELETE FROM collection_items WHERE collection_id = ? AND recipe_id = ?').run(
      colId,
      recipeId
    );
  } else {
    db.prepare('INSERT INTO collection_items (collection_id, recipe_id) VALUES (?, ?)').run(
      colId,
      recipeId
    );
  }
  const refreshed = db
    .prepare('SELECT * FROM collections WHERE id = ?')
    .get(colId) as Record<string, unknown>;
  res.json({ added: !existing, collection: mapCollectionRow(refreshed) });
});

// ---------- SPOTLIGHTS (RECIPE OF THE DAY & CHEF OF THE WEEK) & ACTIVE PARTNER SLOTS ----------
app.get('/api/spotlights', extractAuthOptional, (req: AuthedRequest, res) => {
  const blockedIds = getBlockedUserIds(req.userId);

  // Recipe of the Day
  let recipeOfTheDay: { recipe: RecipeItem; source: 'editorial' | 'community'; note: string } | null =
    null;
  const curatedRecipeRow = db
    .prepare("SELECT target_id, note FROM featured_curations WHERE key = 'recipe_of_the_day'")
    .get() as { target_id: number; note: string } | undefined;

  if (curatedRecipeRow) {
    const rRow = db
      .prepare(
        `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
                u.avatar_url as author_avatar_url, u.country_code as author_country_code,
                u.profile_color as author_profile_color
         FROM recipes r JOIN users u ON r.author_id = u.id
         WHERE r.id = ? AND r.status = 'published' AND u.is_suspended = 0`
      )
      .get(curatedRecipeRow.target_id) as Record<string, unknown> | undefined;
    if (rRow && !blockedIds.includes(Number(rRow.author_id))) {
      recipeOfTheDay = {
        recipe: mapRecipeRow(rRow, req.userId),
        source: 'editorial',
        note: curatedRecipeRow.note || '',
      };
    }
  }

  if (!recipeOfTheDay) {
    const candidateRows = db
      .prepare(
        `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
                u.avatar_url as author_avatar_url, u.country_code as author_country_code,
                u.profile_color as author_profile_color
         FROM recipes r JOIN users u ON r.author_id = u.id
         WHERE r.status = 'published' AND u.is_private = 0 AND u.is_suspended = 0
         ORDER BY r.created_at DESC
         LIMIT 40`
      )
      .all() as Array<Record<string, unknown>>;

    const nowMs = Date.now();
    const candidates = candidateRows
      .filter((r) => !blockedIds.includes(Number(r.author_id)))
      .map((r) => {
        const item = mapRecipeRow(r, req.userId);
        const ageHours = Math.max(
          1,
          (nowMs - new Date(item.createdAt + 'Z').getTime()) / (60 * 60 * 1000)
        );
        item.trendingScore = calculateTrendingScore({
          likes: item.likesCount,
          views: item.viewsCount,
          saves: item.savesCount,
          comments: item.commentsCount,
          ageHours: Number.isFinite(ageHours) ? ageHours : 24,
        });
        return item;
      })
      .sort((a, b) => (b.trendingScore || 0) - (a.trendingScore || 0));

    if (candidates[0]) {
      recipeOfTheDay = { recipe: candidates[0], source: 'community', note: '' };
    }
  }

  // Chef of the Week
  let chefOfTheWeek: {
    chef: ReturnType<typeof mapUserRow>;
    score: number;
    source: 'editorial' | 'community';
    note: string;
  } | null = null;

  const curatedChefRow = db
    .prepare("SELECT target_id, note FROM featured_curations WHERE key = 'chef_of_the_week'")
    .get() as { target_id: number; note: string } | undefined;

  if (curatedChefRow) {
    const uRow = db
      .prepare('SELECT * FROM users WHERE id = ? AND is_suspended = 0')
      .get(curatedChefRow.target_id) as Record<string, unknown> | undefined;
    if (uRow && !blockedIds.includes(Number(uRow.id))) {
      const chef = mapUserRow(uRow, req.userId);
      chefOfTheWeek = {
        chef,
        score: calculateChefSpotlightScore({
          recipesCount: chef.recipesCount,
          followersCount: chef.followersCount,
          totalLikesReceived: chef.totalLikesReceived,
          totalCommentsReceived: 0,
          totalSavesReceived: 0,
        }),
        source: 'editorial',
        note: curatedChefRow.note || '',
      };
    }
  }

  if (!chefOfTheWeek) {
    const chefRows = db
      .prepare('SELECT * FROM users WHERE is_private = 0 AND is_suspended = 0')
      .all() as Array<Record<string, unknown>>;

    const scored = chefRows
      .filter((u) => !blockedIds.includes(Number(u.id)))
      .map((u) => {
        const chef = mapUserRow(u, req.userId);
        const agg = db
          .prepare(
            `SELECT
              (SELECT COUNT(*) FROM saves s JOIN recipes r ON s.recipe_id = r.id WHERE r.author_id = ? AND r.status = 'published') as saves_cnt,
              (SELECT COUNT(*) FROM comments c JOIN recipes r ON c.recipe_id = r.id WHERE r.author_id = ? AND r.status = 'published' AND c.is_hidden = 0) as comments_cnt`
          )
          .get(chef.id, chef.id) as { saves_cnt: number; comments_cnt: number };
        const score = calculateChefSpotlightScore({
          recipesCount: chef.recipesCount,
          followersCount: chef.followersCount,
          totalLikesReceived: chef.totalLikesReceived,
          totalCommentsReceived: agg.comments_cnt,
          totalSavesReceived: agg.saves_cnt,
        });
        return { chef, score };
      })
      .filter((entry) => entry.chef.recipesCount > 0)
      .sort((a, b) => b.score - a.score);

    if (scored[0]) {
      chefOfTheWeek = { chef: scored[0].chef, score: scored[0].score, source: 'community', note: '' };
    }
  }

  const adRows = db
    .prepare('SELECT * FROM ad_slots WHERE is_active = 1 ORDER BY id DESC')
    .all() as Array<Record<string, unknown>>;
  const adSlots: AdSlotItem[] = adRows.map((a) => ({
    id: Number(a.id),
    slotName: String(a.slot_name),
    partnerName: String(a.partner_name),
    headline: String(a.headline),
    targetUrl: String(a.target_url),
    isActive: Boolean(a.is_active),
    createdAt: String(a.created_at),
  }));

  res.json({ recipeOfTheDay, chefOfTheWeek, adSlots });
});

// ---------- PROTECTED ADMINISTRATION AREA ----------
app.get('/api/admin/status', extractAuthOptional, (req: AuthedRequest, res) => {
  const adminCount = (
    db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get() as { cnt: number }
  ).cnt;
  let isAdmin = false;
  if (req.userId) {
    const me = db
      .prepare('SELECT role, is_suspended FROM users WHERE id = ?')
      .get(req.userId) as { role: string; is_suspended: number } | undefined;
    isAdmin = Boolean(me && me.role === 'admin' && !me.is_suspended);
  }
  res.json({
    hasAdmin: adminCount > 0,
    isAdmin,
    requiresPasscode: Boolean(process.env.ADMIN_PASSCODE),
  });
});

app.post('/api/admin/claim', requireActiveAuth, (req: AuthedRequest, res) => {
  const expectedPasscode = process.env.ADMIN_PASSCODE;
  if (expectedPasscode && String(req.body?.passcode || '') !== expectedPasscode) {
    res.status(403).json({ error: 'Invalid admin setup passcode.' });
    return;
  }

  const claimTx = db.transaction((uid: number) => {
    const existingAdmins = (
      db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get() as { cnt: number }
    ).cnt;
    if (existingAdmins > 0) {
      return false;
    }
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(uid);
    return true;
  });

  const claimed = claimTx(req.userId!);
  if (!claimed) {
    res.status(403).json({ error: 'An administrator already exists for this workspace.' });
    return;
  }
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId) as Record<
    string,
    unknown
  >;
  res.json({
    claimed: true,
    user: { ...mapUserRow(updated, req.userId), email: String(updated.email) },
  });
});

app.get('/api/admin/overview', requireAdmin, (req: AuthedRequest, res) => {
  const stats = {
    users: (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt,
    publishedRecipes: (
      db.prepare("SELECT COUNT(*) as cnt FROM recipes WHERE status = 'published'").get() as {
        cnt: number;
      }
    ).cnt,
    draftRecipes: (
      db.prepare("SELECT COUNT(*) as cnt FROM recipes WHERE status = 'draft'").get() as {
        cnt: number;
      }
    ).cnt,
    openReports: (
      db.prepare("SELECT COUNT(*) as cnt FROM reports WHERE status = 'open'").get() as { cnt: number }
    ).cnt,
    activeAdSlots: (
      db.prepare('SELECT COUNT(*) as cnt FROM ad_slots WHERE is_active = 1').get() as { cnt: number }
    ).cnt,
  };

  const userRows = db
    .prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;
  const users = userRows.map((u) => ({
    ...mapUserRow(u, req.userId),
    email: String(u.email),
  }));

  const reportRows = db
    .prepare(
      `SELECT rp.*, u.username as reporter_username
       FROM reports rp
       JOIN users u ON rp.reporter_id = u.id
       ORDER BY CASE WHEN rp.status = 'open' THEN 0 ELSE 1 END, rp.created_at DESC
       LIMIT 60`
    )
    .all() as Array<Record<string, unknown>>;

  const reports: AdminReportItem[] = reportRows.map((rp) => ({
    id: Number(rp.id),
    reporterId: Number(rp.reporter_id),
    reporterUsername: String(rp.reporter_username),
    targetType: String(rp.target_type) as AdminReportItem['targetType'],
    targetId: Number(rp.target_id),
    reason: String(rp.reason),
    details: String(rp.details || ''),
    status: String(rp.status || 'open') as AdminReportItem['status'],
    createdAt: String(rp.created_at),
  }));

  const recipeRows = db
    .prepare(
      `SELECT r.*, u.username as author_username, u.display_name as author_display_name,
              u.avatar_url as author_avatar_url, u.country_code as author_country_code,
              u.profile_color as author_profile_color
       FROM recipes r JOIN users u ON r.author_id = u.id
       WHERE r.status = 'published'
       ORDER BY r.created_at DESC
       LIMIT 80`
    )
    .all() as Array<Record<string, unknown>>;
  const recipes = recipeRows.map((r) => mapRecipeRow(r, req.userId));

  const curatedRows = db
    .prepare('SELECT key, target_id, note FROM featured_curations')
    .all() as Array<{ key: string; target_id: number; note: string }>;
  const curations: Record<string, { targetId: number; note: string }> = {};
  for (const c of curatedRows) {
    curations[c.key] = { targetId: c.target_id, note: c.note };
  }

  const adRows = db
    .prepare('SELECT * FROM ad_slots ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;
  const adSlots: AdSlotItem[] = adRows.map((a) => ({
    id: Number(a.id),
    slotName: String(a.slot_name),
    partnerName: String(a.partner_name),
    headline: String(a.headline),
    targetUrl: String(a.target_url),
    isActive: Boolean(a.is_active),
    createdAt: String(a.created_at),
  }));

  res.json({ stats, users, reports, recipes, curations, adSlots });
});

app.post('/api/admin/users/:id/suspend', requireAdmin, (req: AuthedRequest, res) => {
  const targetId = Number(req.params.id);
  if (targetId === req.userId) {
    res.status(400).json({ error: 'Cannot suspend your own admin account.' });
    return;
  }
  const target = db
    .prepare('SELECT id, is_suspended FROM users WHERE id = ?')
    .get(targetId) as { id: number; is_suspended: number } | undefined;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const nextVal = target.is_suspended ? 0 : 1;
  db.prepare('UPDATE users SET is_suspended = ? WHERE id = ?').run(nextVal, targetId);
  res.json({ isSuspended: Boolean(nextVal) });
});

app.post('/api/admin/reports/:id', requireAdmin, (req: AuthedRequest, res) => {
  const reportId = Number(req.params.id);
  const status = String(req.body?.status || 'resolved');
  if (!['open', 'resolved', 'dismissed'].includes(status)) {
    res.status(400).json({ error: 'Invalid report status.' });
    return;
  }
  db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(status, reportId);
  res.json({ id: reportId, status });
});

app.delete('/api/admin/recipes/:id', requireAdmin, (req: AuthedRequest, res) => {
  const recipeId = Number(req.params.id);
  const result = db.prepare('DELETE FROM recipes WHERE id = ?').run(recipeId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Recipe not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.post('/api/admin/curations', requireAdmin, (req: AuthedRequest, res) => {
  const key = String(req.body?.key || '');
  const targetId = req.body?.targetId ? Number(req.body.targetId) : 0;
  const note = String(req.body?.note || '').trim().slice(0, 200);
  if (!['recipe_of_the_day', 'chef_of_the_week'].includes(key)) {
    res.status(400).json({ error: 'Invalid curation key.' });
    return;
  }
  if (!targetId) {
    db.prepare('DELETE FROM featured_curations WHERE key = ?').run(key);
    res.json({ cleared: true });
    return;
  }
  db.prepare(
    `INSERT INTO featured_curations (key, target_id, note, updated_by, updated_at)
     VALUES (?, ?, ?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET
       target_id = excluded.target_id,
       note = excluded.note,
       updated_by = excluded.updated_by,
       updated_at = datetime('now')`
  ).run(key, targetId, note, req.userId);
  res.json({ saved: true, key, targetId });
});

app.post('/api/admin/ads', requireAdmin, (req: AuthedRequest, res) => {
  const slotName = String(req.body?.slotName || 'home_feed').trim().slice(0, 40);
  const partnerName = String(req.body?.partnerName || '').trim().slice(0, 80);
  const headline = String(req.body?.headline || '').trim().slice(0, 140);
  const targetUrl = String(req.body?.targetUrl || '').trim().slice(0, 300);
  const isActive = Boolean(req.body?.isActive) ? 1 : 0;

  if (partnerName.length < 2 || headline.length < 4 || !isSafeExternalUrl(targetUrl) || !targetUrl) {
    res.status(400).json({ error: 'Valid partner name, headline, and https:// URL are required.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO ad_slots (slot_name, partner_name, headline, target_url, is_active)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(slotName, partnerName, headline, targetUrl, isActive);

  const row = db
    .prepare('SELECT * FROM ad_slots WHERE id = ?')
    .get(result.lastInsertRowid) as Record<string, unknown>;
  res.status(201).json({
    adSlot: {
      id: Number(row.id),
      slotName: String(row.slot_name),
      partnerName: String(row.partner_name),
      headline: String(row.headline),
      targetUrl: String(row.target_url),
      isActive: Boolean(row.is_active),
      createdAt: String(row.created_at),
    },
  });
});

app.patch('/api/admin/ads/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM ad_slots WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Ad slot not found.' });
    return;
  }
  const nextActive =
    req.body?.isActive !== undefined ? (req.body.isActive ? 1 : 0) : Number(existing.is_active);
  db.prepare('UPDATE ad_slots SET is_active = ? WHERE id = ?').run(nextActive, id);
  res.json({ id, isActive: Boolean(nextActive) });
});

app.delete('/api/admin/ads/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM ad_slots WHERE id = ?').run(id);
  res.json({ deleted: true });
});

// ---------- SERVER STARTUP (VITE DEV OR PRODUCTION STATIC) ----------
async function startServer(): Promise<void> {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Taste the World server running at http://localhost:${port}`);
  });
}

startServer();
