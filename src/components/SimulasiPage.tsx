import {
  AlertCircle,
  ClipboardList,
  ExternalLink,
  Eye,
  EyeOff,
  Maximize2,
  Orbit,
  Pause,
  Play,
  Sliders,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  PLANETS_SIMULATION_DATA,
  PlanetSimulationInfo,
  SUN_SIMULATION_INFO,
} from '../data/solarContent';
import {
  DEFAULT_SCRATCH_URL,
  PageId,
  parseScratchProjectUrl,
} from '../utils/astroLogic';
import { PageNavFooter } from './PageNavFooter';

interface SimulasiPageProps {
  scratchUrl: string;
  canManageLinks?: boolean;
  onUpdateScratchUrl: (url: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onNavigate: (page: PageId) => void;
}

type SimMode = 'canvas' | 'scratch';

export function SimulasiPage({
  scratchUrl,
  canManageLinks = false,
  onUpdateScratchUrl,
  onNotify,
  isCompleted,
  onToggleComplete,
  onNavigate,
}: SimulasiPageProps) {
  const [simMode, setSimMode] = useState<SimMode>('canvas');
  const [scratchEngine, setScratchEngine] = useState<'scratch' | 'turbowarp'>(
    'turbowarp'
  );
  const [urlInput, setUrlInput] = useState(scratchUrl || DEFAULT_SCRATCH_URL);

  // HTML5 Solar Canvas state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showOrbits, setShowOrbits] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [selectedBody, setSelectedBody] = useState<{
    name: string;
    category: string;
    distanceLabel: string;
    rotationPeriod: string;
    revolutionPeriod: string;
    color: string;
    info: string;
  }>(SUN_SIMULATION_INFO);

  // Refs so animation loop never restarts when React state changes
  const pausedRef = useRef(paused);
  const showLabelsRef = useRef(showLabels);
  const showOrbitsRef = useRef(showOrbits);
  const speedRef = useRef(speedMultiplier);
  const anglesRef = useRef<number[]>(
    PLANETS_SIMULATION_DATA.map((p) => p.initialAngle)
  );
  const selectedIdRef = useRef<string>('matahari');

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);
  useEffect(() => {
    showOrbitsRef.current = showOrbits;
  }, [showOrbits]);
  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    if (simMode !== 'canvas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId = 0;

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(260, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const maxR = Math.min(cx, cy) * 0.92;

      // Subtle space backdrop radial gradient
      const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR * 1.15);
      bgGrad.addColorStop(0, 'rgba(30, 41, 82, 0.48)');
      bgGrad.addColorStop(0.65, 'rgba(13, 16, 48, 0.25)');
      bgGrad.addColorStop(1, 'rgba(4, 7, 20, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Deterministic deep-space stars inside simulation viewport
      for (let s = 0; s < 48; s++) {
        const sx = ((s * 97 + 31) % 100) * 0.01 * width;
        const sy = ((s * 61 + 17) % 100) * 0.01 * height;
        const sr = s % 5 === 0 ? 1.4 : 0.9;
        ctx.fillStyle =
          s % 7 === 0
            ? 'rgba(125, 211, 252, 0.6)'
            : s % 9 === 0
            ? 'rgba(253, 230, 138, 0.55)'
            : 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sun glow
      const sunRadius = Math.max(13, Math.min(20, maxR * 0.08));
      const sunGrad = ctx.createRadialGradient(cx, cy, 3, cx, cy, sunRadius * 2.8);
      sunGrad.addColorStop(0, '#FEF08A');
      sunGrad.addColorStop(0.4, 'rgba(245, 158, 11, 0.72)');
      sunGrad.addColorStop(0.75, 'rgba(234, 88, 12, 0.22)');
      sunGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius * 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Sun core
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      if (showLabelsRef.current) {
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 7, 20, 0.9)';
        ctx.strokeText('Matahari', cx - 26, cy - sunRadius - 8);
        ctx.fillStyle = '#FDE68A';
        ctx.fillText('Matahari', cx - 26, cy - sunRadius - 8);
      }

      // Asteroid Belt between Mars (0.43) and Jupiter (0.59)
      ctx.save();
      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 0.51 * maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planets
      PLANETS_SIMULATION_DATA.forEach((p, idx) => {
        const orbitR = p.distRatio * maxR;

        if (showOrbitsRef.current) {
          ctx.strokeStyle =
            selectedIdRef.current === p.id
              ? 'rgba(34, 211, 238, 0.55)'
              : 'rgba(56, 189, 248, 0.18)';
          ctx.lineWidth = selectedIdRef.current === p.id ? 1.6 : 1;
          ctx.beginPath();
          ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (!pausedRef.current) {
          anglesRef.current[idx] += p.speed * speedRef.current;
        }

        const angle = anglesRef.current[idx];
        const px = cx + Math.cos(angle) * orbitR;
        const py = cy + Math.sin(angle) * orbitR;

        const scaleFactor = Math.max(0.75, Math.min(1.15, maxR / 220));
        const r = p.radius * scaleFactor;

        if (selectedIdRef.current === p.id) {
          ctx.strokeStyle = '#22D3EE';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, r + 5, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (p.hasRing) {
          ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(px, py, r + 7, r * 0.45, 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();

        if (showLabelsRef.current) {
          ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(4, 7, 20, 0.92)';
          ctx.strokeText(p.name, px + r + 5, py + 4);
          ctx.fillStyle = '#E2E8F0';
          ctx.fillText(p.name, px + r + 5, py + 4);
        }
      });

      animFrameId = requestAnimationFrame(draw);
    };

    animFrameId = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animFrameId);
    };
  }, [simMode]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const maxR = Math.min(cx, cy) * 0.92;

    if (Math.hypot(clickX - cx, clickY - cy) <= 28) {
      selectedIdRef.current = 'matahari';
      setSelectedBody(SUN_SIMULATION_INFO);
      return;
    }

    for (let i = 0; i < PLANETS_SIMULATION_DATA.length; i++) {
      const p = PLANETS_SIMULATION_DATA[i];
      const orbitR = p.distRatio * maxR;
      const angle = anglesRef.current[i];
      const px = cx + Math.cos(angle) * orbitR;
      const py = cy + Math.sin(angle) * orbitR;
      if (Math.hypot(clickX - px, clickY - py) <= p.radius + 16) {
        selectedIdRef.current = p.id;
        setSelectedBody(p);
        break;
      }
    }
  };

  const selectPlanetCard = (planet: PlanetSimulationInfo | null) => {
    if (!planet) {
      selectedIdRef.current = 'matahari';
      setSelectedBody(SUN_SIMULATION_INFO);
      return;
    }
    selectedIdRef.current = planet.id;
    setSelectedBody(planet);
  };

  const parsedScratch = parseScratchProjectUrl(
    scratchUrl || DEFAULT_SCRATCH_URL,
    scratchEngine
  );

  const handleApplyScratchUrl = () => {
    const parsed = parseScratchProjectUrl(urlInput, scratchEngine);
    if (!parsed.embedUrl) {
      onNotify('Masukkan link proyek Scratch terlebih dahulu.', 'error');
      return;
    }
    onUpdateScratchUrl(urlInput.trim());
    setSimMode('scratch');
    onNotify('Proyek Scratch berhasil dimuat!', 'success');
  };

  const handleFullscreen = () => {
    const el = document.getElementById('simulasi-stage-container');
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
        <p className="text-sm sm:text-base font-semibold text-emerald-300 uppercase tracking-wider">
          Tahap 04 • Simulasi Tata Surya
        </p>
        <h1 className="font-display text-[28px] sm:text-[38px] lg:text-[44px] font-bold text-white leading-tight">
          Simulasi Orbit &amp; Eksplorasi Interaktif
        </h1>
        <p className="text-base sm:text-[18px] text-slate-200 max-w-3xl leading-relaxed">
          Amati pergerakan Matahari dan seluruh delapan planet pada garis
          orbitnya melalui Simulasi Orbit Lengkap maupun proyek interaktif
          Scratch.
        </p>
      </div>

      {/* Mode Switcher */}
      <div
        className="flex flex-wrap gap-3"
        role="tablist"
        aria-label="Pilih Mode Simulasi"
      >
        <button
          type="button"
          role="tab"
          aria-selected={simMode === 'canvas'}
          onClick={() => setSimMode('canvas')}
          className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl text-[15px] sm:text-base font-bold border transition-colors cursor-pointer min-h-[48px] ${
            simMode === 'canvas'
              ? 'bg-amber-500 text-[#040714] border-amber-400 shadow-lg shadow-amber-500/20'
              : 'bg-[#090E24] text-slate-200 border-slate-700 hover:border-amber-400/60'
          }`}
        >
          <Orbit className="w-5 h-5" aria-hidden="true" />
          <span>Simulasi Orbit 8 Planet + Matahari</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={simMode === 'scratch'}
          onClick={() => setSimMode('scratch')}
          className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl text-[15px] sm:text-base font-bold border transition-colors cursor-pointer min-h-[48px] ${
            simMode === 'scratch'
              ? 'bg-cyan-500 text-[#040714] border-cyan-400 shadow-lg shadow-cyan-500/20'
              : 'bg-[#090E24] text-slate-200 border-slate-700 hover:border-cyan-400/60'
          }`}
        >
          <Play className="w-5 h-5" aria-hidden="true" />
          <span>Simulasi Scratch (ID: {parsedScratch.projectId || '1443969240'})</span>
        </button>
      </div>

      {/* Main Simulation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Stage (8 Cols) */}
        <div
          id="simulasi-stage-container"
          className="lg:col-span-8 glass-card rounded-3xl overflow-hidden border border-amber-500/30 shadow-2xl"
        >
          {simMode === 'canvas' ? (
            <div>
              {/* Stage Header */}
              <div className="px-4 sm:px-6 py-3.5 bg-[#090E24] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm sm:text-base font-semibold text-amber-300">
                  Simulasi Tata Surya Interaktif (Matahari &amp; 8 Planet Terlihat Lengkap)
                </span>
                <button
                  type="button"
                  onClick={handleFullscreen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-600 cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" aria-hidden="true" />
                  <span>Layar Penuh</span>
                </button>
              </div>

              {/* Canvas Area */}
              <div className="relative w-full h-[360px] sm:h-[460px] lg:h-[500px] bg-[#040714]">
                <canvas
                  ref={canvasRef}
                  onClick={handleCanvasClick}
                  data-testid="solar-simulation-canvas"
                  className="w-full h-full block cursor-pointer"
                />

                {/* Selected Planet HUD */}
                <div className="absolute top-3 left-3 right-3 sm:right-auto sm:w-80 glass-card p-4 rounded-2xl border border-cyan-500/30 pointer-events-none">
                  <div className="flex items-center gap-2.5 mb-1">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: selectedBody.color }}
                      aria-hidden="true"
                    />
                    <h2 className="font-display font-bold text-base sm:text-lg text-white">
                      {selectedBody.name}
                    </h2>
                  </div>
                  <p className="text-sm text-cyan-300 font-medium mb-1">
                    {selectedBody.category} · {selectedBody.distanceLabel}
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {selectedBody.info}
                  </p>
                </div>
              </div>

              {/* Canvas Controls Bar */}
              <div className="p-4 sm:p-5 bg-[#090E24] border-t border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPaused((p) => !p)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#040714] font-bold text-[15px] transition-colors cursor-pointer min-h-[44px]"
                    >
                      {paused ? (
                        <>
                          <Play className="w-4 h-4" aria-hidden="true" />
                          <span>Lanjut Orbit</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-4 h-4" aria-hidden="true" />
                          <span>Jeda Orbit</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowLabels((v) => !v)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[15px] font-semibold border border-slate-600 transition-colors cursor-pointer min-h-[44px]"
                    >
                      {showLabels ? (
                        <Eye className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      )}
                      <span>Label Nama</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowOrbits((v) => !v)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-[15px] font-semibold border border-slate-600 transition-colors cursor-pointer min-h-[44px]"
                    >
                      <Orbit className="w-4 h-4 text-amber-300" aria-hidden="true" />
                      <span>Garis Orbit</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-sm sm:text-base text-slate-200">
                    <Sliders className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <label htmlFor="solar-speed" className="font-medium">
                      Kecepatan ({speedMultiplier.toFixed(1)}x):
                    </label>
                    <input
                      id="solar-speed"
                      type="range"
                      min="0.2"
                      max="3"
                      step="0.2"
                      value={speedMultiplier}
                      onChange={(e) =>
                        setSpeedMultiplier(parseFloat(e.target.value))
                      }
                      className="w-28 sm:w-32 accent-amber-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Quick Tap Selector for All 8 Planets + Sun (Great for Mobile) */}
                <div>
                  <p className="text-sm font-semibold text-slate-300 mb-2">
                    Pilih objek untuk melihat detail ciri fisik &amp; kala rotasi/revolusi:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => selectPlanetCard(null)}
                      className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer min-h-[40px] ${
                        selectedBody.name === SUN_SIMULATION_INFO.name
                          ? 'bg-amber-500 text-[#040714] border-amber-400'
                          : 'bg-[#040714] text-amber-300 border-slate-700 hover:border-amber-400'
                      }`}
                    >
                      Matahari
                    </button>
                    {PLANETS_SIMULATION_DATA.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectPlanetCard(p)}
                        className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer min-h-[40px] ${
                          selectedBody.name === p.name
                            ? 'bg-cyan-500 text-[#040714] border-cyan-400'
                            : 'bg-[#040714] text-slate-200 border-slate-700 hover:border-cyan-400'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div>
              {/* Scratch Input & Controls */}
              <div className="p-4 bg-[#090E24] border-b border-slate-800 space-y-3">
                {canManageLinks && (
                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                    <label
                      htmlFor="input-scratch-url"
                      className="text-amber-300 font-bold text-sm sm:text-base shrink-0"
                    >
                      Tautan Scratch:
                    </label>
                    <input
                      id="input-scratch-url"
                      type="text"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder={DEFAULT_SCRATCH_URL}
                      className="flex-1 bg-[#040714] border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-2.5 text-base text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleApplyScratchUrl}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#040714] font-bold text-[15px] transition-colors cursor-pointer min-h-[44px]"
                    >
                      Tampilkan
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-300 font-medium">Server Pemutar:</span>
                    <button
                      type="button"
                      onClick={() => setScratchEngine('turbowarp')}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        scratchEngine === 'turbowarp'
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : 'bg-[#040714] border-slate-700 text-slate-300'
                      }`}
                    >
                      TurboWarp (Stabil)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScratchEngine('scratch')}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        scratchEngine === 'scratch'
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#040714] border-slate-700 text-slate-300'
                      }`}
                    >
                      Scratch Resmi
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={parsedScratch.openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium border border-slate-600"
                    >
                      <span>Buka di Scratch</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={handleFullscreen}
                      aria-label="Layar Penuh Scratch"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium border border-slate-600 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Layar Penuh</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Clean 4:3 Responsive Scratch Embed (Uncropped on Desktop & Mobile) */}
              <div className="w-full aspect-[4/3] bg-[#040714]">
                <iframe
                  key={`${parsedScratch.embedUrl}-${scratchEngine}`}
                  src={parsedScratch.embedUrl}
                  className="w-full h-full border-0"
                  allowFullScreen
                  title="Simulasi Scratch Tata Surya Project 1443969240"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Panduan Eksplorasi & Catatan Teknis Scratch (4 Cols) */}
        <div className="lg:col-span-4 space-y-5">
          <div className="glass-card rounded-3xl p-6 border border-amber-500/25 space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                <ClipboardList className="w-6 h-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display font-bold text-xl text-white">
                  Panduan Eksplorasi
                </h2>
                <p className="text-sm text-slate-300">
                  Langkah pengamatan simulasi
                </p>
              </div>
            </div>

            <ol className="space-y-3 text-base text-slate-200 leading-relaxed">
              <li className="flex gap-3 p-3.5 rounded-2xl bg-[#040714]/80 border border-slate-800">
                <span className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-300 font-bold text-sm flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Pada mode <strong>Simulasi Orbit 8 Planet</strong>, klik objek
                  Matahari atau planet mana saja (atau pilih tombol nama planet)
                  untuk mengamati ciri fisiknya. Pada Scratch, klik{' '}
                  <strong>Bendera Hijau → Mulai → Materi → Planet</strong>.
                </span>
              </li>
              <li className="flex gap-3 p-3.5 rounded-2xl bg-[#040714]/80 border border-slate-800">
                <span className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-300 font-bold text-sm flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  Amati gerakan perputaran{' '}
                  <strong>planet yang dekat dan yang jauh</strong> terhadap
                  posisi Matahari.
                </span>
              </li>
              <li className="flex gap-3 p-3.5 rounded-2xl bg-[#040714]/80 border border-slate-800">
                <span className="w-7 h-7 rounded-full bg-amber-500/20 text-amber-300 font-bold text-sm flex items-center justify-center shrink-0">
                  3
                </span>
                <span>
                  Catat informasi mengenai ciri fisik, kala rotasi, dan kala
                  revolusi tiap planet sebagai bekal evaluasi.
                </span>
              </li>
            </ol>

            {/* Detail Kala Rotasi & Revolusi Objek Terpilih */}
            <div className="p-4 rounded-2xl bg-[#040714] border border-cyan-500/30 space-y-2">
              <p className="text-sm font-bold text-cyan-300">
                Data Objek Terpilih: {selectedBody.name}
              </p>
              <div className="text-sm sm:text-base text-slate-200 space-y-1 tabular-nums">
                <p>
                  <span className="text-slate-400">Jarak:</span>{' '}
                  {selectedBody.distanceLabel}
                </p>
                <p>
                  <span className="text-slate-400">Kala Rotasi:</span>{' '}
                  {selectedBody.rotationPeriod}
                </p>
                <p>
                  <span className="text-slate-400">Kala Revolusi:</span>{' '}
                  {selectedBody.revolutionPeriod}
                </p>
              </div>
            </div>
          </div>

          {/* Hasil Pengecekan Teknis Project Scratch 1443969240 */}
          <div className="glass-card rounded-3xl p-5 border border-indigo-500/30 space-y-2">
            <div className="flex items-center gap-2 text-indigo-200 font-display font-bold text-base">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Catatan Teknis Project Scratch (1443969240)</span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              Berdasarkan pemeriksaan script proyek Scratch 1443969240: pada
              menu <em>Revolusi</em> memang hanya menampilkan Matahari dan Bumi,
              sedangkan pada menu <em>Planet</em>, sprite Saturnus &amp; Neptunus
              belum memiliki blok tampilan aktif serta embed Scratch resmi sering
              terkena batas akses (429) atau rasio terpotong di HP. Gunakan{' '}
              <strong>Simulasi Orbit 8 Planet</strong> atau server{' '}
              <strong>TurboWarp</strong> di atas agar Matahari dan seluruh 8
              planet tampil penuh dan akurat.
            </p>
          </div>
        </div>
      </div>

      <PageNavFooter
        currentPage="simulasi"
        prevPage={{ id: 'materi', label: 'Materi' }}
        nextPage={{ id: 'evaluasi', label: 'Evaluasi' }}
        isCompleted={isCompleted}
        onToggleComplete={onToggleComplete}
        onNavigate={onNavigate}
      />
    </div>
  );
}
