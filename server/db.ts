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
import type { ApprovalStatus, AuthActor, ServerUserRole } from './auth.ts';
import { hashPassword, isEnvAdminPasscodeConfigured, verifyPassword } from './auth.ts';

export class DbAccessDeniedError extends Error {
  statusCode = 403;
  constructor(message = 'Anda tidak memiliki akses untuk melakukan aksi ini.') {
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

export interface TeacherRegistrationRecord {
  id: number;
  username: string;
  email: string | null;
  displayName: string;
  role: ServerUserRole;
  requestedRole: 'guru' | 'siswa';
  approvalStatus: ApprovalStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export type AuthLoginOutcome =
  | { status: 'ok'; actor: AuthActor; justApproved: boolean }
  | { status: 'pending'; actor: AuthActor }
  | { status: 'rejected'; actor: AuthActor; reviewNote: string | null }
  | { status: 'invalid' };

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

function assertAdminUtamaPolicy(
  actor: AuthActor | null | undefined
): asserts actor is AuthActor {
  if (!actor || actor.role !== 'admin_utama' || actor.approvalStatus !== 'approved') {
    throw new DbAccessDeniedError(
      'Kebijakan akses database: hanya Admin Utama yang diizinkan mengelola pendaftaran dan akun Guru.'
    );
  }
}

function assertGuruPolicy(actor: AuthActor | null | undefined): asserts actor is AuthActor {
  const isApprovedGuru = actor?.role === 'guru' && actor.approvalStatus === 'approved';
  const isAdminUtama = actor?.role === 'admin_utama' && actor.approvalStatus === 'approved';
  if (!actor || (!isApprovedGuru && !isAdminUtama)) {
    throw new DbAccessDeniedError(
      'Kebijakan akses database: hanya akun Guru yang telah disetujui atau Admin Utama yang diizinkan mengelola pengaturan link media.'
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

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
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
      email TEXT,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin_utama', 'guru', 'siswa')),
      requested_role TEXT NOT NULL DEFAULT 'siswa' CHECK (requested_role IN ('guru', 'siswa')),
      approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      review_note TEXT,
      approval_notified INTEGER NOT NULL DEFAULT 1,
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

  // Non-destructive migration for existing pre-approval databases
  const columns = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const colNames = new Set(columns.map((c) => c.name));
  if (!colNames.has('approval_status') || !colNames.has('email')) {
    db.exec('PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE users_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL UNIQUE,
          email TEXT,
          display_name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin_utama', 'guru', 'siswa')),
          requested_role TEXT NOT NULL DEFAULT 'siswa' CHECK (requested_role IN ('guru', 'siswa')),
          approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
          reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          reviewed_at TEXT,
          review_note TEXT,
          approval_notified INTEGER NOT NULL DEFAULT 1,
          password_hash TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        INSERT INTO users_migrated (
          id, username, email, display_name, role, requested_role,
          approval_status, approval_notified, password_hash, created_at
        )
        SELECT
          id,
          username,
          NULL,
          display_name,
          role,
          CASE WHEN role = 'guru' THEN 'guru' ELSE 'siswa' END,
          'approved',
          1,
          password_hash,
          created_at
        FROM users;

        DROP TABLE users;
        ALTER TABLE users_migrated RENAME TO users;

        -- Preserve existing primary teacher account by upgrading the earliest guru to admin_utama
        UPDATE users
        SET role = 'admin_utama'
        WHERE id = (SELECT id FROM users WHERE role = 'guru' ORDER BY id ASC LIMIT 1)
          AND NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin_utama');
      `);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_unique ON users(email) WHERE email IS NOT NULL;'
  );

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

export function hasAdminUtamaAccount(db: DatabaseSync): boolean {
  const row = db
    .prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin_utama'")
    .get() as { total: number } | undefined;
  return Boolean(row && row.total > 0);
}

export function hasGuruAccount(db: DatabaseSync): boolean {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS total FROM users WHERE role IN ('admin_utama', 'guru') AND approval_status = 'approved'"
    )
    .get() as { total: number } | undefined;
  return Boolean(row && row.total > 0);
}

export function getAuthSetupStatus(db: DatabaseSync): {
  hasAdminUtama: boolean;
  hasGuruAccount: boolean;
  envPasscodeConfigured: boolean;
} {
  return {
    hasAdminUtama: hasAdminUtamaAccount(db),
    hasGuruAccount: hasGuruAccount(db),
    envPasscodeConfigured: isEnvAdminPasscodeConfigured(),
  };
}

export function getLiveActorById(db: DatabaseSync, id: number): AuthActor | null {
  if (!Number.isInteger(id) || id <= 0) return null;
  const row = db
    .prepare(
      'SELECT id, username, email, display_name, role, approval_status FROM users WHERE id = ?'
    )
    .get(id) as
    | {
        id: number;
        username: string;
        email: string | null;
        display_name: string;
        role: ServerUserRole;
        approval_status: ApprovalStatus;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    approvalStatus: row.approval_status,
  };
}

// One-time administrative setup for the single highest-authority Admin Utama account
export function claimInitialAdminUtamaAccount(
  db: DatabaseSync,
  username: string,
  displayName: string,
  password: string,
  email?: string
): AuthActor {
  if (isEnvAdminPasscodeConfigured()) {
    throw new DbAccessDeniedError(
      'Aktivasi Admin Utama dinonaktifkan karena kode akses Admin server sudah dikonfigurasi.'
    );
  }
  const cleanUser = normalizeUsername(username);
  const cleanName = displayName.trim();
  const cleanEmail = email ? normalizeEmail(email) : null;

  if (!/^[a-z0-9._@-]{3,64}$/.test(cleanUser)) {
    throw new DbValidationError(
      'Username Admin Utama minimal 3 karakter (huruf, angka, titik, garis bawah, @, atau tanda hubung).'
    );
  }
  if (cleanEmail && !isValidEmailFormat(cleanEmail)) {
    throw new DbValidationError('Format email Admin Utama tidak valid.');
  }
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new DbValidationError('Nama tampilan Admin Utama harus 2–80 karakter.');
  }
  if (password.length < 8 || password.length > 128) {
    throw new DbValidationError('Kata sandi Admin Utama minimal 8 karakter.');
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    if (hasAdminUtamaAccount(db)) {
      throw new DbAccessDeniedError(
        'Akun Admin Utama sudah ditetapkan dan hanya boleh ada satu. Hubungi Admin Utama yang terdaftar.'
      );
    }
    const existing = db
      .prepare('SELECT id FROM users WHERE username = ?')
      .get(cleanUser) as { id: number } | undefined;
    if (existing) {
      throw new DbValidationError('Username tersebut sudah digunakan.');
    }
    if (cleanEmail) {
      const existingEmail = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(cleanEmail) as { id: number } | undefined;
      if (existingEmail) {
        throw new DbValidationError('Email tersebut sudah terdaftar.');
      }
    }

    const now = new Date().toISOString();
    const result = db
      .prepare(
        `INSERT INTO users (
          username, email, display_name, role, requested_role, approval_status,
          approval_notified, password_hash, created_at
        ) VALUES (?, ?, ?, 'admin_utama', 'guru', 'approved', 1, ?, ?)`
      )
      .run(cleanUser, cleanEmail, cleanName, hashPassword(password), now);

    db.exec('COMMIT');
    return {
      id: Number(result.lastInsertRowid),
      username: cleanUser,
      email: cleanEmail,
      displayName: cleanName,
      role: 'admin_utama',
      approvalStatus: 'approved',
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export const claimInitialGuruAccount = claimInitialAdminUtamaAccount;

// Public Guru registration: always creates Pending registration with non-Guru role until Admin Utama approves
export function registerGuruApplication(
  db: DatabaseSync,
  payload: {
    fullName: string;
    email: string;
    username: string;
    password: string;
  }
): TeacherRegistrationRecord {
  const cleanName = (payload.fullName || '').trim();
  const cleanEmail = normalizeEmail(payload.email || '');
  const cleanUser = normalizeUsername(payload.username || '');
  const password = payload.password || '';

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new DbValidationError('Nama lengkap calon Guru harus 2–80 karakter.');
  }
  if (!isValidEmailFormat(cleanEmail)) {
    throw new DbValidationError('Masukkan alamat email yang valid.');
  }
  if (!/^[a-z0-9._@-]{3,64}$/.test(cleanUser)) {
    throw new DbValidationError(
      'Username minimal 3 karakter (huruf, angka, titik, garis bawah, @, atau tanda hubung).'
    );
  }
  if (password.length < 8 || password.length > 128) {
    throw new DbValidationError('Kata sandi akun Guru minimal 8 karakter.');
  }

  const existingUser = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(cleanUser) as { id: number } | undefined;
  if (existingUser) {
    throw new DbValidationError('Username sudah terdaftar. Gunakan username lain.');
  }

  const existingEmail = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(cleanEmail) as { id: number } | undefined;
  if (existingEmail) {
    throw new DbValidationError('Email sudah terdaftar sebelumnya.');
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO users (
        username, email, display_name, role, requested_role, approval_status,
        approval_notified, password_hash, created_at
      ) VALUES (?, ?, ?, 'siswa', 'guru', 'pending', 0, ?, ?)`
    )
    .run(cleanUser, cleanEmail, cleanName, hashPassword(password), now);

  return {
    id: Number(result.lastInsertRowid),
    username: cleanUser,
    email: cleanEmail,
    displayName: cleanName,
    role: 'siswa',
    requestedRole: 'guru',
    approvalStatus: 'pending',
    createdAt: now,
    reviewedAt: null,
    reviewNote: null,
  };
}

export function registerSiswaAccount(
  db: DatabaseSync,
  username: string,
  displayName: string,
  password: string,
  email?: string
): AuthActor {
  const cleanUser = normalizeUsername(username);
  const cleanName = displayName.trim();
  const cleanEmail = email ? normalizeEmail(email) : null;

  if (!/^[a-z0-9._@-]{3,64}$/.test(cleanUser)) {
    throw new DbValidationError(
      'Username Siswa minimal 3 karakter (huruf, angka, titik, garis bawah, @, atau tanda hubung).'
    );
  }
  if (cleanEmail && !isValidEmailFormat(cleanEmail)) {
    throw new DbValidationError('Format email tidak valid.');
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
  if (cleanEmail) {
    const existingEmail = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(cleanEmail) as { id: number } | undefined;
    if (existingEmail) {
      throw new DbValidationError('Email sudah terdaftar.');
    }
  }

  const role: ServerUserRole = 'siswa';
  const now = new Date().toISOString();
  const result = db
    .prepare(
      `INSERT INTO users (
        username, email, display_name, role, requested_role, approval_status,
        approval_notified, password_hash, created_at
      ) VALUES (?, ?, ?, ?, 'siswa', 'approved', 1, ?, ?)`
    )
    .run(cleanUser, cleanEmail, cleanName, role, hashPassword(password), now);

  return {
    id: Number(result.lastInsertRowid),
    username: cleanUser,
    email: cleanEmail,
    displayName: cleanName,
    role,
    approvalStatus: 'approved',
  };
}

export function authenticateUserWithStatus(
  db: DatabaseSync,
  usernameOrEmail: string,
  password: string
): AuthLoginOutcome {
  const cleanInput = normalizeUsername(usernameOrEmail);
  if (!cleanInput || !password) return { status: 'invalid' };

  const row = db
    .prepare(
      `SELECT id, username, email, display_name, role, requested_role, approval_status,
              review_note, approval_notified, password_hash
       FROM users
       WHERE username = ? OR email = ?`
    )
    .get(cleanInput, cleanInput) as
    | {
        id: number;
        username: string;
        email: string | null;
        display_name: string;
        role: ServerUserRole;
        requested_role: 'guru' | 'siswa';
        approval_status: ApprovalStatus;
        review_note: string | null;
        approval_notified: number;
        password_hash: string;
      }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    return { status: 'invalid' };
  }

  const actor: AuthActor = {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    approvalStatus: row.approval_status,
  };

  if (row.requested_role === 'guru' && row.approval_status === 'pending') {
    return { status: 'pending', actor };
  }
  if (row.requested_role === 'guru' && row.approval_status === 'rejected') {
    return { status: 'rejected', actor, reviewNote: row.review_note };
  }

  let justApproved = false;
  if (row.role === 'guru' && row.approval_status === 'approved' && row.approval_notified === 0) {
    justApproved = true;
    db.prepare('UPDATE users SET approval_notified = 1 WHERE id = ?').run(row.id);
  }

  return { status: 'ok', actor, justApproved };
}

export function authenticateUser(
  db: DatabaseSync,
  username: string,
  password: string
): AuthActor | null {
  const result = authenticateUserWithStatus(db, username, password);
  return result.status === 'ok' ? result.actor : null;
}

export function ensureEnvAdminUtamaActor(db: DatabaseSync): AuthActor {
  const existing = db
    .prepare(
      "SELECT id, username, email, display_name, role, approval_status FROM users WHERE role = 'admin_utama' ORDER BY id ASC LIMIT 1"
    )
    .get() as
    | {
        id: number;
        username: string;
        email: string | null;
        display_name: string;
        role: ServerUserRole;
        approval_status: ApprovalStatus;
      }
    | undefined;
  if (existing) {
    return {
      id: existing.id,
      username: existing.username,
      email: existing.email,
      displayName: existing.display_name,
      role: 'admin_utama',
      approvalStatus: 'approved',
    };
  }
  return {
    id: 0,
    username: 'admin-utama',
    email: null,
    displayName: 'Admin Utama',
    role: 'admin_utama',
    approvalStatus: 'approved',
  };
}

// Policy-protected Admin Utama queries for Guru approval & management
export function listTeacherRegistrations(
  db: DatabaseSync,
  actor: AuthActor | null | undefined
): TeacherRegistrationRecord[] {
  assertAdminUtamaPolicy(actor);
  const rows = db
    .prepare(
      `SELECT id, username, email, display_name, role, requested_role, approval_status,
              created_at, reviewed_at, review_note
       FROM users
       WHERE requested_role = 'guru' AND role != 'admin_utama'
       ORDER BY
         CASE approval_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
         datetime(created_at) DESC,
         id DESC`
    )
    .all() as Array<{
    id: number;
    username: string;
    email: string | null;
    display_name: string;
    role: ServerUserRole;
    requested_role: 'guru' | 'siswa';
    approval_status: ApprovalStatus;
    created_at: string;
    reviewed_at: string | null;
    review_note: string | null;
  }>;

  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    email: r.email,
    displayName: r.display_name,
    role: r.role,
    requestedRole: r.requested_role,
    approvalStatus: r.approval_status,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
    reviewNote: r.review_note,
  }));
}

export function reviewTeacherRegistration(
  db: DatabaseSync,
  actor: AuthActor | null | undefined,
  targetUserId: number,
  decision: 'approved' | 'rejected',
  note?: string
): TeacherRegistrationRecord {
  assertAdminUtamaPolicy(actor);

  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    throw new DbValidationError('ID pendaftaran Guru tidak valid.');
  }
  if (decision !== 'approved' && decision !== 'rejected') {
    throw new DbValidationError('Keputusan persetujuan harus approved atau rejected.');
  }

  const target = db
    .prepare(
      'SELECT id, username, email, display_name, role, requested_role, approval_status, created_at FROM users WHERE id = ?'
    )
    .get(targetUserId) as
    | {
        id: number;
        username: string;
        email: string | null;
        display_name: string;
        role: ServerUserRole;
        requested_role: 'guru' | 'siswa';
        approval_status: ApprovalStatus;
        created_at: string;
      }
    | undefined;

  if (!target) {
    throw new DbValidationError('Data pendaftar Guru tidak ditemukan.');
  }
  if (target.role === 'admin_utama') {
    throw new DbAccessDeniedError('Akun Admin Utama tidak dapat diubah statusnya.');
  }
  if (target.requested_role !== 'guru' && target.role !== 'guru') {
    throw new DbValidationError('Akun ini bukan pendaftaran akun Guru.');
  }

  const nextRole: ServerUserRole = decision === 'approved' ? 'guru' : 'siswa';
  const cleanNote = note ? note.trim().slice(0, 300) : null;
  const now = new Date().toISOString();
  const reviewerId = actor.id > 0 ? actor.id : null;
  const approvalNotified = decision === 'approved' ? 0 : 1;

  db.prepare(
    `UPDATE users
     SET role = ?,
         approval_status = ?,
         reviewed_by = ?,
         reviewed_at = ?,
         review_note = ?,
         approval_notified = ?
     WHERE id = ?`
  ).run(nextRole, decision, reviewerId, now, cleanNote, approvalNotified, targetUserId);

  return {
    id: target.id,
    username: target.username,
    email: target.email,
    displayName: target.display_name,
    role: nextRole,
    requestedRole: target.requested_role,
    approvalStatus: decision,
    createdAt: target.created_at,
    reviewedAt: now,
    reviewNote: cleanNote,
  };
}

export function updateOwnDisplayName(
  db: DatabaseSync,
  actor: AuthActor | null | undefined,
  payload: { displayName?: string; role?: unknown; approvalStatus?: unknown; requestedRole?: unknown }
): AuthActor {
  if (!actor) {
    throw new DbAccessDeniedError('Silakan masuk terlebih dahulu.');
  }
  if (
    payload.role !== undefined ||
    payload.approvalStatus !== undefined ||
    payload.requestedRole !== undefined
  ) {
    throw new DbAccessDeniedError(
      'Pengguna tidak diizinkan mengubah role atau status persetujuan akun sendiri.'
    );
  }
  const cleanName = (payload.displayName || '').trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new DbValidationError('Nama tampilan harus 2–80 karakter.');
  }
  if (actor.id > 0) {
    db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(cleanName, actor.id);
    const updated = getLiveActorById(db, actor.id);
    if (updated) return updated;
  }
  return { ...actor, displayName: cleanName };
}

// Public read-only learning media URLs needed to render student curriculum pages
export function getPublicPlaybackLinks(db: DatabaseSync): PublicMediaLinks {
  const rows = db
    .prepare(
      'SELECT id, label, url, category, is_core FROM media_links ORDER BY is_core DESC, updated_at ASC'
    )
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

// DB-enforced Guru/Admin Utama settings policy: SELECT management records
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

// DB-enforced Guru/Admin Utama settings policy: UPDATE core media links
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

// DB-enforced Guru/Admin Utama settings policy: INSERT new custom media link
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

// DB-enforced Guru/Admin Utama settings policy: UPDATE single link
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

// DB-enforced Guru/Admin Utama settings policy: DELETE custom link or reset core link to default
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
