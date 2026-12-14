import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server.ts';
import {
  claimInitialGuruAccount,
  createCustomMediaLink,
  DbAccessDeniedError,
  DbValidationError,
  deleteMediaLinkById,
  getPublicPlaybackLinks,
  listAdminMediaLinks,
  openDatabase,
  registerSiswaAccount,
  resetCoreMediaLinks,
  updateCoreMediaLinks,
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

test('Database layer enforces Guru-only access for viewing, adding, editing, and deleting media links', () => {
  const db = openDatabase(':memory:');
  const siswa = registerSiswaAccount(db, 'siswa_andi', 'Andi Siswa', 'siswa1234');
  const guru = claimInitialGuruAccount(db, 'guru_gita', 'Ibu Gita', 'GuruAman123!');

  // Second initial guru claim must be denied
  assert.throws(
    () => claimInitialGuruAccount(db, 'attacker', 'Attacker', 'Password123!'),
    DbAccessDeniedError
  );

  // Unauthenticated (null) and Siswa must be blocked at DB layer
  for (const unauthorizedActor of [null, siswa]) {
    assert.throws(
      () => listAdminMediaLinks(db, unauthorizedActor),
      DbAccessDeniedError
    );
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
    assert.throws(
      () => deleteMediaLinkById(db, unauthorizedActor, 'menti'),
      DbAccessDeniedError
    );
    assert.throws(() => resetCoreMediaLinks(db, unauthorizedActor), DbAccessDeniedError);
  }

  // Guru can list, add, edit, delete, and reset
  const initialList = listAdminMediaLinks(db, guru);
  assert.equal(initialList.length, 4);

  const created = createCustomMediaLink(db, guru, {
    label: 'LKPD Tata Surya',
    url: 'https://example.com/lkpd-tata-surya',
    category: 'tambahan',
  });
  assert.equal(created.label, 'LKPD Tata Surya');

  updateCoreMediaLinks(db, guru, {
    mentiUrl: 'https://www.menti.com/updated-guru',
  });

  // Public student playback reflects teacher changes without exposing admin rows
  const publicLinks = getPublicPlaybackLinks(db);
  assert.equal(publicLinks.mentiUrl, 'https://www.menti.com/updated-guru');
  assert.equal(publicLinks.extraLinks.length, 1);

  // Reject unsafe javascript: URLs even for Guru
  assert.throws(
    () =>
      updateCoreMediaLinks(db, guru, {
        mentiUrl: 'javascript:alert(1)',
      }),
    DbValidationError
  );

  deleteMediaLinkById(db, guru, created.id);
  resetCoreMediaLinks(db, guru);
  assert.equal(getPublicPlaybackLinks(db).extraLinks.length, 0);
  assert.equal(
    getPublicPlaybackLinks(db).mentiUrl,
    'https://www.menti.com/alq6n3t7wtb5'
  );
  db.close();
});

test('HTTP API blocks visitors (401) and Siswa (403) from Pengaturan Link Media while allowing Guru/Admin', async () => {
  const { db, server, baseUrl } = await startTestServer();

  try {
    // 1. Visitor (unauthenticated) cannot access admin settings endpoints
    for (const [method, path, body] of [
      ['GET', '/api/admin/media-links', undefined],
      ['PUT', '/api/admin/media-links', { mentiUrl: 'https://www.menti.com/evil' }],
      ['POST', '/api/admin/media-links', { label: 'Evil', url: 'https://evil.test' }],
      ['DELETE', '/api/admin/media-links/menti', undefined],
      ['POST', '/api/admin/media-links/reset', undefined],
    ] as const) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 401);
    }

    // Public student media playback remains accessible
    const publicRes = await fetch(`${baseUrl}/api/media-links`);
    assert.equal(publicRes.status, 200);
    const publicData = (await publicRes.json()) as { mentiUrl: string };
    assert.equal(publicData.mentiUrl, 'https://www.menti.com/alq6n3t7wtb5');

    // 2. Register Siswa and verify Siswa receives 403 on all Pengaturan Link Media routes
    const regSiswa = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'siswa_budi',
        displayName: 'Budi X1',
        password: 'PasswordSiswa1',
        role: 'guru', // Attempted role escalation in payload must be ignored!
      }),
    });
    assert.equal(regSiswa.status, 201);
    const siswaAuth = (await regSiswa.json()) as {
      token: string;
      user: { role: string };
    };
    assert.equal(siswaAuth.user.role, 'siswa');

    for (const [method, path, body] of [
      ['GET', '/api/admin/media-links', undefined],
      ['PUT', '/api/admin/media-links', { mentiUrl: 'https://www.menti.com/siswa-hack' }],
      ['POST', '/api/admin/media-links', { label: 'Hack', url: 'https://example.com' }],
      ['DELETE', '/api/admin/media-links/menti', undefined],
      ['POST', '/api/admin/media-links/reset', undefined],
    ] as const) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${siswaAuth.token}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 403);
    }

    // 3. Activate initial Guru/Admin account and manage links
    const claimGuru = await fetch(`${baseUrl}/api/auth/claim-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'guru_admin',
        displayName: 'Ibu Gita',
        password: 'GuruPassword123',
      }),
    });
    assert.equal(claimGuru.status, 201);
    const guruAuth = (await claimGuru.json()) as {
      token: string;
      user: { role: string };
    };
    assert.equal(guruAuth.user.role, 'guru');

    const guruListRes = await fetch(`${baseUrl}/api/admin/media-links`, {
      headers: { Authorization: `Bearer ${guruAuth.token}` },
    });
    assert.equal(guruListRes.status, 200);

    const updateRes = await fetch(`${baseUrl}/api/admin/media-links`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guruAuth.token}`,
      },
      body: JSON.stringify({
        mentiUrl: 'https://www.menti.com/kelas-x-baru',
      }),
    });
    assert.equal(updateRes.status, 200);

    const addRes = await fetch(`${baseUrl}/api/admin/media-links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guruAuth.token}`,
      },
      body: JSON.stringify({
        label: 'Bahan Ajar Ekstra',
        url: 'https://example.com/bahan-ajar',
        category: 'tambahan',
      }),
    });
    assert.equal(addRes.status, 201);
    const addedData = (await addRes.json()) as { link: { id: string } };

    // Verify public playback reflects Guru changes
    const updatedPublicRes = await fetch(`${baseUrl}/api/media-links`);
    const updatedPublic = (await updatedPublicRes.json()) as {
      mentiUrl: string;
      extraLinks: Array<{ id: string }>;
    };
    assert.equal(updatedPublic.mentiUrl, 'https://www.menti.com/kelas-x-baru');
    assert.equal(updatedPublic.extraLinks.length, 1);

    // Guru can delete custom link and logout invalidates token
    const delRes = await fetch(
      `${baseUrl}/api/admin/media-links/${addedData.link.id}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${guruAuth.token}` },
      }
    );
    assert.equal(delRes.status, 200);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${guruAuth.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${baseUrl}/api/admin/media-links`, {
      headers: { Authorization: `Bearer ${guruAuth.token}` },
    });
    assert.equal(afterLogout.status, 401);
  } finally {
    server.close();
    db.close();
  }
});
