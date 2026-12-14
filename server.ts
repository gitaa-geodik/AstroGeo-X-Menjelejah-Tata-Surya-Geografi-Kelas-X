import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { AuthActor } from './server/auth.ts';
import {
  hasGuruAccess,
  isEnvAdminPasscodeConfigured,
  issueSessionToken,
  revokeSessionToken,
  verifyEnvAdminPasscode,
  verifySessionToken,
} from './server/auth.ts';
import {
  authenticateUser,
  claimInitialGuruAccount,
  createCustomMediaLink,
  DbAccessDeniedError,
  DbValidationError,
  deleteMediaLinkById,
  ensureEnvGuruActor,
  getAuthSetupStatus,
  getPublicPlaybackLinks,
  listAdminMediaLinks,
  openDatabase,
  registerSiswaAccount,
  resetCoreMediaLinks,
  updateCoreMediaLinks,
  updateMediaLinkById,
} from './server/db.ts';
import type { MediaCategory } from './server/db.ts';

interface AuthenticatedRequest extends Request {
  actor?: AuthActor;
  rawToken?: string;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match && match[1] ? match[1].trim() : null;
}

export function createApp(db: DatabaseSync) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const attachOptionalActor = (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ) => {
    const token = extractBearerToken(req);
    if (token) {
      const actor = verifySessionToken(token);
      if (actor) {
        req.actor = actor;
        req.rawToken = token;
      }
    }
    next();
  };

  const requireAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const token = extractBearerToken(req);
    const actor = verifySessionToken(token);
    if (!actor || !token) {
      res.status(401).json({
        error: 'Silakan masuk terlebih dahulu.',
      });
      return;
    }
    req.actor = actor;
    req.rawToken = token;
    next();
  };

  const requireGuru = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const token = extractBearerToken(req);
    const actor = verifySessionToken(token);
    if (!actor || !token) {
      res.status(401).json({
        error: 'Anda tidak memiliki akses ke halaman ini. Silakan masuk sebagai Guru/Admin.',
      });
      return;
    }
    if (!hasGuruAccess(actor)) {
      res.status(403).json({
        error: 'Anda tidak memiliki akses ke halaman ini',
      });
      return;
    }
    req.actor = actor;
    req.rawToken = token;
    next();
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/setup-status', (_req, res) => {
    res.json(getAuthSetupStatus(db));
  });

  app.post('/api/auth/claim-admin', (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        displayName?: string;
        password?: string;
      };
      const actor = claimInitialGuruAccount(
        db,
        String(body?.username || ''),
        String(body?.displayName || ''),
        String(body?.password || '')
      );
      const token = issueSessionToken(actor);
      res.status(201).json({ token, user: actor });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        displayName?: string;
        password?: string;
      };
      const actor = registerSiswaAccount(
        db,
        String(body?.username || ''),
        String(body?.displayName || ''),
        String(body?.password || '')
      );
      const token = issueSessionToken(actor);
      res.status(201).json({ token, user: actor });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        password?: string;
        loginAs?: 'guru' | 'siswa';
      };
      const username = String(body?.username || '');
      const password = String(body?.password || '');
      const loginAs = body?.loginAs;

      if (
        loginAs === 'guru' &&
        isEnvAdminPasscodeConfigured() &&
        verifyEnvAdminPasscode(password)
      ) {
        const actor = ensureEnvGuruActor(db);
        const token = issueSessionToken(actor);
        res.json({ token, user: actor });
        return;
      }

      const actor = authenticateUser(db, username, password);
      if (!actor) {
        res.status(401).json({
          error: 'Username atau kata sandi salah.',
        });
        return;
      }

      if (loginAs === 'guru' && actor.role !== 'guru') {
        res.status(403).json({
          error: 'Akun ini terdaftar sebagai Siswa dan tidak memiliki akses Guru/Admin.',
        });
        return;
      }

      const token = issueSessionToken(actor);
      res.json({ token, user: actor });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.actor });
  });

  app.post('/api/auth/logout', attachOptionalActor, (req: AuthenticatedRequest, res) => {
    if (req.rawToken) {
      revokeSessionToken(req.rawToken);
    }
    res.json({ ok: true });
  });

  // Public student playback endpoint (returns active learning media links only)
  app.get('/api/media-links', (_req, res) => {
    res.json(getPublicPlaybackLinks(db));
  });

  // Protected Guru/Admin media link management routes
  app.get('/api/admin/media-links', requireGuru, (req: AuthenticatedRequest, res) => {
    try {
      const links = listAdminMediaLinks(db, req.actor);
      res.json({ links });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.put('/api/admin/media-links', requireGuru, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        mentiUrl?: string;
        videoUrl?: string;
        scratchUrl?: string;
        geniallyUrl?: string;
      };
      const links = updateCoreMediaLinks(db, req.actor, {
        mentiUrl: body?.mentiUrl,
        videoUrl: body?.videoUrl,
        scratchUrl: body?.scratchUrl,
        geniallyUrl: body?.geniallyUrl,
      });
      res.json({
        links,
        playback: getPublicPlaybackLinks(db),
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/admin/media-links', requireGuru, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        label?: string;
        url?: string;
        category?: MediaCategory;
      };
      const created = createCustomMediaLink(db, req.actor, {
        label: String(body?.label || ''),
        url: String(body?.url || ''),
        category: body?.category,
      });
      res.status(201).json({
        link: created,
        links: listAdminMediaLinks(db, req.actor),
        playback: getPublicPlaybackLinks(db),
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.patch('/api/admin/media-links/:id', requireGuru, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as { label?: string; url?: string };
      const updated = updateMediaLinkById(db, req.actor, String(req.params.id), {
        label: body?.label,
        url: body?.url,
      });
      res.json({
        link: updated,
        links: listAdminMediaLinks(db, req.actor),
        playback: getPublicPlaybackLinks(db),
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.delete('/api/admin/media-links/:id', requireGuru, (req: AuthenticatedRequest, res) => {
    try {
      const result = deleteMediaLinkById(db, req.actor, String(req.params.id));
      res.json({
        ...result,
        links: listAdminMediaLinks(db, req.actor),
        playback: getPublicPlaybackLinks(db),
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/admin/media-links/reset', requireGuru, (req: AuthenticatedRequest, res) => {
    try {
      const links = resetCoreMediaLinks(db, req.actor);
      res.json({
        links,
        playback: getPublicPlaybackLinks(db),
      });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  });

  return app;
}

function handleApiError(err: unknown, res: Response): void {
  if (err instanceof DbAccessDeniedError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  if (err instanceof DbValidationError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
}

async function startServer() {
  const db = openDatabase();
  const app = createApp(db);
  const port = Number(process.env.PORT || 3000);
  const __dirname = path.dirname(fileURLToPath(import.meta.url));

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ASTRO GEO X server listening on http://localhost:${port}`);
  });
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
