import { GraduationCap, KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserRole } from '../utils/astroLogic';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
}

export interface AuthSetupStatus {
  hasGuruAccount: boolean;
  envPasscodeConfigured: boolean;
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register' | 'claim-guru';
  setupStatus: AuthSetupStatus;
  onClose: () => void;
  onAuthSuccess: (token: string, user: AuthUser, message: string) => void;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  setupStatus,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'claim-guru'>(initialMode);
  const [loginRole, setLoginRole] = useState<'siswa' | 'guru'>('siswa');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const needsInitialGuruClaim =
    !setupStatus.hasGuruAccount && !setupStatus.envPasscodeConfigured;

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg('');
      setPassword('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (mode === 'claim-guru') {
        const res = await fetch('/api/auth/claim-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, displayName, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setErrorMsg(data.error || 'Gagal mengaktifkan akun Guru/Admin.');
          return;
        }
        onAuthSuccess(
          data.token,
          data.user,
          'Akun Guru/Admin berhasil diaktifkan dan masuk!'
        );
        onClose();
        return;
      }

      if (mode === 'register') {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, displayName, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setErrorMsg(data.error || 'Gagal mendaftar akun Siswa.');
          return;
        }
        onAuthSuccess(data.token, data.user, 'Akun Siswa berhasil dibuat!');
        onClose();
        return;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username:
            loginRole === 'guru' &&
            setupStatus.envPasscodeConfigured &&
            !username.trim()
              ? 'guru-admin'
              : username,
          password,
          loginAs: loginRole,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Gagal masuk. Periksa kembali data akun Anda.');
        return;
      }
      onAuthSuccess(
        data.token,
        data.user,
        data.user.role === 'guru'
          ? `Selamat datang, ${data.user.displayName} (Guru/Admin).`
          : `Selamat belajar, ${data.user.displayName}!`
      );
      onClose();
    } catch {
      setErrorMsg('Tidak dapat terhubung ke server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040714]/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="glass-card w-full max-w-md rounded-3xl border border-cyan-500/30 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-[#090E24] border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="auth-modal-title"
                className="font-display font-bold text-lg sm:text-xl text-white"
              >
                {mode === 'claim-guru'
                  ? 'Aktivasi Akun Guru / Admin'
                  : mode === 'register'
                  ? 'Daftar Akun Siswa'
                  : 'Masuk ke ASTRO GEO X'}
              </h2>
              <p className="text-sm text-slate-300">
                Akses pembelajaran sesuai peran akun
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela masuk"
            className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-cyan-500 text-[#040714] border-cyan-400'
                  : 'bg-[#040714] text-slate-200 border-slate-700 hover:border-cyan-400/60'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-indigo-500 text-white border-indigo-400'
                  : 'bg-[#040714] text-slate-200 border-slate-700 hover:border-indigo-400/60'
              }`}
            >
              Daftar Siswa
            </button>
            {needsInitialGuruClaim && (
              <button
                type="button"
                onClick={() => {
                  setMode('claim-guru');
                  setErrorMsg('');
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                  mode === 'claim-guru'
                    ? 'bg-amber-500 text-[#040714] border-amber-400'
                    : 'bg-[#040714] text-amber-300 border-amber-500/40 hover:border-amber-400'
                }`}
              >
                Aktivasi Pertama Guru/Admin
              </button>
            )}
          </div>

          {mode === 'login' && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setLoginRole('siswa');
                  setErrorMsg('');
                }}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer ${
                  loginRole === 'siswa'
                    ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200'
                    : 'bg-[#040714] border-slate-800 text-slate-300'
                }`}
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Siswa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginRole('guru');
                  setErrorMsg('');
                }}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border cursor-pointer ${
                  loginRole === 'guru'
                    ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                    : 'bg-[#040714] border-slate-800 text-slate-300'
                }`}
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Guru / Admin</span>
              </button>
            </div>
          )}

          {mode === 'login' && loginRole === 'guru' && needsInitialGuruClaim && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-sm text-amber-100 space-y-2">
              <p>
                Belum ada akun Guru/Admin yang aktif. Gunakan tab{' '}
                <strong>Aktivasi Pertama Guru/Admin</strong> untuk membuat akun
                pengelola pertama.
              </p>
              <button
                type="button"
                onClick={() => setMode('claim-guru')}
                className="text-amber-300 font-bold underline cursor-pointer"
              >
                Buka Aktivasi Guru/Admin sekarang
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'register' || mode === 'claim-guru') && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-sm font-semibold text-slate-200 mb-1.5"
                >
                  {mode === 'claim-guru' ? 'Nama Guru / Admin' : 'Nama Lengkap Siswa'}
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={
                    mode === 'claim-guru'
                      ? 'Contoh: Ibu Gita Prameswari'
                      : 'Contoh: Budi Santoso'
                  }
                  className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
                />
              </div>
            )}

            {!(
              mode === 'login' &&
              loginRole === 'guru' &&
              setupStatus.envPasscodeConfigured &&
              !setupStatus.hasGuruAccount
            ) && (
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-sm font-semibold text-slate-200 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required={
                    !(
                      mode === 'login' &&
                      loginRole === 'guru' &&
                      setupStatus.envPasscodeConfigured
                    )
                  }
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    mode === 'claim-guru' || loginRole === 'guru'
                      ? 'Contoh: guru_geografi'
                      : 'Contoh: siswa_x1'
                  }
                  className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-semibold text-slate-200 mb-1.5"
              >
                {mode === 'login' &&
                loginRole === 'guru' &&
                setupStatus.envPasscodeConfigured
                  ? 'Kata Sandi / Kode Akses Guru'
                  : 'Kata Sandi'}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'claim-guru'
                    ? 'Minimal 8 karakter'
                    : mode === 'register'
                    ? 'Minimal 6 karakter'
                    : 'Masukkan kata sandi'
                }
                className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/50 text-sm text-rose-200 font-medium"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-60 text-white font-bold text-base shadow-lg cursor-pointer min-h-[48px]"
            >
              {mode === 'register' ? (
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              ) : (
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? 'Memproses...'
                  : mode === 'claim-guru'
                  ? 'Aktifkan Akun Guru/Admin'
                  : mode === 'register'
                  ? 'Daftar & Masuk sebagai Siswa'
                  : loginRole === 'guru'
                  ? 'Masuk sebagai Guru/Admin'
                  : 'Masuk sebagai Siswa'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
