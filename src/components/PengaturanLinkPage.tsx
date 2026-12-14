import {
  ArrowLeft,
  ExternalLink,
  Lock,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  canAccessMediaSettings,
  DEFAULT_GENIALLY_URL,
  DEFAULT_MENTI_URL,
  DEFAULT_SCRATCH_URL,
  DEFAULT_VIDEO_URL,
  PageId,
} from '../utils/astroLogic';
import type { AuthUser } from './AuthModal';
import type { MediaLinksState } from './SettingsModal';

export interface ManagedMediaRecord {
  id: string;
  label: string;
  url: string;
  category: 'apersepsi' | 'video' | 'simulasi' | 'evaluasi' | 'tambahan';
  isCore: boolean;
  updatedAt: string;
}

interface PengaturanLinkPageProps {
  authUser: AuthUser | null;
  authToken: string | null;
  links: MediaLinksState;
  onNavigate: (page: PageId) => void;
  onOpenLogin: () => void;
  onSaveCoreLinks: (nextLinks: MediaLinksState) => Promise<boolean>;
  onResetDefaults: () => Promise<boolean>;
  onReloadPublicLinks: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function PengaturanLinkPage({
  authUser,
  authToken,
  links,
  onNavigate,
  onOpenLogin,
  onSaveCoreLinks,
  onResetDefaults,
  onReloadPublicLinks,
  onNotify,
}: PengaturanLinkPageProps) {
  const isGuru = canAccessMediaSettings(authUser?.role, authUser?.approvalStatus);

  const [mentiInput, setMentiInput] = useState(links.mentiUrl);
  const [videoInput, setVideoInput] = useState(links.videoUrl);
  const [scratchInput, setScratchInput] = useState(links.scratchUrl);
  const [geniallyInput, setGeniallyInput] = useState(links.geniallyUrl);

  const [records, setRecords] = useState<ManagedMediaRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<
    'apersepsi' | 'video' | 'simulasi' | 'evaluasi' | 'tambahan'
  >('tambahan');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMentiInput(links.mentiUrl);
    setVideoInput(links.videoUrl);
    setScratchInput(links.scratchUrl);
    setGeniallyInput(links.geniallyUrl);
  }, [links]);

  useEffect(() => {
    if (!isGuru || !authToken) {
      setRecords([]);
      return;
    }

    let cancelled = false;
    setLoadingList(true);
    fetch('/api/admin/media-links', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { links?: ManagedMediaRecord[] };
        if (!cancelled && Array.isArray(data.links)) {
          setRecords(data.links);
        }
      })
      .catch(() => {
        // handled quietly; protected actions also surface errors
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isGuru, authToken]);

  // Strict UI + Route Access Guard: Visitors and Siswa NEVER see settings controls
  if (!isGuru) {
    return (
      <section
        aria-labelledby="access-denied-title"
        className="max-w-2xl mx-auto py-8 sm:py-12"
      >
        <div className="glass-card rounded-3xl p-7 sm:p-10 border border-rose-500/40 shadow-2xl text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-300 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1
              id="access-denied-title"
              className="font-display text-2xl sm:text-3xl font-bold text-white"
            >
              Anda tidak memiliki akses ke halaman ini
            </h1>
            <p className="text-base text-slate-300 leading-relaxed">
              Halaman Pengaturan Link Media hanya dapat diakses dan dikelola oleh
              pengguna yang masuk menggunakan akun <strong>Guru/Admin</strong>.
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
                <span>Masuk sebagai Guru/Admin</span>
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const refreshRecords = async () => {
    if (!authToken) return;
    const res = await fetch('/api/admin/media-links', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const data = (await res.json()) as { links?: ManagedMediaRecord[] };
      if (Array.isArray(data.links)) setRecords(data.links);
    }
  };

  const handleSaveCore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const ok = await onSaveCoreLinks({
        mentiUrl: mentiInput.trim() || DEFAULT_MENTI_URL,
        videoUrl: videoInput.trim() || DEFAULT_VIDEO_URL,
        scratchUrl: scratchInput.trim() || DEFAULT_SCRATCH_URL,
        geniallyUrl: geniallyInput.trim() || DEFAULT_GENIALLY_URL,
      });
      if (ok) await refreshRecords();
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/media-links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          label: newLabel.trim(),
          url: newUrl.trim(),
          category: newCategory,
        }),
      });
      const data = (await res.json()) as {
        links?: ManagedMediaRecord[];
        error?: string;
      };
      if (!res.ok) {
        onNotify(data.error || 'Gagal menambah link media.', 'error');
        return;
      }
      if (Array.isArray(data.links)) setRecords(data.links);
      setNewLabel('');
      setNewUrl('');
      await onReloadPublicLinks();
      onNotify('Tautan media baru berhasil ditambahkan!', 'success');
    } catch {
      onNotify('Gagal menghubungi server.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrResetItem = async (item: ManagedMediaRecord) => {
    if (!authToken) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/media-links/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        links?: ManagedMediaRecord[];
        mode?: 'deleted' | 'reset-default';
        error?: string;
      };
      if (!res.ok) {
        onNotify(data.error || 'Gagal menghapus tautan media.', 'error');
        return;
      }
      if (Array.isArray(data.links)) setRecords(data.links);
      await onReloadPublicLinks();
      onNotify(
        data.mode === 'reset-default'
          ? `Tautan "${item.label}" dikembalikan ke default.`
          : `Tautan "${item.label}" berhasil dihapus.`,
        'info'
      );
    } catch {
      onNotify('Gagal menghubungi server.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setSaving(true);
    try {
      const ok = await onResetDefaults();
      if (ok) await refreshRecords();
    } finally {
      setSaving(false);
    }
  };

  const customRecords = records.filter((r) => !r.isCore);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm sm:text-base font-semibold text-amber-300 uppercase tracking-wider">
            Panel Khusus Guru / Admin
          </p>
          <h1 className="font-display text-[28px] sm:text-[38px] font-bold text-white leading-tight flex items-center gap-3">
            <SlidersHorizontal className="w-8 h-8 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>Pengaturan Link Media</span>
          </h1>
          <p className="text-base text-slate-300 max-w-3xl">
            Kelola tautan media pembelajaran utama dan tautan tambahan untuk siswa
            di ASTRO GEO X. Perubahan tersimpan langsung di database server.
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

      {/* Core 4 Media Links Form */}
      <form
        onSubmit={handleSaveCore}
        className="glass-card rounded-3xl p-6 sm:p-8 border border-cyan-500/30 space-y-5"
      >
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
          Tautan Media Pembelajaran Utama
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="page-menti-input"
              className="block text-sm font-bold text-cyan-300 mb-1.5"
            >
              1. Tautan Mentimeter (Apersepsi)
            </label>
            <input
              id="page-menti-input"
              type="url"
              required
              value={mentiInput}
              onChange={(e) => setMentiInput(e.target.value)}
              placeholder={DEFAULT_MENTI_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="page-video-input"
              className="block text-sm font-bold text-rose-300 mb-1.5"
            >
              2. Tautan Video Pembelajaran (YouTube / Google Drive)
            </label>
            <input
              id="page-video-input"
              type="url"
              required
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
              placeholder={DEFAULT_VIDEO_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-rose-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="page-scratch-input"
              className="block text-sm font-bold text-amber-300 mb-1.5"
            >
              3. Tautan Proyek Scratch (Simulasi)
            </label>
            <input
              id="page-scratch-input"
              type="url"
              required
              value={scratchInput}
              onChange={(e) => setScratchInput(e.target.value)}
              placeholder={DEFAULT_SCRATCH_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="page-genially-input"
              className="block text-sm font-bold text-purple-300 mb-1.5"
            >
              4. Tautan Kuis Genially (Evaluasi)
            </label>
            <input
              id="page-genially-input"
              type="url"
              required
              value={geniallyInput}
              onChange={(e) => setGeniallyInput(e.target.value)}
              placeholder={DEFAULT_GENIALLY_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-purple-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={handleResetAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-300 hover:bg-rose-500/10 border border-rose-500/30 cursor-pointer min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset Semua ke Default</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-base shadow-lg cursor-pointer min-h-[46px]"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Simpan &amp; Terapkan Perubahan</span>
          </button>
        </div>
      </form>

      {/* Add Extra Media Link + Custom Links List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddCustom}
          className="lg:col-span-5 glass-card rounded-3xl p-6 border border-indigo-500/30 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-300" aria-hidden="true" />
            <span>Tambah Link Media Baru</span>
          </h2>

          <div>
            <label
              htmlFor="new-link-label"
              className="block text-sm font-semibold text-slate-200 mb-1.5"
            >
              Judul Media / Sumber Belajar
            </label>
            <input
              id="new-link-label"
              type="text"
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Contoh: Modul PDF Tata Surya"
              className="w-full bg-[#040714] border border-slate-700 focus:border-indigo-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-link-url"
              className="block text-sm font-semibold text-slate-200 mb-1.5"
            >
              URL Media (https://)
            </label>
            <input
              id="new-link-url"
              type="url"
              required
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://..."
              className="w-full bg-[#040714] border border-slate-700 focus:border-indigo-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-link-category"
              className="block text-sm font-semibold text-slate-200 mb-1.5"
            >
              Kategori Pembelajaran
            </label>
            <select
              id="new-link-category"
              value={newCategory}
              onChange={(e) =>
                setNewCategory(
                  e.target.value as
                    | 'apersepsi'
                    | 'video'
                    | 'simulasi'
                    | 'evaluasi'
                    | 'tambahan'
                )
              }
              className="w-full bg-[#040714] border border-slate-700 focus:border-indigo-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            >
              <option value="tambahan">Sumber Tambahan</option>
              <option value="apersepsi">Apersepsi</option>
              <option value="video">Video</option>
              <option value="simulasi">Simulasi</option>
              <option value="evaluasi">Evaluasi</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-base cursor-pointer min-h-[46px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Link Media</span>
          </button>
        </form>

        <div className="lg:col-span-7 glass-card rounded-3xl p-6 border border-slate-700/80 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-white">
              Daftar Seluruh Link Media ({records.length})
            </h2>
            {loadingList && (
              <span className="text-sm text-cyan-300">Memuat data...</span>
            )}
          </div>

          <div className="space-y-3">
            {records.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#040714]/85 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white text-base">
                      {item.label}
                    </span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300 uppercase">
                      {item.isCore ? 'Utama' : item.category}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 truncate">{item.url}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Buka</span>
                  </a>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDeleteOrResetItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-sm font-semibold border border-rose-500/30 cursor-pointer"
                  >
                    {item.isCore ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hapus</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}

            {customRecords.length === 0 && !loadingList && (
              <p className="text-sm text-slate-400 pt-1">
                Belum ada tautan tambahan. Gunakan formulir di samping untuk
                menambahkan tautan sumber belajar tambahan bagi siswa.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
