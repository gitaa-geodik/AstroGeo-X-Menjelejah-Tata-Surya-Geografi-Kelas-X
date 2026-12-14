import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Database,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ApprovalStatus,
  canAccessTeacherManagement,
  PageId,
} from '../utils/astroLogic';
import type { AuthUser } from './AuthModal';

export interface TeacherRegistrationItem {
  id: number;
  username: string;
  email: string | null;
  displayName: string;
  role: 'admin_utama' | 'guru' | 'siswa';
  requestedRole: 'guru' | 'siswa';
  approvalStatus: ApprovalStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
}

interface ManajemenGuruPageProps {
  authUser: AuthUser | null;
  authToken: string | null;
  onNavigate: (page: PageId) => void;
  onOpenLogin: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function formatRegistrationDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ManajemenGuruPage({
  authUser,
  authToken,
  onNavigate,
  onOpenLogin,
  onNotify,
}: ManajemenGuruPageProps) {
  const isAdminUtama = canAccessTeacherManagement(authUser?.role);

  const [teachers, setTeachers] = useState<TeacherRegistrationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | ApprovalStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteById, setNoteById] = useState<Record<number, string>>({});
  const [supabaseStatus, setSupabaseStatus] = useState<{
    configured: boolean;
    connected: boolean;
    missingTablesCount: number;
    bucketReady: boolean;
    adminAuthExists: boolean;
    adminProfileExists: boolean;
    adminProfileRole: string | null;
    sqliteIntact: boolean;
    sqliteUsersCount: number;
    sqliteMediaLinksCount: number;
    preflightError?: string | null;
  } | null>(null);
  const [migrationBusy, setMigrationBusy] = useState(false);
  const [migrationReport, setMigrationReport] = useState<{
    ok: boolean;
    haltedReason?: string;
    usersProcessed: number;
    mediaLinksUpserted: number;
    announcementsUpserted: number;
    apersepsiUpserted: number;
    videoChaptersUpserted: number;
    videoChecklistUpserted: number;
    materiSubchaptersUpserted: number;
    storageAssetsUploaded: number;
    simulationBodiesUpserted: number;
    quizQuestionsUpserted: number;
    beforeCounts?: Record<string, number>;
    afterCounts?: Record<string, number>;
    adminUtamaStatus?: {
      foundInAuth: boolean;
      foundInProfiles: boolean;
      username: string | null;
      email: string | null;
      role: string | null;
      approvalStatus: string | null;
      authNotice: string;
    };
  } | null>(null);

  const loadSupabaseStatus = useCallback(async () => {
    if (!isAdminUtama || !authToken) return;
    try {
      const res = await fetch('/api/admin/supabase-status', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setSupabaseStatus(data);
      }
    } catch {
      // ignore transient network check errors
    }
  }, [isAdminUtama, authToken]);

  const loadTeachers = useCallback(async () => {
    if (!isAdminUtama || !authToken) {
      setTeachers([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/teachers', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        onNotify(data.error || 'Gagal memuat daftar pendaftaran Guru.', 'error');
        return;
      }
      const data = (await res.json()) as { teachers?: TeacherRegistrationItem[] };
      if (Array.isArray(data.teachers)) {
        setTeachers(data.teachers);
      }
    } catch {
      onNotify('Tidak dapat menghubungi server.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdminUtama, authToken, onNotify]);

  useEffect(() => {
    void loadTeachers();
    void loadSupabaseStatus();
  }, [loadTeachers, loadSupabaseStatus]);

  // Strict UI + Route Access Guard: Only Admin Utama may view or manage teacher approvals
  if (!isAdminUtama) {
    return (
      <section
        aria-labelledby="admin-guru-denied-title"
        className="max-w-2xl mx-auto py-8 sm:py-12"
      >
        <div className="glass-card rounded-3xl p-7 sm:p-10 border border-rose-500/40 shadow-2xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-300 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1
              id="admin-guru-denied-title"
              className="font-display text-2xl sm:text-3xl font-bold text-white"
            >
              Anda tidak memiliki akses ke halaman ini
            </h1>
            <p className="text-base text-slate-300 leading-relaxed">
              Menu <strong>Manajemen Pendaftaran Guru</strong> hanya dapat diakses oleh{' '}
              <strong>Admin Utama</strong>. Guru biasa, Siswa, maupun pengunjung umum tidak
              diizinkan menyetujui atau mengelola pendaftaran Guru.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('beranda')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] font-bold text-base cursor-pointer min-h-[48px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </button>
            {!authUser && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-base border border-slate-600 cursor-pointer min-h-[48px]"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Masuk sebagai Admin Utama</span>
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const handleDecision = async (
    teacher: TeacherRegistrationItem,
    decision: 'approved' | 'rejected'
  ) => {
    if (!authToken) return;
    setBusyId(teacher.id);
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}/review`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          decision,
          note: noteById[teacher.id] || undefined,
        }),
      });
      const data = (await res.json()) as {
        teachers?: TeacherRegistrationItem[];
        error?: string;
      };
      if (!res.ok) {
        onNotify(data.error || 'Gagal memproses keputusan pendaftaran.', 'error');
        return;
      }
      if (Array.isArray(data.teachers)) {
        setTeachers(data.teachers);
      } else {
        await loadTeachers();
      }
      onNotify(
        decision === 'approved'
          ? `Akun Guru "${teacher.displayName}" telah disetujui.`
          : `Pendaftaran/akses Guru "${teacher.displayName}" ditolak/dinonaktifkan.`,
        decision === 'approved' ? 'success' : 'info'
      );
    } catch {
      onNotify('Gagal terhubung ke server.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = teachers.filter((t) => t.approvalStatus === 'pending').length;
  const approvedCount = teachers.filter((t) => t.approvalStatus === 'approved').length;
  const rejectedCount = teachers.filter((t) => t.approvalStatus === 'rejected').length;

  const filtered = teachers.filter((item) => {
    if (filterStatus !== 'all' && item.approvalStatus !== filterStatus) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.displayName.toLowerCase().includes(q) ||
      (item.email || '').toLowerCase().includes(q) ||
      item.username.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm sm:text-base font-semibold text-amber-300 uppercase tracking-wider">
            Dashboard Khusus Admin Utama
          </p>
          <h1 className="font-display text-[28px] sm:text-[38px] font-bold text-white leading-tight flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Manajemen Pendaftaran Guru</span>
          </h1>
          <p className="text-base text-slate-300 max-w-3xl">
            Tinjau, setujui, atau tolak permohonan akun Guru ASTRO GEO X, serta kelola akun
            Guru yang sudah aktif.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('beranda')}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold border border-slate-600 cursor-pointer min-h-[46px] self-start"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-slate-700/80">
          <p className="text-sm text-slate-300">Total Pengajuan Guru</p>
          <p className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
            {teachers.length}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-amber-500/35">
          <p className="text-sm text-amber-300 font-semibold">Pending</p>
          <p className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-emerald-500/35">
          <p className="text-sm text-emerald-300 font-semibold">Disetujui (Approved)</p>
          <p className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
            {approvedCount}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-5 border border-rose-500/35">
          <p className="text-sm text-rose-300 font-semibold">Ditolak (Rejected)</p>
          <p className="font-display text-3xl font-bold text-white mt-1 tabular-nums">
            {rejectedCount}
          </p>
        </div>
      </div>

      {/* Supabase Migration Panel (Admin Utama Only) */}
      <section
        aria-labelledby="supabase-migration-heading"
        className="glass-card rounded-3xl p-5 sm:p-6 border border-indigo-500/35 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="supabase-migration-heading"
              className="font-display text-xl font-bold text-white flex items-center gap-2.5"
            >
              <Database className="w-5 h-5 text-indigo-300" aria-hidden="true" />
              <span>Migrasi Database ke Supabase (Tahap 5)</span>
            </h2>
            <p className="text-sm text-slate-300">
              Pindahkan akun Admin Utama (<code className="text-cyan-300">astrogeodik</code> /{' '}
              <code className="text-cyan-300">ayudiagitapram@gmail.com</code>), 4 tautan media,
              gambar, materi, video, simulasi, dan soal evaluasi secara idempoten tanpa
              menghapus cadangan SQLite.
            </p>
          </div>

          <button
            type="button"
            disabled={migrationBusy || !supabaseStatus?.connected || !supabaseStatus?.bucketReady}
            onClick={async () => {
              if (!authToken) return;
              setMigrationBusy(true);
              try {
                const res = await fetch('/api/admin/migrate-supabase', {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${authToken}` },
                });
                const data = (await res.json()) as {
                  report?: typeof migrationReport;
                  error?: string;
                };
                if (data.report) {
                  setMigrationReport(data.report);
                }
                if (!res.ok || !data.report?.ok) {
                  onNotify(data.error || 'Migrasi Supabase dihentikan.', 'error');
                } else {
                  onNotify(
                    'Migrasi ke Supabase berhasil dan seluruh data telah terverifikasi!',
                    'success'
                  );
                  await loadSupabaseStatus();
                }
              } catch {
                onNotify('Gagal terhubung ke server untuk migrasi.', 'error');
              } finally {
                setMigrationBusy(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-sm sm:text-base cursor-pointer min-h-[46px] shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 ${migrationBusy ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {migrationBusy ? 'Memigrasikan Data...' : 'Jalankan Migrasi ke Supabase'}
            </span>
          </button>
        </div>

        {supabaseStatus && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-[#040714]/80 border border-slate-800">
              <span className="text-slate-400 block">Koneksi &amp; 13 Tabel</span>
              <span className="font-semibold text-white">
                {supabaseStatus.connected
                  ? 'Terhubung & Siap'
                  : `Belum Lengkap (${supabaseStatus.missingTablesCount} tabel)`}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#040714]/80 border border-slate-800">
              <span className="text-slate-400 block">Storage (astrogeo-media)</span>
              <span className="font-semibold text-white">
                {supabaseStatus.bucketReady ? 'Bucket Siap' : 'Bucket Belum Ada'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#040714]/80 border border-slate-800">
              <span className="text-slate-400 block">Admin Utama di Supabase</span>
              <span className="font-semibold text-white">
                {supabaseStatus.adminProfileExists
                  ? `Aktif (${supabaseStatus.adminProfileRole})`
                  : 'Belum Dimigrasikan'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#040714]/80 border border-slate-800">
              <span className="text-slate-400 block">Cadangan SQLite Lama</span>
              <span className="font-semibold text-white">
                {supabaseStatus.sqliteIntact
                  ? `Utuh (${supabaseStatus.sqliteUsersCount} akun, ${supabaseStatus.sqliteMediaLinksCount} link)`
                  : 'Tidak Terdeteksi'}
              </span>
            </div>
          </div>
        )}

        {supabaseStatus?.preflightError && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-100 text-sm">
            {supabaseStatus.preflightError}
          </div>
        )}

        {migrationReport && (
          <div
            className={`p-4 rounded-2xl border space-y-3 text-sm ${
              migrationReport.ok
                ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-100'
                : 'bg-rose-500/10 border-rose-400/40 text-rose-100'
            }`}
          >
            <p className="font-bold">
              {migrationReport.ok
                ? 'Migrasi Selesai & Terverifikasi'
                : `Migrasi Dihentikan: ${migrationReport.haltedReason || 'Terjadi kendala'}`}
            </p>
            {migrationReport.adminUtamaStatus && (
              <p className="text-xs sm:text-sm text-slate-200">
                Status Admin Utama:{' '}
                <strong>{migrationReport.adminUtamaStatus.username}</strong> (
                {migrationReport.adminUtamaStatus.email}) · Role:{' '}
                <strong>{migrationReport.adminUtamaStatus.role}</strong> ·{' '}
                {migrationReport.adminUtamaStatus.authNotice}
              </p>
            )}
            {migrationReport.beforeCounts && migrationReport.afterCounts && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-700 text-slate-300">
                      <th className="py-1.5 pr-4">Tabel / Aset</th>
                      <th className="py-1.5 pr-4">Sebelum</th>
                      <th className="py-1.5">Sesudah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(migrationReport.afterCounts).map((key) => (
                      <tr key={key} className="border-b border-slate-800/70">
                        <td className="py-1 pr-4 font-mono text-cyan-200">{key}</td>
                        <td className="py-1 pr-4 tabular-nums">
                          {migrationReport.beforeCounts?.[key] ?? 0}
                        </td>
                        <td className="py-1 tabular-nums font-bold">
                          {migrationReport.afterCounts?.[key] ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Filters & Search */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 border border-cyan-500/25 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter Status Guru">
            {(
              [
                { id: 'all', label: `Semua (${teachers.length})` },
                { id: 'pending', label: `Pending (${pendingCount})` },
                { id: 'approved', label: `Disetujui (${approvedCount})` },
                { id: 'rejected', label: `Ditolak (${rejectedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filterStatus === tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                  filterStatus === tab.id
                    ? 'bg-cyan-500 text-[#040714] border-cyan-400'
                    : 'bg-[#040714] text-slate-200 border-slate-700 hover:border-cyan-400/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, email, username..."
              aria-label="Cari pendaftaran guru"
              className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl pl-10 pr-4 py-2.5 text-sm sm:text-base text-white outline-none"
            />
          </div>
        </div>

        {/* Registration List */}
        {loading ? (
          <p className="text-base text-cyan-300 py-6 text-center">
            Memuat daftar pendaftaran Guru...
          </p>
        ) : filtered.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#040714]/80 border border-slate-800 text-center space-y-2">
            <p className="text-base font-semibold text-white">
              Belum ada data pendaftaran Guru pada kategori ini.
            </p>
            <p className="text-sm text-slate-400">
              Pendaftaran baru dari formulir Daftar Guru akan otomatis muncul di sini dengan
              status Pending.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  data-testid={`teacher-row-${item.username}`}
                  className="p-5 rounded-2xl bg-[#040714]/85 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-lg font-bold text-white">
                        {item.displayName}
                      </h2>
                      {item.approvalStatus === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-xs font-bold text-amber-200">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pending</span>
                        </span>
                      )}
                      {item.approvalStatus === 'approved' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Disetujui (Guru Aktif)</span>
                        </span>
                      )}
                      {item.approvalStatus === 'rejected' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-bold text-rose-200">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ditolak</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300">
                      <span>
                        <strong className="text-slate-400">Email:</strong>{' '}
                        {item.email || '—'}
                      </span>
                      <span>
                        <strong className="text-slate-400">Username:</strong> @{item.username}
                      </span>
                      <span>
                        <strong className="text-slate-400">Tanggal Daftar:</strong>{' '}
                        {formatRegistrationDate(item.createdAt)}
                      </span>
                    </div>

                    {item.reviewNote && (
                      <p className="text-xs sm:text-sm text-slate-400">
                        Catatan Admin: {item.reviewNote}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    <input
                      type="text"
                      value={noteById[item.id] ?? ''}
                      onChange={(e) =>
                        setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Catatan opsional..."
                      aria-label={`Catatan untuk ${item.displayName}`}
                      className="bg-[#090E24] border border-slate-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-sm text-white outline-none sm:w-44"
                    />

                    {item.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(item, 'approved')}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold cursor-pointer min-h-[42px]"
                      >
                        <UserCheck className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {item.approvalStatus === 'rejected' ? 'Setujui Ulang' : 'Setujui'}
                        </span>
                      </button>
                    )}

                    {item.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(item, 'rejected')}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-bold cursor-pointer min-h-[42px]"
                      >
                        <UserX className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {item.approvalStatus === 'approved' ? 'Nonaktifkan Guru' : 'Tolak'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
