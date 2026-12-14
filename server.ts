import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { AuthActor } from './server/auth.ts';
import {
  hasAdminUtamaAccess,
  hasGuruAccess,
  isEnvAdminPasscodeConfigured,
  issueSessionToken,
  revokeSessionToken,
  verifyEnvAdminPasscode,
  verifySessionToken,
} from './server/auth.ts';
import {
  authenticateUserWithStatus,
  claimInitialAdminUtamaAccount,
  createCustomMediaLink,
  DbAccessDeniedError,
  DbValidationError,
  deleteMediaLinkById,
  ensureEnvAdminUtamaActor,
  getAuthSetupStatus,
  getLiveActorById,
  getPublicPlaybackLinks,
  listAdminMediaLinks,
  listTeacherRegistrations,
  openDatabase,
  registerGuruApplication,
  registerSiswaAccount,
  resetCoreMediaLinks,
  reviewTeacherRegistration,
  updateCoreMediaLinks,
  updateMediaLinkById,
  updateOwnDisplayName,
} from './server/db.ts';
import type { MediaCategory } from './server/db.ts';
import {
  runSupabaseMigration,
  runSupabasePreflightCheck,
} from './server/migrateToSupabase.ts';
import { getSupabaseEnvDiagnostics } from './server/supabaseAdmin.ts';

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

  const resolveFreshActor = (token: string | null): AuthActor | null => {
    const tokenActor = verifySessionToken(token);
    if (!tokenActor) return null;
    // Env-passcode virtual Admin Utama uses id === 0; DB-backed users always resolve live status & role
    if (tokenActor.id === 0) return tokenActor;
    return getLiveActorById(db, tokenActor.id);
  };

  const attachOptionalActor = (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ) => {
    const token = extractBearerToken(req);
    if (token) {
      const actor = resolveFreshActor(token);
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
    const actor = resolveFreshActor(token);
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
    const actor = resolveFreshActor(token);
    if (!actor || !token) {
      res.status(401).json({
        error:
          'Anda tidak memiliki akses ke halaman ini. Silakan masuk sebagai Guru atau Admin Utama.',
      });
      return;
    }
    const isPending = actor.approvalStatus === 'pending';
    if (!hasGuruAccess(actor)) {
      const msg = isPending
        ? 'Pendaftaran akun Guru Anda masih Menunggu Persetujuan (Pending) dari Admin Utama.'
        : 'Anda tidak memiliki akses ke halaman ini';
      res.status(403).json({ error: msg });
      return;
    }
    req.actor = actor;
    req.rawToken = token;
    next();
  };

  const requireAdminUtama = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ) => {
    const token = extractBearerToken(req);
    const actor = resolveFreshActor(token);
    if (!actor || !token) {
      res.status(401).json({
        error: 'Anda tidak memiliki akses ke halaman ini. Silakan masuk sebagai Admin Utama.',
      });
      return;
    }
    if (!hasAdminUtamaAccess(actor)) {
      res.status(403).json({
        error:
          'Anda tidak memiliki akses ke halaman ini. Hanya Admin Utama yang dapat mengelola pendaftaran Guru.',
      });
      return;
    }
    req.actor = actor;
    req.rawToken = token;
    next();
  };

  app.get('/api/health', async (_req, res) => {
    try {
      const preflight = await runSupabasePreflightCheck();
      res.json({
        ok: true,
        supabaseConfigured: preflight.configured,
        envFlags: getSupabaseEnvDiagnostics(),
        preflight: {
          connected: preflight.connected,
          anonKeyConnected: preflight.anonKeyConnected ?? false,
          anonKeyError: preflight.anonKeyError ?? null,
          missingTablesCount: preflight.missingTablesCount,
          missingTables: preflight.missingTables,
          bucketReady: preflight.bucketReady,
          bucketError: preflight.bucketError ?? null,
          availableBucketIds: preflight.availableBucketIds ?? [],
          adminAuthExists: preflight.adminAuthExists,
          adminProfileExists: preflight.adminProfileExists,
          adminProfileRole: preflight.adminProfileRole,
          sqliteIntact: preflight.sqliteIntact,
          sqliteUsersCount: preflight.sqliteUsersCount,
          sqliteMediaLinksCount: preflight.sqliteMediaLinksCount,
          preflightError: preflight.preflightError ?? null,
        },
      });
    } catch (err) {
      console.error('Health preflight error:', err instanceof Error ? err.message : err);
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Preflight check failed',
      });
    }
  });

  app.get('/api/admin/supabase-status', requireAdminUtama, async (_req, res) => {
    try {
      const preflight = await runSupabasePreflightCheck();
      res.json(preflight);
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/admin/migrate-supabase', requireAdminUtama, async (_req, res) => {
    try {
      const report = await runSupabaseMigration();
      if (!report.ok) {
        res.status(422).json({
          error: report.haltedReason || 'Migrasi Supabase dihentikan karena validasi gagal.',
          report,
        });
        return;
      }
      res.json({ report });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.get('/api/auth/setup-status', (_req, res) => {
    res.json(getAuthSetupStatus(db));
  });

  // One-time administrative bootstrap for the single Admin Utama account (disabled if ADMIN_PASSCODE is set or already claimed)
  app.post('/api/auth/claim-admin', (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        displayName?: string;
        email?: string;
        password?: string;
      };
      const actor = claimInitialAdminUtamaAccount(
        db,
        String(body?.username || ''),
        String(body?.displayName || ''),
        String(body?.password || ''),
        typeof body?.email === 'string' ? body.email : undefined
      );
      const token = issueSessionToken(actor);
      res.status(201).json({ token, user: actor });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // Student registration: strictly creates Siswa account regardless of any role field in payload
  app.post('/api/auth/register', (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        displayName?: string;
        email?: string;
        password?: string;
      };
      const actor = registerSiswaAccount(
        db,
        String(body?.username || ''),
        String(body?.displayName || ''),
        String(body?.password || ''),
        typeof body?.email === 'string' ? body.email : undefined
      );
      const token = issueSessionToken(actor);
      res.status(201).json({ token, user: actor });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  // Public Guru registration: creates Pending record and never grants immediate Guru session
  app.post('/api/auth/register-guru', (req, res) => {
    try {
      const body = req.body as {
        fullName?: string;
        displayName?: string;
        email?: string;
        username?: string;
        password?: string;
      };
      const registration = registerGuruApplication(db, {
        fullName: String(body?.fullName || body?.displayName || ''),
        email: String(body?.email || ''),
        username: String(body?.username || ''),
        password: String(body?.password || ''),
      });
      res.status(201).json({
        registration,
        message:
          'Pendaftaran akun Guru berhasil dikirim! Status akun Anda saat ini Menunggu Persetujuan (Pending) dari Admin Utama.',
      });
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
        const actor = ensureEnvAdminUtamaActor(db);
        const token = issueSessionToken(actor);
        res.json({ token, user: actor, justApproved: false });
        return;
      }

      const outcome = authenticateUserWithStatus(db, username, password);
      if (outcome.status === 'invalid') {
        res.status(401).json({
          error: 'Username/email atau kata sandi salah.',
        });
        return;
      }

      if (outcome.status === 'pending') {
        res.status(403).json({
          error:
            'Pendaftaran akun Guru Anda masih Menunggu Persetujuan (Pending) dari Admin Utama. Akses Dashboard Guru belum tersedia.',
          approvalStatus: 'pending',
        });
        return;
      }

      if (outcome.status === 'rejected') {
        res.status(403).json({
          error:
            'Pendaftaran akun Guru Anda belum disetujui (Ditolak oleh Admin Utama). Anda tidak memiliki akses ke Dashboard Guru.',
          approvalStatus: 'rejected',
          reviewNote: outcome.reviewNote,
        });
        return;
      }

      const { actor, justApproved } = outcome;

      if (loginAs === 'guru' && actor.role !== 'guru' && actor.role !== 'admin_utama') {
        res.status(403).json({
          error: 'Akun ini terdaftar sebagai Siswa dan tidak memiliki akses Guru/Admin.',
        });
        return;
      }

      const token = issueSessionToken(actor);
      res.json({ token, user: actor, justApproved });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.actor });
  });

  // Explicit profile update endpoint that rejects any self-role or self-approval-status tampering
  app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        displayName?: string;
        role?: unknown;
        approvalStatus?: unknown;
        requestedRole?: unknown;
      };
      const updated = updateOwnDisplayName(db, req.actor, body || {});
      res.json({ user: updated });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.post('/api/auth/logout', attachOptionalActor, (req: AuthenticatedRequest, res) => {
    if (req.rawToken) {
      revokeSessionToken(req.rawToken);
    }
    res.json({ ok: true });
  });

  // Admin Utama ONLY: Teacher registration & approval management endpoints
  app.get('/api/admin/teachers', requireAdminUtama, (req: AuthenticatedRequest, res) => {
    try {
      const teachers = listTeacherRegistrations(db, req.actor);
      res.json({ teachers });
    } catch (err) {
      handleApiError(err, res);
    }
  });

  app.patch(
    '/api/admin/teachers/:id/review',
    requireAdminUtama,
    (req: AuthenticatedRequest, res) => {
      try {
        const targetId = Number(req.params.id);
        const body = req.body as {
          decision?: 'approved' | 'rejected';
          note?: string;
          role?: unknown;
        };
        if (body?.role !== undefined && body.role === 'admin_utama') {
          res.status(403).json({
            error: 'Penetapan role Admin Utama tidak diizinkan melalui endpoint persetujuan Guru.',
          });
          return;
        }
        const updated = reviewTeacherRegistration(
          db,
          req.actor,
          targetId,
          body?.decision as 'approved' | 'rejected',
          typeof body?.note === 'string' ? body.note : undefined
        );
        const teachers = listTeacherRegistrations(db, req.actor);
        res.json({ teacher: updated, teachers });
      } catch (err) {
        handleApiError(err, res);
      }
    }
  );

  // Public student playback endpoint (returns active learning media links only)
  app.get('/api/media-links', (_req, res) => {
    res.json(getPublicPlaybackLinks(db));
  });

  // Protected Guru/Admin Utama media link management routes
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
  const isProduction =
    process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);
  const rawPort = Number(process.env.APP_PORT || process.env.PORT || (isProduction ? 8080 : 3000));
  const port = isProduction
    ? Number.isNaN(rawPort)
      ? 8080
      : rawPort
    : rawPort === 8080 || Number.isNaN(rawPort)
      ? 3000
      : rawPort;
  const __dirname = path.dirname(fileURLToPath(import.meta.url));

  if (isProduction) {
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
