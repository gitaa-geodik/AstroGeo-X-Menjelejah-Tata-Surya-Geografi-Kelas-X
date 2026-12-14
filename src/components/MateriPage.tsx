import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Info,
  ListOrdered,
} from 'lucide-react';
import { useState } from 'react';
import { MATERI_SUBCHAPTERS } from '../data/solarContent';
import {
  addUniqueItem,
  calculateProgressPercent,
  PageId,
} from '../utils/astroLogic';
import { PageNavFooter } from './PageNavFooter';

interface MateriPageProps {
  isCompleted: boolean;
  onToggleComplete: () => void;
  onNavigate: (page: PageId) => void;
}

export function MateriPage({
  isCompleted,
  onToggleComplete,
  onNavigate,
}: MateriPageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [readSubchapters, setReadSubchapters] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('astrogeo_materi_read');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [MATERI_SUBCHAPTERS[0].id];
  });

  const current = MATERI_SUBCHAPTERS[activeIndex];
  const readPercent = calculateProgressPercent(
    readSubchapters.length,
    MATERI_SUBCHAPTERS.length
  );

  const selectSubchapter = (idx: number) => {
    const target = MATERI_SUBCHAPTERS[idx];
    if (!target) return;
    setActiveIndex(idx);
    const updated = addUniqueItem(readSubchapters, target.id);
    setReadSubchapters(updated);
    try {
      localStorage.setItem('astrogeo_materi_read', JSON.stringify(updated));
    } catch {
      // ignore storage errors
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-8">
      {/* Header & Reading Progress Indicator */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2">
          <p className="text-sm sm:text-base font-semibold text-amber-300 uppercase tracking-wider">
            Tahap 03 • Materi Geografi Kelas X
          </p>
          <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[44px] font-bold text-white leading-tight">
            Dinamika &amp; Anggota Tata Surya
          </h1>
          <p className="text-base sm:text-[18px] text-slate-200 max-w-3xl leading-relaxed">
            Pilih subbab materi melalui daftar isi di bawah ini atau pelajari
            secara berurutan menggunakan tombol navigasi subbab.
          </p>
        </div>

        {/* Reading Progress Card */}
        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-amber-500/30 min-w-[260px] shrink-0">
          <div className="flex items-center justify-between gap-3 text-sm sm:text-base font-semibold mb-2">
            <span className="flex items-center gap-2 text-amber-300">
              <BookMarked className="w-4 h-4" aria-hidden="true" />
              <span>Progres Membaca</span>
            </span>
            <span className="text-white tabular-nums">
              {readSubchapters.length}/{MATERI_SUBCHAPTERS.length} Subbab ({readPercent}%)
            </span>
          </div>
          <div className="w-full h-2.5 bg-[#040714] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-300"
              style={{ width: `${readPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Daftar Isi / Menu Navigasi Subbab */}
      <nav
        aria-label="Daftar Isi Materi"
        className="glass-card rounded-3xl p-4 sm:p-6 border border-slate-700/80"
      >
        <div className="flex items-center gap-2.5 text-base sm:text-lg font-display font-bold text-white mb-4">
          <ListOrdered className="w-5 h-5 text-amber-400" aria-hidden="true" />
          <h2>Daftar Isi Materi (5 Subbab)</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {MATERI_SUBCHAPTERS.map((sub, idx) => {
            const isActive = idx === activeIndex;
            const isRead = readSubchapters.includes(sub.id);
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => selectSubchapter(idx)}
                aria-current={isActive ? 'step' : undefined}
                className={`p-4 rounded-2xl text-left border transition-colors cursor-pointer flex flex-col justify-between gap-2 min-h-[88px] ${
                  isActive
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-[#040714]/80 hover:bg-amber-500/10 border-slate-800 hover:border-amber-400/50 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-sm font-bold text-amber-300">
                    {sub.number}
                  </span>
                  {isRead && (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-400 shrink-0"
                      aria-label="Sudah dibaca"
                    />
                  )}
                </div>
                <span className="font-display font-bold text-[15px] sm:text-base leading-snug">
                  {sub.title}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Subchapter Content */}
      <article className="glass-card rounded-3xl p-5 sm:p-8 lg:p-10 border border-amber-500/25 space-y-8 relative overflow-hidden">
        {/* Subchapter Header */}
        <div className="space-y-2 border-b border-slate-800 pb-6 relative z-10">
          <div className="flex flex-wrap items-center gap-3 text-sm sm:text-base text-amber-300 font-semibold">
            <span>{current.number}</span>
            <span aria-hidden="true">·</span>
            <span>{current.readTime}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-[28px] font-bold text-white leading-snug">
            {current.title}
          </h2>
          <p className="text-base sm:text-[18px] text-slate-300 leading-relaxed">
            {current.subtitle}
          </p>
        </div>

        {/* Supporting Image + Intro */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            <div className="overflow-hidden rounded-2xl border border-slate-700/80 aspect-[4/3] bg-[#090E24]">
              <img
                src={current.image}
                alt={current.imageCaption}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {current.imageCaption}
            </p>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <p className="text-base sm:text-[18px] text-slate-100 leading-[1.7]">
              {current.intro}
            </p>

            <div className="space-y-5">
              {current.points.map((pt) => (
                <div
                  key={pt.heading}
                  className="p-5 sm:p-6 rounded-2xl bg-[#040714]/85 border border-slate-800 space-y-2.5"
                >
                  <h3 className="font-display text-xl sm:text-[22px] font-bold text-white">
                    {pt.heading}
                  </h3>
                  {pt.subheading && (
                    <p className="text-sm sm:text-base font-semibold text-cyan-300">
                      {pt.subheading}
                    </p>
                  )}
                  <p className="text-base sm:text-[17px] text-slate-200 leading-[1.7]">
                    {pt.body}
                  </p>
                  {pt.bullets && pt.bullets.length > 0 && (
                    <ul className="space-y-2.5 pt-2">
                      {pt.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-3 text-base text-slate-200 leading-relaxed"
                        >
                          <span
                            className="text-amber-400 font-bold mt-0.5 shrink-0"
                            aria-hidden="true"
                          >
                            •
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Informasi Tambahan */}
        <div className="p-5 sm:p-6 rounded-2xl bg-indigo-950/55 border border-indigo-400/35 flex items-start gap-4">
          <span className="w-10 h-10 rounded-xl bg-indigo-500/25 text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="font-display font-bold text-lg text-indigo-200">
              {current.additionalInfoTitle}
            </h3>
            <p className="text-base text-slate-200 leading-relaxed">
              {current.additionalInfoText}
            </p>
          </div>
        </div>

        {/* Navigasi Materi Sebelumnya / Selanjutnya */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-slate-800">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => selectSubchapter(activeIndex - 1)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#090E24] hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-white font-semibold text-base transition-colors cursor-pointer min-h-[48px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Materi Sebelumnya</span>
          </button>

          <span className="text-center text-sm sm:text-base font-semibold text-slate-300 tabular-nums">
            Subbab {activeIndex + 1} dari {MATERI_SUBCHAPTERS.length}
          </span>

          <button
            type="button"
            disabled={activeIndex === MATERI_SUBCHAPTERS.length - 1}
            onClick={() => selectSubchapter(activeIndex + 1)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-[#040714] font-bold text-base transition-colors cursor-pointer min-h-[48px]"
          >
            <span>Materi Selanjutnya</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </article>

      <PageNavFooter
        currentPage="materi"
        prevPage={{ id: 'video', label: 'Video Pembelajaran' }}
        nextPage={{ id: 'simulasi', label: 'Simulasi' }}
        isCompleted={isCompleted}
        onToggleComplete={onToggleComplete}
        onNavigate={onNavigate}
      />
    </div>
  );
}
