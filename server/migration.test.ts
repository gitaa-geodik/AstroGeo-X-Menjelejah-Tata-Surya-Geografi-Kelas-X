import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ADMIN_UTAMA_MIGRATION_EMAIL,
  buildMigrationPayloads,
  getMissingSupabaseEnvVars,
  readLegacySqliteSnapshot,
  runSupabaseMigration,
} from './migrateToSupabase.ts';
import { HERO_IMAGE, MATERI_SUBCHAPTERS } from '../src/data/solarContent.ts';

test('Legacy SQLite snapshot and solarContent.ts assets are complete and non-empty', () => {
  const snapshot = readLegacySqliteSnapshot();
  assert.ok(snapshot.users.length >= 1, 'Expected existing SQLite user');
  const admin = snapshot.users.find((u) => u.role === 'admin_utama');
  assert.ok(admin, 'Expected admin_utama account in SQLite');
  assert.equal(admin.username, 'astrogeodik');
  assert.equal(admin.display_name, ADMIN_UTAMA_MIGRATION_EMAIL);
  assert.equal(snapshot.mediaLinks.length, 4);

  const requiredFiles = [HERO_IMAGE, ...MATERI_SUBCHAPTERS.map((s) => s.image)];
  for (const rel of requiredFiles) {
    const full = path.resolve(process.cwd(), rel.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(full), `Missing asset file: ${rel}`);
  }
});

test('Migration payload builder preserves all curriculum chapters, media links, planets, and quiz keys without duplicates', () => {
  const snapshot = readLegacySqliteSnapshot();
  const payloads = buildMigrationPayloads(snapshot);

  assert.equal(payloads.mediaLinks.length, 4);
  assert.equal(payloads.videoChapters.length, 3);
  assert.equal(payloads.videoChecklist.length, 3);
  assert.equal(payloads.materiSubchapters.length, 5);
  assert.equal(payloads.simulationBodies.length, 9); // Matahari + 8 planet
  assert.equal(payloads.quizQuestions.length, 5);

  const questionIds = new Set(payloads.quizQuestions.map((q) => q.legacy_question_no));
  assert.equal(questionIds.size, 5);
});

test('runSupabaseMigration halts safely when Supabase environment secrets are absent', async () => {
  if (getMissingSupabaseEnvVars().length > 0) {
    const report = await runSupabaseMigration();
    assert.equal(report.ok, false);
    assert.ok(report.haltedReason && report.haltedReason.length > 0);
    assert.ok(report.missingEnvVars && report.missingEnvVars.length > 0);
  }
});

test('runSupabaseMigration is idempotent, creates Admin Utama passwordlessly, and produces zero duplicates across repeated runs', async () => {
  const tables: Record<string, Array<Record<string, unknown>>> = {
    profiles: [],
    home_announcements: [],
    media_links: [],
    apersepsi_items: [],
    video_chapters: [],
    video_checklist_items: [],
    materi_subchapters: [],
    materi_media_assets: [],
    simulation_bodies: [],
    quiz_questions: [],
    quiz_attempts: [],
    quiz_answers: [],
    student_reflections: [],
  };
  const authUsers: Array<{ id: string; email: string; user_metadata?: Record<string, unknown> }> = [];
  let createdWithPassword = false;
  const uploadedPaths = new Map<string, number>();

  const conflictKeyMap: Record<string, string> = {
    quiz_questions: 'legacy_question_no',
  };

  const makeQuery = (tableName: string) => {
    let filters: Array<(row: Record<string, unknown>) => boolean> = [];
    let isHeadCount = false;

    const builder: Record<string, unknown> = {
      select: (_cols?: string, opts?: { head?: boolean; count?: string }) => {
        if (opts?.head) isHeadCount = true;
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return builder;
      },
      or: (expr: string) => {
        const clauses = expr.split(',').map((part) => {
          const [col, op, ...rest] = part.split('.');
          const val = rest.join('.');
          return { col, op, val };
        });
        filters.push((row) =>
          clauses.some(({ col, val }) => String(row[col] ?? '') === val)
        );
        return builder;
      },
      limit: () => builder,
      maybeSingle: async () => {
        const rows = tables[tableName] ?? [];
        const matched = rows.find((r) => filters.every((fn) => fn(r))) ?? null;
        return { data: matched, error: null };
      },
      insert: async (payload: Record<string, unknown> | Array<Record<string, unknown>>) => {
        const rows = Array.isArray(payload) ? payload : [payload];
        for (const row of rows) {
          tables[tableName].push({ id: row.id ?? `gen-${tables[tableName].length + 1}`, ...row });
        }
        return { data: rows, error: null };
      },
      upsert: async (
        payload: Record<string, unknown> | Array<Record<string, unknown>>,
        opts?: { onConflict?: string; ignoreDuplicates?: boolean }
      ) => {
        const rows = Array.isArray(payload) ? payload : [payload];
        const key = opts?.onConflict ?? conflictKeyMap[tableName] ?? 'id';
        for (const row of rows) {
          const existingIdx = tables[tableName].findIndex((r) => r[key] === row[key]);
          if (existingIdx >= 0) {
            if (!opts?.ignoreDuplicates) {
              tables[tableName][existingIdx] = { ...tables[tableName][existingIdx], ...row };
            }
          } else {
            tables[tableName].push({ ...row });
          }
        }
        return { data: rows, error: null };
      },
      then: (resolve: (val: unknown) => void) => {
        const rows = (tables[tableName] ?? []).filter((r) => filters.every((fn) => fn(r)));
        if (isHeadCount) {
          resolve({ count: rows.length, error: null });
        } else {
          resolve({ data: rows, count: rows.length, error: null });
        }
      },
    };
    return builder;
  };

  const mockClient = {
    from: (tableName: string) => makeQuery(tableName),
    storage: {
      listBuckets: async () => ({
        data: [{ id: 'astrogeo-media', name: 'astrogeo-media', public: true }],
        error: null,
      }),
      from: () => ({
        upload: async (storagePath: string, buf: Buffer) => {
          uploadedPaths.set(storagePath, buf.length);
          return { data: { path: storagePath }, error: null };
        },
        getPublicUrl: (storagePath: string) => ({
          data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/astrogeo-media/${storagePath}` },
        }),
      }),
    },
    auth: {
      admin: {
        listUsers: async () => ({ data: { users: authUsers }, error: null }),
        createUser: async (attrs: {
          email: string;
          password?: string;
          email_confirm?: boolean;
          user_metadata?: Record<string, unknown>;
        }) => {
          if (attrs.password !== undefined) {
            createdWithPassword = true;
          }
          const created = {
            id: `auth-user-${authUsers.length + 1}`,
            email: attrs.email,
            user_metadata: attrs.user_metadata,
          };
          authUsers.push(created);
          return { data: { user: created }, error: null };
        },
      },
    },
  };

  // First migration run
  const run1 = await runSupabaseMigration({
    adminClient: mockClient as unknown as import('@supabase/supabase-js').SupabaseClient,
  });
  assert.equal(run1.ok, true);
  assert.equal(createdWithPassword, false, 'Must never assign a password when migrating Admin Utama');
  assert.equal(run1.beforeCounts?.profiles, 0);
  assert.equal(run1.afterCounts?.profiles, 1);
  assert.equal(run1.afterCounts?.media_links, 4);
  assert.equal(run1.afterCounts?.home_announcements, 1);
  assert.equal(run1.afterCounts?.apersepsi_items, 10);
  assert.equal(run1.afterCounts?.video_chapters, 3);
  assert.equal(run1.afterCounts?.video_checklist_items, 3);
  assert.equal(run1.afterCounts?.materi_subchapters, 5);
  assert.equal(run1.afterCounts?.materi_media_assets, 6);
  assert.equal(run1.afterCounts?.simulation_bodies, 9);
  assert.equal(run1.afterCounts?.quiz_questions, 5);
  assert.equal(run1.adminUtamaStatus?.username, 'astrogeodik');
  assert.equal(run1.adminUtamaStatus?.email, ADMIN_UTAMA_MIGRATION_EMAIL);
  assert.equal(run1.adminUtamaStatus?.role, 'admin_utama');
  assert.equal(run1.adminUtamaStatus?.approvalStatus, 'approved');
  assert.equal(uploadedPaths.size, 6);

  // Second migration run (idempotency check)
  const run2 = await runSupabaseMigration({
    adminClient: mockClient as unknown as import('@supabase/supabase-js').SupabaseClient,
  });
  assert.equal(run2.ok, true);
  assert.equal(authUsers.length, 1, 'Must not create duplicate Auth user on repeat run');
  assert.deepEqual(run2.beforeCounts, run1.afterCounts);
  assert.deepEqual(run2.afterCounts, run1.afterCounts);
});

