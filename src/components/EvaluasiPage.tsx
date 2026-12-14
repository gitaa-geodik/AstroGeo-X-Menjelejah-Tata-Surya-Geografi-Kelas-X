import {
  ArrowRight,
  Award,
  CheckCircle2,
  ExternalLink,
  Link2,
  Maximize2,
  Play,
  RotateCcw,
  Save,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { QUIZ_QUESTIONS } from '../data/solarContent';
import {
  DEFAULT_GENIALLY_URL,
  evaluateQuizAnswer,
  getQuizPredicate,
  PageId,
  parseGeniallyUrl,
} from '../utils/astroLogic';
import { PageNavFooter } from './PageNavFooter';

interface EvaluasiPageProps {
  geniallyUrl: string;
  canManageLinks?: boolean;
  onUpdateGeniallyUrl: (url: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onNavigate: (page: PageId) => void;
}

export function EvaluasiPage({
  geniallyUrl,
  canManageLinks = false,
  onUpdateGeniallyUrl,
  onNotify,
  isCompleted,
  onToggleComplete,
  onNavigate,
}: EvaluasiPageProps) {
  const [urlInput, setUrlInput] = useState(geniallyUrl || DEFAULT_GENIALLY_URL);
  const [evalMode, setEvalMode] = useState<'kuis' | 'genially'>('kuis');

  // Built-in 5-Question Quiz State
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isFinished, setIsFinished] = useState(false);

  // Refleksi Pembelajaran State
  const [reflectionMastered, setReflectionMastered] = useState(() => {
    try {
      return localStorage.getItem('astrogeo_reflect_mastered') || '';
    } catch {
      return '';
    }
  });
  const [reflectionQuestion, setReflectionQuestion] = useState(() => {
    try {
      return localStorage.getItem('astrogeo_reflect_question') || '';
    } catch {
      return '';
    }
  });
  const [reflectionRating, setReflectionRating] = useState<number>(() => {
    try {
      return parseInt(localStorage.getItem('astrogeo_reflect_rating') || '4', 10);
    } catch {
      return 4;
    }
  });
  const [reflectionSaved, setReflectionSaved] = useState(false);

  const parsedGenially = parseGeniallyUrl(geniallyUrl || DEFAULT_GENIALLY_URL);
  const maxScore = QUIZ_QUESTIONS.length * 100;
  const currentQ = QUIZ_QUESTIONS[currentIdx];

  const handleAnswer = (optIdx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(optIdx);
    const result = evaluateQuizAnswer(optIdx, currentQ.answer, 100);
    if (result.isCorrect) {
      setScore((prev) => prev + result.pointsEarned);
    }
  };

  const handleNextQuestion = () => {
    if (currentIdx < QUIZ_QUESTIONS.length - 1) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setIsFinished(true);
    }
  };

  const handleRestartQuiz = () => {
    setCurrentIdx(0);
    setScore(0);
    setSelectedOption(null);
    setIsFinished(false);
  };

  const handleApplyGenially = () => {
    const parsed = parseGeniallyUrl(urlInput);
    if (!parsed.embedUrl) {
      onNotify('Masukkan tautan Genially terlebih dahulu.', 'error');
      return;
    }
    onUpdateGeniallyUrl(parsed.embedUrl);
    setEvalMode('genially');
    onNotify('Tautan evaluasi Genially dimuat!', 'success');
  };

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('astrogeo_reflect_mastered', reflectionMastered);
      localStorage.setItem('astrogeo_reflect_question', reflectionQuestion);
      localStorage.setItem('astrogeo_reflect_rating', String(reflectionRating));
    } catch {
      // ignore storage errors
    }
    setReflectionSaved(true);
    onNotify('Refleksi pembelajaran berhasil disimpan!', 'success');
  };

  const handleFullscreen = () => {
    const el = document.getElementById('genially-embed-container');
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
        <p className="text-sm sm:text-base font-semibold text-purple-300 uppercase tracking-wider">
          Tahap 05 • Refleksi &amp; Evaluasi
        </p>
        <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[44px] font-bold text-white leading-tight">
          Evaluasi Pemahaman &amp; Refleksi Belajar
        </h1>
        <p className="text-base sm:text-[18px] text-slate-200 max-w-3xl leading-relaxed">
          Uji pemahamanmu mengenai dinamika Tata Surya melalui Kuis Evaluasi
          Bawaan (5 soal) dan Kuis Interaktif Genially, lalu tuliskan refleksi
          pembelajaranmu.
        </p>
      </div>

      {/* Petunjuk Pengerjaan */}
      <div className="glass-card rounded-2xl p-5 border border-purple-500/25">
        <h2 className="font-display text-lg sm:text-xl font-bold text-white mb-2">
          Petunjuk Pengerjaan Evaluasi
        </h2>
        <p className="text-base text-slate-200 leading-relaxed">
          1. Kerjakan <strong>Kuis Bawaan Interaktif</strong> terlebih dahulu
          untuk mendapat umpan balik pembahasan setiap nomor. 2. Lanjutkan
          mengerjakan <strong>Kuis Genially</strong> (buka di tab baru bila
          tampilan layar HP terasa sempit). 3. Isi bagian{' '}
          <strong>Refleksi Pembelajaran</strong> di bawah.
        </p>
      </div>

      {/* Mode Switcher Tabs: Kuis Bawaan vs Genially */}
      <div className="flex flex-col sm:flex-row flex-wrap gap-3" role="tablist" aria-label="Pilih Jenis Kuis">
        <button
          type="button"
          role="tab"
          aria-selected={evalMode === 'kuis'}
          onClick={() => setEvalMode('kuis')}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl text-[15px] sm:text-base font-bold border transition-colors cursor-pointer min-h-[48px] ${
            evalMode === 'kuis'
              ? 'bg-purple-600 text-white border-purple-400 shadow-lg shadow-purple-500/25'
              : 'bg-[#090E24] text-slate-200 border-slate-700 hover:border-purple-400/60'
          }`}
        >
          <Award className="w-5 h-5" aria-hidden="true" />
          <span>Kuis Bawaan (5 Soal)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={evalMode === 'genially'}
          onClick={() => setEvalMode('genially')}
          className={`w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl text-[15px] sm:text-base font-bold border transition-colors cursor-pointer min-h-[48px] ${
            evalMode === 'genially'
              ? 'bg-cyan-500 text-[#040714] border-cyan-400 shadow-lg shadow-cyan-500/20'
              : 'bg-[#090E24] text-slate-200 border-slate-700 hover:border-cyan-400/60'
          }`}
        >
          <Sparkles className="w-5 h-5" aria-hidden="true" />
          <span>Kuis Interaktif Genially</span>
        </button>

        <a
          href={parsedGenially.openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[15px] sm:text-base border border-slate-600 transition-colors min-h-[48px]"
        >
          <span>Buka Kuis Genially di Tab Baru</span>
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>

      {/* SECTION 1: Kuis Bawaan OR Genially */}
      {evalMode === 'kuis' ? (
        <section
          aria-label="Kuis Geografi Kelas X"
          className="glass-card rounded-3xl p-5 sm:p-8 lg:p-10 border border-purple-500/30 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-800">
            <span className="text-base font-bold text-purple-300">
              Kuis Geografi Kelas X · {QUIZ_QUESTIONS.length} Soal
            </span>
            <span
              data-testid="quiz-score-display"
              className="text-base sm:text-lg font-bold text-amber-300 tabular-nums"
            >
              Skor: {score} / {maxScore}
            </span>
          </div>

          {!isFinished ? (
            <div className="max-w-3xl mx-auto space-y-6">
              <p className="text-sm sm:text-base font-semibold text-slate-300 uppercase tracking-wider tabular-nums">
                Pertanyaan {currentIdx + 1} dari {QUIZ_QUESTIONS.length}
              </p>

              <h2 className="font-display text-xl sm:text-[26px] font-bold text-white leading-snug">
                {currentQ.q}
              </h2>

              <div className="space-y-3.5">
                {currentQ.options.map((opt, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  const answered = selectedOption !== null;
                  const isCorrectOpt = idx === currentQ.answer;
                  const isPickedOpt = idx === selectedOption;

                  let cardStyle =
                    'bg-[#040714]/90 hover:bg-purple-500/15 border-slate-700 hover:border-purple-400 text-slate-100';
                  if (answered) {
                    if (isCorrectOpt) {
                      cardStyle =
                        'bg-emerald-500/20 border-emerald-400 text-emerald-100 font-semibold';
                    } else if (isPickedOpt) {
                      cardStyle =
                        'bg-rose-500/20 border-rose-400 text-rose-100';
                    } else {
                      cardStyle =
                        'bg-[#040714]/50 border-slate-800 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={answered}
                      onClick={() => handleAnswer(idx)}
                      className={`w-full p-4 sm:p-5 rounded-2xl border text-left text-base sm:text-[17px] leading-relaxed transition-colors cursor-pointer disabled:cursor-default flex items-start gap-3.5 min-h-[56px] ${cardStyle}`}
                    >
                      <span className="w-8 h-8 rounded-xl bg-slate-800 text-purple-200 font-bold text-sm sm:text-base flex items-center justify-center shrink-0 mt-0.5">
                        {letter}
                      </span>
                      <span className="flex-1">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div
                  role="status"
                  className={`p-5 rounded-2xl border text-base leading-relaxed flex items-start gap-3 ${
                    selectedOption === currentQ.answer
                      ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100'
                      : 'bg-rose-500/15 border-rose-400/60 text-rose-100'
                  }`}
                >
                  {selectedOption === currentQ.answer ? (
                    <CheckCircle2
                      className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="w-6 h-6 text-rose-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <p>
                    {selectedOption !== currentQ.answer && (
                      <strong className="mr-1.5">Kurang tepat.</strong>
                    )}
                    {currentQ.explanation}
                  </p>
                </div>
              )}

              {selectedOption !== null && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-base transition-colors cursor-pointer min-h-[48px]"
                  >
                    <span>
                      {currentIdx < QUIZ_QUESTIONS.length - 1
                        ? 'Pertanyaan Berikutnya'
                        : 'Lihat Hasil Akhir'}
                    </span>
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 max-w-xl mx-auto space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center mx-auto">
                <Award className="w-9 h-9" aria-hidden="true" />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Misi Evaluasi Selesai!
              </h2>
              <p className="text-base sm:text-lg text-slate-200 leading-relaxed">
                Skor akhir kamu pada kuis Tata Surya adalah{' '}
                <strong className="text-amber-300 text-xl tabular-nums">
                  {score} / {maxScore}
                </strong>{' '}
                (Predikat: <strong>{getQuizPredicate(score, maxScore)}</strong>).
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleRestartQuiz}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-base transition-colors cursor-pointer min-h-[48px]"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Ulangi Kuis</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEvalMode('genially')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] font-bold text-base transition-colors cursor-pointer min-h-[48px]"
                >
                  <span>Lanjut Kuis Genially</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-5">
          {/* Genially URL Bar (Edit link khusus Guru/Admin) */}
          {canManageLinks && (
            <div className="glass-card rounded-2xl p-4 sm:p-5 border border-purple-500/25">
              <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
                <label
                  htmlFor="input-genially-url"
                  className="flex items-center gap-2 text-purple-300 font-semibold text-base shrink-0"
                >
                  <Link2 className="w-5 h-5" aria-hidden="true" />
                  <span>Tautan Genially:</span>
                </label>
                <input
                  id="input-genially-url"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={DEFAULT_GENIALLY_URL}
                  className="flex-1 bg-[#040714] border border-slate-700 focus:border-purple-400 rounded-xl px-4 py-3 text-base text-white outline-none"
                />
                <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleApplyGenially}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-[15px] transition-colors cursor-pointer min-h-[46px]"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Tampilkan</span>
                  </button>
                  <a
                    href={parsedGenially.openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[15px] border border-slate-600 transition-colors min-h-[46px]"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Buka Tab Baru</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleFullscreen}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-[15px] border border-slate-600 transition-colors cursor-pointer min-h-[46px]"
                  >
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                    <span>Layar Penuh</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          <div
            id="genially-embed-container"
            className="glass-card rounded-3xl overflow-hidden border border-purple-500/30 shadow-2xl"
          >
            <div className="bg-[#090E24] px-4 sm:px-6 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm sm:text-base text-slate-200 font-medium">
                Evaluasi Genially Aktif (ID:{' '}
                {parsedGenially.geniallyId || '6b0e429a8566333f545fc753'})
              </span>
              <a
                href={parsedGenially.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-purple-300 hover:underline inline-flex items-center gap-1.5"
              >
                <span>Jika tampilan terpotong di HP, buka di Tab Baru</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="w-full aspect-video min-h-[380px] sm:min-h-[520px] bg-[#040714]">
              <iframe
                src={parsedGenially.embedUrl}
                className="w-full h-full border-0"
                allowFullScreen
                title="Kuis Evaluasi Interaktif Genially"
              />
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2: Refleksi Pembelajaran */}
      <section
        aria-labelledby="heading-refleksi"
        className="glass-card rounded-3xl p-5 sm:p-8 border border-cyan-500/25"
      >
        <div className="max-w-3xl space-y-5">
          <div>
            <h2
              id="heading-refleksi"
              className="font-display text-2xl sm:text-[28px] font-bold text-white"
            >
              Refleksi Pembelajaran Siswa
            </h2>
            <p className="text-base text-slate-300 mt-1">
              Catat pengalaman belajarmu setelah mengeksplorasi seluruh materi
              dan simulasi Tata Surya.
            </p>
          </div>

          <form onSubmit={handleSaveReflection} className="space-y-5">
            <div>
              <span className="block text-base font-semibold text-white mb-2.5">
                Seberapa paham kamu dengan materi Tata Surya hari ini?
              </span>
              <div className="flex flex-wrap gap-2.5">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setReflectionRating(num)}
                    className={`px-4 py-2.5 rounded-xl font-bold text-base border transition-colors cursor-pointer min-w-[52px] min-h-[46px] ${
                      reflectionRating === num
                        ? 'bg-cyan-500 text-[#040714] border-cyan-400'
                        : 'bg-[#040714] text-slate-200 border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {num} / 5
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="reflect-mastered"
                className="block text-base font-semibold text-white mb-2"
              >
                Konsep apa yang paling kamu pahami atau paling menarik?
              </label>
              <textarea
                id="reflect-mastered"
                rows={3}
                value={reflectionMastered}
                onChange={(e) => {
                  setReflectionMastered(e.target.value);
                  setReflectionSaved(false);
                }}
                placeholder="Contoh: Saya jadi memahami mengapa kemiringan sumbu Bumi 23,5° menyebabkan pergantian musim..."
                className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-2xl p-4 text-base text-white placeholder-slate-500 outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reflect-question"
                className="block text-base font-semibold text-white mb-2"
              >
                Adakah bagian materi yang masih ingin ditanyakan ke guru?
              </label>
              <textarea
                id="reflect-question"
                rows={2}
                value={reflectionQuestion}
                onChange={(e) => {
                  setReflectionQuestion(e.target.value);
                  setReflectionSaved(false);
                }}
                placeholder="Tuliskan pertanyaan atau hal yang ingin didalami lagi..."
                className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-2xl p-4 text-base text-white placeholder-slate-500 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-emerald-300 font-medium">
                {reflectionSaved
                  ? 'Refleksi tersimpan di perangkat Anda.'
                  : 'Refleksi disimpan secara lokal di perangkat Anda.'}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] font-bold text-base transition-colors cursor-pointer min-h-[48px]"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Simpan Refleksi</span>
              </button>
            </div>
          </form>
        </div>
      </section>

      <PageNavFooter
        currentPage="evaluasi"
        prevPage={{ id: 'simulasi', label: 'Simulasi' }}
        isCompleted={isCompleted}
        onToggleComplete={onToggleComplete}
        onNavigate={onNavigate}
      />
    </div>
  );
}
