import React from 'react';
import { StudioLayoutStyle, StudioOrnateThemeId } from '../types';
import { ORNATE_THEME_SPECS, OrnateThemeEmblem } from './OrnateSvgArt';

interface StudioDecorBackdropProps {
  layoutStyle: StudioLayoutStyle;
  ornateTheme: StudioOrnateThemeId;
}

/**
 * Painterly bokeh + illustrated ambient SVG backdrop & gilded edge frame
 * for Ornate layout style. Renders null in 'clean' mode for zero overhead.
 */
export const StudioDecorBackdrop: React.FC<StudioDecorBackdropProps> = ({
  layoutStyle,
  ornateTheme,
}) => {
  if (layoutStyle !== 'ornate') return null;

  const spec = ORNATE_THEME_SPECS[ornateTheme];

  return (
    <>
      {/* ====================================================================
          LAYER 1: Painterly Bokeh Atmosphere + Illustrated Ambient Silhouettes
          ==================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        {ornateTheme === 'kyoto-sakura' && (
          <>
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(155deg, #271022 0%, #3a1932 36%, #241020 68%, #2e1d20 100%)',
              }}
            />
            {/* Dreamy Soft Bokeh Orbs (Warm Rose + Golden Lantern + Dusk Plum) */}
            <div className="absolute -top-20 -right-16 h-96 w-96 rounded-full bg-[#f472b6]/25 blur-3xl" />
            <div className="absolute top-[28%] -left-24 h-80 w-80 rounded-full bg-[#fbbf6a]/18 blur-3xl" />
            <div className="absolute -bottom-24 right-[15%] h-96 w-96 rounded-full bg-[#fda4af]/18 blur-3xl" />
            <div className="absolute bottom-[10%] left-[25%] h-64 w-64 rounded-full bg-[#f59e0b]/14 blur-3xl" />

            {/* Soft Illustrated Ambient Sakura Silhouettes */}
            <div className="absolute -right-12 -top-8 opacity-35">
              <OrnateThemeEmblem theme="kyoto-sakura" size={260} uid="bg-sak-1" />
            </div>
            <div className="absolute -left-16 bottom-12 opacity-28">
              <OrnateThemeEmblem theme="kyoto-sakura" size={230} uid="bg-sak-2" />
            </div>
            {/* Drifting Glowing Petals & Golden Dust */}
            <svg className="absolute inset-0 h-full w-full opacity-55" viewBox="0 0 1200 800" fill="none" preserveAspectRatio="xMidYMid slice">
              <path d="M180 140 C190 126 208 128 212 142 C198 148 186 148 180 140 Z" fill="#ffd1e1" fillOpacity="0.65" />
              <path d="M880 260 C892 246 912 248 916 262 C902 268 888 268 880 260 Z" fill="#ffadc6" fillOpacity="0.55" />
              <path d="M420 620 C432 608 450 610 454 624 C440 630 428 630 420 620 Z" fill="#ffd1e1" fillOpacity="0.55" />
              <path d="M1010 580 C1022 568 1038 570 1042 584 C1028 590 1018 590 1010 580 Z" fill="#f7c87c" fillOpacity="0.5" />
              <circle cx="310" cy="220" r="2.2" fill="#fef3c7" fillOpacity="0.7" />
              <circle cx="720" cy="140" r="1.8" fill="#ffd1e1" fillOpacity="0.7" />
              <circle cx="960" cy="430" r="2.4" fill="#fef3c7" fillOpacity="0.6" />
              <circle cx="240" cy="520" r="2" fill="#ffadc6" fillOpacity="0.65" />
            </svg>
          </>
        )}

        {ornateTheme === 'celestial-atelier' && (
          <>
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(155deg, #090e26 0%, #16214c 42%, #0e1638 75%, #191736 100%)',
              }}
            />
            <div className="absolute -top-24 -right-20 h-96 w-96 rounded-full bg-[#f4ca73]/22 blur-3xl" />
            <div className="absolute top-[30%] -left-24 h-80 w-80 rounded-full bg-[#60a5fa]/20 blur-3xl" />
            <div className="absolute -bottom-24 right-[18%] h-96 w-96 rounded-full bg-[#818cf8]/18 blur-3xl" />

            {/* Rotating Grand Celestial Medallion Silhouette */}
            <div className="studio-spin-slow absolute -right-24 -top-20 opacity-35">
              <OrnateThemeEmblem theme="celestial-atelier" size={320} uid="bg-cel-1" />
            </div>
            <div className="absolute -left-16 bottom-10 opacity-28">
              <OrnateThemeEmblem theme="celestial-atelier" size={230} uid="bg-cel-2" />
            </div>
            {/* Fine Constellation Map */}
            <svg className="absolute inset-0 h-full w-full opacity-55" viewBox="0 0 1200 800" fill="none" preserveAspectRatio="xMidYMid slice">
              <path d="M90 660 L210 560 L340 600 L460 490 L580 530" stroke="#f4ca73" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 5" />
              {[
                [90, 660, 3], [210, 560, 4], [340, 600, 2.5], [460, 490, 4.2], [580, 530, 2.5],
                [240, 140, 2], [480, 90, 1.8], [760, 190, 2.4], [990, 320, 2], [860, 680, 2.6],
              ].map(([cx, cy, r], i) => (
                <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 === 0 ? '#fef3c7' : '#93c5fd'} fillOpacity="0.8" />
              ))}
            </svg>
          </>
        )}

        {ornateTheme === 'botanical-noir' && (
          <>
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(155deg, #051c16 0%, #0e3328 40%, #07221b 75%, #16241b 100%)',
              }}
            />
            <div className="absolute -top-24 -left-16 h-96 w-96 rounded-full bg-[#34d399]/22 blur-3xl" />
            <div className="absolute bottom-[10%] -right-20 h-96 w-96 rounded-full bg-[#e9c882]/20 blur-3xl" />
            <div className="absolute top-[42%] left-[32%] h-72 w-72 rounded-full bg-[#10b981]/14 blur-3xl" />

            <div className="absolute -right-14 -top-10 opacity-34">
              <OrnateThemeEmblem theme="botanical-noir" size={280} uid="bg-bot-1" />
            </div>
            <div className="absolute -left-16 bottom-8 opacity-28">
              <OrnateThemeEmblem theme="botanical-noir" size={240} uid="bg-bot-2" />
            </div>
            {/* Conservatory Arch Framing */}
            <svg className="absolute inset-0 h-full w-full opacity-35" viewBox="0 0 1200 800" fill="none" preserveAspectRatio="xMidYMid slice">
              <path d="M120 800 V280 C120 120 260 40 420 40 C580 40 720 120 720 280 V800" stroke="#e9c882" strokeWidth="1" strokeDasharray="5 7" />
              <circle cx="280" cy="240" r="2.2" fill="#d1fae5" fillOpacity="0.7" />
              <circle cx="880" cy="340" r="2.4" fill="#fef3c7" fillOpacity="0.65" />
              <circle cx="620" cy="640" r="2" fill="#6ee7b7" fillOpacity="0.7" />
            </svg>
          </>
        )}

        {ornateTheme === 'porcelain-gilded' && (
          <>
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(155deg, #f9f3e6 0%, #efe4cc 45%, #f6efe0 78%, #ebe3d0 100%)',
              }}
            />
            <div className="absolute -top-24 -right-16 h-96 w-96 rounded-full bg-[#d99b38]/22 blur-3xl" />
            <div className="absolute bottom-[5%] -left-20 h-96 w-96 rounded-full bg-[#0f766e]/16 blur-3xl" />

            <div className="absolute -right-16 -top-12 opacity-30">
              <OrnateThemeEmblem theme="porcelain-gilded" size={290} uid="bg-por-1" />
            </div>
            <div className="absolute -left-14 bottom-10 opacity-26">
              <OrnateThemeEmblem theme="porcelain-gilded" size={230} uid="bg-por-2" />
            </div>
          </>
        )}
      </div>

      {/* ====================================================================
          LAYER 2: Delicate Gilded Top Specular Edge (non-blocking)
          ==================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[18] h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${spec.gold} 28%, ${spec.primary} 50%, ${spec.gold} 72%, transparent 100%)`,
        }}
      />
    </>
  );
};
