import {
  CheckSquare,
  ExternalLink,
  Maximize2,
  PenLine,
  Play,
  Save,
  Youtube,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { VIDEO_CHAPTERS, VIDEO_CHECKLIST_ITEMS } from '../data/solarContent';
import {
  convertVideoToEmbedUrl,
  DEFAULT_VIDEO_URL,
  PageId,
} from '../utils/astroLogic';
import { PageNavFooter } from './PageNavFooter';

interface VideoPageProps {
  videoUrl: string;
  canManageLinks?: boolean;
  onUpdateVideoUrl: (url: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onNavigate: (page: PageId) => void;
}

export function VideoPage({
  videoUrl,
  canManageLinks = false,
  onUpdateVideoUrl,
  onNotify,
  isCompleted,
  onToggleComplete,
  onNavigate,
}: VideoPageProps) {
  const [urlInput, setUrlInput] = useState(videoUrl || DEFAULT_VIDEO_URL);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [customEmbed, setCustomEmbed] = useState<{
    embedUrl: string;
    watchUrl: string;
    title: string;
  } | null>(null);

  const [checks, setChecks] = useState<boolean[]>(() => {
    try {
      const raw = localStorage.getItem('astrogeo_video_checks');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return VIDEO_CHECKLIST_ITEMS.map((_, idx) => Boolean(parsed[idx]));
        }
      }
    } catch {
      // ignore storage errors
    }
    return [false, false, false];
  });

  const [noteText, setNoteText] = useState<string>(() => {
    try {
      return localStorage.getItem('astrogeo_video_note') || '';
    } catch {
      return '';
    }
  });
  const [savedLabel, setSavedLabel] = useState('Tersimpan otomatis di perangkat');

  useEffect(() => {
    if (videoUrl && videoUrl !== DEFAULT_VIDEO_URL) {
      const converted = convertVideoToEmbedUrl(videoUrl);
      if (converted.embedUrl) {
        setCustomEmbed({
          embedUrl: converted.embedUrl,
          watchUrl: converted.watchUrl,
          title: 'Video Pembelajaran Aktif',
        });
      }
    }
  }, [videoUrl]);

  const currentVideo = customEmbed
    ? customEmbed
    : {
        embedUrl: VIDEO_CHAPTERS[activeChapterIdx].embedUrl,
        watchUrl: VIDEO_CHAPTERS[activeChapterIdx].watchUrl,
        title: VIDEO_CHAPTERS[activeChapterIdx].title,
      };

  const handleApplyVideoUrl = () => {
    const { embedUrl, watchUrl } = convertVideoToEmbedUrl(urlInput);
    if (!embedUrl) {
      onNotify(
        'Masukkan link video YouTube atau Google Drive terlebih dahulu.',
        'error'
      );
      return;
    }
    onUpdateVideoUrl(urlInput.trim());
    setCustomEmbed({
      embedUrl,
      watchUrl,
      title: 'Video Pembelajaran Pilihan',
    });
    onNotify('Video pembelajaran berhasil dimuat!', 'success');
  };

  const handleSelectChapter = (idx: number) => {
    setCustomEmbed(null);
    setActiveChapterIdx(idx);
    onNotify(`Memutar ${VIDEO_CHAPTERS[idx].code}.`, 'info');
  };

  const persistNotes = (nextChecks: boolean[], nextNote: string, manual = false) => {
    try {
      localStorage.setItem('astrogeo_video_checks', JSON.stringify(nextChecks));
      localStorage.setItem('astrogeo_video_note', nextNote);
      setSavedLabel('Tersimpan otomatis barusan');
      if (manual) {
        onNotify('Catatan & checklist simak video tersimpan!', 'success');
      }
    } catch {
      // ignore storage quota errors
    }
  };

  const handleToggleCheck = (idx: number) => {
    const next = checks.map((val, i) => (i === idx ? !val : val));
    setChecks(next);
    persistNotes(next, noteText, false);
  };

  const handleNoteChange = (val: string) => {
    setNoteText(val);
    persistNotes(checks, val, false);
  };

  const handleFullscreen = () => {
    const el = document.getElementById('video-player-container');
    if (!el) return;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        onNotify('Mode layar penuh tidak diizinkan browser saat ini.', 'error');
      });
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen();
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <p className="text-sm sm:text-base font-semibold text-rose-300 uppercase tracking-wider">
          Tahap 02 • Video Pembelajaran
        </p>
        <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[44px] font-bold text-white leading-tight">
          Video Pembelajaran <span className="text-rose-400">Tata Surya</span>
        </h1>
        <p className="text-base sm:text-[18px] text-slate-200 max-w-3xl leading-relaxed">
          Simak tayangan video pembelajaran berikut untuk memperkuat pemahaman
          audio-visual, lalu lengkapi Lembar Simak Video sebagai catatan belajar.
        </p>
      </div>

      {/* Petunjuk Pengerjaan */}
      <div className="glass-card rounded-2xl p-5 border border-rose-500/25">
        <h2 className="font-display text-lg sm:text-xl font-bold text-white mb-2">
          Petunjuk Pengerjaan
        </h2>
        <p className="text-base text-slate-200 leading-relaxed">
          Tonton video per bab di bawah ini secara berurutan. Centang poin
          pemahaman pada <strong>Lembar Simak Video</strong> yang sudah kamu
          kuasai dan tuliskan ringkasan atau pertanyaan untuk didiskusikan di
          kelas.
        </p>
      </div>

      {/* Tautan Video Bar (Edit link khusus Guru/Admin, Mode Bioskop untuk semua) */}
      {canManageLinks ? (
        <div className="glass-card rounded-2xl p-4 sm:p-5 border border-rose-500/25">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
            <label
              htmlFor="input-video-url"
              className="flex items-center gap-2 text-rose-300 font-semibold text-base shrink-0"
            >
              <Youtube className="w-5 h-5 text-rose-400" aria-hidden="true" />
              <span>Tautan Video:</span>
            </label>
            <input
              id="input-video-url"
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Tempel link YouTube atau Google Drive Video..."
              className="flex-1 bg-[#040714] border border-slate-700 focus:border-rose-400 rounded-xl px-4 py-3 text-base text-white placeholder-slate-500 outline-none"
            />
            <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
              <button
                type="button"
                onClick={handleApplyVideoUrl}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-[15px] transition-colors cursor-pointer min-h-[46px]"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>Putar Video</span>
              </button>
              <button
                type="button"
                onClick={handleFullscreen}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[15px] border border-slate-600 transition-colors cursor-pointer min-h-[46px]"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
                <span>Mode Bioskop</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleFullscreen}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[15px] border border-slate-600 transition-colors cursor-pointer min-h-[44px]"
          >
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
            <span>Mode Bioskop</span>
          </button>
        </div>
      )}

      {/* Video Player (Large Responsive 16:9) + Daftar Bab */}
      <div
        id="video-player-container"
        className="glass-card rounded-3xl overflow-hidden border border-rose-500/25 shadow-2xl"
      >
        <div className="bg-[#090E24] px-4 sm:px-6 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm sm:text-base text-slate-100 font-medium">
            {currentVideo.title}
          </span>
          <a
            href={currentVideo.watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm sm:text-[15px] font-semibold text-rose-300 hover:underline shrink-0"
          >
            <span>Buka di YouTube</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>

        <div className="relative w-full aspect-video bg-[#040714]">
          <iframe
            src={currentVideo.embedUrl}
            className="w-full h-full border-0"
            title="Video Pembelajaran Tata Surya"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      </div>

      {/* Daftar Bab Video & Lembar Simak Video */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Bab */}
        <div className="lg:col-span-7 glass-card rounded-3xl p-5 sm:p-7 border border-slate-700/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-white">
              Daftar Bab Video Materi Tata Surya
            </h2>
            <span className="text-sm text-slate-300">
              Ketuk bab untuk memutar
            </span>
          </div>

          <div className="space-y-3">
            {VIDEO_CHAPTERS.map((ch, idx) => {
              const isSelected = !customEmbed && activeChapterIdx === idx;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectChapter(idx)}
                  className={`w-full p-4 sm:p-5 rounded-2xl text-left border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-rose-500/15 border-rose-400'
                      : 'bg-[#040714]/80 hover:bg-rose-500/10 border-slate-800 hover:border-rose-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-bold text-rose-300">
                      {ch.code} · {ch.duration}
                    </span>
                    <span className="text-sm font-semibold text-slate-300">
                      {isSelected ? 'Sedang Diputar' : 'Putar Bab'}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white leading-snug">
                    {ch.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 mt-1">
                    {ch.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lembar Simak Video (Mobile-Friendly) */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-5 sm:p-7 border border-rose-500/25 space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0">
              <PenLine className="w-6 h-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-white">
                Lembar Simak Video
              </h2>
              <p className="text-sm text-slate-300">
                Checklist &amp; catatan poin penting siswa
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {VIDEO_CHECKLIST_ITEMS.map((item, idx) => (
              <label
                key={item.id}
                className="flex items-start gap-3.5 p-4 rounded-2xl bg-[#040714]/85 border border-slate-800 hover:border-rose-500/40 cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={checks[idx] || false}
                  onChange={() => handleToggleCheck(idx)}
                  className="mt-1 w-5 h-5 accent-rose-500 rounded cursor-pointer shrink-0"
                />
                <span className="text-base text-slate-200 leading-relaxed flex items-start gap-2">
                  <span>{item.text}</span>
                </span>
              </label>
            ))}
          </div>

          <div className="space-y-2.5">
            <label
              htmlFor="student-video-note"
              className="flex items-center gap-2 text-sm sm:text-base font-bold text-rose-300"
            >
              <CheckSquare className="w-4 h-4" aria-hidden="true" />
              <span>Ringkasan / Pertanyaan Siswa:</span>
            </label>
            <textarea
              id="student-video-note"
              rows={5}
              value={noteText}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="Tuliskan poin penting yang kamu temukan dari video atau pertanyaan untuk didiskusikan di kelas..."
              className="w-full bg-[#040714] border border-slate-700 focus:border-rose-400 rounded-2xl p-4 text-base text-white placeholder-slate-500 outline-none resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-sm text-emerald-300 font-medium">
                {savedLabel}
              </span>
              <button
                type="button"
                onClick={() => persistNotes(checks, noteText, true)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[15px] font-bold transition-colors cursor-pointer min-h-[46px]"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Catatan</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <PageNavFooter
        currentPage="video"
        prevPage={{ id: 'apersepsi', label: 'Apersepsi' }}
        nextPage={{ id: 'materi', label: 'Materi' }}
        isCompleted={isCompleted}
        onToggleComplete={onToggleComplete}
        onNavigate={onNavigate}
      />
    </div>
  );
}
