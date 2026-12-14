import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Home } from 'lucide-react';
import { PageId } from '../utils/astroLogic';

interface PageNavFooterProps {
  currentPage: PageId;
  prevPage?: { id: PageId; label: string };
  nextPage?: { id: PageId; label: string };
  isCompleted?: boolean;
  onToggleComplete?: () => void;
  onNavigate: (page: PageId) => void;
}

export function PageNavFooter({
  prevPage,
  nextPage,
  isCompleted,
  onToggleComplete,
  onNavigate,
}: PageNavFooterProps) {
  return (
    <div className="mt-10 pt-6 border-t border-slate-800/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('beranda')}
          className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#090E24] hover:bg-slate-800 border border-slate-700 text-slate-200 text-[15px] sm:text-base font-semibold transition-colors cursor-pointer min-h-[46px]"
        >
          <Home className="w-4 h-4 text-sky-400" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </button>

        {prevPage && (
          <button
            type="button"
            onClick={() => onNavigate(prevPage.id)}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#090E24] hover:bg-slate-800 border border-slate-700 text-slate-200 text-[15px] sm:text-base font-semibold transition-colors cursor-pointer min-h-[46px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{prevPage.label}</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:justify-end">
        {onToggleComplete && (
          <button
            type="button"
            onClick={onToggleComplete}
            className={`inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-[15px] sm:text-base font-semibold border transition-colors cursor-pointer min-h-[46px] ${
              isCompleted
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-[#090E24] border-slate-700 hover:border-emerald-400/60 text-slate-200'
            }`}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Circle className="w-5 h-5 text-slate-400" aria-hidden="true" />
            )}
            <span>{isCompleted ? 'Aktivitas Selesai' : 'Tandai Selesai'}</span>
          </button>
        )}

        {nextPage && (
          <button
            type="button"
            onClick={() => onNavigate(nextPage.id)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#040714] text-[15px] sm:text-base font-bold shadow-lg shadow-cyan-500/20 transition-colors cursor-pointer min-h-[46px]"
          >
            <span>Lanjut: {nextPage.label}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
