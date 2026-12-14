import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApersepsiPage } from './components/ApersepsiPage';
import { AuthModal, AuthSetupStatus, AuthUser } from './components/AuthModal';
import { BerandaPage } from './components/BerandaPage';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { EvaluasiPage } from './components/EvaluasiPage';
import { Footer } from './components/Footer';
import { ManajemenGuruPage } from './components/ManajemenGuruPage';
import { MateriPage } from './components/MateriPage';
import { Navbar } from './components/Navbar';
import { PengaturanLinkPage } from './components/PengaturanLinkPage';
import { MediaLinksState, SettingsModal } from './components/SettingsModal';
import { SimulasiPage } from './components/SimulasiPage';
import { VideoPage } from './components/VideoPage';
import {
  canAccessMediaSettings,
  canAccessTeacherManagement,
  DEFAULT_GENIALLY_URL,
  DEFAULT_MENTI_URL,
  DEFAULT_SCRATCH_URL,
  DEFAULT_VIDEO_URL,
  isSafeHttpUrl,
  PageId,
  parseHashToPage,
  toggleItemInList,
} from './utils/astroLogic';

interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

interface ExtraLinkItem {
  id: string;
  label: string;
  url: string;
  category: string;
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(() => {
    if (typeof window !== 'undefined') {
      return parseHashToPage(window.location.hash);
    }
    return 'beranda';
  });

  const [completedStages, setCompletedStages] = useState<PageId[]>(() => {
    try {
      const saved = localStorage.getItem('astrogeo_completed_pages');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [mediaLinks, setMediaLinks] = useState<MediaLinksState>({
    mentiUrl: DEFAULT_MENTI_URL,
    videoUrl: DEFAULT_VIDEO_URL,
    scratchUrl: DEFAULT_SCRATCH_URL,
    geniallyUrl: DEFAULT_GENIALLY_URL,
  });
  const [extraLinks, setExtraLinks] = useState<ExtraLinkItem[]>([]);

  // Auth session state strictly kept in React memory (never persisted in localStorage)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [setupStatus, setSetupStatus] = useState<AuthSetupStatus>({
    hasAdminUtama: true,
    hasGuruAccount: true,
    envPasscodeConfigured: false,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('astrogeo_reduced_motion');
      if (saved === 'true' || saved === 'false') {
        return saved === 'true';
      }
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
    } catch {
      // ignore media query or storage error
    }
    return false;
  });

  const handleToggleReducedMotion = () => {
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('astrogeo_reduced_motion', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isGuru = canAccessMediaSettings(authUser?.role, authUser?.approvalStatus);
  const isAdminUtama = canAccessTeacherManagement(authUser?.role);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-1), { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const loadPublicLinks = useCallback(async () => {
    try {
      const res = await fetch('/api/media-links');
      if (!res.ok) return;
      const data = (await res.json()) as {
        mentiUrl?: string;
        videoUrl?: string;
        scratchUrl?: string;
        geniallyUrl?: string;
        extraLinks?: ExtraLinkItem[];
      };
      setMediaLinks({
        mentiUrl:
          data.mentiUrl && isSafeHttpUrl(data.mentiUrl)
            ? data.mentiUrl
            : DEFAULT_MENTI_URL,
        videoUrl:
          data.videoUrl && isSafeHttpUrl(data.videoUrl)
            ? data.videoUrl
            : DEFAULT_VIDEO_URL,
        scratchUrl:
          data.scratchUrl && isSafeHttpUrl(data.scratchUrl)
            ? data.scratchUrl
            : DEFAULT_SCRATCH_URL,
        geniallyUrl:
          data.geniallyUrl && isSafeHttpUrl(data.geniallyUrl)
            ? data.geniallyUrl
            : DEFAULT_GENIALLY_URL,
      });
      if (Array.isArray(data.extraLinks)) {
        setExtraLinks(
          data.extraLinks.filter((item) => isSafeHttpUrl(item.url))
        );
      }
    } catch {
      // retain defaults if server unreachable
    }
  }, []);

  const loadSetupStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/setup-status');
      if (!res.ok) return;
      const data = (await res.json()) as AuthSetupStatus;
      setSetupStatus({
        hasAdminUtama: Boolean(data.hasAdminUtama),
        hasGuruAccount: Boolean(data.hasGuruAccount),
        envPasscodeConfigured: Boolean(data.envPasscodeConfigured),
      });
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    void loadPublicLinks();
    void loadSetupStatus();
  }, [loadPublicLinks, loadSetupStatus]);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPage(parseHashToPage(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    if (window.location.hash !== `#${page}`) {
      window.history.pushState(null, '', `#${page}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSettings = () => {
    if (!isGuru) {
      notify('Anda tidak memiliki akses ke halaman ini', 'error');
      return;
    }
    handleNavigate('pengaturan-link');
  };

  const handleOpenTeacherManagement = () => {
    if (!isAdminUtama) {
      notify('Anda tidak memiliki akses ke halaman ini', 'error');
      return;
    }
    handleNavigate('manajemen-guru');
  };

  const handleAuthSuccess = (token: string, user: AuthUser, message: string) => {
    setAuthToken(token);
    setAuthUser(user);
    void loadSetupStatus();
    notify(message, 'success');
  };

  const handleLogout = async () => {
    const token = authToken;
    setAuthToken(null);
    setAuthUser(null);
    setSettingsOpen(false);
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // ignore network error on logout
      }
    }
    if (currentPage === 'pengaturan-link' || currentPage === 'manajemen-guru') {
      handleNavigate('beranda');
    }
    notify('Anda telah keluar dari akun.', 'info');
  };

  const handleToggleStageComplete = (stage: PageId) => {
    const next = toggleItemInList(completedStages, stage);
    const marked = next.includes(stage);
    setCompletedStages(next);
    try {
      localStorage.setItem('astrogeo_completed_pages', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    notify(
      marked
        ? 'Aktivitas ditandai selesai!'
        : 'Status selesai aktivitas dibatalkan.',
      marked ? 'success' : 'info'
    );
  };

  const applyPlaybackResponse = (playback?: {
    mentiUrl?: string;
    videoUrl?: string;
    scratchUrl?: string;
    geniallyUrl?: string;
    extraLinks?: ExtraLinkItem[];
  }) => {
    if (!playback) return;
    setMediaLinks({
      mentiUrl: playback.mentiUrl || DEFAULT_MENTI_URL,
      videoUrl: playback.videoUrl || DEFAULT_VIDEO_URL,
      scratchUrl: playback.scratchUrl || DEFAULT_SCRATCH_URL,
      geniallyUrl: playback.geniallyUrl || DEFAULT_GENIALLY_URL,
    });
    if (Array.isArray(playback.extraLinks)) {
      setExtraLinks(
        playback.extraLinks.filter((item) => isSafeHttpUrl(item.url))
      );
    }
  };

  const updateLink = async (key: keyof MediaLinksState, value: string) => {
    if (!isGuru || !authToken) {
      notify('Anda tidak memiliki akses ke halaman ini', 'error');
      return;
    }
    try {
      const res = await fetch('/api/admin/media-links', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ [key]: value }),
      });
      const data = (await res.json()) as {
        playback?: {
          mentiUrl?: string;
          videoUrl?: string;
          scratchUrl?: string;
          geniallyUrl?: string;
          extraLinks?: ExtraLinkItem[];
        };
        error?: string;
      };
      if (!res.ok) {
        notify(data.error || 'Gagal menyimpan tautan media.', 'error');
        return;
      }
      applyPlaybackResponse(data.playback);
    } catch {
      notify('Gagal terhubung ke server.', 'error');
    }
  };

  const handleSaveSettings = async (nextLinks: MediaLinksState): Promise<boolean> => {
    if (!isGuru || !authToken) {
      notify('Anda tidak memiliki akses ke halaman ini', 'error');
      return false;
    }
    try {
      const res = await fetch('/api/admin/media-links', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(nextLinks),
      });
      const data = (await res.json()) as {
        playback?: {
          mentiUrl?: string;
          videoUrl?: string;
          scratchUrl?: string;
          geniallyUrl?: string;
          extraLinks?: ExtraLinkItem[];
        };
        error?: string;
      };
      if (!res.ok) {
        notify(data.error || 'Gagal menyimpan tautan media.', 'error');
        return false;
      }
      applyPlaybackResponse(data.playback);
      notify('Semua tautan media pembelajaran berhasil disimpan!', 'success');
      return true;
    } catch {
      notify('Gagal terhubung ke server.', 'error');
      return false;
    }
  };

  const handleResetDefaults = async (): Promise<boolean> => {
    if (!isGuru || !authToken) {
      notify('Anda tidak memiliki akses ke halaman ini', 'error');
      return false;
    }
    try {
      const res = await fetch('/api/admin/media-links/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        playback?: {
          mentiUrl?: string;
          videoUrl?: string;
          scratchUrl?: string;
          geniallyUrl?: string;
          extraLinks?: ExtraLinkItem[];
        };
        error?: string;
      };
      if (!res.ok) {
        notify(data.error || 'Gagal mereset tautan default.', 'error');
        return false;
      }
      applyPlaybackResponse(data.playback);
      notify('Seluruh tautan dikembalikan ke pengaturan default.', 'info');
      return true;
    } catch {
      notify('Gagal terhubung ke server.', 'error');
      return false;
    }
  };

  return (
    <div
      className={`min-h-screen flex flex-col relative ${
        reducedMotion ? 'reduce-motion-active' : ''
      }`}
    >
      <CosmicBackdrop currentPage={currentPage} reducedMotion={reducedMotion} />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Navbar
          currentPage={currentPage}
          onNavigate={handleNavigate}
          completedStages={completedStages}
          authUser={authUser}
          onOpenSettings={handleOpenSettings}
          onOpenTeacherManagement={handleOpenTeacherManagement}
          onOpenLogin={() => setAuthModalOpen(true)}
          onLogout={() => {
            void handleLogout();
          }}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {currentPage === 'beranda' && (
          <BerandaPage
            onNavigate={handleNavigate}
            completedStages={completedStages}
            extraLinks={extraLinks}
          />
        )}

        {currentPage === 'apersepsi' && (
          <ApersepsiPage
            mentiUrl={mediaLinks.mentiUrl}
            canManageLinks={isGuru}
            onUpdateMentiUrl={(url) => {
              void updateLink('mentiUrl', url);
            }}
            onNotify={notify}
            isCompleted={completedStages.includes('apersepsi')}
            onToggleComplete={() => handleToggleStageComplete('apersepsi')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'video' && (
          <VideoPage
            videoUrl={mediaLinks.videoUrl}
            canManageLinks={isGuru}
            onUpdateVideoUrl={(url) => {
              void updateLink('videoUrl', url);
            }}
            onNotify={notify}
            isCompleted={completedStages.includes('video')}
            onToggleComplete={() => handleToggleStageComplete('video')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'materi' && (
          <MateriPage
            isCompleted={completedStages.includes('materi')}
            onToggleComplete={() => handleToggleStageComplete('materi')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'simulasi' && (
          <SimulasiPage
            scratchUrl={mediaLinks.scratchUrl}
            canManageLinks={isGuru}
            onUpdateScratchUrl={(url) => {
              void updateLink('scratchUrl', url);
            }}
            onNotify={notify}
            isCompleted={completedStages.includes('simulasi')}
            onToggleComplete={() => handleToggleStageComplete('simulasi')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'evaluasi' && (
          <EvaluasiPage
            geniallyUrl={mediaLinks.geniallyUrl}
            canManageLinks={isGuru}
            onUpdateGeniallyUrl={(url) => {
              void updateLink('geniallyUrl', url);
            }}
            onNotify={notify}
            isCompleted={completedStages.includes('evaluasi')}
            onToggleComplete={() => handleToggleStageComplete('evaluasi')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'pengaturan-link' && (
          <PengaturanLinkPage
            authUser={authUser}
            authToken={authToken}
            links={mediaLinks}
            onNavigate={handleNavigate}
            onOpenLogin={() => setAuthModalOpen(true)}
            onSaveCoreLinks={handleSaveSettings}
            onResetDefaults={handleResetDefaults}
            onReloadPublicLinks={loadPublicLinks}
            onNotify={notify}
          />
        )}

        {currentPage === 'manajemen-guru' && (
          <ManajemenGuruPage
            authUser={authUser}
            authToken={authToken}
            onNavigate={handleNavigate}
            onOpenLogin={() => setAuthModalOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      <Footer
        authUser={authUser}
        reducedMotion={reducedMotion}
        onToggleReducedMotion={handleToggleReducedMotion}
        onOpenSettings={handleOpenSettings}
        onOpenTeacherManagement={handleOpenTeacherManagement}
        onOpenLogin={() => setAuthModalOpen(true)}
      />
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        isAuthorized={isGuru}
        links={mediaLinks}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
        onResetDefaults={handleResetDefaults}
      />

      <AuthModal
        isOpen={authModalOpen}
        setupStatus={setupStatus}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onNotify={notify}
      />

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed top-20 left-4 sm:left-auto right-4 sm:right-6 z-50 flex flex-col gap-2 pointer-events-none sm:max-w-sm"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-2xl border bg-slate-950 shadow-2xl text-sm sm:text-base font-medium flex items-center gap-2.5 ${
              t.type === 'success'
                ? 'border-emerald-400/60 text-emerald-100'
                : t.type === 'error'
                ? 'border-rose-400/60 text-rose-100'
                : 'border-cyan-400/60 text-cyan-100'
            }`}
          >
            {t.type === 'success' && (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
            )}
            {t.type === 'error' && (
              <XCircle className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />
            )}
            {t.type === 'info' && (
              <Info className="w-5 h-5 text-cyan-400 shrink-0" aria-hidden="true" />
            )}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
