import { useEffect, useRef } from 'react';
import type { PageId } from '../utils/astroLogic';

interface CosmicBackdropProps {
  currentPage: PageId;
  reducedMotion: boolean;
}

const NEBULA_GALAXY_IMG =
  '/src/assets/images/cosmic_nebula_galaxy_1797220645792.jpg';
const SATURN_IMG =
  '/src/assets/images/planet_saturn_rings_1797220642589.jpg';
const EARTH_MOON_IMG =
  '/src/assets/images/planet_earth_moon_1797220643227.jpg';
const JUPITER_IMG =
  '/src/assets/images/planet_jupiter_storms_1797220644375.jpg';
const MARS_IMG =
  '/src/assets/images/planet_mars_red_1797220645019.jpg';
const SUN_IMG =
  '/src/assets/images/sun_solar_corona_1797220645510.jpg';

// Subtle rocky asteroid silhouette SVG (complementing NASA raster planets)
function AsteroidCluster({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 90"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <radialGradient id="rockGradA" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="55%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#1E293B" />
        </radialGradient>
        <radialGradient id="rockGradB" cx="30%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
      </defs>
      <path
        d="M28 24 L48 16 L66 26 L70 46 L52 58 L30 52 L20 38 Z"
        fill="url(#rockGradA)"
        opacity="0.72"
      />
      <circle cx="40" cy="34" r="4" fill="#334155" opacity="0.55" />
      <circle cx="54" cy="44" r="2.8" fill="#1E293B" opacity="0.6" />
      <path
        d="M84 56 L99 52 L108 64 L100 76 L85 73 L78 64 Z"
        fill="url(#rockGradB)"
        opacity="0.65"
      />
      <circle cx="94" cy="63" r="2.2" fill="#0F172A" opacity="0.55" />
      <circle cx="15" cy="70" r="3" fill="#94A3B8" opacity="0.45" />
    </svg>
  );
}

// Fine orbital research satellite silhouette
function SatelliteObject({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 110 70"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g opacity="0.78">
        {/* Solar panels */}
        <rect
          x="8"
          y="22"
          width="32"
          height="20"
          rx="2"
          fill="#1D4ED8"
          stroke="#38BDF8"
          strokeWidth="1.2"
        />
        <line x1="19" y1="22" x2="19" y2="42" stroke="#93C5FD" strokeWidth="0.7" />
        <line x1="29" y1="22" x2="29" y2="42" stroke="#93C5FD" strokeWidth="0.7" />
        <line x1="8" y1="32" x2="40" y2="32" stroke="#93C5FD" strokeWidth="0.7" />

        <rect
          x="70"
          y="22"
          width="32"
          height="20"
          rx="2"
          fill="#1D4ED8"
          stroke="#38BDF8"
          strokeWidth="1.2"
        />
        <line x1="81" y1="22" x2="81" y2="42" stroke="#93C5FD" strokeWidth="0.7" />
        <line x1="91" y1="22" x2="91" y2="42" stroke="#93C5FD" strokeWidth="0.7" />
        <line x1="70" y1="32" x2="102" y2="32" stroke="#93C5FD" strokeWidth="0.7" />

        {/* Connector strut & spacecraft bus */}
        <rect x="40" y="30" width="30" height="4" fill="#94A3B8" />
        <rect
          x="47"
          y="20"
          width="16"
          height="24"
          rx="3"
          fill="#E2E8F0"
          stroke="#64748B"
          strokeWidth="1"
        />
        <circle cx="55" cy="31" r="4" fill="#0EA5E9" />
        <path d="M51 44 L59 44 L61 52 L49 52 Z" fill="#F59E0B" opacity="0.85" />
      </g>
    </svg>
  );
}

export function CosmicBackdrop({ currentPage, reducedMotion }: CosmicBackdropProps) {
  const nebulaLayerRef = useRef<HTMLDivElement | null>(null);
  const planetsLayerRef = useRef<HTMLDivElement | null>(null);

  // Subtle GPU-composited scroll parallax (skipped if reducedMotion is enabled)
  useEffect(() => {
    if (reducedMotion) {
      if (nebulaLayerRef.current) {
        nebulaLayerRef.current.style.transform = 'translate3d(0, 0, 0) scale(1.06)';
      }
      if (planetsLayerRef.current) {
        planetsLayerRef.current.style.transform = 'translate3d(0, 0, 0)';
      }
      return;
    }

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const scrollY = window.scrollY || 0;
      const nebulaOffset = Math.min(80, scrollY * 0.045);
      const planetOffset = Math.min(110, scrollY * 0.075);

      if (nebulaLayerRef.current) {
        nebulaLayerRef.current.style.transform = `translate3d(0, -${nebulaOffset.toFixed(1)}px, 0) scale(1.06)`;
      }
      if (planetsLayerRef.current) {
        planetsLayerRef.current.style.transform = `translate3d(0, -${planetOffset.toFixed(1)}px, 0)`;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const isCalmFocusPage =
    currentPage === 'evaluasi' ||
    currentPage === 'pengaturan-link' ||
    currentPage === 'manajemen-guru';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
    >
      {/* Layer 0: Deep Midnight / Navy / Violet Gradient Base + Nebula & Spiral Galaxy */}
      <div
        ref={nebulaLayerRef}
        className="absolute inset-0 transition-transform duration-300 ease-out"
        style={{ transform: 'translate3d(0, 0, 0) scale(1.06)' }}
      >
        <img
          src={NEBULA_GALAXY_IMG}
          alt=""
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover mix-blend-screen transition-opacity duration-500 ${
            isCalmFocusPage ? 'opacity-20' : 'opacity-32'
          }`}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 20% 22%, rgba(56, 189, 248, 0.12), transparent 45%), radial-gradient(circle at 80% 72%, rgba(139, 92, 246, 0.16), transparent 48%), linear-gradient(180deg, rgba(3, 6, 18, 0.55) 0%, rgba(7, 11, 30, 0.42) 50%, rgba(3, 6, 18, 0.72) 100%)',
          }}
        />
      </div>

      {/* Layer 1: Dual-Depth Twinkling Starfields & Cosmic Dust */}
      <div
        className="absolute inset-0 animate-twinkle"
        style={{
          backgroundImage:
            'radial-gradient(1.3px 1.3px at 14% 18%, #ffffff, transparent), radial-gradient(1.8px 1.8px at 32% 74%, #7dd3fc, transparent), radial-gradient(1.4px 1.4px at 58% 26%, #fde68a, transparent), radial-gradient(1.6px 1.6px at 78% 62%, #ffffff, transparent), radial-gradient(1.3px 1.3px at 91% 14%, #c4b5fd, transparent), radial-gradient(1.5px 1.5px at 44% 88%, #ffffff, transparent)',
          backgroundSize: '420px 320px',
        }}
      />
      <div
        className="absolute inset-0 animate-twinkle-alt"
        style={{
          backgroundImage:
            'radial-gradient(1px 1px at 8% 48%, rgba(255,255,255,0.85), transparent), radial-gradient(1.5px 1.5px at 26% 12%, rgba(56,189,248,0.85), transparent), radial-gradient(1.2px 1.2px at 66% 82%, rgba(251,191,36,0.7), transparent), radial-gradient(1.6px 1.6px at 86% 36%, rgba(255,255,255,0.9), transparent), radial-gradient(1.1px 1.1px at 51% 54%, rgba(167,139,250,0.8), transparent)',
          backgroundSize: '540px 380px',
        }}
      />

      {/* Layer 2: Periodic Glowing Meteors & Comets */}
      {!reducedMotion && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="animate-meteor absolute top-[10%] right-[12%] w-36 h-[2px] rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(56,189,248,0.65) 40%, transparent 100%)',
              boxShadow: '0 0 10px rgba(56, 189, 248, 0.7)',
            }}
          />
          <div
            className="animate-meteor-delayed absolute top-[34%] right-[4%] w-28 h-[1.5px] rounded-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(254,240,138,0.95) 0%, rgba(245,158,11,0.5) 45%, transparent 100%)',
              boxShadow: '0 0 8px rgba(251, 191, 36, 0.55)',
            }}
          />
        </div>
      )}

      {/* Layer 3: Floating Realistic Celestial Bodies Customized Per Active Page */}
      <div
        ref={planetsLayerRef}
        className="absolute inset-0"
      >
        {currentPage === 'beranda' && (
          <>
            {/* Saturn with realistic rings - top right flank */}
            <div className="animate-drift-a absolute top-16 -right-14 sm:right-2 lg:right-6 w-40 sm:w-64 lg:w-80 opacity-45 sm:opacity-80">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(245, 158, 11, 0.16) 0%, transparent 68%)',
                }}
              />
              <img
                src={SATURN_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend-wide"
              />
            </div>

            {/* Earth + Moon - lower left flank (clear of hero body text) */}
            <div className="animate-drift-b absolute bottom-12 -left-14 sm:-left-6 lg:left-2 w-36 sm:w-44 lg:w-52 opacity-40 sm:opacity-70">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(6, 182, 212, 0.18) 0%, transparent 68%)',
                }}
              />
              <img
                src={EARTH_MOON_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>

            {/* Mars - lower right edge */}
            <div className="animate-drift-c hidden md:block absolute bottom-20 -right-8 lg:right-6 w-36 lg:w-44 opacity-60">
              <img
                src={MARS_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>

            {/* Orbiting Satellite in open sky between hero columns & Asteroid Cluster */}
            <SatelliteObject className="animate-satellite hidden lg:block absolute top-20 left-[44%] w-24 opacity-65" />
            <AsteroidCluster className="animate-drift-c hidden xl:block absolute top-[46%] left-[44%] w-20 opacity-50" />
          </>
        )}

        {currentPage === 'apersepsi' && (
          <>
            <div className="animate-drift-a absolute top-20 -right-12 sm:right-4 w-36 sm:w-56 opacity-40 sm:opacity-65">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, transparent 68%)',
                }}
              />
              <img
                src={EARTH_MOON_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
            <AsteroidCluster className="animate-drift-b hidden md:block absolute bottom-20 left-4 w-24 opacity-45" />
          </>
        )}

        {currentPage === 'video' && (
          <>
            {/* Placed gently in corners to keep full attention on the video player */}
            <div className="animate-drift-a absolute top-20 -right-14 sm:right-2 w-36 sm:w-56 opacity-35 sm:opacity-55">
              <img
                src={SATURN_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend-wide"
              />
            </div>
            <div className="animate-drift-c hidden lg:block absolute bottom-16 -left-8 w-36 opacity-45">
              <img
                src={MARS_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
          </>
        )}

        {currentPage === 'materi' && (
          <>
            <div className="animate-drift-c absolute top-16 -right-14 sm:right-4 w-36 sm:w-56 opacity-40 sm:opacity-68">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, transparent 68%)',
                }}
              />
              <img
                src={SUN_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
            <div className="animate-drift-b hidden md:block absolute top-[45%] -left-10 w-40 lg:w-48 opacity-55">
              <img
                src={JUPITER_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
            <div className="animate-drift-a hidden lg:block absolute bottom-14 right-6 w-48 opacity-50">
              <img
                src={SATURN_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend-wide"
              />
            </div>
          </>
        )}

        {currentPage === 'simulasi' && (
          <>
            <div className="animate-drift-c absolute top-16 -left-14 sm:-left-6 w-36 sm:w-48 opacity-35 sm:opacity-55">
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(245, 158, 11, 0.2) 0%, transparent 68%)',
                }}
              />
              <img
                src={SUN_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
            <div className="animate-drift-a absolute top-20 -right-14 sm:right-2 w-36 sm:w-56 opacity-40 sm:opacity-60">
              <img
                src={JUPITER_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
            <div className="animate-drift-b hidden md:block absolute bottom-16 right-4 w-48 opacity-55">
              <img
                src={SATURN_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend-wide"
              />
            </div>
            <SatelliteObject className="animate-satellite hidden lg:block absolute bottom-24 left-6 w-24 opacity-60" />
          </>
        )}

        {(currentPage === 'evaluasi' ||
          currentPage === 'pengaturan-link' ||
          currentPage === 'manajemen-guru') && (
          <>
            {/* Quiet, understated outer accents so quiz questions & answers keep full clarity */}
            <div className="animate-drift-b hidden md:block absolute top-24 -right-10 w-40 opacity-35">
              <img
                src={EARTH_MOON_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
            <div className="animate-drift-a hidden lg:block absolute bottom-20 -left-10 w-40 opacity-30">
              <img
                src={MARS_IMG}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-auto celestial-blend"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
