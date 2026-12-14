import {
  ArrowRight,
  BookOpen,
  Compass,
  ExternalLink,
  Film,
  Home,
  MessageSquare,
  Orbit,
  Target,
  Trophy,
} from 'lucide-react';
import { HERO_IMAGE, NAV_ITEMS } from '../data/solarContent';
import { PageId } from '../utils/astroLogic';

type StudentPageId = Exclude<PageId, 'pengaturan-link' | 'manajemen-guru'>;

interface ExtraMediaLink {
  id: string;
  label: string;
  url: string;
  category: string;
}

interface BerandaPageProps {
  onNavigate: (page: PageId) => void;
  completedStages: PageId[];
  extraLinks?: ExtraMediaLink[];
}

const MENU_ICONS: Record<StudentPageId, typeof Home> = {
  beranda: Home,
  apersepsi: MessageSquare,
  video: Film,
  materi: BookOpen,
  simulasi: Orbit,
  evaluasi: Trophy,
};

const MENU_ACCENTS: Record<StudentPageId, string> = {
  beranda: 'border-sky-500/30 hover:border-sky-400 text-sky-300 bg-sky-500/15',
  apersepsi: 'border-cyan-500/30 hover:border-cyan-400 text-cyan-300 bg-cyan-500/15',
  video: 'border-rose-500/30 hover:border-rose-400 text-rose-300 bg-rose-500/15',
  materi: 'border-amber-500/30 hover:border-amber-400 text-amber-300 bg-amber-500/15',
  simulasi: 'border-emerald-500/30 hover:border-emerald-400 text-emerald-300 bg-emerald-500/15',
  evaluasi: 'border-purple-500/30 hover:border-purple-400 text-purple-300 bg-purple-500/15',
};

export function BerandaPage({
  onNavigate,
  completedStages,
  extraLinks = [],
}: BerandaPageProps) {
  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero Section */}
      <section className="relative pt-4 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <p className="text-sm sm:text-base font-semibold text-cyan-300 tracking-wide">
              Kurikulum Merdeka • Geografi Kelas X (Fase E)
            </p>

            <h1 className="font-display text-[30px] sm:text-[42px] lg:text-[48px] font-bold tracking-tight text-white leading-[1.15] text-balance">
              ASTRO GEO X: Eksplorasi{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300">
                Tata Surya
              </span>{' '}
              &amp; Alam Semesta
            </h1>

            <p className="text-base sm:text-[18px] text-slate-200 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              Media pembelajaran geografi interaktif berbasis eksplorasi digital
              untuk memahami teori pembentukan tata surya, klasifikasi dan
              karakteristik anggota tata surya, serta dinamika rotasi dan
              revolusi Bumi terhadap kehidupan.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('apersepsi')}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] font-bold text-base sm:text-[17px] shadow-lg shadow-cyan-500/25 transition-colors cursor-pointer min-h-[48px]"
              >
                <span>Mulai Belajar</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('materi')}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl glass-card hover:bg-white/10 text-white font-semibold text-base sm:text-[17px] border border-slate-600 hover:border-cyan-400/60 transition-colors cursor-pointer min-h-[48px]"
              >
                <BookOpen className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <span>Langsung ke Materi</span>
              </button>
            </div>
          </div>

          {/* Right: Astronomy Visual */}
          <div className="lg:col-span-6 relative">
            <div className="glass-card rounded-3xl p-3 sm:p-4 border border-cyan-500/30 shadow-2xl shadow-indigo-950/60 space-y-3 relative">
              <div className="overflow-hidden rounded-2xl aspect-video bg-[#090E24]">
                <img
                  src={HERO_IMAGE}
                  alt="Ilustrasi Tata Surya menampilkan Matahari dan delapan planet pada garis orbitnya"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="px-2 pb-1">
                <p className="text-base font-semibold text-white">
                  Sistem Tata Surya &amp; Dinamika Planet
                </p>
                <p className="text-sm text-slate-300 mt-0.5">
                  Matahari sebagai pusat gravitasi dikelilingi 4 planet dalam dan 4 planet luar.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tujuan Pembelajaran & Gambaran Alur Belajar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 glass-card rounded-3xl p-6 sm:p-8 border border-cyan-500/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <span className="w-11 h-11 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0">
                <Target className="w-6 h-6" aria-hidden="true" />
              </span>
              <h2 className="font-display text-2xl sm:text-[26px] font-bold text-white">
                Tujuan Pembelajaran
              </h2>
            </div>
            <ul className="space-y-3.5 text-base sm:text-[17px] text-slate-200 leading-relaxed">
              <li className="flex items-start gap-3">
                <span className="font-bold text-cyan-400 shrink-0">1.</span>
                <span>
                  Menganalisis teori pembentukan Tata Surya (Nebula, Planetesimal, dan Pasang Surut Gas).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-bold text-cyan-400 shrink-0">2.</span>
                <span>
                  Membedakan klasifikasi serta karakteristik fisik Planet Dalam (Terestrial) dan Planet Luar (Jovian).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-bold text-cyan-400 shrink-0">3.</span>
                <span>
                  Menjelaskan dampak rotasi dan revolusi Bumi terhadap kehidupan (siang-malam, zona waktu, dan pergantian musim).
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="lg:col-span-6 glass-card rounded-3xl p-6 sm:p-8 border border-amber-500/20">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
              <Compass className="w-6 h-6" aria-hidden="true" />
            </span>
            <h2 className="font-display text-2xl sm:text-[26px] font-bold text-white">
              Gambaran Alur Pembelajaran
            </h2>
          </div>
          <p className="text-base sm:text-[17px] text-slate-200 leading-relaxed mb-5">
            Pembelajaran disusun menjadi lima aktivitas terarah agar kamu lebih fokus mempelajari setiap bagian tanpa harus menggulir satu halaman panjang:
          </p>
          <ol className="space-y-3 text-base text-slate-200">
            <li className="flex items-center gap-3 p-3 rounded-xl bg-[#040714]/70 border border-slate-800">
              <span className="font-display font-bold text-cyan-300 tabular-nums">01</span>
              <span><strong>Apersepsi:</strong> Jajak pendapat pemantik &amp; Mentimeter kelas.</span>
            </li>
            <li className="flex items-center gap-3 p-3 rounded-xl bg-[#040714]/70 border border-slate-800">
              <span className="font-display font-bold text-rose-300 tabular-nums">02</span>
              <span><strong>Video Pembelajaran:</strong> Simak tayangan video &amp; isi lembar catatan.</span>
            </li>
            <li className="flex items-center gap-3 p-3 rounded-xl bg-[#040714]/70 border border-slate-800">
              <span className="font-display font-bold text-amber-300 tabular-nums">03</span>
              <span><strong>Materi:</strong> Pelajari 5 subbab konsep inti secara bertahap.</span>
            </li>
            <li className="flex items-center gap-3 p-3 rounded-xl bg-[#040714]/70 border border-slate-800">
              <span className="font-display font-bold text-emerald-300 tabular-nums">04</span>
              <span><strong>Simulasi:</strong> Amati orbit 8 planet &amp; eksplorasi proyek Scratch.</span>
            </li>
            <li className="flex items-center gap-3 p-3 rounded-xl bg-[#040714]/70 border border-slate-800">
              <span className="font-display font-bold text-purple-300 tabular-nums">05</span>
              <span><strong>Evaluasi:</strong> Kerjakan kuis bawaan, kuis Genially &amp; refleksi.</span>
            </li>
          </ol>
        </div>
      </section>

      {/* Enam Menu Navigasi Interaktif */}
      <section aria-labelledby="heading-menu-eksplorasi">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h2
              id="heading-menu-eksplorasi"
              className="font-display text-2xl sm:text-[28px] font-bold text-white"
            >
              Pilih Menu Pembelajaran
            </h2>
            <p className="text-base text-slate-300 mt-1">
              Klik salah satu menu di bawah ini untuk membuka halaman aktivitas secara langsung.
            </p>
          </div>
          <p className="text-sm sm:text-base font-semibold text-cyan-300 tabular-nums">
            Progres Selesai: {completedStages.length} dari 5 aktivitas
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {NAV_ITEMS.map((item) => {
            const Icon = MENU_ICONS[item.id];
            const accent = MENU_ACCENTS[item.id];
            const isDone = completedStages.includes(item.id);
            const iconBoxClasses = accent.split(' ').slice(2).join(' ');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="glass-card rounded-3xl p-6 text-left border border-slate-700/80 hover:border-cyan-400/70 transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between gap-5 min-h-[180px] group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center ${iconBoxClasses}`}
                    >
                      <Icon className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-slate-300">
                      {item.id === 'beranda'
                        ? 'Halaman Utama'
                        : isDone
                        ? 'Sudah Selesai'
                        : `Tahap ${item.stepNumber}`}
                    </span>
                  </div>

                  <h3 className="font-display text-xl sm:text-[22px] font-bold text-white group-hover:text-cyan-300 transition-colors">
                    {item.label}
                  </h3>

                  <p className="text-base text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <span className="inline-flex items-center gap-2 text-[15px] sm:text-base font-semibold text-cyan-300">
                  <span>Buka {item.label}</span>
                  <ArrowRight
                    className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                    aria-hidden="true"
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {extraLinks.length > 0 && (
        <section
          aria-labelledby="heading-extra-links"
          className="glass-card rounded-3xl p-6 sm:p-8 border border-indigo-500/30 space-y-4"
        >
          <div>
            <h2
              id="heading-extra-links"
              className="font-display text-xl sm:text-2xl font-bold text-white"
            >
              Sumber Belajar Tambahan dari Guru
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-1">
              Tautan materi pendukung yang disiapkan khusus untuk kelas X.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {extraLinks.map((extra) => (
              <a
                key={extra.id}
                href={extra.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-2xl bg-[#040714]/85 border border-slate-700 hover:border-cyan-400 transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white text-base truncate">
                    {extra.label}
                  </p>
                  <p className="text-xs text-cyan-300 uppercase mt-0.5">
                    {extra.category}
                  </p>
                </div>
                <ExternalLink
                  className="w-4 h-4 text-cyan-300 shrink-0"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
