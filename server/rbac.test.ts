import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server.ts';
import {
  claimInitialAdminUtamaAccount,
  createCustomMediaLink,
  DbAccessDeniedError,
  DbValidationError,
  deleteMediaLinkById,
  getPublicPlaybackLinks,
  listAdminMediaLinks,
  listTeacherRegistrations,
  openDatabase,
  registerGuruApplication,
  registerSiswaAccount,
  resetCoreMediaLinks,
  reviewTeacherRegistration,
  updateCoreMediaLinks,
  updateOwnDisplayName,
} from './db.ts';

async function startTestServer() {
  const db = openDatabase(':memory:');
  const app = createApp(db);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind test server');
  }
  return {
    db,
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  };
}

test('Database layer enforces Admin Utama & approved Guru RBAC policies and blocks self role escalation', () => {
  const db = openDatabase(':memory:');
  const siswa = registerSiswaAccount(db, 'siswa_andi', 'Andi Siswa', 'siswa1234');
  const adminUtama = claimInitialAdminUtamaAccount(
    db,
    'admin_gita',
    'Ibu Gita Admin Utama',
    'AdminAman123!',
    'admin@astrogeox.sch.id'
  );
  assert.equal(adminUtama.role, 'admin_utama');

  // Second Admin Utama claim must be denied
  assert.throws(
    () => claimInitialAdminUtamaAccount(db, 'attacker', 'Attacker', 'Password123!'),
    DbAccessDeniedError
  );

  // Register Guru -> Pending by default (role = siswa, approvalStatus = pending)
  const pendingApp = registerGuruApplication(db, {
    fullName: 'Pak Raka Calon Guru',
    email: 'raka@sekolah.sch.id',
    username: 'guru_raka',
    password: 'PasswordGuru123!',
  });
  assert.equal(pendingApp.approvalStatus, 'pending');
  assert.equal(pendingApp.role, 'siswa');

  // Unauthenticated, Siswa, and Pending applicants cannot manage links or teacher approvals
  const pendingActor = {
    id: pendingApp.id,
    username: pendingApp.username,
    displayName: pendingApp.displayName,
    role: 'guru' as const,
    approvalStatus: 'pending' as const,
  };
  for (const unauthorizedActor of [null, siswa, pendingActor]) {
    assert.throws(() => listAdminMediaLinks(db, unauthorizedActor), DbAccessDeniedError);
    assert.throws(
      () =>
        updateCoreMediaLinks(db, unauthorizedActor, {
          mentiUrl: 'https://www.menti.com/hacked',
        }),
      DbAccessDeniedError
    );
    assert.throws(
      () =>
        createCustomMediaLink(db, unauthorizedActor, {
          label: 'Link Liar',
          url: 'https://example.com',
        }),
      DbAccessDeniedError
    );
    assert.throws(() => deleteMediaLinkById(db, unauthorizedActor, 'menti'), DbAccessDeniedError);
    assert.throws(() => resetCoreMediaLinks(db, unauthorizedActor), DbAccessDeniedError);
    assert.throws(() => listTeacherRegistrations(db, unauthorizedActor), DbAccessDeniedError);
    assert.throws(
      () => reviewTeacherRegistration(db, unauthorizedActor, pendingApp.id, 'approved'),
      DbAccessDeniedError
    );
  }

  // Self role escalation rejected at DB layer
  assert.throws(
    () => updateOwnDisplayName(db, siswa, { role: 'admin_utama' }),
    DbAccessDeniedError
  );

  // Admin Utama approves Pak Raka -> role becomes 'guru', approvalStatus becomes 'approved'
  const approvedRecord = reviewTeacherRegistration(
    db,
    adminUtama,
    pendingApp.id,
    'approved',
    'Terverifikasi sebagai guru Geografi'
  );
  assert.equal(approvedRecord.approvalStatus, 'approved');
  assert.equal(approvedRecord.role, 'guru');

  const approvedGuruActor = {
    id: approvedRecord.id,
    username: approvedRecord.username,
    displayName: approvedRecord.displayName,
    role: 'guru' as const,
    approvalStatus: 'approved' as const,
  };

  // Approved Guru CAN manage media links, CANNOT approve/list other teacher registrations
  const initialList = listAdminMediaLinks(db, approvedGuruActor);
  assert.equal(initialList.length, 4);
  assert.throws(() => listTeacherRegistrations(db, approvedGuruActor), DbAccessDeniedError);
  assert.throws(
    () => reviewTeacherRegistration(db, approvedGuruActor, pendingApp.id, 'rejected'),
    DbAccessDeniedError
  );

  const created = createCustomMediaLink(db, approvedGuruActor, {
    label: 'LKPD Tata Surya',
    url: 'https://example.com/lkpd-tata-surya',
    category: 'tambahan',
  });
  assert.equal(created.label, 'LKPD Tata Surya');

  updateCoreMediaLinks(db, adminUtama, {
    mentiUrl: 'https://www.menti.com/updated-guru',
  });

  const publicLinks = getPublicPlaybackLinks(db);
  assert.equal(publicLinks.mentiUrl, 'https://www.menti.com/updated-guru');
  assert.equal(publicLinks.extraLinks.length, 1);

  assert.throws(
    () =>
      updateCoreMediaLinks(db, approvedGuruActor, {
        mentiUrl: 'javascript:alert(1)',
      }),
    DbValidationError
  );

  deleteMediaLinkById(db, approvedGuruActor, created.id);
  resetCoreMediaLinks(db, adminUtama);
  assert.equal(getPublicPlaybackLinks(db).extraLinks.length, 0);
  db.close();
});

test('HTTP API covers all 6 Guru approval scenarios & Pengaturan Link Media access control', async () => {
  const { db, server, baseUrl } = await startTestServer();

  try {
    // Setup single Admin Utama via one-time administrative bootstrap
    const claimAdmin = await fetch(`${baseUrl}/api/auth/claim-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_utama',
        displayName: 'Ibu Gita (Admin Utama)',
        email: 'admin@astrogeox.sch.id',
        password: 'AdminPassword123!',
      }),
    });
    assert.equal(claimAdmin.status, 201);
    const adminAuth = (await claimAdmin.json()) as {
      token: string;
      user: { role: string; approvalStatus: string };
    };
    assert.equal(adminAuth.user.role, 'admin_utama');

    // Scenario 1: User registers as Guru -> status is Pending (no token granted)
    const regGuru1 = await fetch(`${baseUrl}/api/auth/register-guru`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Bu Sari Geografi',
        email: 'sari@sekolah.sch.id',
        username: 'guru_sari',
        password: 'GuruSari123!',
        role: 'admin_utama', // Must be ignored
        approvalStatus: 'approved', // Must be ignored
      }),
    });
    assert.equal(regGuru1.status, 201);
    const regGuru1Data = (await regGuru1.json()) as {
      token?: string;
      registration: { id: number; approvalStatus: string; role: string };
    };
    assert.equal(regGuru1Data.token, undefined);
    assert.equal(regGuru1Data.registration.approvalStatus, 'pending');
    assert.equal(regGuru1Data.registration.role, 'siswa');

    // Register a second Guru applicant to test rejection flow
    const regGuru2 = await fetch(`${baseUrl}/api/auth/register-guru`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Pak Dedi Pendaftar',
        email: 'dedi@sekolah.sch.id',
        username: 'guru_dedi',
        password: 'GuruDedi123!',
      }),
    });
    assert.equal(regGuru2.status, 201);
    const regGuru2Data = (await regGuru2.json()) as { registration: { id: number } };

    // Scenario 2: Pending Guru tries to log in or access Guru Dashboard -> denied (403)
    const pendingLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'guru_sari',
        password: 'GuruSari123!',
        loginAs: 'guru',
      }),
    });
    assert.equal(pendingLogin.status, 403);
    const pendingLoginData = (await pendingLogin.json()) as { approvalStatus?: string };
    assert.equal(pendingLoginData.approvalStatus, 'pending');

    // Visitor cannot open Pengaturan Link Media or Manajemen Guru
    assert.equal((await fetch(`${baseUrl}/api/admin/media-links`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/admin/teachers`)).status, 401);

    // Scenario 3: Admin Utama approves Bu Sari -> Bu Sari gets Guru access & approval notice
    const approveRes = await fetch(
      `${baseUrl}/api/admin/teachers/${regGuru1Data.registration.id}/review`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminAuth.token}`,
        },
        body: JSON.stringify({ decision: 'approved' }),
      }
    );
    assert.equal(approveRes.status, 200);

    const sariLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'sari@sekolah.sch.id', // Login by email also works
        password: 'GuruSari123!',
        loginAs: 'guru',
      }),
    });
    assert.equal(sariLogin.status, 200);
    const sariAuth = (await sariLogin.json()) as {
      token: string;
      justApproved: boolean;
      user: { role: string; approvalStatus: string };
    };
    assert.equal(sariAuth.user.role, 'guru');
    assert.equal(sariAuth.user.approvalStatus, 'approved');
    assert.equal(sariAuth.justApproved, true);

    // Approved Guru can access Pengaturan Link Media
    const sariMediaRes = await fetch(`${baseUrl}/api/admin/media-links`, {
      headers: { Authorization: `Bearer ${sariAuth.token}` },
    });
    assert.equal(sariMediaRes.status, 200);

    // Scenario 5: Regular approved Guru tries to view or approve another registration -> 403!
    const guruTryListTeachers = await fetch(`${baseUrl}/api/admin/teachers`, {
      headers: { Authorization: `Bearer ${sariAuth.token}` },
    });
    assert.equal(guruTryListTeachers.status, 403);

    const guruTryApproveOther = await fetch(
      `${baseUrl}/api/admin/teachers/${regGuru2Data.registration.id}/review`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sariAuth.token}`,
        },
        body: JSON.stringify({ decision: 'approved' }),
      }
    );
    assert.equal(guruTryApproveOther.status, 403);

    // Scenario 4: Admin Utama rejects Pak Dedi -> Pak Dedi denied access
    const rejectRes = await fetch(
      `${baseUrl}/api/admin/teachers/${regGuru2Data.registration.id}/review`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminAuth.token}`,
        },
        body: JSON.stringify({
          decision: 'rejected',
          note: 'Email belum terverifikasi sekolah',
        }),
      }
    );
    assert.equal(rejectRes.status, 200);

    const dediLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'guru_dedi',
        password: 'GuruDedi123!',
        loginAs: 'guru',
      }),
    });
    assert.equal(dediLogin.status, 403);
    const dediLoginData = (await dediLogin.json()) as { approvalStatus?: string };
    assert.equal(dediLoginData.approvalStatus, 'rejected');

    // Scenario 6: Regular user / Guru tries to escalate own role to admin_utama -> 403!
    const siswaReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'siswa_budi',
        displayName: 'Budi X1',
        password: 'PasswordSiswa1',
        role: 'admin_utama',
      }),
    });
    assert.equal(siswaReg.status, 201);
    const siswaAuth = (await siswaReg.json()) as {
      token: string;
      user: { role: string };
    };
    assert.equal(siswaAuth.user.role, 'siswa');

    const selfEscalateSiswa = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${siswaAuth.token}`,
      },
      body: JSON.stringify({ role: 'admin_utama' }),
    });
    assert.equal(selfEscalateSiswa.status, 403);

    const selfEscalateGuru = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sariAuth.token}`,
      },
      body: JSON.stringify({ role: 'admin_utama' }),
    });
    assert.equal(selfEscalateGuru.status, 403);

    // Non-public Admin Utama cannot be re-claimed once active
    const secondClaim = await fetch(`${baseUrl}/api/auth/claim-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'fake_admin',
        displayName: 'Fake',
        password: 'Password123!',
      }),
    });
    assert.equal(secondClaim.status, 403);

    // Supabase status & migration endpoints are strictly locked to Admin Utama (401 visitor, 403 siswa/guru)
    assert.equal((await fetch(`${baseUrl}/api/admin/supabase-status`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/migrate-supabase`, { method: 'POST' })).status,
      401
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/migrate-supabase`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${siswaAuth.token}` },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/migrate-supabase`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sariAuth.token}` },
        })
      ).status,
      403
    );

    // Public student playback remains accessible without login
    const publicMedia = await fetch(`${baseUrl}/api/media-links`);
    assert.equal(publicMedia.status, 200);
  } finally {
    server.close();
    db.close();
  }
});

test('Legacy SQLite database migration preserves existing Guru/Siswa accounts and media links', () => {
  const legacyDb = new DatabaseSync(':memory:');
  legacyDb.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('guru', 'siswa')),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE media_links (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('apersepsi', 'video', 'simulasi', 'evaluasi', 'tambahan')),
      is_core INTEGER NOT NULL DEFAULT 0,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );
    INSERT INTO users (username, display_name, role, password_hash, created_at)
      VALUES ('guru_lama', 'Ibu Guru Lama', 'guru', 'salt:hash', '2026-01-01T00:00:00.000Z');
    INSERT INTO users (username, display_name, role, password_hash, created_at)
      VALUES ('siswa_lama', 'Siswa Lama', 'siswa', 'salt:hash', '2026-01-01T00:00:00.000Z');
    INSERT INTO media_links (id, label, url, category, is_core, updated_by, updated_at)
      VALUES ('menti', 'Mentimeter', 'https://www.menti.com/custom-lama', 'apersepsi', 1, 1, '2026-01-01T00:00:00.000Z');
  `);
  legacyDb.close();

  // Verify real migration inside same openDatabase helper by creating an in-file temp or inspecting migration logic
  // Re-run via file-less check on a temp path
  const tmpPath = `/tmp/astrogeo-migration-test-${Date.now()}.sqlite`;
  const preDb = new DatabaseSync(tmpPath);
  preDb.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('guru', 'siswa')),
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE media_links (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      url TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('apersepsi', 'video', 'simulasi', 'evaluasi', 'tambahan')),
      is_core INTEGER NOT NULL DEFAULT 0,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );
    INSERT INTO users (username, display_name, role, password_hash, created_at)
      VALUES ('guru_lama', 'Ibu Guru Lama', 'guru', 'salt:hash', '2026-01-01T00:00:00.000Z');
    INSERT INTO users (username, display_name, role, password_hash, created_at)
      VALUES ('siswa_lama', 'Siswa Lama', 'siswa', 'salt:hash', '2026-01-01T00:00:00.000Z');
    INSERT INTO media_links (id, label, url, category, is_core, updated_by, updated_at)
      VALUES ('menti', 'Mentimeter', 'https://www.menti.com/custom-lama', 'apersepsi', 1, 1, '2026-01-01T00:00:00.000Z');
  `);
  preDb.close();

  const migrated = openDatabase(tmpPath);
  try {
    const guruRow = migrated
      .prepare('SELECT role, approval_status FROM users WHERE username = ?')
      .get('guru_lama') as { role: string; approval_status: string };
    const siswaRow = migrated
      .prepare('SELECT role, approval_status FROM users WHERE username = ?')
      .get('siswa_lama') as { role: string; approval_status: string };
    const links = getPublicPlaybackLinks(migrated);

    assert.equal(guruRow.role, 'admin_utama');
    assert.equal(guruRow.approval_status, 'approved');
    assert.equal(siswaRow.role, 'siswa');
    assert.equal(siswaRow.approval_status, 'approved');
    assert.equal(links.mentiUrl, 'https://www.menti.com/custom-lama');
  } finally {
    migrated.close();
    fs.rmSync(tmpPath, { force: true });
  }
});
