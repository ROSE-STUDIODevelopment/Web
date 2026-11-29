import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db, uploadsDir } from './server/db';
import {
  extractBearerToken,
  hashPassword,
  requireAdmin,
  requireAuth,
  revokeToken,
  signToken,
  verifyPassword,
  verifyToken,
  type AuthenticatedRequest,
} from './server/auth';
import {
  compressionMiddleware,
  MemoryResponseCache,
  respondWithCache,
} from './server/cache';
import {
  applySecurityHeaders,
  createRateLimiter,
  enforceSameOriginApi,
  getClientIp,
  isAllowedUpload,
  isImageExtension,
  LoginLockoutTracker,
} from './server/security';
import { injectSeoIntoHtml, resolveBaseUrl } from './server/seo';
import { createProjectTarGzBuffer } from './server/archive';
import { FIREBASE_FIRESTORE_TEMPLATE, SUPABASE_POSTGRES_SCHEMA } from './server/adapters/migrationTemplates';
import {
  exportPortableStudioSnapshot,
  getStorageOverview,
  pushCatalogAndSettingsToSupabase,
  testProviderConnection,
} from './server/storage';
import {
  buildSitemapXml,
  calculateDiscountedCents,
  formatLicenseKey,
  isValidCategory,
  normalizeCouponCode,
  validateProductInput,
} from './src/shared/catalog';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(applySecurityHeaders);
app.use(compressionMiddleware(1024));
app.use(express.json({ limit: '1mb' }));
app.use('/api', enforceSameOriginApi);

// High-concurrency edge caches & rate limiters
const publicCache = new MemoryResponseCache(250);
const invalidateCatalogCaches = () => {
  publicCache.invalidatePrefix('products:');
  publicCache.invalidatePrefix('product-detail:');
  publicCache.invalidatePrefix('sitemap:');
};
const invalidateSettingsCaches = () => {
  publicCache.invalidatePrefix('settings:');
};

const generalApiLimiter = createRateLimiter({
  keyPrefix: 'api',
  windowMs: 60 * 1000,
  maxRequests: 240,
  message: 'Too many API requests from your IP. Please slow down briefly.',
});
const authLimiter = createRateLimiter({
  keyPrefix: 'auth',
  windowMs: 5 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many authentication attempts. Please wait a few minutes.',
});
const couponLimiter = createRateLimiter({
  keyPrefix: 'coupon',
  windowMs: 60 * 1000,
  maxRequests: 25,
  message: 'Too many promo code attempts. Please try again in a minute.',
});
const checkoutLimiter = createRateLimiter({
  keyPrefix: 'checkout',
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: 'Too many checkout actions in a short window. Please wait a moment.',
});
const loginLockout = new LoginLockoutTracker(8, 5 * 60 * 1000);

app.use('/api', generalApiLimiter.middleware);

// Static image cache headers so visitors reuse textures across pages
app.use('/assets', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  next();
});
app.use('/src/assets/images', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
  next();
});

// Safe URL validator blocking javascript: / data: schemes
function isSafeUrlOrPath(raw: string): boolean {
  const val = raw.trim();
  if (!val) return true;
  if (val.startsWith('/') && !val.startsWith('//')) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

// Configure confined multer storage for admin product assets & thumbnails
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
    const id = crypto.randomBytes(12).toString('hex');
    cb(null, `${Date.now()}-${id}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedUpload(file.originalname, file.mimetype)) {
      cb(new Error('Unsupported or unsafe file type. Allowed: png, jpg, webp, gif, zip, jar, gz, json, txt, md.'));
      return;
    }
    cb(null, true);
  },
});

function serializeProduct(row: Record<string, unknown>) {
  let features: string[] = [];
  try {
    const parsed = JSON.parse(String(row.features_json || '[]'));
    if (Array.isArray(parsed)) {
      features = parsed.map((item) => String(item));
    }
  } catch {
    features = [];
  }
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    category: String(row.category),
    priceCents: Number(row.price_cents),
    shortDescription: String(row.short_description),
    fullDescription: String(row.full_description),
    version: String(row.version),
    compatibility: String(row.compatibility),
    features,
    thumbnailUrl: String(row.thumbnail_url || ''),
    downloadUrl: String(row.download_url || ''),
    seoKeywords: String(row.seo_keywords || ''),
    published: Boolean(row.published),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'Rose Studio' });
});

// Serve confined uploaded assets safely
app.get('/api/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolvedPath = path.resolve(uploadsDir, safeName);
  if (!resolvedPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  if (!isImageExtension(safeName)) {
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  }
  res.sendFile(resolvedPath);
});

// ---------------- AUTHENTICATION ----------------

app.post('/api/auth/register', authLimiter.middleware, (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const discordTag = String(req.body?.discordTag ?? '').trim();
  const password = String(req.body?.password ?? '');

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Display name must be between 2 and 80 characters.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters long.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const info = db
    .prepare('INSERT INTO users (email, name, discord_tag, password_hash, role, token_version) VALUES (?, ?, ?, ?, ?, 1)')
    .run(email, name, discordTag, passwordHash, 'client');

  const userId = Number(info.lastInsertRowid);
  const token = signToken({ userId, email, name, role: 'client', tokenVersion: 1 });

  res.status(201).json({
    token,
    user: { id: userId, email, name, discordTag, role: 'client' },
  });
});

app.post('/api/auth/login', authLimiter.middleware, (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const lockKey = `client:${getClientIp(req)}:${email}`;
  const lockState = loginLockout.checkLocked(lockKey);
  if (lockState.locked) {
    res.setHeader('Retry-After', String(lockState.retryAfterSeconds));
    res.status(429).json({ error: 'Too many failed sign-in attempts. Please wait a few minutes before retrying.' });
    return;
  }

  const user = db
    .prepare('SELECT id, email, name, discord_tag, password_hash, role, token_version FROM users WHERE email = ?')
    .get(email) as
    | { id: number; email: string; name: string; discord_tag: string; password_hash: string; role: 'client' | 'admin'; token_version: number }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    loginLockout.recordFailure(lockKey);
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  loginLockout.clear(lockKey);
  const token = signToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tokenVersion: user.token_version ?? 1,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      discordTag: user.discord_tag,
      role: user.role,
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) revokeToken(token);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  if (session.role === 'admin' && !session.userId) {
    res.json({
      user: {
        id: 0,
        email: session.email,
        name: session.name,
        discordTag: '',
        role: 'admin',
      },
    });
    return;
  }

  const user = db
    .prepare('SELECT id, email, name, discord_tag, role, created_at FROM users WHERE id = ?')
    .get(session.userId) as
    | { id: number; email: string; name: string; discord_tag: string; role: string; created_at: string }
    | undefined;

  if (!user) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      discordTag: user.discord_tag,
      role: user.role,
      createdAt: user.created_at,
    },
  });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  if (!session.userId) {
    res.status(400).json({ error: 'Profile updates apply to registered client accounts.' });
    return;
  }
  const name = String(req.body?.name ?? '').trim();
  const discordTag = String(req.body?.discordTag ?? '').trim();
  const newPassword = String(req.body?.newPassword ?? '');

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Display name must be between 2 and 80 characters.' });
    return;
  }

  if (newPassword) {
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    const newHash = hashPassword(newPassword);
    db.prepare(
      'UPDATE users SET name = ?, discord_tag = ?, password_hash = ?, token_version = token_version + 1 WHERE id = ?'
    ).run(name, discordTag, newHash, session.userId);
    const updatedRow = db.prepare('SELECT token_version FROM users WHERE id = ?').get(session.userId) as
      | { token_version: number }
      | undefined;
    const rotatedToken = signToken({
      userId: session.userId,
      email: session.email,
      name,
      role: session.role,
      tokenVersion: updatedRow?.token_version ?? 1,
    });
    res.json({ ok: true, name, discordTag, token: rotatedToken });
    return;
  } else {
    db.prepare('UPDATE users SET name = ?, discord_tag = ? WHERE id = ?').run(name, discordTag, session.userId);
  }

  res.json({ ok: true, name, discordTag });
});

// ---------------- ADMIN AUTH & BOOTSTRAP ----------------

app.get('/api/admin/status', (_req, res) => {
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const claimed = db.prepare('SELECT id, claimed_by_email FROM admin_credentials WHERE id = 1').get() as
    | { id: number; claimed_by_email: string }
    | undefined;

  res.json({
    configured: hasEnvPasscode || Boolean(claimed),
    needsFirstRunSetup: !hasEnvPasscode && !claimed,
    envOverrideActive: hasEnvPasscode,
  });
});

app.post('/api/admin/bootstrap', authLimiter.middleware, (req, res) => {
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  if (hasEnvPasscode) {
    res.status(409).json({ error: 'Admin passcode is configured via environment secret.' });
    return;
  }

  const email = String(req.body?.email ?? 'admin@rosestudios.dev').trim().toLowerCase();
  const passcode = String(req.body?.passcode ?? '');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please provide a valid admin email.' });
    return;
  }
  if (passcode.length < 8 || passcode.length > 128) {
    res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
    return;
  }

  const hash = hashPassword(passcode);

  const tx = db.transaction(() => {
    const existing = db.prepare('SELECT id FROM admin_credentials WHERE id = 1').get();
    if (existing) {
      return false;
    }
    db.prepare('INSERT INTO admin_credentials (id, passcode_hash, claimed_by_email, token_version) VALUES (1, ?, ?, 1)').run(
      hash,
      email
    );
    return true;
  });

  const created = tx();
  if (!created) {
    res.status(409).json({ error: 'Admin access has already been claimed.' });
    return;
  }

  const token = signToken({ email, name: 'Studio Admin', role: 'admin', tokenVersion: 1 });
  res.status(201).json({
    token,
    admin: { email, name: 'Studio Admin', role: 'admin' },
  });
});

app.post('/api/admin/login', authLimiter.middleware, (req, res) => {
  const passcode = String(req.body?.passcode ?? '');
  if (!passcode) {
    res.status(400).json({ error: 'Admin password is required.' });
    return;
  }

  const lockKey = `admin:${getClientIp(req)}`;
  const lockState = loginLockout.checkLocked(lockKey);
  if (lockState.locked) {
    res.setHeader('Retry-After', String(lockState.retryAfterSeconds));
    res.status(429).json({ error: 'Too many failed admin sign-in attempts. Please wait a few minutes.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    const inputDigest = crypto.createHash('sha256').update(passcode).digest();
    const expectedDigest = crypto.createHash('sha256').update(envPasscode).digest();
    if (!crypto.timingSafeEqual(inputDigest, expectedDigest)) {
      loginLockout.recordFailure(lockKey);
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }
    loginLockout.clear(lockKey);
    const token = signToken({ email: 'admin@rosestudios.dev', name: 'Studio Admin', role: 'admin' });
    res.json({ token, admin: { email: 'admin@rosestudios.dev', name: 'Studio Admin', role: 'admin' } });
    return;
  }

  const claimed = db
    .prepare('SELECT passcode_hash, claimed_by_email, token_version FROM admin_credentials WHERE id = 1')
    .get() as { passcode_hash: string; claimed_by_email: string; token_version: number } | undefined;

  if (!claimed) {
    res.status(409).json({ error: 'Admin setup has not been completed yet.' });
    return;
  }

  if (!verifyPassword(passcode, claimed.passcode_hash)) {
    loginLockout.recordFailure(lockKey);
    res.status(401).json({ error: 'Invalid admin password.' });
    return;
  }

  loginLockout.clear(lockKey);
  const email = claimed.claimed_by_email || 'admin@rosestudios.dev';
  const token = signToken({ email, name: 'Studio Admin', role: 'admin', tokenVersion: claimed.token_version ?? 1 });
  res.json({ token, admin: { email, name: 'Studio Admin', role: 'admin' } });
});

app.post('/api/admin/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) revokeToken(token);
  res.json({ ok: true });
});

// ---------------- PUBLIC CATALOG ----------------

app.get('/api/products', (req, res) => {
  const category = String(req.query.category ?? '').trim();
  const search = String(req.query.q ?? '').trim().toLowerCase().slice(0, 80);
  const cacheKey = `products:${category && isValidCategory(category) ? category : 'all'}:${search}`;

  respondWithCache(req, res, publicCache, cacheKey, 'application/json; charset=utf-8', 30 * 1000, () => {
    let rows: Array<Record<string, unknown>>;
    if (category && isValidCategory(category)) {
      rows = db
        .prepare('SELECT * FROM products WHERE published = 1 AND category = ? ORDER BY created_at DESC')
        .all(category) as Array<Record<string, unknown>>;
    } else {
      rows = db.prepare('SELECT * FROM products WHERE published = 1 ORDER BY created_at DESC').all() as Array<
        Record<string, unknown>
      >;
    }

    const products = rows
      .map(serializeProduct)
      .filter((p) => {
        if (!search) return true;
        return (
          p.name.toLowerCase().includes(search) ||
          p.shortDescription.toLowerCase().includes(search) ||
          p.seoKeywords.toLowerCase().includes(search)
        );
      });

    return JSON.stringify({ products });
  });
});

app.get('/api/products/:category/:slug', (req, res) => {
  const { category, slug } = req.params;
  const cacheKey = `product-detail:${category}:${slug}`;
  const cached = publicCache.get(cacheKey);

  if (cached) {
    respondWithCache(req, res, publicCache, cacheKey, 'application/json; charset=utf-8', 30 * 1000, () => cached.body);
    return;
  }

  const row = db
    .prepare('SELECT * FROM products WHERE category = ? AND slug = ? AND published = 1')
    .get(category, slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const serialized = JSON.stringify({ product: serializeProduct(row) });
  respondWithCache(req, res, publicCache, cacheKey, 'application/json; charset=utf-8', 30 * 1000, () => serialized);
});

// ---------------- ADMIN PRODUCT & STUDIO MANAGEMENT ----------------

app.get('/api/studio/settings', (req, res) => {
  respondWithCache(req, res, publicCache, 'settings:public', 'application/json; charset=utf-8', 30 * 1000, () => {
    const rows = db.prepare('SELECT key, value FROM studio_settings').all() as Array<{ key: string; value: string }>;
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }
    return JSON.stringify({
      announcementEnabled: map.announcement_enabled === '1',
      announcementText: map.announcement_text || '',
      announcementLink: isSafeUrlOrPath(map.announcement_link || '') ? map.announcement_link || '/products' : '/products',
      commissionsOpen: map.commissions_open !== '0',
      discordUrl: isSafeUrlOrPath(map.discord_url || '') ? map.discord_url || 'https://discord.gg/Qj2nN7CcDG' : 'https://discord.gg/Qj2nN7CcDG',
      supportEmail: map.support_email || 'minedimenetwork@gmail.com',
    });
  });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const products = (db.prepare('SELECT * FROM products ORDER BY created_at DESC').all() as Array<Record<string, unknown>>).map(
    serializeProduct
  );
  const rawOrders = db
    .prepare(
      `SELECT o.*, u.name AS client_name, u.email AS client_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const allItems = db.prepare('SELECT * FROM order_items ORDER BY id ASC').all() as Array<Record<string, unknown>>;
  const itemsByOrderId = new Map<number, Array<Record<string, unknown>>>();
  for (const item of allItems) {
    const orderId = Number(item.order_id);
    const list = itemsByOrderId.get(orderId);
    if (list) list.push(item);
    else itemsByOrderId.set(orderId, [item]);
  }
  const orders = rawOrders.map((o) => ({
    ...o,
    items: itemsByOrderId.get(Number(o.id)) || [],
  }));

  const licenses = db
    .prepare(
      `SELECT l.*, u.name AS client_name, u.email AS client_email, p.slug
       FROM licenses l
       LEFT JOIN users u ON u.id = l.user_id
       LEFT JOIN products p ON p.id = l.product_id
       ORDER BY l.created_at DESC`
    )
    .all();

  const clients = db
    .prepare(
      `SELECT
         u.id, u.email, u.name, u.discord_tag, u.role, u.created_at,
         COALESCE((SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id), 0) AS order_count,
         COALESCE((SELECT COUNT(*) FROM licenses l WHERE l.user_id = u.id AND l.active = 1), 0) AS license_count,
         COALESCE((SELECT SUM(o.total_cents) FROM orders o WHERE o.user_id = u.id AND o.status IN ('paid', 'completed')), 0) AS total_spent_cents
       FROM users u
       ORDER BY u.created_at DESC`
    )
    .all();

  const customOrders = db.prepare('SELECT * FROM custom_orders ORDER BY created_at DESC').all();
  const tickets = db
    .prepare(
      `SELECT t.*, u.name AS client_name, u.email AS client_email
       FROM tickets t
       LEFT JOIN users u ON u.id = t.user_id
       ORDER BY t.updated_at DESC`
    )
    .all();

  const coupons = db.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
  const settingsRows = db.prepare('SELECT key, value FROM studio_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const row of settingsRows) {
    settings[row.key] = row.value;
  }

  const paidOrders = rawOrders.filter((o) => o.status === 'paid' || o.status === 'completed');
  const totalRevenueCents = paidOrders.reduce((sum, o) => sum + Number(o.total_cents || 0), 0);

  const stats = {
    totalRevenueCents,
    completedOrdersCount: paidOrders.length,
    totalOrdersCount: rawOrders.length,
    publishedProductsCount: products.filter((p) => p.published).length,
    totalProductsCount: products.length,
    activeLicensesCount: (licenses as Array<{ active: number }>).filter((l) => l.active === 1).length,
    openTicketsCount: (tickets as Array<{ status: string }>).filter((t) => t.status !== 'closed').length,
    pendingQuotesCount: (customOrders as Array<{ status: string }>).filter((c) => c.status === 'reviewing').length,
    totalClientsCount: clients.length,
  };

  res.json({ products, orders, licenses, clients, customOrders, tickets, coupons, settings, stats });
});

app.post('/api/admin/upload', requireAdmin, upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No file uploaded.' });
    return;
  }
  res.status(201).json({
    url: `/api/uploads/${req.file.filename}`,
    originalName: req.file.originalname,
    size: req.file.size,
  });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const validation = validateProductInput({
    name: req.body?.name,
    slug: req.body?.slug,
    category: req.body?.category,
    priceUsd: req.body?.priceUsd,
    shortDescription: req.body?.shortDescription,
    fullDescription: req.body?.fullDescription,
    version: req.body?.version,
    compatibility: req.body?.compatibility,
  });

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const category = String(req.body.category).trim();
  const thumbnailUrl = String(req.body?.thumbnailUrl ?? '').trim();
  const downloadUrl = String(req.body?.downloadUrl ?? '').trim();

  if (!isSafeUrlOrPath(thumbnailUrl) || !isSafeUrlOrPath(downloadUrl)) {
    res.status(400).json({ error: 'Image and download URLs must use http(s) or relative upload paths.' });
    return;
  }

  const featuresRaw = Array.isArray(req.body?.features)
    ? req.body.features.map((f: unknown) => String(f).trim()).filter(Boolean)
    : String(req.body?.features ?? '')
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean);

  const duplicate = db
    .prepare('SELECT id FROM products WHERE category = ? AND slug = ?')
    .get(category, validation.slug);

  if (duplicate) {
    res.status(409).json({
      error: `A product with slug "${validation.slug}" already exists in ${category}. Choose a different slug or name.`,
    });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO products (
        name, slug, category, price_cents, short_description, full_description,
        version, compatibility, features_json, thumbnail_url, download_url, seo_keywords, published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(req.body.name).trim(),
      validation.slug,
      category,
      validation.priceCents,
      String(req.body.shortDescription).trim(),
      String(req.body.fullDescription).trim(),
      String(req.body?.version ?? '1.0.0').trim() || '1.0.0',
      String(req.body?.compatibility ?? '').trim(),
      JSON.stringify(featuresRaw),
      thumbnailUrl,
      downloadUrl,
      String(req.body?.seoKeywords ?? '').trim(),
      req.body?.published === false ? 0 : 1
    );

  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid) as Record<
    string,
    unknown
  >;

  invalidateCatalogCaches();
  res.status(201).json({ product: serializeProduct(created) });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const validation = validateProductInput({
    name: req.body?.name,
    slug: req.body?.slug,
    category: req.body?.category,
    priceUsd: req.body?.priceUsd,
    shortDescription: req.body?.shortDescription,
    fullDescription: req.body?.fullDescription,
  });

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const category = String(req.body.category).trim();
  const thumbnailUrl = String(req.body?.thumbnailUrl ?? '').trim();
  const downloadUrl = String(req.body?.downloadUrl ?? '').trim();

  if (!isSafeUrlOrPath(thumbnailUrl) || !isSafeUrlOrPath(downloadUrl)) {
    res.status(400).json({ error: 'URLs must use http(s) or safe local paths.' });
    return;
  }

  const conflict = db
    .prepare('SELECT id FROM products WHERE category = ? AND slug = ? AND id != ?')
    .get(category, validation.slug, id);
  if (conflict) {
    res.status(409).json({ error: 'Another product already uses that category and slug.' });
    return;
  }

  const featuresRaw = Array.isArray(req.body?.features)
    ? req.body.features.map((f: unknown) => String(f).trim()).filter(Boolean)
    : String(req.body?.features ?? '')
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean);

  db.prepare(
    `UPDATE products SET
      name = ?, slug = ?, category = ?, price_cents = ?, short_description = ?, full_description = ?,
      version = ?, compatibility = ?, features_json = ?, thumbnail_url = ?, download_url = ?,
      seo_keywords = ?, published = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    String(req.body.name).trim(),
    validation.slug,
    category,
    validation.priceCents,
    String(req.body.shortDescription).trim(),
    String(req.body.fullDescription).trim(),
    String(req.body?.version ?? '1.0.0').trim() || '1.0.0',
    String(req.body?.compatibility ?? '').trim(),
    JSON.stringify(featuresRaw),
    thumbnailUrl,
    downloadUrl,
    String(req.body?.seoKeywords ?? '').trim(),
    req.body?.published === false ? 0 : 1,
    id
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
  invalidateCatalogCaches();
  res.json({ product: serializeProduct(updated) });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  invalidateCatalogCaches();
  res.json({ ok: true });
});

app.patch('/api/admin/products/:id/publish', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const published = req.body?.published ? 1 : 0;
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const result = db
    .prepare("UPDATE products SET published = ?, updated_at = datetime('now') WHERE id = ?")
    .run(published, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  invalidateCatalogCaches();
  res.json({ ok: true, published: Boolean(published) });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '').trim();
  const allowed = ['pending', 'paid', 'in_progress', 'completed', 'cancelled', 'refunded'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  const result = db
    .prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  res.json({ ok: true });
});

app.patch('/api/admin/custom-orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '').trim();
  const adminNotes = String(req.body?.adminNotes ?? '').trim();
  const quotedUsd = req.body?.quotedUsd;

  const allowed = ['reviewing', 'quoted', 'paid', 'in_progress', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: 'Invalid custom order status.' });
    return;
  }

  let quotedCents: number | null = null;
  if (quotedUsd !== undefined && quotedUsd !== null && String(quotedUsd).trim() !== '') {
    const parsed = Number.parseFloat(String(quotedUsd));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100000) {
      res.status(400).json({ error: 'Quoted amount must be a valid USD value.' });
      return;
    }
    quotedCents = Math.round(parsed * 100);
  }

  const result = db
    .prepare(
      `UPDATE custom_orders
       SET status = ?, admin_notes = ?, quoted_cents = COALESCE(?, quoted_cents), updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(status, adminNotes, quotedCents, id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Custom order not found.' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/admin/tickets/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const ticket = db
    .prepare(
      `SELECT t.*, u.name AS client_name, u.email AS client_email
       FROM tickets t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?`
    )
    .get(id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const messages = db
    .prepare('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC')
    .all(id);
  res.json({ ticket, messages });
});

app.post('/api/admin/tickets/:id/reply', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const body = String(req.body?.body ?? '').trim();
  const nextStatus = String(req.body?.status ?? 'answered').trim();
  if (!body) {
    res.status(400).json({ error: 'Reply message cannot be empty.' });
    return;
  }
  const ticket = db.prepare('SELECT id FROM tickets WHERE id = ?').get(id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  db.prepare('INSERT INTO ticket_messages (ticket_id, sender_role, sender_name, body) VALUES (?, ?, ?, ?)').run(
    id,
    'admin',
    'Rose Studio Support',
    body
  );
  db.prepare("UPDATE tickets SET status = ?, updated_at = datetime('now') WHERE id = ?").run(nextStatus, id);
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/tickets/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? '').trim();
  if (!['open', 'answered', 'closed'].includes(status)) {
    res.status(400).json({ error: 'Invalid ticket status.' });
    return;
  }
  const result = db.prepare("UPDATE tickets SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  res.json({ ok: true });
});

// Manual Admin License Controls
app.post('/api/admin/licenses', requireAdmin, (req, res) => {
  const userId = Number(req.body?.userId);
  const productId = Number(req.body?.productId);
  const boundTarget = String(req.body?.boundTarget ?? '').trim().slice(0, 120);

  if (!Number.isInteger(userId) || !Number.isInteger(productId)) {
    res.status(400).json({ error: 'Client and product selection are required.' });
    return;
  }

  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(userId) as
    | { id: number; name: string; email: string }
    | undefined;
  if (!user) {
    res.status(404).json({ error: 'Client account not found.' });
    return;
  }

  const product = db
    .prepare('SELECT id, name, category, slug, price_cents FROM products WHERE id = ?')
    .get(productId) as
    | { id: number; name: string; category: string; slug: string; price_cents: number }
    | undefined;
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const key = formatLicenseKey(crypto.randomBytes(8).toString('hex'));
  const orderNumber = `RS-MAN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const tx = db.transaction(() => {
    const orderInfo = db
      .prepare(
        `INSERT INTO orders (order_number, user_id, total_cents, status, payment_method, paypal_capture_id, payer_email)
         VALUES (?, ?, 0, 'completed', 'admin_grant', 'ADMIN-GRANT', ?)`
      )
      .run(orderNumber, user.id, user.email);
    const orderId = Number(orderInfo.lastInsertRowid);

    db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name, category, slug, price_cents, quantity)
       VALUES (?, ?, ?, ?, ?, 0, 1)`
    ).run(orderId, product.id, product.name, product.category, product.slug);

    const licInfo = db
      .prepare(
        `INSERT INTO licenses (license_key, user_id, order_id, product_id, product_name, category, bound_target, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(key, user.id, orderId, product.id, product.name, product.category, boundTarget);

    return Number(licInfo.lastInsertRowid);
  });

  const id = tx();
  res.status(201).json({ id, licenseKey: key });
});

app.patch('/api/admin/licenses/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid license ID.' });
    return;
  }
  const existing = db.prepare('SELECT id, active, bound_target FROM licenses WHERE id = ?').get(id) as
    | { id: number; active: number; bound_target: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'License not found.' });
    return;
  }

  const nextActive = typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : existing.active;
  const nextBound = req.body?.resetBinding
    ? ''
    : typeof req.body?.boundTarget === 'string'
    ? req.body.boundTarget.trim().slice(0, 120)
    : existing.bound_target;

  db.prepare('UPDATE licenses SET active = ?, bound_target = ? WHERE id = ?').run(nextActive, nextBound, id);
  res.json({ ok: true, active: Boolean(nextActive), boundTarget: nextBound });
});

app.delete('/api/admin/licenses/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM licenses WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'License not found.' });
    return;
  }
  res.json({ ok: true });
});

// Admin Client Directory Actions
app.patch('/api/admin/clients/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid client ID.' });
    return;
  }
  const client = db.prepare('SELECT id, name, discord_tag FROM users WHERE id = ?').get(id) as
    | { id: number; name: string; discord_tag: string }
    | undefined;
  if (!client) {
    res.status(404).json({ error: 'Client not found.' });
    return;
  }

  const name = String(req.body?.name ?? client.name).trim();
  const discordTag = String(req.body?.discordTag ?? client.discord_tag).trim().slice(0, 60);
  const newPassword = String(req.body?.newPassword ?? '');

  if (name.length < 2 || name.length > 80) {
    res.status(400).json({ error: 'Client display name must be between 2 and 80 characters.' });
    return;
  }

  if (newPassword) {
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }
    const newHash = hashPassword(newPassword);
    db.prepare(
      'UPDATE users SET name = ?, discord_tag = ?, password_hash = ?, token_version = token_version + 1 WHERE id = ?'
    ).run(name, discordTag, newHash, id);
  } else {
    db.prepare('UPDATE users SET name = ?, discord_tag = ? WHERE id = ?').run(name, discordTag, id);
  }

  res.json({ ok: true });
});

// Admin Promo Coupons
app.post('/api/admin/coupons', requireAdmin, (req, res) => {
  const code = normalizeCouponCode(String(req.body?.code ?? ''));
  const discountPercent = Number(req.body?.discountPercent);
  const maxUsesRaw = req.body?.maxUses;
  const expiresAt = String(req.body?.expiresAt ?? '').trim() || null;

  if (code.length < 3) {
    res.status(400).json({ error: 'Coupon code must be at least 3 alphanumeric characters.' });
    return;
  }
  if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 90) {
    res.status(400).json({ error: 'Discount percentage must be a whole number from 1 to 90.' });
    return;
  }

  let maxUses: number | null = null;
  if (maxUsesRaw !== undefined && maxUsesRaw !== null && String(maxUsesRaw).trim() !== '') {
    const parsedMax = Number(maxUsesRaw);
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 100000) {
      res.status(400).json({ error: 'Max uses must be a positive integer.' });
      return;
    }
    maxUses = parsedMax;
  }

  const duplicate = db.prepare('SELECT id FROM coupons WHERE code = ?').get(code);
  if (duplicate) {
    res.status(409).json({ error: `Coupon code "${code}" already exists.` });
    return;
  }

  const info = db
    .prepare('INSERT INTO coupons (code, discount_percent, max_uses, expires_at, active) VALUES (?, ?, ?, ?, 1)')
    .run(code, discountPercent, maxUses, expiresAt);

  res.status(201).json({ id: Number(info.lastInsertRowid), code });
});

app.patch('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const active = req.body?.active ? 1 : 0;
  const result = db.prepare('UPDATE coupons SET active = ? WHERE id = ?').run(active, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  res.json({ ok: true });
});

app.delete('/api/admin/coupons/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM coupons WHERE id = ?').run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/coupons/validate', couponLimiter.middleware, (req, res) => {
  const code = normalizeCouponCode(String(req.body?.code ?? ''));
  const subtotalCents = Number(req.body?.subtotalCents ?? 0);
  if (!code) {
    res.status(400).json({ error: 'Please enter a coupon code.' });
    return;
  }

  const coupon = db.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1').get(code) as
    | { id: number; code: string; discount_percent: number; max_uses: number | null; uses_count: number; expires_at: string | null }
    | undefined;

  if (!coupon) {
    res.status(404).json({ error: 'Coupon code is invalid or inactive.' });
    return;
  }
  if (coupon.max_uses !== null && coupon.uses_count >= coupon.max_uses) {
    res.status(400).json({ error: 'This coupon has reached its maximum usage limit.' });
    return;
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'This coupon has expired.' });
    return;
  }

  const { discountCents, finalCents } = calculateDiscountedCents(subtotalCents, coupon.discount_percent);
  res.json({
    valid: true,
    code: coupon.code,
    discountPercent: coupon.discount_percent,
    discountCents,
    finalCents,
  });
});

// Admin Studio Settings & Password Rotation
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const announcementEnabled = req.body?.announcementEnabled ? '1' : '0';
  const announcementText = String(req.body?.announcementText ?? '').trim().slice(0, 180);
  const announcementLink = String(req.body?.announcementLink ?? '/products').trim().slice(0, 200);
  const commissionsOpen = req.body?.commissionsOpen === false ? '0' : '1';
  const discordUrl = String(req.body?.discordUrl ?? 'https://discord.gg/Qj2nN7CcDG').trim();
  const supportEmail = String(req.body?.supportEmail ?? 'minedimenetwork@gmail.com').trim();

  if (!isSafeUrlOrPath(announcementLink) || !isSafeUrlOrPath(discordUrl)) {
    res.status(400).json({ error: 'Links must be valid relative paths or http(s) URLs.' });
    return;
  }

  const upsert = db.prepare(
    'INSERT INTO studio_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  const tx = db.transaction(() => {
    upsert.run('announcement_enabled', announcementEnabled);
    upsert.run('announcement_text', announcementText);
    upsert.run('announcement_link', announcementLink || '/products');
    upsert.run('commissions_open', commissionsOpen);
    upsert.run('discord_url', discordUrl || 'https://discord.gg/Qj2nN7CcDG');
    upsert.run('support_email', supportEmail || 'minedimenetwork@gmail.com');
  });
  tx();

  invalidateSettingsCaches();
  res.json({ ok: true });
});

app.post('/api/admin/rotate-password', requireAdmin, (req, res) => {
  if (process.env.ADMIN_PASSCODE?.trim()) {
    res.status(409).json({
      error: 'Admin passcode is managed via ADMIN_PASSCODE environment secret and cannot be rotated here.',
    });
    return;
  }
  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');
  if (!currentPassword || newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'Current password and new password (8–128 chars) are required.' });
    return;
  }
  const row = db.prepare('SELECT passcode_hash, claimed_by_email, token_version FROM admin_credentials WHERE id = 1').get() as
    | { passcode_hash: string; claimed_by_email: string; token_version: number }
    | undefined;
  if (!row || !verifyPassword(currentPassword, row.passcode_hash)) {
    res.status(401).json({ error: 'Current admin password is incorrect.' });
    return;
  }
  const nextHash = hashPassword(newPassword);
  db.prepare('UPDATE admin_credentials SET passcode_hash = ?, token_version = token_version + 1 WHERE id = 1').run(
    nextHash
  );
  const rotatedToken = signToken({
    email: row.claimed_by_email || 'admin@rosestudios.dev',
    name: 'Studio Admin',
    role: 'admin',
    tokenVersion: (row.token_version ?? 1) + 1,
  });
  res.json({ ok: true, token: rotatedToken });
});

// ---------------- ADMIN DATABASE SWITCHER & INTEGRATIONS ----------------

app.get('/api/admin/integrations/status', requireAdmin, (_req, res) => {
  res.json(getStorageOverview());
});

app.post('/api/admin/integrations/test', requireAdmin, async (req, res) => {
  const provider = req.body?.provider === 'firebase' ? 'firebase' : 'supabase';
  const result = await testProviderConnection(provider);
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/admin/integrations/sync-supabase', requireAdmin, async (_req, res) => {
  const result = await pushCatalogAndSettingsToSupabase();
  res.status(result.ok ? 200 : 400).json(result);
});

app.get('/api/admin/integrations/export', requireAdmin, (_req, res) => {
  const snapshot = exportPortableStudioSnapshot();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rose-studio-backup.json"');
  res.send(JSON.stringify(snapshot, null, 2));
});

app.get('/api/admin/export-project', checkoutLimiter.middleware, requireAdmin, (_req, res) => {
  const { buffer } = createProjectTarGzBuffer(process.cwd());
  res.setHeader('Content-Type', 'application/gzip');
  res.setHeader('Content-Disposition', 'attachment; filename="rose-studio-source.tar.gz"');
  res.setHeader('Cache-Control', 'no-store');
  res.send(buffer);
});

app.get('/api/admin/integrations/schema/:target', requireAdmin, (req, res) => {
  const target = req.params.target;
  if (target === 'supabase.sql') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rose-studio-supabase.sql"');
    res.send(SUPABASE_POSTGRES_SCHEMA);
    return;
  }
  if (target === 'firebase.json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rose-studio-firebase-blueprint.json"');
    res.send(JSON.stringify(FIREBASE_FIRESTORE_TEMPLATE, null, 2));
    return;
  }
  res.status(404).json({ error: 'Unknown migration template target.' });
});

// ---------------- PAYPAL SANDBOX INTEGRATION ----------------

let cachedPayPalToken: { token: string; expiresAt: number } | null = null;

async function getPayPalSandboxAccessToken(): Promise<string> {
  if (cachedPayPalToken && cachedPayPalToken.expiresAt > Date.now()) {
    return cachedPayPalToken.token;
  }
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('PayPal Sandbox credentials not configured');
  }
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch('https://api-m.sandbox.paypal.com/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(`PayPal OAuth failed (${response.status})`);
  }
  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error('Missing PayPal access token');
  }
  const ttlMs = Math.max(60, Number(data.expires_in || 300) - 60) * 1000;
  cachedPayPalToken = {
    token: data.access_token,
    expiresAt: Date.now() + ttlMs,
  };
  return data.access_token;
}

app.get('/api/paypal/config', (_req, res) => {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim() || null;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim() || null;
  res.json({
    mode: 'sandbox',
    liveConfigured: Boolean(clientId && clientSecret),
    clientId,
  });
});

app.post('/api/paypal/create-order', checkoutLimiter.middleware, requireAuth, async (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  if (!session.userId) {
    res.status(403).json({ error: 'Please sign in with a client account to complete checkout.' });
    return;
  }

  const customOrderId = req.body?.customOrderId ? Number(req.body.customOrderId) : null;
  const requestedItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const rawCouponCode = normalizeCouponCode(String(req.body?.couponCode ?? ''));

  let totalCents = 0;
  let appliedCouponCode = '';
  let discountCents = 0;
  const resolvedItems: Array<{
    productId: number;
    productName: string;
    category: string;
    slug: string;
    priceCents: number;
    quantity: number;
  }> = [];

  if (customOrderId) {
    const customOrder = db
      .prepare('SELECT * FROM custom_orders WHERE id = ? AND user_id = ?')
      .get(customOrderId, session.userId) as
      | { id: number; quoted_cents: number | null; status: string; request_code: string; category: string }
      | undefined;

    if (!customOrder) {
      res.status(404).json({ error: 'Custom order not found for your account.' });
      return;
    }
    if (!customOrder.quoted_cents || customOrder.quoted_cents <= 0) {
      res.status(400).json({ error: 'This custom commission has not been quoted yet.' });
      return;
    }
    if (customOrder.status === 'paid' || customOrder.status === 'completed') {
      res.status(400).json({ error: 'This custom commission invoice is already paid.' });
      return;
    }
    totalCents = customOrder.quoted_cents;
  } else {
    if (requestedItems.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }
    for (const rawItem of requestedItems) {
      const productId = Number(rawItem?.productId);
      const qty = Number(rawItem?.quantity ?? 1);
      if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
        res.status(400).json({ error: 'Invalid cart item quantity.' });
        return;
      }
      const product = db
        .prepare('SELECT id, name, category, slug, price_cents FROM products WHERE id = ? AND published = 1')
        .get(productId) as
        | { id: number; name: string; category: string; slug: string; price_cents: number }
        | undefined;
      if (!product) {
        res.status(404).json({ error: `Product #${productId} is no longer available.` });
        return;
      }
      totalCents += product.price_cents * qty;
      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        category: product.category,
        slug: product.slug,
        priceCents: product.price_cents,
        quantity: qty,
      });
    }

    if (rawCouponCode && totalCents > 0) {
      const coupon = db.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1').get(rawCouponCode) as
        | { code: string; discount_percent: number; max_uses: number | null; uses_count: number; expires_at: string | null }
        | undefined;
      if (!coupon) {
        res.status(400).json({ error: 'Promo code is invalid or inactive.' });
        return;
      }
      if (coupon.max_uses !== null && coupon.uses_count >= coupon.max_uses) {
        res.status(400).json({ error: 'Promo code usage limit reached.' });
        return;
      }
      if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) {
        res.status(400).json({ error: 'Promo code has expired.' });
        return;
      }
      const discounted = calculateDiscountedCents(totalCents, coupon.discount_percent);
      discountCents = discounted.discountCents;
      totalCents = discounted.finalCents;
      appliedCouponCode = coupon.code;
    }
  }

  const orderNumber = `RS-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const hasLivePayPal = Boolean(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim());

  let paypalOrderId = `SBX-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  let approvalUrl: string | null = null;
  let gatewayMode: 'live_sandbox' | 'sandbox_simulator' = 'sandbox_simulator';

  if (hasLivePayPal) {
    try {
      const accessToken = await getPayPalSandboxAccessToken();
      const baseUrl = resolveBaseUrl(req);
      const ppRes = await fetch('https://api-m.sandbox.paypal.com/v2/checkout/orders', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: orderNumber,
              description: customOrderId ? `Rose Studio Custom Order #${customOrderId}` : `Rose Studio Order ${orderNumber}`,
              amount: {
                currency_code: 'USD',
                value: (totalCents / 100).toFixed(2),
              },
            },
          ],
          application_context: {
            brand_name: 'Rose Studio',
            return_url: `${baseUrl}/checkout?paypal_return=1&order_number=${orderNumber}`,
            cancel_url: `${baseUrl}/checkout?paypal_cancel=1`,
          },
        }),
      });

      if (ppRes.ok) {
        const ppData = (await ppRes.json()) as {
          id: string;
          links?: Array<{ rel: string; href: string }>;
        };
        paypalOrderId = ppData.id;
        approvalUrl = ppData.links?.find((l) => l.rel === 'approve')?.href ?? null;
        gatewayMode = 'live_sandbox';
      }
    } catch {
      // Fall back cleanly if sandbox network is unreachable
    }
  }

  const insertTx = db.transaction(() => {
    const info = db
      .prepare(
        `INSERT INTO orders (
          order_number, user_id, total_cents, status, payment_method, paypal_order_id, custom_order_id, coupon_code, discount_cents
        ) VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?)`
      )
      .run(
        orderNumber,
        session.userId,
        totalCents,
        gatewayMode === 'live_sandbox' ? 'paypal_sandbox_api' : 'paypal_sandbox_test',
        paypalOrderId,
        customOrderId,
        appliedCouponCode,
        discountCents
      );

    const newOrderId = Number(info.lastInsertRowid);
    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name, category, slug, price_cents, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of resolvedItems) {
      insertItem.run(
        newOrderId,
        item.productId,
        item.productName,
        item.category,
        item.slug,
        item.priceCents,
        item.quantity
      );
    }
    return newOrderId;
  });

  const orderId = insertTx();
  res.status(201).json({
    orderId,
    orderNumber,
    paypalOrderId,
    approvalUrl,
    gatewayMode,
    totalCents,
    discountCents,
    couponCode: appliedCouponCode,
  });
});

app.post('/api/paypal/capture-order', checkoutLimiter.middleware, requireAuth, async (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  const orderId = Number(req.body?.orderId);
  const paypalOrderId = String(req.body?.paypalOrderId ?? '').trim();
  const payerEmail = String(req.body?.payerEmail ?? session.email).trim();

  if (!Number.isInteger(orderId) || !paypalOrderId) {
    res.status(400).json({ error: 'Order ID and PayPal Sandbox order token are required.' });
    return;
  }

  const order = db
    .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
    .get(orderId, session.userId) as
    | {
        id: number;
        order_number: string;
        user_id: number;
        total_cents: number;
        status: string;
        payment_method: string;
        paypal_order_id: string;
        custom_order_id: number | null;
        coupon_code: string;
      }
    | undefined;

  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (order.paypal_order_id !== paypalOrderId) {
    res.status(400).json({ error: 'PayPal Sandbox token mismatch.' });
    return;
  }

  if (order.status === 'paid' || order.status === 'completed') {
    res.json({ ok: true, alreadyCaptured: true, orderNumber: order.order_number });
    return;
  }

  let captureId = `CAP-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  let resolvedPayerEmail = payerEmail;

  if (order.payment_method === 'paypal_sandbox_api') {
    try {
      const accessToken = await getPayPalSandboxAccessToken();
      const capRes = await fetch(
        `https://api-m.sandbox.paypal.com/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(10000),
        }
      );
      if (!capRes.ok) {
        res.status(400).json({ error: 'PayPal Sandbox capture was not approved.' });
        return;
      }
      const capData = (await capRes.json()) as {
        status?: string;
        payer?: { email_address?: string };
        purchase_units?: Array<{ payments?: { captures?: Array<{ id?: string }> } }>;
      };
      if (capData.status !== 'COMPLETED') {
        res.status(400).json({ error: `Unexpected PayPal status: ${capData.status}` });
        return;
      }
      captureId = capData.purchase_units?.[0]?.payments?.captures?.[0]?.id || captureId;
      resolvedPayerEmail = capData.payer?.email_address || resolvedPayerEmail;
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'PayPal Sandbox capture failed.' });
      return;
    }
  }

  const finalizeTx = db.transaction(() => {
    const claim = db
      .prepare(
        `UPDATE orders
         SET status = 'completed', paypal_capture_id = ?, payer_email = ?, updated_at = datetime('now')
         WHERE id = ? AND status = 'pending'`
      )
      .run(captureId, resolvedPayerEmail, order.id);

    if (claim.changes === 0) {
      return { alreadyCaptured: true, createdLicenses: [] as string[] };
    }

    if (order.coupon_code) {
      db.prepare(
        'UPDATE coupons SET uses_count = uses_count + 1 WHERE code = ? AND (max_uses IS NULL OR uses_count < max_uses)'
      ).run(order.coupon_code);
    }

    if (order.custom_order_id) {
      db.prepare(
        `UPDATE custom_orders
         SET status = 'paid', paid_order_id = ?, updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(order.id, order.custom_order_id, order.user_id);
    }

    const items = db
      .prepare('SELECT product_id, product_name, category, quantity FROM order_items WHERE order_id = ?')
      .all(order.id) as Array<{ product_id: number; product_name: string; category: string; quantity: number }>;

    const insertLicense = db.prepare(
      `INSERT INTO licenses (license_key, user_id, order_id, product_id, product_name, category)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    const createdLicenses: string[] = [];
    for (const item of items) {
      for (let i = 0; i < item.quantity; i += 1) {
        const key = formatLicenseKey(crypto.randomBytes(8).toString('hex'));
        insertLicense.run(key, order.user_id, order.id, item.product_id, item.product_name, item.category);
        createdLicenses.push(key);
      }
    }
    return { alreadyCaptured: false, createdLicenses };
  });

  const outcome = finalizeTx();
  if (outcome.alreadyCaptured) {
    res.json({ ok: true, alreadyCaptured: true, orderNumber: order.order_number });
    return;
  }

  res.json({
    ok: true,
    orderNumber: order.order_number,
    captureId,
    licenses: outcome.createdLicenses,
  });
});

// ---------------- CLIENT DASHBOARD ----------------

app.get('/api/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  if (!session.userId) {
    res.json({ orders: [], licenses: [], customOrders: [], tickets: [] });
    return;
  }

  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(session.userId) as Array<Record<string, unknown>>;

  const itemsByOrderId = new Map<number, Array<Record<string, unknown>>>();
  if (orders.length > 0) {
    const userOrderItems = db
      .prepare(
        `SELECT oi.* FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id
         WHERE o.user_id = ?
         ORDER BY oi.id ASC`
      )
      .all(session.userId) as Array<Record<string, unknown>>;
    for (const item of userOrderItems) {
      const oid = Number(item.order_id);
      const list = itemsByOrderId.get(oid);
      if (list) list.push(item);
      else itemsByOrderId.set(oid, [item]);
    }
  }
  const enrichedOrders = orders.map((o) => ({
    ...o,
    items: itemsByOrderId.get(Number(o.id)) || [],
  }));

  const licenses = db
    .prepare(
      `SELECT l.*, p.version, p.download_url, p.slug
       FROM licenses l
       LEFT JOIN products p ON p.id = l.product_id
       WHERE l.user_id = ?
       ORDER BY l.created_at DESC`
    )
    .all(session.userId);

  const customOrders = db
    .prepare('SELECT * FROM custom_orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(session.userId);

  const tickets = db
    .prepare('SELECT * FROM tickets WHERE user_id = ? ORDER BY updated_at DESC')
    .all(session.userId);

  res.json({
    orders: enrichedOrders,
    licenses,
    customOrders,
    tickets,
  });
});

app.patch('/api/licenses/:id/bind', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  const id = Number(req.params.id);
  const boundTarget = String(req.body?.boundTarget ?? '').trim().slice(0, 120);

  const result = db
    .prepare('UPDATE licenses SET bound_target = ? WHERE id = ? AND user_id = ?')
    .run(boundTarget, id, session.userId);

  if (result.changes === 0) {
    res.status(404).json({ error: 'License not found.' });
    return;
  }
  res.json({ ok: true, boundTarget });
});

app.get('/api/licenses/:id/download', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  const id = Number(req.params.id);

  const row = db
    .prepare(
      `SELECT l.id, l.license_key, l.product_name, p.download_url, p.version
       FROM licenses l
       LEFT JOIN products p ON p.id = l.product_id
       WHERE l.id = ? AND l.user_id = ? AND l.active = 1`
    )
    .get(id, session.userId) as
    | { id: number; license_key: string; product_name: string; download_url: string; version: string }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Active license not found.' });
    return;
  }

  if (row.download_url && row.download_url.startsWith('/api/uploads/')) {
    const safeName = path.basename(row.download_url);
    const resolved = path.resolve(uploadsDir, safeName);
    if (resolved.startsWith(uploadsDir + path.sep) && fs.existsSync(resolved)) {
      res.download(resolved);
      return;
    }
  }

  if (row.download_url && /^https?:\/\//i.test(row.download_url)) {
    res.json({ redirectUrl: row.download_url });
    return;
  }

  // Fallback: deliver a verified license receipt manifesto if no binary archive was attached
  const manifest = [
    `Rose Studio Digital License Certificate`,
    `Product: ${row.product_name} (v${row.version || '1.0.0'})`,
    `License Key: ${row.license_key}`,
    `Issued To: ${session.email}`,
    `Support Discord: https://discord.gg/Qj2nN7CcDG`,
  ].join('\n');

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${row.product_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-license.txt"`
  );
  res.send(manifest);
});

// ---------------- CUSTOM COMMISSIONS ----------------

app.post('/api/custom-orders', checkoutLimiter.middleware, (req: AuthenticatedRequest, res) => {
  const authHeader = req.headers.authorization;
  let userId: number | null = null;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  if (token) {
    const payload = verifyToken(token);
    if (payload?.userId) {
      userId = payload.userId;
    }
  }

  const clientName = String(req.body?.clientName ?? '').trim();
  const clientEmail = String(req.body?.clientEmail ?? '').trim().toLowerCase();
  const discordTag = String(req.body?.discordTag ?? '').trim();
  const category = String(req.body?.category ?? '').trim();
  const budgetTier = String(req.body?.budgetTier ?? '').trim();
  const timeline = String(req.body?.timeline ?? '').trim();
  const projectBrief = String(req.body?.projectBrief ?? '').trim();

  if (clientName.length < 2) {
    res.status(400).json({ error: 'Please provide your name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (discordTag.length < 2) {
    res.status(400).json({ error: 'Please provide your Discord username.' });
    return;
  }
  if (!isValidCategory(category)) {
    res.status(400).json({ error: 'Please choose a valid service discipline.' });
    return;
  }
  if (projectBrief.length < 20) {
    res.status(400).json({ error: 'Please provide at least 20 characters describing your project scope.' });
    return;
  }

  if (!userId) {
    const matchedUser = db.prepare('SELECT id FROM users WHERE email = ?').get(clientEmail) as
      | { id: number }
      | undefined;
    userId = matchedUser?.id ?? null;
  }

  const requestCode = `REQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const info = db
    .prepare(
      `INSERT INTO custom_orders (
        request_code, user_id, client_name, client_email, discord_tag, category, budget_tier, timeline, project_brief
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(requestCode, userId, clientName, clientEmail, discordTag, category, budgetTier, timeline, projectBrief);

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    requestCode,
  });
});

// ---------------- SUPPORT TICKETS ----------------

app.post('/api/tickets', checkoutLimiter.middleware, requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  if (!session.userId) {
    res.status(403).json({ error: 'Client account required to open tickets.' });
    return;
  }
  const subject = String(req.body?.subject ?? '').trim();
  const category = String(req.body?.category ?? 'general').trim();
  const orderRef = String(req.body?.orderRef ?? '').trim();
  const message = String(req.body?.message ?? '').trim();

  if (subject.length < 4 || message.length < 10) {
    res.status(400).json({ error: 'Please provide a subject and detailed message (at least 10 characters).' });
    return;
  }

  const ticketCode = `TKT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const tx = db.transaction(() => {
    const info = db
      .prepare('INSERT INTO tickets (ticket_code, user_id, subject, category, order_ref) VALUES (?, ?, ?, ?, ?)')
      .run(ticketCode, session.userId, subject, category, orderRef);
    const ticketId = Number(info.lastInsertRowid);
    db.prepare('INSERT INTO ticket_messages (ticket_id, sender_role, sender_name, body) VALUES (?, ?, ?, ?)').run(
      ticketId,
      'client',
      session.name,
      message
    );
    return ticketId;
  });

  const ticketId = tx();
  res.status(201).json({ id: ticketId, ticketCode });
});

app.get('/api/tickets/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  const id = Number(req.params.id);
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ? AND user_id = ?').get(id, session.userId);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const messages = db
    .prepare('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC')
    .all(id);
  res.json({ ticket, messages });
});

app.post('/api/tickets/:id/reply', requireAuth, (req: AuthenticatedRequest, res) => {
  const session = req.session!;
  const id = Number(req.params.id);
  const body = String(req.body?.body ?? '').trim();
  if (!body) {
    res.status(400).json({ error: 'Reply message cannot be empty.' });
    return;
  }
  const ticket = db.prepare('SELECT id FROM tickets WHERE id = ? AND user_id = ?').get(id, session.userId);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  db.prepare('INSERT INTO ticket_messages (ticket_id, sender_role, sender_name, body) VALUES (?, ?, ?, ?)').run(
    id,
    'client',
    session.name,
    body
  );
  db.prepare("UPDATE tickets SET status = 'open', updated_at = datetime('now') WHERE id = ?").run(id);
  res.status(201).json({ ok: true });
});

// ---------------- SEO: SITEMAP.XML & ROBOTS.TXT ----------------

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = resolveBaseUrl(req);
  const cacheKey = `sitemap:${baseUrl}`;
  respondWithCache(req, res, publicCache, cacheKey, 'application/xml; charset=utf-8', 60 * 1000, () => {
    const rows = db
      .prepare('SELECT category, slug, updated_at FROM products WHERE published = 1 ORDER BY updated_at DESC')
      .all() as Array<{ category: string; slug: string; updated_at: string }>;

    return buildSitemapXml(
      baseUrl,
      rows.map((r) => ({ category: r.category, slug: r.slug, updatedAt: r.updated_at }))
    );
  });
});

app.get('/robots.txt', (req, res) => {
  const baseUrl = resolveBaseUrl(req);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

// JSON error handler for Multer upload rejections and malformed JSON bodies
app.use((err: Error, req: Request, res: Response, next: express.NextFunction) => {
  if (req.originalUrl.startsWith('/api/')) {
    const status = err instanceof multer.MulterError || err.message.includes('Unsupported') ? 400 : 500;
    res.status(status).json({ error: err.message || 'Request failed.' });
    return;
  }
  next(err);
});

// ---------------- VITE DEV / STATIC PRODUCTION ----------------

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        const finalHtml = injectSeoIntoHtml(template, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(finalHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false, maxAge: '1d' }));
    app.get('*', (req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      const template = fs.readFileSync(indexPath, 'utf-8');
      const finalHtml = injectSeoIntoHtml(template, req);
      res.status(200).set({ 'Content-Type': 'text/html', 'Cache-Control': 'public, max-age=60' }).end(finalHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rose Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
