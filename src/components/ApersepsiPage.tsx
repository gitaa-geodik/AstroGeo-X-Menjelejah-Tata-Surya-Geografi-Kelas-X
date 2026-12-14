import {
  ExternalLink,
  Link2,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useState } from 'react';
import { HERO_IMAGE } from '../data/solarContent';
import {
  DEFAULT_MENTI_URL,
  normalizeMentimeterUrl,
  PageId,
} from '../utils/astroLogic';
import { PageNavFooter } from './PageNavFooter';

interface ApersepsiPageProps {
  mentiUrl: string;
  canManageLinks?: boolean;
  onUpdateMentiUrl: (url: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onNavigate: (page: PageId) => void;
}

const POLL_OPTIONS = [
  { label: 'Terjadi Siang & Malam', barColor: 'bg-cyan-400', textColor: 'text-cyan-300' },
  { label: 'Perbedaan Musim & Iklim', barColor: 'bg-amber-400', textColor: 'text-amber-300' },
  { label: 'Perbedaan Waktu di Berbagai Tempat di Bumi', barColor: 'bg-purple-400', textColor: 'text-purple-300' },
  { label: 'Perubahan Arah Angin', barColor: 'bg-emerald-400', textColor: 'text-emerald-300' },
];

export function ApersepsiPage({
  mentiUrl,
  canManageLinks = false,
  onUpdateMentiUrl,
  onNotify,
  isCompleted,
  onToggleComplete,
  onNavigate,
}: ApersepsiPageProps) {
  const [urlInput, setUrlInput] = useState(mentiUrl || DEFAULT_MENTI_URL);
  const [activeMode, setActiveMode] = useState<'pemantik' | 'menti-embed'>('pemantik');
  const [pollVotes, setPollVotes] = useState<number[]>([42, 28, 18, 12]);
  const [selectedVote, setSelectedVote] = useState<number | null>(null);
  const [wordInput, setWordInput] = useState('');
  const [wordTags, setWordTags] = useState<string[]>([
    'Gravitasi',
    'Matahari',
    'Revolusi Bumi',
    'Galaksi Bima Sakti',
    'Rotasi Bumi',
  ]);

  const normalized = normalizeMentimeterUrl(mentiUrl || DEFAULT_MENTI_URL);
  const totalVotes = pollVotes.reduce((a, b) => a + b, 0);

  const handleApplyUrl = () => {
    const clean = normalizeMentimeterUrl(urlInput);
    if (!clean.embedUrl) {
      onNotify('Masukkan tautan Mentimeter terlebih dahulu.', 'error');
      return;
    }
    onUpdateMentiUrl(clean.embedUrl);
    setActiveMode('menti-embed');
    onNotify('Tautan Mentimeter siap ditampilkan!', 'success');
  };

  const handleVote = (index: number) => {
    setPollVotes((prev) => prev.map((v, i) => (i === index ? v + 3 : v)));
    setSelectedVote(index);
    onNotify('Suara Anda tercatat pada aktivitas pemantik!', 'success');
  };

  const handleAddWord = () => {
    const trimmed = wordInput.trim();
    if (!trimmed) return;
    setWordTags((prev) => [trimmed, ...prev]);
    setWordInput('');
    onNotify(`Kata "${trimmed}" ditambahkan ke Word Cloud.`, 'info');
  };

  return (
    <div className="space-y-8">
      {/* Header Apersepsi */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-sm sm:text-base font-semibold text-cyan-300 uppercase tracking-wider">
            Tahap 01 • Apersepsi &amp; Pengantar
          </p>
          <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[44px] font-bold text-white leading-tight">
            Apersepsi &amp; Pertanyaan Pemantik
          </h1>
          <p className="text-base sm:text-[18px] text-slate-200 max-w-3xl leading-relaxed">
            Sebelum menjelajahi materi Tata Surya secara mendalam, mari amati
            ilustrasi Tata Surya berikut dan bagikan pendapat awalmu melalui
            kuis pemantik dan Mentimeter kelas.
          </p>
        </div>
      </div>

      {/* Gambar Pendukung Tata Surya & Pengantar Aktivitas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 glass-card rounded-3xl p-4 border border-cyan-500/25">
          <div className="overflow-hidden rounded-2xl aspect-video bg-[#090E24]">
            <img
              src={HERO_IMAGE}
              alt="Gambar pendukung Tata Surya: Matahari dan planet-planet dalam orbitnya"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="text-sm text-slate-300 mt-3 px-1">
            Amati posisi Matahari, Bumi, dan planet lainnya sebelum menjawab
            pertanyaan pemantik di samping.
          </p>
        </div>

        <div className="lg:col-span-5 glass-card rounded-3xl p-6 sm:p-7 border border-cyan-500/25 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0">
                <MessageSquare className="w-6 h-6" aria-hidden="true" />
              </span>
              <h2 className="font-display text-2xl font-bold text-white">
                Petunjuk Aktivitas
              </h2>
            </div>
            <p className="text-base text-slate-200 leading-relaxed">
              1. Jawab <strong>Pertanyaan Pemantik</strong> di bawah untuk
              melihat persepsi awal kelas tentang gerak Bumi.
            </p>
            <p className="text-base text-slate-200 leading-relaxed">
              2. Gabung ke papan interaktif <strong>Mentimeter</strong> kelas
              untuk berdiskusi langsung bersama guru dan teman sekelas.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <a
              href={normalized.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] font-bold text-base shadow-lg shadow-cyan-500/25 transition-colors min-h-[48px]"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>Mulai Aktivitas Mentimeter</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() =>
                setActiveMode((m) => (m === 'pemantik' ? 'menti-embed' : 'pemantik'))
              }
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#090E24] hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-[15px] transition-colors cursor-pointer min-h-[46px]"
            >
              {activeMode === 'pemantik'
                ? 'Tampilkan Embed Mentimeter di Halaman Ini'
                : 'Kembali ke Pertanyaan Pemantik Bawaan'}
            </button>
          </div>
        </div>
      </div>

      {/* Bar Tautan Mentimeter (khusus Guru/Admin) */}
      {canManageLinks && (
        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-cyan-500/25">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
            <label
              htmlFor="input-menti-url"
              className="flex items-center gap-2 text-cyan-300 font-semibold text-base shrink-0"
            >
              <Link2 className="w-5 h-5" aria-hidden="true" />
              <span>Tautan Mentimeter:</span>
            </label>
            <input
              id="input-menti-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.menti.com/alq6n3t7wtb5"
              className="flex-1 bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white placeholder-slate-500 outline-none"
            />
            <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
              <button
                type="button"
                onClick={handleApplyUrl}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] font-bold text-[15px] transition-colors cursor-pointer min-h-[46px]"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Tampilkan</span>
              </button>
              <a
                href={normalized.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[15px] border border-slate-600 transition-colors min-h-[46px]"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Buka Tab Baru</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Area: Mentimeter Embed OR Built-in Pertanyaan Pemantik */}
      <div className="glass-card rounded-3xl overflow-hidden border border-cyan-500/25 shadow-2xl">
        <div className="bg-[#090E24] px-4 sm:px-6 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm sm:text-base text-slate-200 font-medium">
            {activeMode === 'menti-embed'
              ? 'Mentimeter Live Aktif (alq6n3t7wtb5)'
              : 'Kuis Pemantik & Word Cloud Interaktif'}
          </span>
          {activeMode === 'menti-embed' && (
            <button
              type="button"
              onClick={() => setActiveMode('pemantik')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-300 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Pemantik Bawaan</span>
            </button>
          )}
        </div>

        {activeMode === 'menti-embed' ? (
          <div className="w-full h-[460px] sm:h-[560px] bg-white">
            <iframe
              src={normalized.embedUrl}
              className="w-full h-full border-0"
              allowFullScreen
              title="Aktivitas Mentimeter Apersepsi"
            />
          </div>
        ) : (
          <div className="p-5 sm:p-8 lg:p-10 bg-gradient-to-br from-[#090E24] via-[#040714] to-indigo-950/40">
            <div className="max-w-3xl mx-auto space-y-6">
              <div>
                <p className="text-sm font-semibold text-cyan-300 mb-2">
                  Pertanyaan Pemantik
                </p>
                <h2 className="font-display text-2xl sm:text-[28px] font-bold text-white leading-snug">
                  &ldquo;Menurutmu, fenomena alam apa di Bumi yang paling
                  dipengaruhi oleh revolusi Bumi?&rdquo;
                </h2>
                <p className="text-base text-slate-300 mt-2">
                  Pilih salah satu opsi atau ketik kata kunci di bawah ini untuk
                  melihat pendapat temanmu:
                </p>
              </div>

              {/* Interactive Poll Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {POLL_OPTIONS.map((opt, idx) => {
                  const pct = Math.round((pollVotes[idx] / totalVotes) * 100);
                  const isPicked = selectedVote === idx;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => handleVote(idx)}
                      className={`p-4 sm:p-5 rounded-2xl text-left border transition-colors cursor-pointer min-h-[76px] ${
                        isPicked
                          ? 'bg-cyan-500/15 border-cyan-400'
                          : 'bg-[#111936]/85 hover:bg-cyan-500/10 border-slate-700 hover:border-cyan-400/70'
                      }`}
                    >
                      <div className="flex justify-between items-center gap-3 mb-2.5">
                        <span className="font-semibold text-white text-base">
                          {opt.label}
                        </span>
                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${opt.textColor}`}
                        >
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#040714] rounded-full overflow-hidden">
                        <div
                          className={`h-full ${opt.barColor} transition-all duration-300`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mini Word Cloud Input */}
              <div className="pt-5 border-t border-slate-800 space-y-4">
                <label
                  htmlFor="wordcloud-input"
                  className="block text-base font-semibold text-white"
                >
                  Kirim 1 kata tentang Revolusi Bumi (Word Cloud Kelas):
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    id="wordcloud-input"
                    type="text"
                    maxLength={24}
                    value={wordInput}
                    onChange={(e) => setWordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddWord();
                    }}
                    placeholder="Contoh: Musim, Equator, Gravitasi..."
                    className="flex-1 bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddWord}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-base font-semibold transition-colors cursor-pointer min-h-[48px]"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Kirim</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-base">
                  {wordTags.map((tag, i) => (
                    <span
                      key={`${tag}-${i}`}
                      className={
                        i % 3 === 0
                          ? 'text-cyan-300 font-bold text-lg'
                          : i % 3 === 1
                          ? 'text-amber-300 font-semibold text-base'
                          : 'text-purple-300 font-semibold text-base'
                      }
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <PageNavFooter
        currentPage="apersepsi"
        prevPage={{ id: 'beranda', label: 'Beranda' }}
        nextPage={{ id: 'video', label: 'Video Pembelajaran' }}
        isCompleted={isCompleted}
        onToggleComplete={onToggleComplete}
        onNavigate={onNavigate}
      />
    </div>
  );
}
