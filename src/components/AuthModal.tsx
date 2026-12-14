import {
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ApprovalStatus, UserRole } from '../utils/astroLogic';

export interface AuthUser {
  id: number;
  username: string;
  displayName: string;
  email?: string | null;
  role: UserRole;
  approvalStatus?: ApprovalStatus;
}

export interface AuthSetupStatus {
  hasAdminUtama: boolean;
  hasGuruAccount: boolean;
  envPasscodeConfigured: boolean;
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register-siswa' | 'register-guru' | 'claim-admin';
  setupStatus: AuthSetupStatus;
  onClose: () => void;
  onAuthSuccess: (token: string, user: AuthUser, message: string) => void;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  setupStatus,
  onClose,
  onAuthSuccess,
  onNotify,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register-siswa' | 'register-guru' | 'claim-admin'>(
    initialMode
  );
  const [loginRole, setLoginRole] = useState<'siswa' | 'guru'>('siswa');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'pending' | 'rejected' | 'submitted';
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const needsInitialAdminClaim =
    !setupStatus.hasAdminUtama && !setupStatus.envPasscodeConfigured;

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg('');
      setStatusNotice(null);
      setPassword('');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const resetMessages = () => {
    setErrorMsg('');
    setStatusNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);

    try {
      if (mode === 'claim-admin') {
        const res = await fetch('/api/auth/claim-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, email: email || undefined, displayName, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: AuthUser;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setErrorMsg(data.error || 'Gagal mengaktifkan akun Admin Utama.');
          return;
        }
        onAuthSuccess(
          data.token,
          data.user,
          'Akun Admin Utama berhasil ditetapkan dan masuk!'
        );
        onClose();
        return;
      }

      if (mode === 'register-guru') {
        const res = await fetch('/api/auth/register-guru', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: displayName,
            email,
            username,
            password,
          }),
        });
        const data = (await res.json()) as {
          registration?: {
            displayName: string;
            email: string;
            approvalStatus: ApprovalStatus;
          };
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.registration) {
          setErrorMsg(data.error || 'Gagal mengirim pendaftaran akun Guru.');
          return;
        }
        const msg =
          data.message ||
          'Pendaftaran akun Guru berhasil dikirim! Status Anda saat ini Menunggu Persetujuan (Pending) dari Admin Utama.';
        setStatusNotice({ kind: 'submitted', text: msg });
        setPassword('');
        onNotify?.(msg, 'info');
        return;
      }

      if (mode === 'register-siswa') {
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
              ? 'admin-utama'
              : username,
          password,
          loginAs: loginRole,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        justApproved?: boolean;
        approvalStatus?: ApprovalStatus;
        reviewNote?: string | null;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        if (data.approvalStatus === 'pending') {
          setStatusNotice({
            kind: 'pending',
            text:
              data.error ||
              'Pendaftaran akun Guru Anda masih Menunggu Persetujuan (Pending) dari Admin Utama.',
          });
          return;
        }
        if (data.approvalStatus === 'rejected') {
          const noteSuffix = data.reviewNote ? ` Catatan Admin: "${data.reviewNote}".` : '';
          setStatusNotice({
            kind: 'rejected',
            text:
              (data.error ||
                'Pendaftaran akun Guru Anda belum disetujui (Ditolak oleh Admin Utama).') +
              noteSuffix,
          });
          return;
        }
        setErrorMsg(data.error || 'Gagal masuk. Periksa kembali data akun Anda.');
        return;
      }

      const welcomeMessage = data.justApproved
        ? `Selamat, ${data.user.displayName}! Akun Guru Anda telah disetujui oleh Admin Utama dan kini aktif.`
        : data.user.role === 'admin_utama'
        ? `Selamat datang, ${data.user.displayName} (Admin Utama).`
        : data.user.role === 'guru'
        ? `Selamat datang, ${data.user.displayName} (Guru).`
        : `Selamat belajar, ${data.user.displayName}!`;

      onAuthSuccess(data.token, data.user, welcomeMessage);
      onClose();
    } catch {
      setErrorMsg('Tidak dapat terhubung ke server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040714]/85 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="glass-card w-full max-w-md rounded-3xl border border-cyan-500/30 shadow-2xl overflow-hidden my-auto">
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
                {mode === 'claim-admin'
                  ? 'Penetapan Admin Utama'
                  : mode === 'register-guru'
                  ? 'Pendaftaran Akun Guru'
                  : mode === 'register-siswa'
                  ? 'Daftar Akun Siswa'
                  : 'Masuk ke ASTRO GEO X'}
              </h2>
              <p className="text-sm text-slate-300">
                {mode === 'register-guru'
                  ? 'Memerlukan verifikasi & persetujuan Admin Utama'
                  : 'Akses pembelajaran sesuai peran akun'}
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
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                resetMessages();
              }}
              className={`px-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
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
                setMode('register-siswa');
                resetMessages();
              }}
              className={`px-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                mode === 'register-siswa'
                  ? 'bg-indigo-500 text-white border-indigo-400'
                  : 'bg-[#040714] text-slate-200 border-slate-700 hover:border-indigo-400/60'
              }`}
            >
              Daftar Siswa
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register-guru');
                resetMessages();
              }}
              className={`px-2.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                mode === 'register-guru'
                  ? 'bg-purple-600 text-white border-purple-400'
                  : 'bg-[#040714] text-purple-200 border-purple-500/40 hover:border-purple-400'
              }`}
            >
              Daftar Guru
            </button>
            {needsInitialAdminClaim && (
              <button
                type="button"
                onClick={() => {
                  setMode('claim-admin');
                  resetMessages();
                }}
                className={`col-span-3 px-3 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                  mode === 'claim-admin'
                    ? 'bg-amber-500 text-[#040714] border-amber-400'
                    : 'bg-[#040714] text-amber-300 border-amber-500/40 hover:border-amber-400'
                }`}
              >
                Aktivasi Pertama Admin Utama
              </button>
            )}
          </div>

          {mode === 'login' && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setLoginRole('siswa');
                  resetMessages();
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
                  resetMessages();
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

          {mode === 'login' && loginRole === 'guru' && needsInitialAdminClaim && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-sm text-amber-100 space-y-2">
              <p>
                Belum ada akun <strong>Admin Utama</strong> yang aktif. Gunakan tab{' '}
                <strong>Aktivasi Pertama Admin Utama</strong> untuk menetapkan pengelola tertinggi pertama.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode('claim-admin');
                  resetMessages();
                }}
                className="text-amber-300 font-bold underline cursor-pointer"
              >
                Buka Aktivasi Admin Utama
              </button>
            </div>
          )}

          {mode === 'register-guru' && (
            <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-400/35 text-xs sm:text-sm text-purple-100 leading-relaxed">
              Pendaftaran akun Guru tidak langsung aktif. Setelah formulir dikirim, status
              akun akan menjadi <strong>Menunggu Persetujuan (Pending)</strong> hingga disetujui oleh Admin Utama.
            </div>
          )}

          {statusNotice && (
            <div
              role="status"
              data-testid={`auth-status-${statusNotice.kind}`}
              className={`p-4 rounded-2xl border text-sm leading-relaxed flex items-start gap-3 ${
                statusNotice.kind === 'submitted'
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100'
                  : statusNotice.kind === 'pending'
                  ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                  : 'bg-rose-500/15 border-rose-400/50 text-rose-100'
              }`}
            >
              {statusNotice.kind === 'submitted' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : statusNotice.kind === 'pending' ? (
                <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{statusNotice.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(mode === 'register-siswa' || mode === 'register-guru' || mode === 'claim-admin') && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-sm font-semibold text-slate-200 mb-1.5"
                >
                  {mode === 'claim-admin'
                    ? 'Nama Lengkap Admin Utama'
                    : mode === 'register-guru'
                    ? 'Nama Lengkap Calon Guru'
                    : 'Nama Lengkap Siswa'}
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={
                    mode === 'claim-admin'
                      ? 'Contoh: Ibu Ayudia Gita (Admin Utama)'
                      : mode === 'register-guru'
                      ? 'Contoh: Bapak Raka Pratama, S.Pd.'
                      : 'Contoh: Budi Santoso'
                  }
                  className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
                />
              </div>
            )}

            {(mode === 'register-guru' || mode === 'claim-admin') && (
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-semibold text-slate-200 mb-1.5"
                >
                  {mode === 'claim-admin' ? 'Email Admin Utama (Opsional)' : 'Email Guru'}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required={mode === 'register-guru'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Contoh: guru.geografi@sekolah.sch.id"
                  className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
                />
              </div>
            )}

            {!(
              mode === 'login' &&
              loginRole === 'guru' &&
              setupStatus.envPasscodeConfigured &&
              !setupStatus.hasAdminUtama
            ) && (
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-sm font-semibold text-slate-200 mb-1.5"
                >
                  {mode === 'login' ? 'Username atau Email' : 'Username'}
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
                    mode === 'claim-admin'
                      ? 'Contoh: admin_utama'
                      : mode === 'register-guru' || loginRole === 'guru'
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
                  ? 'Kata Sandi / Kode Akses Admin'
                  : 'Kata Sandi'}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'claim-admin' || mode === 'register-guru'
                    ? 'Minimal 8 karakter'
                    : mode === 'register-siswa'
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
              {mode === 'register-siswa' || mode === 'register-guru' ? (
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              ) : (
                <KeyRound className="w-5 h-5" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? 'Memproses...'
                  : mode === 'claim-admin'
                  ? 'Tetapkan Admin Utama'
                  : mode === 'register-guru'
                  ? 'Kirim Pendaftaran Akun Guru'
                  : mode === 'register-siswa'
                  ? 'Daftar & Masuk sebagai Siswa'
                  : loginRole === 'guru'
                  ? 'Masuk sebagai Guru / Admin'
                  : 'Masuk sebagai Siswa'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
