import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  HERO_IMAGE,
  MATERI_SUBCHAPTERS,
  PLANETS_SIMULATION_DATA,
  QUIZ_QUESTIONS,
  SUN_SIMULATION_INFO,
  VIDEO_CHAPTERS,
  VIDEO_CHECKLIST_ITEMS,
} from '../src/data/solarContent.ts';
import {
  createSupabaseAnonClient,
  getSupabaseAdminClient,
  getSupabaseEnvDiagnostics,
  isSupabaseServerConfigured,
} from './supabaseAdmin.ts';

export const ADMIN_UTAMA_MIGRATION_EMAIL = 'ayudiagitapram@gmail.com';
export const ADMIN_UTAMA_LEGACY_USERNAME = 'astrogeodik';
export const SUPABASE_MEDIA_BUCKET = 'astrogeo-media';

export const REQUIRED_SUPABASE_TABLES = [
  'profiles',
  'home_announcements',
  'media_links',
  'apersepsi_items',
  'video_chapters',
  'video_checklist_items',
  'materi_subchapters',
  'materi_media_assets',
  'simulation_bodies',
  'quiz_questions',
  'quiz_attempts',
  'quiz_answers',
  'student_reflections',
] as const;

export interface LegacySqliteUserRow {
  id: number;
  username: string;
  email: string | null;
  display_name: string;
  role: 'admin_utama' | 'guru' | 'siswa';
  requested_role: 'guru' | 'siswa';
  approval_status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export interface LegacySqliteMediaLinkRow {
  id: string;
  label: string;
  url: string;
  category: 'apersepsi' | 'video' | 'simulasi' | 'evaluasi' | 'tambahan';
  is_core: number;
  updated_at: string;
}

export interface SupabaseTableCounts {
  profiles: number;
  media_links: number;
  home_announcements: number;
  apersepsi_items: number;
  video_chapters: number;
  video_checklist_items: number;
  materi_subchapters: number;
  materi_media_assets: number;
  simulation_bodies: number;
  quiz_questions: number;
}

export interface AdminUtamaMigrationStatus {
  foundInAuth: boolean;
  foundInProfiles: boolean;
  username: string | null;
  email: string | null;
  role: string | null;
  approvalStatus: string | null;
  authNotice: string;
}

export interface MigrationReport {
  ok: boolean;
  haltedReason?: string;
  missingEnvVars?: string[];
  missingTables?: string[];
  bucketReady?: boolean;
  beforeCounts?: SupabaseTableCounts;
  afterCounts?: SupabaseTableCounts;
  adminUtamaStatus?: AdminUtamaMigrationStatus;
  usersProcessed: number;
  usersRequiringInviteOrRecovery: string[];
  mediaLinksUpserted: number;
  announcementsUpserted: number;
  apersepsiUpserted: number;
  videoChaptersUpserted: number;
  videoChecklistUpserted: number;
  materiSubchaptersUpserted: number;
  storageAssetsUploaded: number;
  simulationBodiesUpserted: number;
  quizQuestionsUpserted: number;
}

export function getMissingSupabaseEnvVars(): string[] {
  const missing: string[] = [];
  if (!(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim()) {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!(process.env.VITE_SUPABASE_ANON_KEY || '').trim()) {
    missing.push('VITE_SUPABASE_ANON_KEY');
  }
  if (!(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY');
  }
  return missing;
}

export function readLegacySqliteSnapshot(sqlitePath?: string): {
  users: LegacySqliteUserRow[];
  mediaLinks: LegacySqliteMediaLinkRow[];
} {
  const target = sqlitePath ?? path.resolve(process.cwd(), 'data', 'astrogeo.sqlite');
  if (!fs.existsSync(target)) {
    throw new Error(`Database SQLite lama tidak ditemukan di ${target}. Migrasi dihentikan.`);
  }
  const db = new DatabaseSync(target, { readOnly: true });
  try {
    const users = db
      .prepare(
        'SELECT id, username, email, display_name, role, requested_role, approval_status, created_at FROM users ORDER BY id ASC'
      )
      .all() as unknown as LegacySqliteUserRow[];
    const mediaLinks = db
      .prepare(
        'SELECT id, label, url, category, is_core, updated_at FROM media_links ORDER BY is_core DESC, id ASC'
      )
      .all() as unknown as LegacySqliteMediaLinkRow[];
    return { users, mediaLinks };
  } finally {
    db.close();
  }
}

export function buildMigrationPayloads(sqliteData: {
  users: LegacySqliteUserRow[];
  mediaLinks: LegacySqliteMediaLinkRow[];
}) {
  const announcements = [
    {
      id: 'welcome-kurikulum-merdeka',
      title: 'Selamat Datang di ASTRO GEO X — Eksplorasi Tata Surya Kelas X',
      content:
        'Media pembelajaran geografi interaktif berbasis eksplorasi digital untuk memahami teori pembentukan tata surya, klasifikasi planet, serta dinamika rotasi dan revolusi Bumi terhadap kehidupan.',
      badge_label: 'Kurikulum Merdeka • Fase E',
      is_published: true,
      sort_order: 1,
    },
  ];

  const apersepsiItems = [
    {
      id: 'prompt-utama',
      item_type: 'prompt',
      title: 'Menurutmu, mengapa Bumi kita memiliki siang dan malam serta empat musim di belahan dunia lain?',
      description:
        'Amati ilustrasi Tata Surya berikut dan bagikan pendapat awalmu melalui jajak pendapat pemantik dan Mentimeter kelas.',
      accent_color: 'cyan',
      vote_count: 0,
      sort_order: 1,
      is_active: true,
    },
    {
      id: 'poll-1',
      item_type: 'poll_option',
      title: 'Terjadi Siang & Malam',
      description: null,
      accent_color: 'cyan',
      vote_count: 42,
      sort_order: 2,
      is_active: true,
    },
    {
      id: 'poll-2',
      item_type: 'poll_option',
      title: 'Perbedaan Musim & Iklim',
      description: null,
      accent_color: 'amber',
      vote_count: 28,
      sort_order: 3,
      is_active: true,
    },
    {
      id: 'poll-3',
      item_type: 'poll_option',
      title: 'Perbedaan Waktu di Berbagai Tempat di Bumi',
      description: null,
      accent_color: 'purple',
      vote_count: 18,
      sort_order: 4,
      is_active: true,
    },
    {
      id: 'poll-4',
      item_type: 'poll_option',
      title: 'Perubahan Arah Angin',
      description: null,
      accent_color: 'emerald',
      vote_count: 12,
      sort_order: 5,
      is_active: true,
    },
    ...['Gravitasi', 'Matahari', 'Revolusi Bumi', 'Galaksi Bima Sakti', 'Rotasi Bumi'].map(
      (tag, index) => ({
        id: `word-${index + 1}`,
        item_type: 'word_tag',
        title: tag,
        description: null,
        accent_color: 'cyan',
        vote_count: 0,
        sort_order: 10 + index,
        is_active: true,
      })
    ),
  ];

  const mediaLinks = sqliteData.mediaLinks.map((row, idx) => ({
    id: row.id,
    label: row.label,
    url: row.url,
    category: row.category,
    is_core: Boolean(row.is_core),
    sort_order: row.is_core ? idx + 1 : 100 + idx,
    updated_at: row.updated_at,
  }));

  const videoChapters = VIDEO_CHAPTERS.map((ch, idx) => ({
    id: ch.id,
    code: ch.code,
    duration: ch.duration,
    title: ch.title,
    subtitle: ch.subtitle,
    embed_url: ch.embedUrl,
    watch_url: ch.watchUrl,
    sort_order: idx + 1,
    is_active: true,
  }));

  const videoChecklist = VIDEO_CHECKLIST_ITEMS.map((item, idx) => ({
    id: item.id,
    text: item.text,
    sort_order: idx + 1,
    is_active: true,
  }));

  const simulationBodies = [
    {
      id: 'matahari',
      name: SUN_SIMULATION_INFO.name,
      category: SUN_SIMULATION_INFO.category,
      distance_label: SUN_SIMULATION_INFO.distanceLabel,
      rotation_period: SUN_SIMULATION_INFO.rotationPeriod,
      revolution_period: SUN_SIMULATION_INFO.revolutionPeriod,
      color: SUN_SIMULATION_INFO.color,
      dist_ratio: 0,
      radius: 18,
      speed: 0,
      initial_angle: 0,
      has_ring: false,
      is_sun: true,
      info: SUN_SIMULATION_INFO.info,
      sort_order: 0,
      is_active: true,
    },
    ...PLANETS_SIMULATION_DATA.map((p, idx) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      distance_label: p.distanceLabel,
      rotation_period: p.rotationPeriod,
      revolution_period: p.revolutionPeriod,
      color: p.color,
      dist_ratio: p.distRatio,
      radius: p.radius,
      speed: p.speed,
      initial_angle: p.initialAngle,
      has_ring: Boolean(p.hasRing),
      is_sun: false,
      info: p.info,
      sort_order: idx + 1,
      is_active: true,
    })),
  ];

  const quizQuestions = QUIZ_QUESTIONS.map((q, idx) => ({
    legacy_question_no: q.id,
    question_text: q.q,
    options: q.options,
    correct_index: q.answer,
    explanation: q.explanation,
    points: 100,
    sort_order: idx + 1,
    is_active: true,
  }));

  return {
    announcements,
    apersepsiItems,
    mediaLinks,
    videoChapters,
    videoChecklist,
    materiSubchapters: MATERI_SUBCHAPTERS,
    simulationBodies,
    quizQuestions,
  };
}

export async function verifySupabaseStructure(client: SupabaseClient): Promise<{
  missingTables: string[];
  bucketReady: boolean;
  bucketError?: string | null;
  availableBucketIds?: string[];
}> {
  const missingTables: string[] = [];
  for (const table of REQUIRED_SUPABASE_TABLES) {
    const { error, status } = await client
      .from(table)
      .select('*', { count: 'exact' })
      .limit(0);
    if (error) {
      missingTables.push(`${table} (HTTP ${status}: ${error.message || error.code || 'error'})`);
    }
  }

  const { data: buckets, error: bucketError } = await client.storage.listBuckets();
  const bucketReady =
    !bucketError && Boolean(buckets?.some((b) => b.id === SUPABASE_MEDIA_BUCKET));

  return {
    missingTables,
    bucketReady,
    bucketError: bucketError ? bucketError.message : null,
    availableBucketIds: Array.isArray(buckets) ? buckets.map((b) => b.id) : [],
  };
}

export async function getSupabaseTableCounts(
  client: SupabaseClient
): Promise<SupabaseTableCounts> {
  const tables = [
    'profiles',
    'media_links',
    'home_announcements',
    'apersepsi_items',
    'video_chapters',
    'video_checklist_items',
    'materi_subchapters',
    'materi_media_assets',
    'simulation_bodies',
    'quiz_questions',
  ] as const;

  const counts: Record<string, number> = {};
  for (const table of tables) {
    const { count, error } = await client
      .from(table)
      .select('*', { head: true, count: 'exact' });
    counts[table] = !error && typeof count === 'number' ? count : 0;
  }
  return counts as unknown as SupabaseTableCounts;
}

export interface SupabasePreflightResult {
  configured: boolean;
  missingEnvVars: string[];
  connected: boolean;
  anonKeyConnected?: boolean;
  anonKeyError?: string | null;
  missingTablesCount: number;
  missingTables: string[];
  bucketReady: boolean;
  bucketError?: string | null;
  availableBucketIds?: string[];
  adminAuthExists: boolean;
  adminProfileExists: boolean;
  adminProfileRole: string | null;
  sqliteIntact: boolean;
  sqliteUsersCount: number;
  sqliteMediaLinksCount: number;
  preflightError?: string | null;
}

export async function runSupabasePreflightCheck(
  sqlitePath?: string
): Promise<SupabasePreflightResult> {
  const missingEnvVars = getMissingSupabaseEnvVars();
  let sqliteIntact = false;
  let sqliteUsersCount = 0;
  let sqliteMediaLinksCount = 0;
  try {
    const snap = readLegacySqliteSnapshot(sqlitePath);
    sqliteIntact = snap.users.some(
      (u) => u.role === 'admin_utama' && u.username === ADMIN_UTAMA_LEGACY_USERNAME
    );
    sqliteUsersCount = snap.users.length;
    sqliteMediaLinksCount = snap.mediaLinks.length;
  } catch {
    sqliteIntact = false;
  }

  const envDiag = getSupabaseEnvDiagnostics();
  const allShortPlaceholders =
    envDiag.VITE_SUPABASE_URL_IS_SHORT_TOKEN &&
    envDiag.VITE_SUPABASE_ANON_KEY_IS_SHORT_TOKEN &&
    envDiag.SUPABASE_SERVICE_KEY_IS_SHORT_TOKEN;
  const invalidUrlError = allShortPlaceholders
    ? 'Ketiga Secrets Supabase terdeteksi di runtime server, tetapi saat ini bernilai token pendek/masked (bukan URL/kunci asli) sehingga koneksi Supabase belum bisa dibuka. Simpan ulang atau muat ulang sesi Secrets di panel Google AI Studio lalu restart server.'
    : (envDiag.VITE_SUPABASE_URL || envDiag.SUPABASE_URL_SET) &&
        !envDiag.VITE_SUPABASE_URL_VALID_FORMAT
      ? 'VITE_SUPABASE_URL terbaca di runtime server, namun formatnya bukan URL HTTP/HTTPS yang valid (seharusnya https://<project-ref>.supabase.co).'
      : null;

  const client = getSupabaseAdminClient();
  if (missingEnvVars.length > 0 || !client) {
    return {
      configured: false,
      missingEnvVars,
      connected: false,
      anonKeyConnected: false,
      anonKeyError: null,
      missingTablesCount: REQUIRED_SUPABASE_TABLES.length,
      missingTables: [...REQUIRED_SUPABASE_TABLES],
      bucketReady: false,
      bucketError: null,
      availableBucketIds: [],
      adminAuthExists: false,
      adminProfileExists: false,
      adminProfileRole: null,
      sqliteIntact,
      sqliteUsersCount,
      sqliteMediaLinksCount,
      preflightError: invalidUrlError,
    };
  }

  let missingTables: string[] = [];
  let bucketReady = false;
  let bucketError: string | null = null;
  let availableBucketIds: string[] = [];
  let preflightError: string | null = null;
  try {
    const structure = await verifySupabaseStructure(client);
    missingTables = structure.missingTables;
    bucketReady = structure.bucketReady;
    bucketError = structure.bucketError ?? null;
    availableBucketIds = structure.availableBucketIds ?? [];
  } catch (err) {
    missingTables = [...REQUIRED_SUPABASE_TABLES];
    bucketReady = false;
    preflightError = err instanceof Error ? err.message : 'Gagal memeriksa struktur Supabase.';
  }

  let anonKeyConnected = false;
  let anonKeyError: string | null = null;
  const anonClient = createSupabaseAnonClient();
  if (anonClient) {
    try {
      const { error: aErr, status } = await anonClient
        .from('media_links')
        .select('id')
        .limit(1);
      if (aErr) {
        anonKeyError = `HTTP ${status}: ${aErr.message || aErr.code || 'unknown'}`;
      } else {
        anonKeyConnected = true;
      }
    } catch (err) {
      anonKeyError = err instanceof Error ? err.message : 'Gagal uji anon key.';
    }
  }

  let adminAuthExists = false;
  try {
    const authUsers = await listAllAuthUsers(client);
    adminAuthExists = authUsers.some(
      (au) => (au.email || '').toLowerCase() === ADMIN_UTAMA_MIGRATION_EMAIL
    );
  } catch (err) {
    adminAuthExists = false;
    if (!preflightError) {
      preflightError = err instanceof Error ? err.message : 'Gagal memeriksa Supabase Auth.';
    }
  }

  let adminProfileExists = false;
  let adminProfileRole: string | null = null;
  if (!missingTables.some((t) => t.startsWith('profiles'))) {
    try {
      const { data: profile } = await client
        .from('profiles')
        .select('role')
        .or(
          `email.eq.${ADMIN_UTAMA_MIGRATION_EMAIL},username.eq.${ADMIN_UTAMA_LEGACY_USERNAME}`
        )
        .limit(1)
        .maybeSingle();
      if (profile) {
        adminProfileExists = true;
        adminProfileRole = profile.role ?? null;
      }
    } catch {
      adminProfileExists = false;
    }
  }

  return {
    configured: true,
    missingEnvVars: [],
    connected: missingTables.length === 0,
    anonKeyConnected,
    anonKeyError,
    missingTablesCount: missingTables.length,
    missingTables,
    bucketReady,
    bucketError,
    availableBucketIds,
    adminAuthExists,
    adminProfileExists,
    adminProfileRole,
    sqliteIntact,
    sqliteUsersCount,
    sqliteMediaLinksCount,
    preflightError,
  };
}

function resolveUserTargetEmail(user: LegacySqliteUserRow): string | null {
  if (user.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(user.email.trim())) {
    return user.email.trim().toLowerCase();
  }
  if (
    user.role === 'admin_utama' &&
    user.username.toLowerCase() === ADMIN_UTAMA_LEGACY_USERNAME
  ) {
    return ADMIN_UTAMA_MIGRATION_EMAIL;
  }
  return null;
}

async function listAllAuthUsers(client: SupabaseClient) {
  const collected: Array<{ id: string; email?: string }> = [];
  let page = 1;
  while (true) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      throw new Error(`Gagal memeriksa Supabase Auth users: ${error.message}`);
    }
    collected.push(...data.users);
    if (data.users.length < 200) break;
    page += 1;
  }
  return collected;
}

async function migrateLegacyUsersSafely(
  client: SupabaseClient,
  legacyUsers: LegacySqliteUserRow[]
): Promise<{
  usersProcessed: number;
  usersRequiringInviteOrRecovery: string[];
  haltedReason?: string;
}> {
  const authUsers = await listAllAuthUsers(client);
  let usersProcessed = 0;
  const usersRequiringInviteOrRecovery: string[] = [];

  for (const user of legacyUsers) {
    const targetEmail = resolveUserTargetEmail(user);
    if (!targetEmail) {
      return {
        usersProcessed,
        usersRequiringInviteOrRecovery,
        haltedReason: `Akun lama "${user.username}" (role: ${user.role}) belum memiliki alamat email valid sehingga migrasi akun ke Supabase Auth dihentikan agar tidak membuat akun tanpa identitas email.`,
      };
    }

    // Check existing profile by legacy_sqlite_id or username/email first to prevent duplicates
    const { data: existingProfile } = await client
      .from('profiles')
      .select('id, username, email, role, approval_status')
      .or(
        `legacy_sqlite_id.eq.${user.id},username.eq.${user.username.toLowerCase()},email.eq.${targetEmail}`
      )
      .maybeSingle();

    let authUserId = existingProfile?.id ?? null;

    if (!authUserId) {
      const matchedAuth = authUsers.find(
        (au) => (au.email || '').toLowerCase() === targetEmail
      );
      if (matchedAuth) {
        authUserId = matchedAuth.id;
      } else {
        // Safe passwordless Auth creation: NEVER assign or invent a password.
        // createUser without password + email_confirm=true allows official Supabase OTP / Magic Link / Recovery setup.
        const { data: created, error: createErr } = await client.auth.admin.createUser({
          email: targetEmail,
          email_confirm: true,
          user_metadata: {
            username: user.username.toLowerCase(),
            display_name:
              user.display_name === targetEmail ? 'Admin Utama ASTRO GEO X' : user.display_name,
            requested_role: user.requested_role === 'guru' ? 'guru' : 'siswa',
          },
        });
        if (createErr || !created.user) {
          return {
            usersProcessed,
            usersRequiringInviteOrRecovery,
            haltedReason: `Gagal mendaftarkan identitas Supabase Auth untuk ${targetEmail} (${createErr?.message || 'unknown error'}). Migrasi akun dihentikan.`,
          };
        }
        authUserId = created.user.id;
        usersRequiringInviteOrRecovery.push(targetEmail);
      }
    }

    const { error: upsertErr } = await client.from('profiles').upsert(
      {
        id: authUserId,
        legacy_sqlite_id: user.id,
        username: user.username.toLowerCase(),
        email: targetEmail,
        display_name: user.display_name,
        role: user.role,
        requested_role: user.requested_role,
        approval_status: user.approval_status,
        approval_notified: true,
        created_at: user.created_at,
      },
      { onConflict: 'id' }
    );

    if (upsertErr) {
      return {
        usersProcessed,
        usersRequiringInviteOrRecovery,
        haltedReason: `Gagal menyimpan profil ${user.username} (${targetEmail}): ${upsertErr.message}`,
      };
    }
    usersProcessed += 1;
  }

  return { usersProcessed, usersRequiringInviteOrRecovery };
}

async function uploadLocalImageToSupabaseStorage(
  client: SupabaseClient,
  assetRelativeUrl: string,
  storagePath: string
): Promise<string> {
  const cleanRel = assetRelativeUrl.replace(/^\/+/, '');
  const fullPath = path.resolve(process.cwd(), cleanRel);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Berkas gambar sumber hilang: ${cleanRel}`);
  }
  const fileBuffer = fs.readFileSync(fullPath);
  const ext = path.extname(fullPath).toLowerCase();
  const contentType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
      ? 'image/webp'
      : ext === '.gif'
      ? 'image/gif'
      : 'image/jpeg';

  const { error } = await client.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(storagePath, fileBuffer, { contentType, upsert: true });
  if (error) {
    throw new Error(`Gagal mengunggah ${storagePath} ke Supabase Storage: ${error.message}`);
  }
  const { data } = client.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

export async function runSupabaseMigration(options?: {
  sqlitePath?: string;
  adminClient?: SupabaseClient | null;
}): Promise<MigrationReport> {
  const baseReport: MigrationReport = {
    ok: false,
    usersProcessed: 0,
    usersRequiringInviteOrRecovery: [],
    mediaLinksUpserted: 0,
    announcementsUpserted: 0,
    apersepsiUpserted: 0,
    videoChaptersUpserted: 0,
    videoChecklistUpserted: 0,
    materiSubchaptersUpserted: 0,
    storageAssetsUploaded: 0,
    simulationBodiesUpserted: 0,
    quizQuestionsUpserted: 0,
  };

  if (!options?.adminClient && !isSupabaseServerConfigured()) {
    const missingEnvVars = getMissingSupabaseEnvVars();
    const envDiag = getSupabaseEnvDiagnostics();
    const allShortPlaceholders =
      envDiag.VITE_SUPABASE_URL_IS_SHORT_TOKEN &&
      envDiag.VITE_SUPABASE_ANON_KEY_IS_SHORT_TOKEN &&
      envDiag.SUPABASE_SERVICE_KEY_IS_SHORT_TOKEN;
    const isInvalidUrl =
      missingEnvVars.length === 0 &&
      (envDiag.VITE_SUPABASE_URL || envDiag.SUPABASE_URL_SET) &&
      !envDiag.VITE_SUPABASE_URL_VALID_FORMAT;
    return {
      ...baseReport,
      missingEnvVars,
      haltedReason: allShortPlaceholders
        ? 'Ketiga Secrets Supabase terbaca di runtime server sebagai nilai masked/placeholder sehingga koneksi ke Supabase tidak dapat dibuka. Muat ulang/simpan ulang Secrets di panel Google AI Studio dan restart server sebelum migrasi.'
        : isInvalidUrl
          ? 'Nilai VITE_SUPABASE_URL terbaca di server, namun formatnya bukan URL https://... yang valid. Periksa kembali nilai Secret VITE_SUPABASE_URL di panel Secrets.'
          : 'Secrets Supabase belum terkonfigurasi di lingkungan server (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY).',
    };
  }

  const client = options?.adminClient ?? getSupabaseAdminClient();
  if (!client) {
    return {
      ...baseReport,
      missingEnvVars: getMissingSupabaseEnvVars(),
      haltedReason: 'Klien admin Supabase tidak tersedia.',
    };
  }

  // Step 1: Verify legacy SQLite snapshot & source images exist BEFORE touching Supabase
  const sqliteData = readLegacySqliteSnapshot(options?.sqlitePath);
  const requiredImages = [HERO_IMAGE, ...MATERI_SUBCHAPTERS.map((s) => s.image)];
  for (const img of requiredImages) {
    const diskPath = path.resolve(process.cwd(), img.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) {
      return {
        ...baseReport,
        haltedReason: `Gambar sumber tidak ditemukan: ${img}. Migrasi dihentikan.`,
      };
    }
  }

  // Step 2: Verify Supabase schema tables & storage bucket exist
  const { missingTables, bucketReady } = await verifySupabaseStructure(client);
  if (missingTables.length > 0 || !bucketReady) {
    return {
      ...baseReport,
      missingTables,
      bucketReady,
      haltedReason:
        'Struktur tabel atau bucket Storage Supabase belum lengkap. Pastikan supabase/schema.sql sudah dijalankan.',
    };
  }

  const beforeCounts = await getSupabaseTableCounts(client);
  baseReport.beforeCounts = beforeCounts;

  // Step 3: Migrate accounts safely (halt immediately if account migration hits an issue)
  const accountResult = await migrateLegacyUsersSafely(client, sqliteData.users);
  baseReport.usersProcessed = accountResult.usersProcessed;
  baseReport.usersRequiringInviteOrRecovery = accountResult.usersRequiringInviteOrRecovery;
  if (accountResult.haltedReason) {
    return {
      ...baseReport,
      bucketReady,
      haltedReason: accountResult.haltedReason,
    };
  }

  // Step 4: Upload hero & subchapter images to Storage and build idempotent payloads
  const payloads = buildMigrationPayloads(sqliteData);

  const heroStoragePath = `hero/${path.basename(HERO_IMAGE)}`;
  const heroPublicUrl = await uploadLocalImageToSupabaseStorage(
    client,
    HERO_IMAGE,
    heroStoragePath
  );
  baseReport.storageAssetsUploaded += 1;

  // Step 5: Idempotent upserts across all content tables
  const { error: mediaErr } = await client
    .from('media_links')
    .upsert(payloads.mediaLinks, { onConflict: 'id' });
  if (mediaErr) {
    return { ...baseReport, haltedReason: `Gagal migrasi media_links: ${mediaErr.message}` };
  }
  baseReport.mediaLinksUpserted = payloads.mediaLinks.length;

  const { error: annErr } = await client
    .from('home_announcements')
    .upsert(payloads.announcements, { onConflict: 'id', ignoreDuplicates: true });
  if (annErr) {
    return {
      ...baseReport,
      haltedReason: `Gagal migrasi home_announcements: ${annErr.message}`,
    };
  }
  baseReport.announcementsUpserted = payloads.announcements.length;

  const { error: apErr } = await client
    .from('apersepsi_items')
    .upsert(payloads.apersepsiItems, { onConflict: 'id', ignoreDuplicates: true });
  if (apErr) {
    return { ...baseReport, haltedReason: `Gagal migrasi apersepsi_items: ${apErr.message}` };
  }
  baseReport.apersepsiUpserted = payloads.apersepsiItems.length;

  const { error: vcErr } = await client
    .from('video_chapters')
    .upsert(payloads.videoChapters, { onConflict: 'id', ignoreDuplicates: true });
  if (vcErr) {
    return { ...baseReport, haltedReason: `Gagal migrasi video_chapters: ${vcErr.message}` };
  }
  baseReport.videoChaptersUpserted = payloads.videoChapters.length;

  const { error: vclErr } = await client
    .from('video_checklist_items')
    .upsert(payloads.videoChecklist, { onConflict: 'id', ignoreDuplicates: true });
  if (vclErr) {
    return {
      ...baseReport,
      haltedReason: `Gagal migrasi video_checklist_items: ${vclErr.message}`,
    };
  }
  baseReport.videoChecklistUpserted = payloads.videoChecklist.length;

  const subchapterRows = [];
  for (let idx = 0; idx < payloads.materiSubchapters.length; idx++) {
    const sub = payloads.materiSubchapters[idx];
    const storagePath = `materi/${sub.id}/${path.basename(sub.image)}`;
    const publicUrl = await uploadLocalImageToSupabaseStorage(client, sub.image, storagePath);
    baseReport.storageAssetsUploaded += 1;

    subchapterRows.push({
      id: sub.id,
      number_label: sub.number,
      title: sub.title,
      subtitle: sub.subtitle,
      read_time: sub.readTime,
      image_url: publicUrl,
      image_caption: sub.imageCaption,
      intro: sub.intro,
      points: sub.points,
      additional_info_title: sub.additionalInfoTitle,
      additional_info_text: sub.additionalInfoText,
      sort_order: idx + 1,
      is_active: true,
    });

    const { data: existingAsset } = await client
      .from('materi_media_assets')
      .select('id')
      .eq('storage_path', storagePath)
      .maybeSingle();
    if (!existingAsset) {
      await client.from('materi_media_assets').insert({
        subchapter_id: sub.id,
        title: sub.title,
        file_type: 'image',
        storage_path: storagePath,
        public_url: publicUrl,
        caption: sub.imageCaption,
        sort_order: idx + 1,
      });
    }
  }

  const { data: existingHeroAsset } = await client
    .from('materi_media_assets')
    .select('id')
    .eq('storage_path', heroStoragePath)
    .maybeSingle();
  if (!existingHeroAsset) {
    await client.from('materi_media_assets').insert({
      subchapter_id: null,
      title: 'Ilustrasi Utama Tata Surya',
      file_type: 'image',
      storage_path: heroStoragePath,
      public_url: heroPublicUrl,
      caption: 'Matahari sebagai pusat gravitasi dikelilingi 4 planet dalam dan 4 planet luar.',
      sort_order: 0,
    });
  }

  const { error: matErr } = await client
    .from('materi_subchapters')
    .upsert(subchapterRows, { onConflict: 'id', ignoreDuplicates: true });
  if (matErr) {
    return {
      ...baseReport,
      haltedReason: `Gagal migrasi materi_subchapters: ${matErr.message}`,
    };
  }
  baseReport.materiSubchaptersUpserted = subchapterRows.length;

  const { error: simErr } = await client
    .from('simulation_bodies')
    .upsert(payloads.simulationBodies, { onConflict: 'id', ignoreDuplicates: true });
  if (simErr) {
    return {
      ...baseReport,
      haltedReason: `Gagal migrasi simulation_bodies: ${simErr.message}`,
    };
  }
  baseReport.simulationBodiesUpserted = payloads.simulationBodies.length;

  const { error: quizErr } = await client
    .from('quiz_questions')
    .upsert(payloads.quizQuestions, {
      onConflict: 'legacy_question_no',
      ignoreDuplicates: true,
    });
  if (quizErr) {
    return { ...baseReport, haltedReason: `Gagal migrasi quiz_questions: ${quizErr.message}` };
  }
  baseReport.quizQuestionsUpserted = payloads.quizQuestions.length;

  const afterCounts = await getSupabaseTableCounts(client);
  const authUsersAfter = await listAllAuthUsers(client);
  const foundAuthAdmin = authUsersAfter.some(
    (au) => (au.email || '').toLowerCase() === ADMIN_UTAMA_MIGRATION_EMAIL
  );
  const { data: adminProfileRow } = await client
    .from('profiles')
    .select('username, email, role, approval_status')
    .or(
      `email.eq.${ADMIN_UTAMA_MIGRATION_EMAIL},username.eq.${ADMIN_UTAMA_LEGACY_USERNAME}`
    )
    .limit(1)
    .maybeSingle();

  const adminUtamaStatus: AdminUtamaMigrationStatus = {
    foundInAuth: foundAuthAdmin,
    foundInProfiles: Boolean(adminProfileRow),
    username: adminProfileRow?.username ?? null,
    email: adminProfileRow?.email ?? null,
    role: adminProfileRow?.role ?? null,
    approvalStatus: adminProfileRow?.approval_status ?? null,
    authNotice:
      'Akun Admin Utama dimigrasikan tanpa password buatan. Gunakan login SQLite yang ada atau fitur Reset Password / Magic Link Supabase untuk ayudiagitapram@gmail.com.',
  };

  if (
    !adminUtamaStatus.foundInAuth ||
    !adminUtamaStatus.foundInProfiles ||
    adminUtamaStatus.role !== 'admin_utama' ||
    adminUtamaStatus.approvalStatus !== 'approved'
  ) {
    return {
      ...baseReport,
      afterCounts,
      adminUtamaStatus,
      bucketReady: true,
      haltedReason:
        'Verifikasi pasca-migrasi mendeteksi profil Admin Utama belum berstatus admin_utama/approved di Supabase.',
    };
  }

  return {
    ...baseReport,
    ok: true,
    bucketReady: true,
    afterCounts,
    adminUtamaStatus,
  };
}

const isDirectEntry =
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectEntry) {
  runSupabaseMigration()
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) {
        process.exitCode = 1;
      }
    })
    .catch((err) => {
      console.error('Migration failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
