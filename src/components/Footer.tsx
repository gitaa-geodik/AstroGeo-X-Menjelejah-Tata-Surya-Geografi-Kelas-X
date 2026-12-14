import { LogIn, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  canAccessMediaSettings,
  canAccessTeacherManagement,
} from '../utils/astroLogic';
import type { AuthUser } from './AuthModal';

interface FooterProps {
  authUser: AuthUser | null;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  onOpenSettings: () => void;
  onOpenTeacherManagement: () => void;
  onOpenLogin: () => void;
}

export function Footer({
  authUser,
  reducedMotion,
  onToggleReducedMotion,
  onOpenSettings,
  onOpenTeacherManagement,
  onOpenLogin,
}: FooterProps) {
  const isGuru = canAccessMediaSettings(authUser?.role, authUser?.approvalStatus);
  const isAdminUtama = canAccessTeacherManagement(authUser?.role);

  return (
    <footer className="relative z-10 border-t border-slate-800/80 bg-[#040714]/90 backdrop-blur-md py-8 mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-display font-bold text-white text-base">
            ASTRO GEO X · Media Pembelajaran Geografi SMA Kelas X
          </p>
          <p className="text-sm text-slate-300">
            Dibuat oleh: Nakeisha Ranjana Putri Rama (1402625016), Ayudia Gita
            Prameswari (1402625034), Fadiah Rizki Meilani (1402625113), Agiska
            Marsya Putri (1402625139)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-pressed={reducedMotion}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#090E24] hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer min-h-[40px]"
          >
            <Sparkles className="w-4 h-4 text-cyan-300" aria-hidden="true" />
            <span>{reducedMotion ? 'Animasi Tenang (Aktif)' : 'Kurangi Animasi'}</span>
          </button>

          {isAdminUtama && (
            <button
              type="button"
              onClick={onOpenTeacherManagement}
              className="inline-flex items-center gap-2 text-sm sm:text-[15px] text-amber-300 hover:text-amber-200 font-semibold cursor-pointer min-h-[44px]"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Manajemen Pendaftaran Guru</span>
            </button>
          )}

          {isGuru ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-2 text-sm sm:text-[15px] text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer min-h-[44px]"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Kelola Tautan Pembelajaran</span>
            </button>
          ) : !authUser ? (
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-2 text-sm sm:text-[15px] text-slate-300 hover:text-cyan-300 font-semibold cursor-pointer min-h-[44px]"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Masuk / Daftar Akun</span>
            </button>
          ) : (
            <span className="text-sm text-slate-400">
              Masuk sebagai Siswa:{' '}
              <strong className="text-slate-200">{authUser.displayName}</strong>
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
