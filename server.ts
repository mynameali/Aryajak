import compression from 'compression';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { DEFAULT_SITE_DATA } from './src/data/defaultSiteData.ts';
import type { SiteData } from './src/types/site.ts';
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildSeoPayload,
  safeJsonLdStringify,
} from './src/utils/seo.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const SITE_DATA_FILE = path.join(DATA_DIR, 'site-data.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const MEDIA_META_FILE = path.join(DATA_DIR, 'media.json');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface AdminAuthRecord {
  username: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface MediaAsset {
  id: string;
  originalName: string;
  filename: string;
  url: string;
  type: 'image' | 'video';
  mimeType: string;
  size: number;
  createdAt: string;
}

interface SessionEntry {
  username: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const sessions = new Map<string, SessionEntry>();

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash };
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hasEnvCredentials(): boolean {
  return Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD?.trim());
}

function getStoredAuth(): AdminAuthRecord | null {
  return readJsonFile<AdminAuthRecord | null>(ADMIN_AUTH_FILE, null);
}

function issueSession(username: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'برای انجام این عملیات ابتدا وارد پنل مدیریت شوید.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(token);
    res.status(401).json({ error: 'نشست شما منقضی شده است. دوباره وارد شوید.' });
    return;
  }
  next();
}

// Strict upload allowlist (images & videos only; SVG/HTML/JS rejected)
const ALLOWED_MIME_EXT: Record<string, { ext: string; type: 'image' | 'video' }> = {
  'image/jpeg': { ext: '.jpg', type: 'image' },
  'image/png': { ext: '.png', type: 'image' },
  'image/webp': { ext: '.webp', type: 'image' },
  'image/gif': { ext: '.gif', type: 'image' },
  'video/mp4': { ext: '.mp4', type: 'video' },
  'video/webm': { ext: '.webm', type: 'video' },
  'video/quicktime': { ext: '.mov', type: 'video' },
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const info = ALLOWED_MIME_EXT[file.mimetype];
    const ext = info ? info.ext : '';
    const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 80 * 1024 * 1024 }, // 80 MB max per image/video
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      cb(new Error('فرمت فایل مجاز نیست. فقط تصاویر (JPG, PNG, WEBP, GIF) و ویدیو (MP4, WEBM, MOV) پذیرفته می‌شوند.'));
      return;
    }
    cb(null, true);
  },
});

function isSafeUrlValue(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeSiteDataUrls(data: Record<string, unknown>): boolean {
  const hero = data.hero as Record<string, unknown> | undefined;
  if (hero?.bgImage && !isSafeUrlValue(hero.bgImage)) return false;

  const products = data.products as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(products)) {
    for (const p of products) {
      if (p.videoUrl && !isSafeUrlValue(p.videoUrl)) return false;
      if (Array.isArray(p.images) && p.images.some((im) => !isSafeUrlValue(im))) return false;
    }
  }

  const slideshow = data.slideshow as { items?: Array<Record<string, unknown>> } | undefined;
  if (Array.isArray(slideshow?.items)) {
    for (const s of slideshow.items) {
      if (s.mediaUrl && !isSafeUrlValue(s.mediaUrl)) return false;
      if (s.posterUrl && !isSafeUrlValue(s.posterUrl)) return false;
    }
  }

  const blogPosts = data.blogPosts as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(blogPosts)) {
    for (const b of blogPosts) {
      if (b.coverImage && !isSafeUrlValue(b.coverImage)) return false;
      if (b.videoUrl && !isSafeUrlValue(b.videoUrl)) return false;
      if (Array.isArray(b.galleryImages) && b.galleryImages.some((im) => !isSafeUrlValue(im))) {
        return false;
      }
    }
  }

  const companyIntro = data.companyIntro as
    | {
        socialLinks?: Array<Record<string, unknown>>;
        location?: Record<string, unknown>;
      }
    | undefined;
  if (Array.isArray(companyIntro?.socialLinks)) {
    for (const s of companyIntro.socialLinks) {
      if (s.url && !isSafeUrlValue(s.url)) return false;
      if (s.logoUrl && !isSafeUrlValue(s.logoUrl)) return false;
    }
  }
  if (companyIntro?.location) {
    if (companyIntro.location.neshanUrl && !isSafeUrlValue(companyIntro.location.neshanUrl)) {
      return false;
    }
    if (
      companyIntro.location.neshanEmbedUrl &&
      !isSafeUrlValue(companyIntro.location.neshanEmbedUrl)
    ) {
      return false;
    }
    const navLinks = companyIntro.location.navigationLinks as
      | Array<Record<string, unknown>>
      | undefined;
    if (Array.isArray(navLinks)) {
      for (const n of navLinks) {
        if (n.url && !isSafeUrlValue(n.url)) return false;
        if (n.logoUrl && !isSafeUrlValue(n.logoUrl)) return false;
      }
    }
  }
  return true;
}

// Simple in-memory login throttle per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(compression({ threshold: 1024 }));
  app.use(express.json({ limit: '2mb' }));

  // Lightweight in-memory cache for site-data.json (invalidated immediately on PUT)
  let cachedSavedSiteData: Record<string, unknown> | null | undefined = undefined;
  const getSavedSiteData = (): Record<string, unknown> | null => {
    if (cachedSavedSiteData === undefined) {
      cachedSavedSiteData = readJsonFile<Record<string, unknown> | null>(SITE_DATA_FILE, null);
    }
    return cachedSavedSiteData;
  };
  const invalidateSiteDataCache = () => {
    cachedSavedSiteData = undefined;
  };

  // Serve uploaded media safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );

  // Auth status
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envConfigured = hasEnvCredentials();
    const stored = getStoredAuth();
    res.json({
      needsSetup: !envConfigured && !stored,
      usesEnv: envConfigured,
    });
  });

  // First-run admin setup (locks permanently once claimed or when env vars are set)
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    if (hasEnvCredentials() || getStoredAuth()) {
      res.status(409).json({ error: 'حساب مدیریت قبلاً راه‌اندازی شده است.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (username.length < 3 || username.length > 40) {
      res.status(400).json({ error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر باشد.' });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const record: AdminAuthRecord = {
      username,
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    writeJsonAtomic(ADMIN_AUTH_FILE, record);
    const token = issueSession(username);
    res.status(201).json({ token, username });
  });

  // Admin login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'تعداد تلاش‌ها زیاد بوده است. چند دقیقه بعد امتحان کنید.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (hasEnvCredentials()) {
      const envUser = process.env.ADMIN_USERNAME!.trim();
      const envPass = process.env.ADMIN_PASSWORD!.trim();
      if (safeEqualText(username, envUser) && safeEqualText(password, envPass)) {
        const token = issueSession(envUser);
        res.json({ token, username: envUser });
        return;
      }
      res.status(401).json({ error: 'نام کاربری یا رمز عبور نادرست است.' });
      return;
    }

    const stored = getStoredAuth();
    if (!stored) {
      res.status(400).json({ error: 'ابتدا باید حساب مدیریت را راه‌اندازی کنید.', needsSetup: true });
      return;
    }
    const { hash } = hashPassword(password, stored.salt);
    if (safeEqualText(username, stored.username) && safeEqualText(hash, stored.passwordHash)) {
      const token = issueSession(stored.username);
      res.json({ token, username: stored.username });
      return;
    }
    res.status(401).json({ error: 'نام کاربری یا رمز عبور نادرست است.' });
  });

  // Verify existing session token
  app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
    const token = extractBearerToken(req)!;
    const session = sessions.get(token)!;
    res.json({ username: session.username });
  });

  // Admin logout
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) sessions.delete(token);
    res.json({ ok: true });
  });

  // Public site data read
  app.get('/api/site-data', (_req: Request, res: Response) => {
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json({ data: getSavedSiteData() });
  });

  // Protected site data save
  app.put('/api/site-data', requireAuth, (req: Request, res: Response) => {
    const incoming = req.body?.data;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      res.status(400).json({ error: 'ساختار داده‌های ارسالی نامعتبر است.' });
      return;
    }
    if (!sanitizeSiteDataUrls(incoming as Record<string, unknown>)) {
      res.status(400).json({ error: 'یکی از لینک‌های تصویر یا ویدیو مجاز نیست.' });
      return;
    }
    writeJsonAtomic(SITE_DATA_FILE, incoming);
    invalidateSiteDataCache();
    res.json({ ok: true });
  });

  // Protected media list
  app.get('/api/media', requireAuth, (_req: Request, res: Response) => {
    const list = readJsonFile<MediaAsset[]>(MEDIA_META_FILE, []);
    res.json({ items: list });
  });

  // Protected media upload (saves directly on host inside /uploads)
  app.post('/api/media/upload', requireAuth, (req: Request, res: Response) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
            ? 'حجم فایل بیشتر از حد مجاز (۸۰ مگابایت) است.'
            : err instanceof Error
              ? err.message
              : 'خطا در آپلود فایل.';
        res.status(400).json({ error: message });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'فایلی انتخاب نشده است.' });
        return;
      }
      const info = ALLOWED_MIME_EXT[file.mimetype];
      const safeOriginal = path.basename(file.originalname || file.filename).slice(0, 120);
      const asset: MediaAsset = {
        id: `m-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
        originalName: safeOriginal,
        filename: file.filename,
        url: `/uploads/${file.filename}`,
        type: info.type,
        mimeType: file.mimetype,
        size: file.size,
        createdAt: new Date().toISOString(),
      };
      const existing = readJsonFile<MediaAsset[]>(MEDIA_META_FILE, []);
      writeJsonAtomic(MEDIA_META_FILE, [asset, ...existing]);
      res.status(201).json({ item: asset });
    });
  });

  // Protected media delete with path confinement check
  app.delete('/api/media/:id', requireAuth, (req: Request, res: Response) => {
    const targetId = String(req.params.id || '');
    const list = readJsonFile<MediaAsset[]>(MEDIA_META_FILE, []);
    const target = list.find((m) => m.id === targetId);
    if (!target) {
      res.status(404).json({ error: 'فایل مورد نظر یافت نشد.' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, path.basename(target.filename));
    if (resolvedPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolvedPath)) {
      fs.unlinkSync(resolvedPath);
    }
    const updated = list.filter((m) => m.id !== targetId);
    writeJsonAtomic(MEDIA_META_FILE, updated);
    res.json({ ok: true });
  });

  // Helper: load current live site data for SEO endpoints (uses in-memory cache)
  const loadLiveSiteData = (): SiteData => {
    const saved = getSavedSiteData() as Partial<SiteData> | null;
    if (!saved) return DEFAULT_SITE_DATA;
    return {
      ...DEFAULT_SITE_DATA,
      ...saved,
      brand: { ...DEFAULT_SITE_DATA.brand, ...(saved.brand || {}) },
      hero: { ...DEFAULT_SITE_DATA.hero, ...(saved.hero || {}) },
      companyIntro: {
        ...DEFAULT_SITE_DATA.companyIntro,
        ...(saved.companyIntro || {}),
        metrics:
          Array.isArray(saved.companyIntro?.metrics) && saved.companyIntro.metrics.length === 3
            ? saved.companyIntro.metrics
            : DEFAULT_SITE_DATA.companyIntro.metrics,
        highlights: Array.isArray(saved.companyIntro?.highlights)
          ? saved.companyIntro.highlights
          : DEFAULT_SITE_DATA.companyIntro.highlights,
        socialLinks: Array.isArray(saved.companyIntro?.socialLinks)
          ? saved.companyIntro.socialLinks
          : DEFAULT_SITE_DATA.companyIntro.socialLinks,
        location: {
          ...DEFAULT_SITE_DATA.companyIntro.location,
          ...(saved.companyIntro?.location || {}),
          navigationLinks: Array.isArray(saved.companyIntro?.location?.navigationLinks)
            ? saved.companyIntro.location.navigationLinks
            : DEFAULT_SITE_DATA.companyIntro.location.navigationLinks,
        },
      },
      products: Array.isArray(saved.products) ? saved.products : DEFAULT_SITE_DATA.products,
      faqs: Array.isArray(saved.faqs) ? saved.faqs : DEFAULT_SITE_DATA.faqs,
      blogPosts: Array.isArray(saved.blogPosts) ? saved.blogPosts : DEFAULT_SITE_DATA.blogPosts,
    };
  };

  const getOrigin = (req: Request): string => {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl.replace(/\/+$/, '');
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol;
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
    return `${proto}://${host}`;
  };

  const escapeXml = (str: string): string =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const escapeAttr = (str: string): string =>
    str
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const normalizeRoutePath = (rawUrl: string): string => {
    const clean = (rawUrl || '/').split('?')[0].split('#')[0] || '/';
    return clean.length > 1 ? clean.replace(/\/+$/, '') || '/' : '/';
  };

  const injectSeoIntoHtml = (html: string, req: Request): string => {
    const origin = getOrigin(req);
    const liveData = loadLiveSiteData();
    const routePath = normalizeRoutePath(req.originalUrl || req.url || '/');
    const seo = buildSeoPayload(origin, routePath, liveData);
    const shouldPreloadHero = routePath === '/' && Boolean(liveData.hero.bgImage);
    const headAdditions = [
      ...(shouldPreloadHero
        ? [
            `<link rel="preload" as="image" href="${escapeAttr(liveData.hero.bgImage)}" fetchpriority="high" />`,
          ]
        : []),
      `<link rel="canonical" href="${escapeAttr(seo.canonicalUrl)}" />`,
      `<link rel="alternate" hreflang="fa-IR" href="${escapeAttr(seo.canonicalUrl)}" />`,
      `<link rel="alternate" hreflang="x-default" href="${escapeAttr(seo.canonicalUrl)}" />`,
      `<link rel="alternate" type="text/markdown" title="LLMs Summary" href="${escapeAttr(`${origin}/llms.txt`)}" />`,
      `<link rel="alternate" type="application/rss+xml" title="${escapeAttr(liveData.brand.name)}" href="${escapeAttr(`${origin}/rss.xml`)}" />`,
      `<link rel="manifest" href="/manifest.webmanifest" />`,
      `<meta name="geo.region" content="${escapeAttr(seo.geo.region)}" />`,
      `<meta name="geo.placename" content="${escapeAttr(seo.geo.placename)}" />`,
      ...(seo.geo.position
        ? [`<meta name="geo.position" content="${escapeAttr(seo.geo.position)}" />`]
        : []),
      ...(seo.geo.icbm ? [`<meta name="ICBM" content="${escapeAttr(seo.geo.icbm)}" />`] : []),
      `<meta property="og:url" content="${escapeAttr(seo.canonicalUrl)}" />`,
      `<meta property="og:image" content="${escapeAttr(seo.ogImage)}" />`,
      `<meta property="og:image:alt" content="${escapeAttr(seo.ogImageAlt)}" />`,
      `<meta name="twitter:image" content="${escapeAttr(seo.ogImage)}" />`,
    ].join('\n    ');

    let out = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeXml(seo.title)}</title>`)
      .replace(
        /<meta\s+name="description"[\s\S]*?\/>/i,
        `<meta name="description" content="${escapeAttr(seo.description)}" />`
      )
      .replace(
        /<meta\s+name="robots"[\s\S]*?\/>/i,
        `<meta name="robots" content="${escapeAttr(seo.robots)}" />`
      )
      .replace(
        /<meta\s+property="og:type"[\s\S]*?\/>/i,
        `<meta property="og:type" content="${escapeAttr(seo.ogType)}" />`
      )
      .replace(
        /<meta\s+property="og:title"[\s\S]*?\/>/i,
        `<meta property="og:title" content="${escapeAttr(seo.title)}" />`
      )
      .replace(
        /<meta\s+property="og:description"[\s\S]*?\/>/i,
        `<meta property="og:description" content="${escapeAttr(seo.description)}" />`
      )
      .replace(
        /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
        `<meta name="twitter:title" content="${escapeAttr(seo.title)}" />`
      )
      .replace(
        /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
        `<meta name="twitter:description" content="${escapeAttr(seo.description)}" />`
      )
      .replace(
        /<script id="dynamic-jsonld" type="application\/ld\+json">[\s\S]*?<\/script>/i,
        `<script id="dynamic-jsonld" type="application/ld+json">${safeJsonLdStringify(seo.jsonLd)}</script>`
      );

    out = out.replace('</head>', `    ${headAdditions}\n  </head>`);
    return out;
  };

  // Dynamic robots.txt (allows search & generative AI / answer engine crawlers on public content)
  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = getOrigin(req);
    const aiBots = [
      'Googlebot',
      'Bingbot',
      'DuckDuckBot',
      'GPTBot',
      'OAI-SearchBot',
      'ChatGPT-User',
      'Google-Extended',
      'PerplexityBot',
      'ClaudeBot',
      'Claude-Web',
      'Applebot-Extended',
    ];
    const blocks = ['*', ...aiBots].map(
      (ua) =>
        `User-agent: ${ua}\nAllow: /\nDisallow: /manage-panel\nDisallow: /api/`
    );
    const body = [
      ...blocks.map((b) => `${b}\n`),
      `Sitemap: ${origin}/sitemap.xml`,
      `# AI Knowledge Files: ${origin}/llms.txt | ${origin}/llms-full.txt`,
      `# RSS Feed: ${origin}/rss.xml`,
      '',
    ].join('\n');
    res.type('text/plain; charset=utf-8').send(body);
  });

  // GEO: Dynamic llms.txt (concise summary index for AI / LLM answer engines)
  app.get('/llms.txt', (req: Request, res: Response) => {
    const origin = getOrigin(req);
    const liveData = loadLiveSiteData();
    res.type('text/plain; charset=utf-8').send(buildLlmsTxt(origin, liveData));
  });

  // GEO: Dynamic llms-full.txt (complete specs, FAQs & articles knowledge base)
  app.get('/llms-full.txt', (req: Request, res: Response) => {
    const origin = getOrigin(req);
    const liveData = loadLiveSiteData();
    res.type('text/plain; charset=utf-8').send(buildLlmsFullTxt(origin, liveData));
  });

  // Dynamic RSS 2.0 Feed for blog articles & products
  app.get('/rss.xml', (req: Request, res: Response) => {
    const origin = getOrigin(req);
    const liveData = loadLiveSiteData();
    const nowRfc = new Date().toUTCString();

    const blogItems = liveData.blogPosts.map((b) => {
      const link = `${origin}/blog/${encodeURIComponent(b.id)}`;
      return [
        '    <item>',
        `      <title>${escapeXml(b.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(b.summary)}</description>`,
        '      <category>وبلاگ فنی</category>',
        '    </item>',
      ].join('\n');
    });

    const productItems = liveData.products.map((p) => {
      const link = `${origin}/products/${encodeURIComponent(p.id)}`;
      return [
        '    <item>',
        `      <title>${escapeXml(`${p.name} (${p.sku})`)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(p.shortDesc)}</description>`,
        '      <category>محصولات</category>',
        '    </item>',
      ].join('\n');
    });

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
      '  <channel>',
      `    <title>${escapeXml(liveData.brand.name)}</title>`,
      `    <link>${escapeXml(`${origin}/`)}</link>`,
      `    <description>${escapeXml(liveData.companyIntro.summary)}</description>`,
      '    <language>fa-ir</language>',
      `    <lastBuildDate>${escapeXml(nowRfc)}</lastBuildDate>`,
      `    <atom:link href="${escapeXml(`${origin}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
      ...blogItems,
      ...productItems,
      '  </channel>',
      '</rss>',
    ].join('\n');

    res.type('application/rss+xml; charset=utf-8').send(xml);
  });

  // Dynamic Web App Manifest for brand identity & mobile search signals
  app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
    const liveData = loadLiveSiteData();
    res.type('application/manifest+json; charset=utf-8').json({
      name: `${liveData.brand.name} | ${liveData.hero.title}`,
      short_name: liveData.brand.name,
      description: liveData.companyIntro.summary,
      lang: 'fa',
      dir: 'rtl',
      start_url: '/',
      display: 'standalone',
      background_color: '#0B0E11',
      theme_color: '#0B0E11',
    });
  });

  // Dynamic XML Sitemap with Google Image tags for all products & blog posts
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = getOrigin(req);
    const liveData = loadLiveSiteData();
    const today = new Date().toISOString().slice(0, 10);

    const toAbs = (u: string) =>
      /^https?:\/\//i.test(u) ? u : `${origin}${u.startsWith('/') ? u : `/${u}`}`;

    const entries: string[] = [
      `  <url>\n    <loc>${escapeXml(`${origin}/`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
      `  <url>\n    <loc>${escapeXml(`${origin}/products`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`,
      `  <url>\n    <loc>${escapeXml(`${origin}/about`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`,
      `  <url>\n    <loc>${escapeXml(`${origin}/faq`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`,
      `  <url>\n    <loc>${escapeXml(`${origin}/blog`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`,
    ];

    for (const p of liveData.products) {
      const loc = `${origin}/products/${encodeURIComponent(p.id)}`;
      const imgs = p.images
        .filter(Boolean)
        .map(
          (im) =>
            `    <image:image>\n      <image:loc>${escapeXml(toAbs(im))}</image:loc>\n      <image:title>${escapeXml(p.name)}</image:title>\n    </image:image>`
        )
        .join('\n');
      entries.push(
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>${imgs ? `\n${imgs}` : ''}\n  </url>`
      );
    }

    for (const b of liveData.blogPosts) {
      const loc = `${origin}/blog/${encodeURIComponent(b.id)}`;
      const uniqueImgs = Array.from(
        new Set([b.coverImage, ...(b.galleryImages || [])].filter(Boolean))
      );
      const imgs = uniqueImgs
        .map(
          (im) =>
            `    <image:image>\n      <image:loc>${escapeXml(toAbs(im))}</image:loc>\n      <image:title>${escapeXml(b.title)}</image:title>\n    </image:image>`
        )
        .join('\n');
      entries.push(
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>${imgs ? `\n${imgs}` : ''}\n  </url>`
      );
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join('\n')}\n</urlset>`;
    res.type('application/xml; charset=utf-8').send(xml);
  });

  // Vite middleware in development, static dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use('*', async (req: Request, res: Response, next: NextFunction) => {
      if (req.originalUrl.startsWith('/api/') || req.originalUrl.startsWith('/uploads/')) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(ROOT_DIR, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        html = injectSeoIntoHtml(html, req);
        const routePath = normalizeRoutePath(req.originalUrl || req.url || '/');
        res.set(
          'X-Robots-Tag',
          routePath === '/manage-panel'
            ? 'noindex, nofollow'
            : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
        );
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const indexFile = path.join(DIST_DIR, 'index.html');
    const cachedProdHtml = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, 'utf-8') : '';

    app.use(
      express.static(DIST_DIR, {
        index: false,
        setHeaders: (res, filePath) => {
          if (
            filePath.includes(`${path.sep}assets${path.sep}`) ||
            /\.(?:jpg|jpeg|png|webp|gif|woff2|woff|svg|ico)$/i.test(filePath)
          ) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );

    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const rawHtml = cachedProdHtml || fs.readFileSync(indexFile, 'utf-8');
      const html = injectSeoIntoHtml(rawHtml, req);
      const routePath = normalizeRoutePath(req.originalUrl || req.url || '/');
      res.set(
        'X-Robots-Tag',
        routePath === '/manage-panel'
          ? 'noindex, nofollow'
          : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
      );
      res.set('Cache-Control', routePath === '/manage-panel' ? 'no-store' : 'public, max-age=60, stale-while-revalidate=300');
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
