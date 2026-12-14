import {
  Globe2,
  LogIn,
  LogOut,
  Menu,
  Rocket,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NAV_ITEMS } from '../data/solarContent';
import {
  calculateProgressPercent,
  canAccessMediaSettings,
  canAccessTeacherManagement,
  PageId,
} from '../utils/astroLogic';
import type { AuthUser } from './AuthModal';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  completedStages: PageId[];
  authUser: AuthUser | null;
  onOpenSettings: () => void;
  onOpenTeacherManagement: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
}

export function Navbar({
  currentPage,
  onNavigate,
  completedStages,
  authUser,
  onOpenSettings,
  onOpenTeacherManagement,
  onOpenLogin,
  onLogout,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const totalTrackable = 5;
  const progressPct = calculateProgressPercent(
    completedStages.length,
    totalTrackable
  );
  const isGuru = canAccessMediaSettings(authUser?.role, authUser?.approvalStatus);
  const isAdminUtama = canAccessTeacherManagement(authUser?.role);
  const roleLabel =
    authUser?.role === 'admin_utama'
      ? 'Admin Utama'
      : authUser?.role === 'guru'
      ? 'Guru'
      : 'Siswa';

  const handleNavClick = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 glass-card border-b border-cyan-500/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16 lg:h-[72px]">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => handleNavClick('beranda')}
            className="flex items-center gap-3 text-left cursor-pointer group shrink-0 min-h-[44px]"
            aria-label="Kembali ke Beranda ASTRO GEO X"
          >
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
              <Globe2 className="w-5 h-5 text-white" aria-hidden="true" />
            </span>
            <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-white whitespace-nowrap">
              ASTRO <span className="text-cyan-400">GEO</span> X
            </span>
          </button>

          {/* Desktop 6-Page Navigation */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden lg:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-2.5 xl:px-3 py-2 rounded-xl text-sm xl:text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/40'
                      : 'text-slate-200 hover:text-cyan-300 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Right Action Zone */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="hidden 2xl:flex items-center gap-2 bg-[#040714]/80 border border-slate-700/80 px-3 py-2 rounded-xl text-sm tabular-nums"
              title="Progres tahapan belajar"
            >
              <Rocket className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span className="text-slate-300 font-medium">Progres:</span>
              <span className="font-bold text-cyan-300">
                {completedStages.length}/{totalTrackable}
              </span>
            </div>

            {isAdminUtama && (
              <button
                type="button"
                onClick={onOpenTeacherManagement}
                aria-current={currentPage === 'manajemen-guru' ? 'page' : undefined}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                  currentPage === 'manajemen-guru'
                    ? 'bg-amber-400 text-[#040714] shadow-amber-500/20'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/45'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Manajemen Guru</span>
              </button>
            )}

            {isGuru && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-current={currentPage === 'pengaturan-link' ? 'page' : undefined}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                  currentPage === 'pengaturan-link'
                    ? 'bg-cyan-500 text-[#040714] shadow-cyan-500/20'
                    : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-indigo-500/20'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Atur Link Media</span>
              </button>
            )}

            {authUser ? (
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <span
                  data-testid="auth-role-badge"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#040714]/90 border border-slate-700 text-xs font-semibold text-slate-200 max-w-[190px]"
                  title={`${authUser.displayName} (${roleLabel})`}
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {authUser.displayName} ({roleLabel})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Keluar akun"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold border border-slate-600 cursor-pointer min-h-[42px] whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#090E24] hover:bg-slate-800 text-cyan-200 text-sm font-semibold border border-cyan-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Masuk</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#090E24] border border-slate-700 text-slate-100 hover:border-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Hamburger Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-slate-800 bg-[#090E24]/98 backdrop-blur-xl px-4 py-4 space-y-2 shadow-2xl"
        >
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#040714] border border-slate-800 text-sm mb-3">
            <span className="flex items-center gap-2 text-slate-300 font-medium">
              <Rocket className="w-4 h-4 text-amber-400" aria-hidden="true" />
              Progres Belajar
            </span>
            <span className="font-bold text-cyan-300 tabular-nums">
              {completedStages.length}/{totalTrackable} Tahap ({progressPct}%)
            </span>
          </div>

          <nav aria-label="Menu Mobile" className="grid grid-cols-1 gap-2">
            {NAV_ITEMS.map((item) => {
              const isActive = currentPage === item.id;
              const isDone = completedStages.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-base font-semibold transition-colors text-left cursor-pointer min-h-[48px] ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                      : 'bg-[#111936]/70 text-slate-100 border border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="text-sm font-medium text-slate-400">
                    {isDone ? 'Selesai' : item.id === 'beranda' ? 'Utama' : `Tahap ${item.stepNumber}`}
                  </span>
                </button>
              );
            })}
          </nav>

          {isAdminUtama && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTeacherManagement();
              }}
              className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-base font-semibold cursor-pointer min-h-[48px]"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Manajemen Pendaftaran Guru</span>
            </button>
          )}

          {isGuru && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSettings();
              }}
              className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-base font-semibold cursor-pointer min-h-[48px]"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Atur Link Media Pembelajaran</span>
            </button>
          )}

          {authUser ? (
            <div className="pt-2 flex items-center justify-between gap-2">
              <span className="text-sm text-slate-200 font-medium truncate">
                {authUser.displayName} ({roleLabel})
              </span>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 text-slate-100 text-sm font-semibold border border-slate-600 cursor-pointer min-h-[44px]"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLogin();
              }}
              className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#040714] border border-cyan-500/40 text-cyan-200 text-base font-semibold cursor-pointer min-h-[48px]"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Masuk Akun (Guru / Siswa)</span>
            </button>
          )}
        </div>
      )}

      {/* Top Progress Strip */}
      <div className="w-full h-1 bg-[#040714]" aria-hidden="true">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-purple-500 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </header>
  );
}
