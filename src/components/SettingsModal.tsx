import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_GENIALLY_URL,
  DEFAULT_MENTI_URL,
  DEFAULT_SCRATCH_URL,
  DEFAULT_VIDEO_URL,
} from '../utils/astroLogic';

export interface MediaLinksState {
  mentiUrl: string;
  videoUrl: string;
  scratchUrl: string;
  geniallyUrl: string;
}

interface SettingsModalProps {
  isOpen: boolean;
  isAuthorized: boolean;
  links: MediaLinksState;
  onClose: () => void;
  onSave: (nextLinks: MediaLinksState) => void | Promise<boolean | void>;
  onResetDefaults: () => void | Promise<boolean | void>;
}

export function SettingsModal({
  isOpen,
  isAuthorized,
  links,
  onClose,
  onSave,
  onResetDefaults,
}: SettingsModalProps) {
  const [mentiInput, setMentiInput] = useState(links.mentiUrl);
  const [videoInput, setVideoInput] = useState(links.videoUrl);
  const [scratchInput, setScratchInput] = useState(links.scratchUrl);
  const [geniallyInput, setGeniallyInput] = useState(links.geniallyUrl);

  useEffect(() => {
    if (isOpen && isAuthorized) {
      setMentiInput(links.mentiUrl);
      setVideoInput(links.videoUrl);
      setScratchInput(links.scratchUrl);
      setGeniallyInput(links.geniallyUrl);
    }
  }, [isOpen, isAuthorized, links]);

  if (!isOpen || !isAuthorized) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040714]/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-settings-title"
    >
      <div className="glass-card w-full max-w-xl rounded-3xl border border-cyan-500/30 shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-[#090E24] border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-indigo-600/30 text-indigo-300 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="modal-settings-title"
                className="font-display font-bold text-lg sm:text-xl text-white"
              >
                Panel Pengaturan Link Media
              </h2>
              <p className="text-sm text-slate-300">
                Kelola tautan media pembelajaran yang tersimpan di server
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel pengaturan"
            className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <label
              htmlFor="modal-menti-input"
              className="block text-sm font-bold text-cyan-300 mb-1.5"
            >
              1. Tautan Mentimeter (Apersepsi)
            </label>
            <input
              id="modal-menti-input"
              type="text"
              value={mentiInput}
              onChange={(e) => setMentiInput(e.target.value)}
              placeholder={DEFAULT_MENTI_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="modal-video-input"
              className="block text-sm font-bold text-rose-300 mb-1.5"
            >
              2. Tautan Video Pembelajaran (YouTube / Google Drive)
            </label>
            <input
              id="modal-video-input"
              type="text"
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
              placeholder={DEFAULT_VIDEO_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-rose-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="modal-scratch-input"
              className="block text-sm font-bold text-amber-300 mb-1.5"
            >
              3. Tautan Proyek Scratch (Simulasi)
            </label>
            <input
              id="modal-scratch-input"
              type="text"
              value={scratchInput}
              onChange={(e) => setScratchInput(e.target.value)}
              placeholder={DEFAULT_SCRATCH_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="modal-genially-input"
              className="block text-sm font-bold text-purple-300 mb-1.5"
            >
              4. Tautan Kuis Genially (Evaluasi)
            </label>
            <input
              id="modal-genially-input"
              type="text"
              value={geniallyInput}
              onChange={(e) => setGeniallyInput(e.target.value)}
              placeholder={DEFAULT_GENIALLY_URL}
              className="w-full bg-[#040714] border border-slate-700 focus:border-purple-400 rounded-xl px-4 py-3 text-base text-white outline-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 bg-[#090E24] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onResetDefaults();
              onClose();
            }}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-300 hover:bg-rose-500/10 border border-rose-500/30 transition-colors cursor-pointer min-h-[44px]"
          >
            Reset Default
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-[15px] font-medium text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onSave({
                  mentiUrl: mentiInput.trim() || DEFAULT_MENTI_URL,
                  videoUrl: videoInput.trim() || DEFAULT_VIDEO_URL,
                  scratchUrl: scratchInput.trim() || DEFAULT_SCRATCH_URL,
                  geniallyUrl: geniallyInput.trim() || DEFAULT_GENIALLY_URL,
                });
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-[15px] shadow-lg transition-colors cursor-pointer min-h-[44px]"
            >
              Simpan &amp; Terapkan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
