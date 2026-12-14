import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_GENIALLY_URL,
  DEFAULT_MENTI_URL,
  DEFAULT_SCRATCH_URL,
  DEFAULT_VIDEO_URL,
  isSafeHttpUrl,
} from '../src/utils/astroLogic.ts';
import type { AuthActor, ServerUserRole } from './auth.ts';
import { hashPassword, isEnvAdminPasscodeConfigured, verifyPassword } from './auth.ts';

export class DbAccessDeniedError extends Error {
  statusCode = 403;
  constructor(message = 'Anda tidak memiliki akses untuk mengelola pengaturan link media.') {
    super(message);
    this.name = 'DbAccessDeniedError';
  }
}

export class DbValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'DbValidationError';
  }
}

export type MediaCategory = 'apersepsi' | 'video' | 'simulasi' | 'evaluasi' | 'tambahan';

export interface MediaLinkRecord {
  id: string;
  label: string;
  url: string;
  category: MediaCategory;
  isCore: boolean;
  updatedAt: string;
}

export interface PublicMediaLinks {
  mentiUrl: string;
  videoUrl: string;
  scratchUrl: string;
  geniallyUrl: string;
  extraLinks: Array<{
    id: string;
    label: string;
    url: string;
    category: MediaCategory;
  }>;
}

const CORE_DEFAULTS: Array<{
  id: 'menti' | 'video' | 'scratch' | 'genially';
  label: string;
  url: string;
  category: MediaCategory;
}> = [
  {
    id: 'menti',
    label: 'Tautan Mentimeter (Apersepsi)',
    url: DEFAULT_MENTI_URL,
    category: 'apersepsi',
  },
  {
    id: 'video',
    label: 'Tautan Video Pembelajaran (YouTube / Google Drive)',
    url: DEFAULT_VIDEO_URL,
    category: 'video',
  },
  {
    id: 'scratch',
    label: 'Tautan Proyek Scratch (Simulasi)',
    url: DEFAULT_SCRATCH_URL,
    category: 'simulasi',
  },
  {
    id: 'genially',
    label: 'Tautan Kuis Genially (Evaluasi)',
    url: DEFAULT_GENIALLY_URL,
    category: 'evaluasi',
  },
];

const CORE_IDS = new Set(['menti', 'video', 'scratch', 'genially']);

function assertGuruPolicy(actor: AuthActor | null | undefined): asserts actor is AuthActor {
  if (!actor || actor.role !== 'guru') {
    throw new DbAccessDeniedError(
      'Kebijakan akses database: hanya akun Guru/Admin yang diizinkan melihat, menambah, mengubah, atau menghapus pengaturan link media.'
    );
  }
}

function assertValidUrl(rawUrl: string, fieldLabel = 'Tautan'): string {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed || trimmed.length > 1000 || !isSafeHttpUrl(trimmed)) {
    throw new DbValidationError(`${fieldLabel} harus berupa URL http:// atau https:// yang valid.`);
  }
  return trimmed;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function openDatabase(dbPath?: string): DatabaseSync {
  const target = dbPath ?? path.resolve(process.cwd(), 'data', 'astrogeo.sqlite');
  if (target !== ':memory:') {
    fs.mkdirSync(path.dirname(target), { recursive: true });
  }
  const db = new DatabaseSync(target);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('guru', 'siswa')),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_links (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('apersepsi', 'video', 'simulasi', 'evaluasi', 'tambahan')),
      is_core INTEGER NOT NULL DEFAULT 0,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const insertCore = db.prepare(`
    INSERT OR IGNORE INTO media_links (id, label, url, category, is_core, updated_by, updated_at)
    VALUES (?, ?, ?, ?, 1, NULL, ?)
  `);
  const now = new Date().toISOString();
  for (const item of CORE_DEFAULTS) {
    insertCore.run(item.id, item.label, item.url, item.category, now);
  }

  return db;
}

export function hasGuruAccount(db: DatabaseSync): boolean {
  const row = db
    .prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'guru'")
    .get() as { total: number } | undefined;
  return Boolean(row && row.total > 0);
}

export function getAuthSetupStatus(db: DatabaseSync): {
  hasGuruAccount: boolean;
  envPasscodeConfigured: boolean;
} {
  return {
    hasGuruAccount: hasGuruAccount(db),
    envPasscodeConfigured: isEnvAdminPasscodeConfigured(),
  };
}

export function claimInitialGuruAccount(
  db: DatabaseSync,
  username: string,
  displayName: string,
  password: string
): AuthActor {
  if (isEnvAdminPasscodeConfigured()) {
    throw new DbAccessDeniedError(
      'Aktivasi awal dinonaktifkan karena kode akses Guru server sudah dikonfigurasi.'
    );
  }
  const cleanUser = normalizeUsername(username);
  const cleanName = displayName.trim();
  if (!/^[a-z0-9._@-]{3,64}$/.test(cleanUser)) {
    throw new DbValidationError(
      'Username Guru minimal 3 karakter (huruf, angka, titik, garis bawah, @, atau tanda hubung).'
    );
  }
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new DbValidationError('Nama tampilan Guru harus 2–80 karakter.');
  }
  if (password.length < 8 || password.length > 128) {
    throw new DbValidationError('Kata sandi Guru minimal 8 karakter.');
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    if (hasGuruAccount(db)) {
      throw new DbAccessDeniedError(
        'Akun Guru/Admin sudah diaktivasi sebelumnya. Silakan masuk menggunakan akun Guru yang terdaftar.'
      );
    }
    const existing = db
      .prepare('SELECT id FROM users WHERE username = ?')
      .get(cleanUser) as { id: number } | undefined;
    if (existing) {
      throw new DbValidationError('Username tersebut sudah digunakan.');
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        'INSERT INTO users (username, display_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(cleanUser, cleanName, 'guru', hashPassword(password), now);

    db.exec('COMMIT');
    return {
      id: Number(result.lastInsertRowid),
      username: cleanUser,
      displayName: cleanName,
      role: 'guru',
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function registerSiswaAccount(
  db: DatabaseSync,
  username: string,
  displayName: string,
  password: string
): AuthActor {
  const cleanUser = normalizeUsername(username);
  const cleanName = displayName.trim();
  if (!/^[a-z0-9._@-]{3,64}$/.test(cleanUser)) {
    throw new DbValidationError(
      'Username Siswa minimal 3 karakter (huruf, angka, titik, garis bawah, @, atau tanda hubung).'
    );
  }
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new DbValidationError('Nama siswa harus 2–80 karakter.');
  }
  if (password.length < 6 || password.length > 128) {
    throw new DbValidationError('Kata sandi minimal 6 karakter.');
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(cleanUser) as { id: number } | undefined;
  if (existing) {
    throw new DbValidationError('Username sudah terdaftar. Silakan gunakan username lain.');
  }

  const role: ServerUserRole = 'siswa';
  const now = new Date().toISOString();
  const result = db
    .prepare(
      'INSERT INTO users (username, display_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(cleanUser, cleanName, role, hashPassword(password), now);

  return {
    id: Number(result.lastInsertRowid),
    username: cleanUser,
    displayName: cleanName,
    role,
  };
}

export function authenticateUser(
  db: DatabaseSync,
  username: string,
  password: string
): AuthActor | null {
  const cleanUser = normalizeUsername(username);
  if (!cleanUser || !password) return null;

  const row = db
    .prepare('SELECT id, username, display_name, role, password_hash FROM users WHERE username = ?')
    .get(cleanUser) as
    | {
        id: number;
        username: string;
        display_name: string;
        role: ServerUserRole;
        password_hash: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
  };
}

export function ensureEnvGuruActor(db: DatabaseSync): AuthActor {
  const existing = db
    .prepare("SELECT id, username, display_name, role FROM users WHERE role = 'guru' ORDER BY id ASC LIMIT 1")
    .get() as
    | { id: number; username: string; display_name: string; role: ServerUserRole }
    | undefined;
  if (existing) {
    return {
      id: existing.id,
      username: existing.username,
      displayName: existing.display_name,
      role: 'guru',
    };
  }
  return {
    id: 0,
    username: 'guru-admin',
    displayName: 'Guru / Admin',
    role: 'guru',
  };
}

// Public read-only learning media URLs needed to render student curriculum pages
export function getPublicPlaybackLinks(db: DatabaseSync): PublicMediaLinks {
  const rows = db
    .prepare('SELECT id, label, url, category, is_core FROM media_links ORDER BY is_core DESC, updated_at ASC')
    .all() as Array<{
    id: string;
    label: string;
    url: string;
    category: MediaCategory;
    is_core: number;
  }>;

  const map = new Map<string, string>();
  const extraLinks: PublicMediaLinks['extraLinks'] = [];
  for (const r of rows) {
    if (CORE_IDS.has(r.id)) {
      map.set(r.id, r.url);
    } else {
      extraLinks.push({
        id: r.id,
        label: r.label,
        url: r.url,
        category: r.category,
      });
    }
  }

  return {
    mentiUrl: map.get('menti') || DEFAULT_MENTI_URL,
    videoUrl: map.get('video') || DEFAULT_VIDEO_URL,
    scratchUrl: map.get('scratch') || DEFAULT_SCRATCH_URL,
    geniallyUrl: map.get('genially') || DEFAULT_GENIALLY_URL,
    extraLinks,
  };
}

// DB-enforced Guru/Admin settings policy: SELECT management records
export function listAdminMediaLinks(
  db: DatabaseSync,
  actor: AuthActor | null | undefined
): MediaLinkRecord[] {
  assertGuruPolicy(actor);
  const rows = db
    .prepare(
      'SELECT id, label, url, category, is_core, updated_at FROM media_links ORDER BY is_core DESC, id ASC'
    )
    .all() as Array<{
    id: string;
    label: string;
    url: string;
    category: MediaCategory;
    is_core: number;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    url: r.url,
    category: r.category,
    isCore: r.is_core === 1,
    updatedAt: r.updated_at,
  }));
}

// DB-enforced Guru/Admin settings policy: UPDATE core media links
export function updateCoreMediaLinks(
  db: DatabaseSync,
  actor: AuthActor | null | undefined,
  links: {
    mentiUrl?: string;
    videoUrl?: string;
    scratchUrl?: string;
    geniallyUrl?: string;
  }
): MediaLinkRecord[] {
  assertGuruPolicy(actor);
  const now = new Date().toISOString();
  const updatedBy = actor.id > 0 ? actor.id : null;
  const updateStmt = db.prepare(
    'UPDATE media_links SET url = ?, updated_by = ?, updated_at = ? WHERE id = ?'
  );

  const updates: Array<[string, string]> = [];
  if (links.mentiUrl !== undefined) {
    updates.push(['menti', assertValidUrl(links.mentiUrl, 'Tautan Mentimeter')]);
  }
  if (links.videoUrl !== undefined) {
    updates.push(['video', assertValidUrl(links.videoUrl, 'Tautan Video')]);
  }
  if (links.scratchUrl !== undefined) {
    updates.push(['scratch', assertValidUrl(links.scratchUrl, 'Tautan Scratch')]);
  }
  if (links.geniallyUrl !== undefined) {
    updates.push(['genially', assertValidUrl(links.geniallyUrl, 'Tautan Genially')]);
  }

  if (updates.length === 0) {
    throw new DbValidationError('Tidak ada tautan yang dikirim untuk diperbarui.');
  }

  db.exec('BEGIN');
  try {
    for (const [id, url] of updates) {
      updateStmt.run(url, updatedBy, now, id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return listAdminMediaLinks(db, actor);
}

// DB-enforced Guru/Admin settings policy: INSERT new custom media link
export function createCustomMediaLink(
  db: DatabaseSync,
  actor: AuthActor | null | undefined,
  payload: { label: string; url: string; category?: MediaCategory }
): MediaLinkRecord {
  assertGuruPolicy(actor);
  const label = (payload.label || '').trim();
  if (label.length < 2 || label.length > 120) {
    throw new DbValidationError('Judul link media harus 2–120 karakter.');
  }
  const url = assertValidUrl(payload.url, 'URL link media');
  const allowedCategories: MediaCategory[] = [
    'apersepsi',
    'video',
    'simulasi',
    'evaluasi',
    'tambahan',
  ];
  const category: MediaCategory = allowedCategories.includes(payload.category as MediaCategory)
    ? (payload.category as MediaCategory)
    : 'tambahan';

  const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const updatedBy = actor.id > 0 ? actor.id : null;

  db.prepare(
    'INSERT INTO media_links (id, label, url, category, is_core, updated_by, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
  ).run(id, label, url, category, updatedBy, now);

  return {
    id,
    label,
    url,
    category,
    isCore: false,
    updatedAt: now,
  };
}

// DB-enforced Guru/Admin settings policy: UPDATE single link
export function updateMediaLinkById(
  db: DatabaseSync,
  actor: AuthActor | null | undefined,
  id: string,
  payload: { label?: string; url?: string }
): MediaLinkRecord {
  assertGuruPolicy(actor);
  const existing = db
    .prepare('SELECT id, label, url, category, is_core, updated_at FROM media_links WHERE id = ?')
    .get(id) as
    | {
        id: string;
        label: string;
        url: string;
        category: MediaCategory;
        is_core: number;
        updated_at: string;
      }
    | undefined;
  if (!existing) {
    throw new DbValidationError('Link media tidak ditemukan.');
  }

  const nextLabel =
    payload.label !== undefined && !existing.is_core
      ? payload.label.trim()
      : existing.label;
  if (nextLabel.length < 2 || nextLabel.length > 120) {
    throw new DbValidationError('Judul link media harus 2–120 karakter.');
  }
  const nextUrl =
    payload.url !== undefined ? assertValidUrl(payload.url, existing.label) : existing.url;
  const now = new Date().toISOString();
  const updatedBy = actor.id > 0 ? actor.id : null;

  db.prepare(
    'UPDATE media_links SET label = ?, url = ?, updated_by = ?, updated_at = ? WHERE id = ?'
  ).run(nextLabel, nextUrl, updatedBy, now, id);

  return {
    id: existing.id,
    label: nextLabel,
    url: nextUrl,
    category: existing.category,
    isCore: existing.is_core === 1,
    updatedAt: now,
  };
}

// DB-enforced Guru/Admin settings policy: DELETE custom link or reset core link to default
export function deleteMediaLinkById(
  db: DatabaseSync,
  actor: AuthActor | null | undefined,
  id: string
): { deletedId: string; mode: 'deleted' | 'reset-default' } {
  assertGuruPolicy(actor);
  const defaultCore = CORE_DEFAULTS.find((c) => c.id === id);
  const now = new Date().toISOString();
  const updatedBy = actor.id > 0 ? actor.id : null;

  if (defaultCore) {
    db.prepare(
      'UPDATE media_links SET url = ?, updated_by = ?, updated_at = ? WHERE id = ?'
    ).run(defaultCore.url, updatedBy, now, id);
    return { deletedId: id, mode: 'reset-default' };
  }

  const res = db
    .prepare('DELETE FROM media_links WHERE id = ? AND is_core = 0')
    .run(id);
  if (res.changes === 0) {
    throw new DbValidationError('Link media tidak ditemukan.');
  }
  return { deletedId: id, mode: 'deleted' };
}

export function resetCoreMediaLinks(
  db: DatabaseSync,
  actor: AuthActor | null | undefined
): MediaLinkRecord[] {
  assertGuruPolicy(actor);
  const now = new Date().toISOString();
  const updatedBy = actor.id > 0 ? actor.id : null;
  const stmt = db.prepare(
    'UPDATE media_links SET url = ?, updated_by = ?, updated_at = ? WHERE id = ?'
  );

  db.exec('BEGIN');
  try {
    for (const item of CORE_DEFAULTS) {
      stmt.run(item.url, updatedBy, now, item.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return listAdminMediaLinks(db, actor);
}
