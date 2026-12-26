import React from 'react';
import { StudioOrnateThemeId } from '../types';

export interface OrnateThemeVisualSpec {
  id: StudioOrnateThemeId;
  eyebrow: string;
  ribbonDefault: string;
  tagline: string;
  primary: string;
  secondary: string;
  gold: string;
  goldSoft: string;
  cardFill: string;
  cardInnerGlow: string;
  borderOuter: string;
  borderInner: string;
  isLight: boolean;
}

export const ORNATE_THEME_SPECS: Record<StudioOrnateThemeId, OrnateThemeVisualSpec> = {
  'celestial-atelier': {
    id: 'celestial-atelier',
    eyebrow: 'ASTRAL OBSERVATORY · GILDED COMPASS',
    ribbonDefault: 'หอสมุดดาราศาสตร์แห่งทีมเอเจนต์',
    tagline: '“ทุกไอเดีย โคจรประสานกันดุจกลุ่มดาวบนแผ่นฟ้าทองคำ”',
    primary: '#f4ca73',
    secondary: '#93c5fd',
    gold: '#e8bd6a',
    goldSoft: 'rgba(232, 189, 106, 0.36)',
    cardFill: 'rgba(13, 20, 48, 0.78)',
    cardInnerGlow: 'rgba(244, 202, 115, 0.14)',
    borderOuter: 'rgba(232, 189, 106, 0.62)',
    borderInner: 'rgba(232, 189, 106, 0.34)',
    isLight: false,
  },
  'botanical-noir': {
    id: 'botanical-noir',
    eyebrow: 'EMERALD CONSERVATORY · BOTANICAL ATELIER',
    ribbonDefault: 'เรือนกระจกมรกตแห่งงานสร้างสรรค์',
    tagline: '“ทุกผลงาน เติบโตงดงามท่ามกลางเรือนกระจกมรกตและลายทอง”',
    primary: '#6ee7b7',
    secondary: '#e9c882',
    gold: '#dfc07c',
    goldSoft: 'rgba(223, 192, 124, 0.35)',
    cardFill: 'rgba(8, 28, 22, 0.80)',
    cardInnerGlow: 'rgba(110, 231, 183, 0.13)',
    borderOuter: 'rgba(223, 192, 124, 0.58)',
    borderInner: 'rgba(110, 231, 183, 0.32)',
    isLight: false,
  },
  'kyoto-sakura': {
    id: 'kyoto-sakura',
    eyebrow: 'MOONLIT BLOSSOM · KYOTO PAVILION',
    ribbonDefault: 'ศาลาซากุระยามค่ำแห่งสตูดิโอ',
    tagline: '“ทุกบทสนทนา ล้วนจารึกไว้ดุจหน้ากระดาษทองคำใต้กลีบซากุระ”',
    primary: '#ffadc6',
    secondary: '#f7c87c',
    gold: '#e8be7d',
    goldSoft: 'rgba(232, 190, 125, 0.36)',
    cardFill: 'rgba(42, 14, 34, 0.80)',
    cardInnerGlow: 'rgba(255, 173, 198, 0.15)',
    borderOuter: 'rgba(232, 190, 125, 0.62)',
    borderInner: 'rgba(255, 173, 198, 0.38)',
    isLight: false,
  },
  'porcelain-gilded': {
    id: 'porcelain-gilded',
    eyebrow: 'ROYAL PORCELAIN · GILDED GALLERY',
    ribbonDefault: 'หอศิลป์พอร์ซเลนทองแห่งงานสร้างสรรค์',
    tagline: '“ทุกต้นฉบับ ถูกรังสรรค์ประณีตดุจงานสลักลายทองบนกระเบื้องงาช้าง”',
    primary: '#b97a1e',
    secondary: '#0f766e',
    gold: '#c1872f',
    goldSoft: 'rgba(193, 135, 47, 0.35)',
    cardFill: 'rgba(255, 251, 243, 0.86)',
    cardInnerGlow: 'rgba(193, 135, 47, 0.12)',
    borderOuter: 'rgba(193, 135, 47, 0.62)',
    borderInner: 'rgba(15, 118, 110, 0.28)',
    isLight: true,
  },
};

/* ============================================================================
   1. SCULPTED MULTI-LAYERED SVG ARTWORK PRIMITIVES
   ============================================================================ */

/** Sculpted 5-petal notched Sakura Blossom with gradient shading & glowing stamens */
const SakuraFlowerSvg: React.FC<{
  uid: string;
  size?: number;
  className?: string;
}> = ({ uid, size = 48, className }) => {
  const petalAngles = [0, 72, 144, 216, 288];
  const stamenAngles = [18, 54, 90, 126, 162, 198, 234, 270, 306, 342];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`sakura-p-${uid}`} cx="50%" cy="85%" r="85%">
          <stop offset="0%" stopColor="#d9467b" />
          <stop offset="34%" stopColor="#f993b8" />
          <stop offset="76%" stopColor="#ffd7e5" />
          <stop offset="100%" stopColor="#fff7fa" />
        </radialGradient>
        <radialGradient id={`sakura-c-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff5cc" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#be185d" />
        </radialGradient>
      </defs>
      {/* 5 Tapered Notched Sakura Petals */}
      {petalAngles.map((deg) => (
        <g key={deg} transform={`rotate(${deg} 50 50)`}>
          <path
            d="M50 48 C40 36 33 20 42 10 C45 7 48.2 11 50 15 C51.8 11 55 7 58 10 C67 20 60 36 50 48 Z"
            fill={`url(#sakura-p-${uid})`}
            stroke="#fff0f5"
            strokeOpacity="0.65"
            strokeWidth="0.7"
          />
          {/* Subtle inner petal rib */}
          <path
            d="M50 45 L50 22"
            stroke="#be185d"
            strokeOpacity="0.28"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        </g>
      ))}
      {/* Golden Radiating Stamens */}
      {stamenAngles.map((deg, i) => (
        <g key={deg} transform={`rotate(${deg} 50 50)`}>
          <line
            x1="50"
            y1="50"
            x2="50"
            y2={i % 2 === 0 ? 34 : 37}
            stroke="#fde68a"
            strokeWidth="0.85"
            strokeOpacity="0.9"
          />
          <circle cx="50" cy={i % 2 === 0 ? 33 : 36} r="1.45" fill="#fef08a" />
        </g>
      ))}
      <circle cx="50" cy="50" r="5.2" fill={`url(#sakura-c-${uid})`} />
      <circle cx="50" cy="50" r="2.2" fill="#fffbeb" />
    </svg>
  );
};

/** Sculpted Faceted Celestial Sunburst + Crescent Medallion */
const CelestialStarSvg: React.FC<{
  uid: string;
  size?: number;
  className?: string;
}> = ({ uid, size = 48, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`cel-g1-${uid}`} x1="12" y1="10" x2="88" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fff3c4" />
        <stop offset="48%" stopColor="#f0c164" />
        <stop offset="100%" stopColor="#b07a24" />
      </linearGradient>
      <linearGradient id={`cel-g2-${uid}`} x1="80" y1="14" x2="20" y2="86" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#dbeafe" />
        <stop offset="55%" stopColor="#7dd3fc" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
    </defs>
    {/* Outer engraved astrolabe ring */}
    <circle cx="50" cy="50" r="41" stroke={`url(#cel-g1-${uid})`} strokeWidth="1.2" strokeDasharray="3 4" opacity="0.85" />
    <circle cx="50" cy="50" r="33" stroke={`url(#cel-g2-${uid})`} strokeWidth="0.9" opacity="0.7" />
    {/* Diagonal Secondary Rays */}
    {[45, 135, 225, 315].map((deg) => (
      <path
        key={deg}
        d="M50 18 L54.5 45.5 L50 50 L45.5 45.5 Z"
        transform={`rotate(${deg} 50 50)`}
        fill={`url(#cel-g2-${uid})`}
        fillOpacity="0.85"
      />
    ))}
    {/* Cardinal Faceted Gold Star Points */}
    {[0, 90, 180, 270].map((deg) => (
      <g key={deg} transform={`rotate(${deg} 50 50)`}>
        <path d="M50 7 L56.5 43.5 L50 50 Z" fill={`url(#cel-g1-${uid})`} />
        <path d="M50 7 L43.5 43.5 L50 50 Z" fill="#fff7d6" fillOpacity="0.92" />
      </g>
    ))}
    {/* Center Jewel & Orbital Dots */}
    <circle cx="50" cy="50" r="8" fill="#172554" stroke={`url(#cel-g1-${uid})`} strokeWidth="1.8" />
    <circle cx="50" cy="50" r="3.6" fill="#fef3c7" />
    <circle cx="50" cy="9" r="2" fill="#fffbeb" />
    <circle cx="91" cy="50" r="2" fill="#93c5fd" />
    <circle cx="50" cy="91" r="2" fill="#fffbeb" />
    <circle cx="9" cy="50" r="2" fill="#93c5fd" />
  </svg>
);

/** Sculpted Botanical Golden Lotus & Emerald Fern Crest */
const BotanicalCrestSvg: React.FC<{
  uid: string;
  size?: number;
  className?: string;
}> = ({ uid, size = 48, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`bot-leaf-${uid}`} x1="15" y1="15" x2="85" y2="85" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#d1fae5" />
        <stop offset="45%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
      <linearGradient id={`bot-gold-${uid}`} x1="20" y1="10" x2="80" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="50%" stopColor="#e6c37a" />
        <stop offset="100%" stopColor="#9a6b24" />
      </linearGradient>
    </defs>
    {/* Wreath Ring */}
    <circle cx="50" cy="50" r="40" stroke={`url(#bot-gold-${uid})`} strokeWidth="1.15" strokeDasharray="4 4" opacity="0.85" />
    {/* Outer Emerald Leaves */}
    {[-54, -26, 26, 54].map((deg) => (
      <path
        key={deg}
        d="M50 74 C36 56 36 30 50 14 C64 30 64 56 50 74 Z"
        transform={`rotate(${deg} 50 56)`}
        fill={`url(#bot-leaf-${uid})`}
        fillOpacity="0.82"
        stroke="#ecfdf5"
        strokeOpacity="0.5"
        strokeWidth="0.8"
      />
    ))}
    {/* Center Golden Lotus Crown */}
    <path
      d="M50 76 C38 56 38 28 50 10 C62 28 62 56 50 76 Z"
      fill={`url(#bot-gold-${uid})`}
      stroke="#fffbeb"
      strokeWidth="0.9"
    />
    <path d="M50 70 L50 18" stroke="#fef3c7" strokeWidth="1" opacity="0.85" />
    {/* Dewdrop Pearl */}
    <circle cx="50" cy="56" r="4.5" fill="#ecfdf5" stroke={`url(#bot-gold-${uid})`} strokeWidth="1.4" />
    <path d="M30 78 Q50 86 70 78" stroke={`url(#bot-gold-${uid})`} strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** Sculpted Royal Porcelain Gilded Filigree Compass Rose */
const PorcelainRoseSvg: React.FC<{
  uid: string;
  size?: number;
  className?: string;
}> = ({ uid, size = 48, className }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`por-gold-${uid}`} x1="15" y1="10" x2="85" y2="90" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f3d08b" />
        <stop offset="50%" stopColor="#b97a1e" />
        <stop offset="100%" stopColor="#7c4a0d" />
      </linearGradient>
      <linearGradient id={`por-teal-${uid}`} x1="20" y1="15" x2="80" y2="85" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#5eead4" />
        <stop offset="50%" stopColor="#0f766e" />
        <stop offset="100%" stopColor="#134e4a" />
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="40" stroke={`url(#por-gold-${uid})`} strokeWidth="1.3" />
    <circle cx="50" cy="50" r="34" stroke={`url(#por-teal-${uid})`} strokeWidth="0.85" strokeDasharray="3 4" />
    {/* Baroque 8-Petal Filigree */}
    {[45, 135, 225, 315].map((deg) => (
      <path
        key={deg}
        d="M50 50 C42 36 42 22 50 15 C58 22 58 36 50 50 Z"
        transform={`rotate(${deg} 50 50)`}
        fill={`url(#por-teal-${uid})`}
        fillOpacity="0.86"
        stroke="#fef9ee"
        strokeWidth="0.7"
      />
    ))}
    {[0, 90, 180, 270].map((deg) => (
      <path
        key={deg}
        d="M50 50 C43 34 44 18 50 8 C56 18 57 34 50 50 Z"
        transform={`rotate(${deg} 50 50)`}
        fill={`url(#por-gold-${uid})`}
        stroke="#fffbeb"
        strokeWidth="0.8"
      />
    ))}
    <circle cx="50" cy="50" r="7.5" fill="#fffcf5" stroke={`url(#por-gold-${uid})`} strokeWidth="1.8" />
    <circle cx="50" cy="50" r="3.2" fill={`url(#por-teal-${uid})`} />
  </svg>
);

export const OrnateThemeEmblem: React.FC<{
  theme: StudioOrnateThemeId;
  size?: number;
  uid?: string;
  className?: string;
}> = ({ theme, size = 48, uid = 'em', className }) => {
  if (theme === 'kyoto-sakura') return <SakuraFlowerSvg uid={uid} size={size} className={className} />;
  if (theme === 'botanical-noir') return <BotanicalCrestSvg uid={uid} size={size} className={className} />;
  if (theme === 'porcelain-gilded') return <PorcelainRoseSvg uid={uid} size={size} className={className} />;
  return <CelestialStarSvg uid={uid} size={size} className={className} />;
};

/* ============================================================================
   2. CORNER BOUQUET / FILIGREE CLUSTER (Mirrored neatly across all 4 corners!)
   ============================================================================ */

export const OrnateCornerFlourish: React.FC<{
  theme: StudioOrnateThemeId;
  corner: 'tl' | 'tr' | 'bl' | 'br';
  size?: 'sm' | 'md';
  uid?: string;
}> = ({ theme, corner, size = 'md', uid = 'cf' }) => {
  const spec = ORNATE_THEME_SPECS[theme];
  const dim = size === 'sm' ? 'h-12 w-12' : 'h-16 w-16 sm:h-[74px] sm:w-[74px]';
  const posClass =
    corner === 'tl'
      ? '-top-1 -left-1'
      : corner === 'tr'
      ? '-top-1 -right-1'
      : corner === 'bl'
      ? '-bottom-1 -left-1'
      : '-bottom-1 -right-1';
  const flipTransform =
    corner === 'tl'
      ? ''
      : corner === 'tr'
      ? 'scaleX(-1)'
      : corner === 'bl'
      ? 'scaleY(-1)'
      : 'scale(-1, -1)';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute ${posClass} ${dim} z-20 select-none`}
      style={{ transform: flipTransform }}
    >
      <svg viewBox="0 0 90 90" className="h-full w-full overflow-visible" fill="none">
        <defs>
          <linearGradient id={`cf-gold-${uid}-${corner}`} x1="0" y1="0" x2="80" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff4d2" />
            <stop offset="50%" stopColor={spec.gold} />
            <stop offset="100%" stopColor={spec.primary} />
          </linearGradient>
        </defs>

        {/* Sweeping Gilded Bracket Vine */}
        <path
          d="M8 78 C8 44 10 22 18 14 C26 6 48 6 82 8"
          stroke={`url(#cf-gold-${uid}-${corner})`}
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M15 62 C15 36 18 24 24 18 C30 12 44 12 66 13"
          stroke={spec.gold}
          strokeOpacity="0.55"
          strokeWidth="0.9"
          strokeDasharray="3 4"
        />

        {/* Theme-Specific Illustrated Corner Motif */}
        {theme === 'kyoto-sakura' && (
          <>
            {/* Slender Golden Leaves */}
            <path d="M22 18 C34 8 48 8 54 14 C44 19 32 22 22 18 Z" fill="#f7c87c" fillOpacity="0.55" />
            <path d="M16 26 C8 38 8 52 14 58 C20 48 22 36 16 26 Z" fill="#f7c87c" fillOpacity="0.55" />
            {/* Primary Corner Sakura + Companion Bud */}
            <g transform="translate(8, 8)">
              <SakuraFlowerSvg uid={`${uid}-${corner}-a`} size={34} />
            </g>
            <g transform="translate(36, 4) rotate(20)">
              <SakuraFlowerSvg uid={`${uid}-${corner}-b`} size={22} />
            </g>
            <g transform="translate(5, 36) rotate(-18)">
              <SakuraFlowerSvg uid={`${uid}-${corner}-c`} size={20} />
            </g>
            <circle cx="64" cy="11" r="2.2" fill="#ffd7e5" />
            <circle cx="11" cy="64" r="2.2" fill="#ffd7e5" />
          </>
        )}

        {theme === 'celestial-atelier' && (
          <>
            {/* Art-Deco Filigree Fan + Starburst */}
            <path d="M12 12 L42 12 L12 42 Z" fill={spec.gold} fillOpacity="0.12" />
            <path d="M14 48 C18 32 32 18 48 14" stroke={spec.secondary} strokeWidth="1" opacity="0.7" />
            <g transform="translate(7, 7)">
              <CelestialStarSvg uid={`${uid}-${corner}-a`} size={30} />
            </g>
            {/* Orbiting Crescent & Star Gems */}
            <path d="M52 10 A5.5 5.5 0 1 0 52 21 A4.2 4.2 0 1 1 52 10 Z" fill="#f4ca73" />
            <path d="M16 54 L18 59 L23 61 L18 63 L16 68 L14 63 L9 61 L14 59 Z" fill="#93c5fd" />
            <circle cx="68" cy="10" r="2" fill="#fff3c4" />
          </>
        )}

        {theme === 'botanical-noir' && (
          <>
            {/* Curled Botanical Fern & Acanthus Leaves */}
            <path d="M18 20 C34 8 54 6 70 14 C56 22 36 26 18 20 Z" fill="#34d399" fillOpacity="0.48" stroke="#d1fae5" strokeOpacity="0.65" strokeWidth="0.7" />
            <path d="M18 20 C8 36 6 56 14 72 C22 56 26 38 18 20 Z" fill="#34d399" fillOpacity="0.48" stroke="#d1fae5" strokeOpacity="0.65" strokeWidth="0.7" />
            <path d="M22 22 C36 22 48 28 54 38 C42 38 30 34 22 22 Z" fill="#e9c882" fillOpacity="0.52" stroke="#fef3c7" strokeOpacity="0.6" strokeWidth="0.7" />
            <g transform="translate(6, 6)">
              <BotanicalCrestSvg uid={`${uid}-${corner}-a`} size={30} />
            </g>
            <circle cx="66" cy="12" r="2.2" fill="#e9c882" />
            <circle cx="12" cy="66" r="2.2" fill="#6ee7b7" />
          </>
        )}

        {theme === 'porcelain-gilded' && (
          <>
            {/* Classical Baroque Scroll & Teal Leaf */}
            <path d="M18 20 C34 9 54 10 68 18 C54 22 36 25 18 20 Z" fill="#0f766e" fillOpacity="0.34" stroke="#0f766e" strokeWidth="0.75" />
            <path d="M18 20 C9 36 10 56 18 70 C23 56 25 38 18 20 Z" fill="#0f766e" fillOpacity="0.34" stroke="#0f766e" strokeWidth="0.75" />
            <g transform="translate(6, 6)">
              <PorcelainRoseSvg uid={`${uid}-${corner}-a`} size={30} />
            </g>
            <circle cx="64" cy="12" r="2.3" fill="#c1872f" />
            <circle cx="12" cy="64" r="2.3" fill="#0f766e" />
          </>
        )}
      </svg>
    </div>
  );
};

/* ============================================================================
   3. SCULPTED RIBBON BANNER (◆ Label ◆)
   ============================================================================ */

export const OrnateRibbonBadge: React.FC<{
  theme: StudioOrnateThemeId;
  label: string;
}> = ({ theme, label }) => {
  const spec = ORNATE_THEME_SPECS[theme];
  return (
    <div className="inline-flex items-center justify-center max-w-full">
      {/* Left Ribbon Tail */}
      <svg className="h-7 w-7 -mr-2 shrink-0" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M28 4 H4 L11 14 L4 24 H28 Z"
          fill={spec.isLight ? 'rgba(193,135,47,0.16)' : 'rgba(255,255,255,0.06)'}
          stroke={spec.borderOuter}
          strokeWidth="1"
        />
      </svg>
      {/* Center Ribbon Plate */}
      <div
        className="relative z-10 inline-flex items-center gap-2.5 rounded-sm border px-4 py-1 text-[11.5px] font-medium tracking-wide"
        style={{
          backgroundColor: spec.isLight ? 'rgba(255,251,243,0.92)' : 'rgba(18, 10, 24, 0.72)',
          borderColor: spec.borderOuter,
          color: spec.isLight ? '#4a3519' : '#f8ece4',
          boxShadow: `0 4px 14px -4px rgba(0,0,0,0.38), inset 0 1px 0 ${spec.goldSoft}`,
        }}
      >
        <span style={{ color: spec.gold }} className="text-[9px]" aria-hidden="true">
          ◆
        </span>
        <span className="truncate">{label}</span>
        <span style={{ color: spec.gold }} className="text-[9px]" aria-hidden="true">
          ◆
        </span>
      </div>
      {/* Right Ribbon Tail */}
      <svg className="h-7 w-7 -ml-2 shrink-0" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path
          d="M0 4 H24 L17 14 L24 24 H0 Z"
          fill={spec.isLight ? 'rgba(193,135,47,0.16)' : 'rgba(255,255,255,0.06)'}
          stroke={spec.borderOuter}
          strokeWidth="1"
        />
      </svg>
    </div>
  );
};

/* ============================================================================
   4. MUSEUM-GRADE ORNATE HERO FRAME (Top Winged Medallion + Double Border + 4 Corners)
   ============================================================================ */

export const OrnateHeroFrame: React.FC<{
  theme: StudioOrnateThemeId;
  uid?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ theme, uid = 'hero', className = '', children }) => {
  const spec = ORNATE_THEME_SPECS[theme];

  return (
    <div className={`relative mt-7 ${className}`}>
      {/* Top-Center Winged Crest Medallion (breaks across top border!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -top-7 z-30 flex -translate-x-1/2 items-center"
      >
        {/* Left Winged Marquise Bracket */}
        <div
          className="flex h-8 w-14 sm:w-16 items-center justify-center rounded-l-full rounded-r-sm border pr-2 -mr-2.5 backdrop-blur-md"
          style={{
            backgroundColor: spec.cardFill,
            borderColor: spec.borderOuter,
            boxShadow: `inset 0 1px 0 ${spec.goldSoft}`,
          }}
        >
          <OrnateThemeEmblem theme={theme} size={22} uid={`${uid}-lw`} />
        </div>

        {/* Center Sculpted Medallion Ring */}
        <div
          className="relative z-10 grid h-14 w-14 sm:h-16 sm:w-16 place-items-center rounded-full border-2 shadow-xl backdrop-blur-md"
          style={{
            background: spec.isLight
              ? 'radial-gradient(circle, #fffdf8 0%, #f5ead4 100%)'
              : `radial-gradient(circle, ${spec.cardFill} 0%, rgba(10,8,16,0.96) 100%)`,
            borderColor: spec.gold,
            boxShadow: `0 0 24px ${spec.primary}44, inset 0 0 0 3px ${spec.borderInner}`,
          }}
        >
          <OrnateThemeEmblem theme={theme} size={46} uid={`${uid}-center`} />
        </div>

        {/* Right Winged Marquise Bracket */}
        <div
          className="flex h-8 w-14 sm:w-16 items-center justify-center rounded-r-full rounded-l-sm border pl-2 -ml-2.5 backdrop-blur-md"
          style={{
            backgroundColor: spec.cardFill,
            borderColor: spec.borderOuter,
            boxShadow: `inset 0 1px 0 ${spec.goldSoft}`,
          }}
        >
          <OrnateThemeEmblem theme={theme} size={22} uid={`${uid}-rw`} />
        </div>
      </div>

      {/* Outer Gilded Frame Container */}
      <div
        className="relative rounded-[26px] border p-1.5 backdrop-blur-xl"
        style={{
          borderColor: spec.borderOuter,
          background: spec.isLight
            ? 'linear-gradient(160deg, rgba(255,252,245,0.78), rgba(246,238,220,0.68))'
            : 'linear-gradient(160deg, rgba(255,255,255,0.06), rgba(0,0,0,0.28))',
          boxShadow: `0 20px 50px -18px rgba(0,0,0,0.65), 0 0 0 1px ${spec.goldSoft}`,
        }}
      >
        {/* 4 Illustrated Corner Flourishes */}
        <OrnateCornerFlourish theme={theme} corner="tl" uid={`${uid}-c`} />
        <OrnateCornerFlourish theme={theme} corner="tr" uid={`${uid}-c`} />
        <OrnateCornerFlourish theme={theme} corner="bl" uid={`${uid}-c`} />
        <OrnateCornerFlourish theme={theme} corner="br" uid={`${uid}-c`} />

        {/* Left & Right Mid-Edge Accent Jewels */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-3 top-1/2 -translate-y-1/2 z-20 hidden sm:block"
        >
          <OrnateThemeEmblem theme={theme} size={26} uid={`${uid}-side-l`} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-3 top-1/2 -translate-y-1/2 z-20 hidden sm:block"
        >
          <OrnateThemeEmblem theme={theme} size={26} uid={`${uid}-side-r`} />
        </div>

        {/* Inner Double-Bordered Velvet Chamber */}
        <div
          className="relative overflow-hidden rounded-[20px] border px-5 pt-11 pb-6 sm:px-8 sm:pt-12 sm:pb-7"
          style={{
            backgroundColor: spec.cardFill,
            borderColor: spec.borderInner,
            boxShadow: `inset 0 0 42px ${spec.cardInnerGlow}`,
          }}
        >
          {/* Large Soft Watermark Silhouette inside Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-12 top-6 opacity-[0.09] select-none"
          >
            <OrnateThemeEmblem theme={theme} size={180} uid={`${uid}-wm1`} />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-10 opacity-[0.11] select-none"
          >
            <OrnateThemeEmblem theme={theme} size={200} uid={`${uid}-wm2`} />
          </div>

          <div className="relative z-10">{children}</div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. ORNATE SECTION CARD (Matching Double-Framed Card with Top-Right Flourish)
   ============================================================================ */

export const OrnateSectionCard: React.FC<{
  theme: StudioOrnateThemeId;
  uid?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ theme, uid = 'sec', className = '', children }) => {
  const spec = ORNATE_THEME_SPECS[theme];
  return (
    <div
      className={`relative rounded-[20px] border p-1 backdrop-blur-lg ${className}`}
      style={{
        borderColor: spec.borderOuter,
        background: spec.isLight
          ? 'rgba(255,252,245,0.58)'
          : 'rgba(255,255,255,0.035)',
        boxShadow: `0 12px 32px -16px rgba(0,0,0,0.55)`,
      }}
    >
      <OrnateCornerFlourish theme={theme} corner="tr" size="sm" uid={`${uid}-sc`} />
      <div
        className="relative rounded-[16px] border p-4 sm:p-5"
        style={{
          backgroundColor: spec.cardFill,
          borderColor: spec.borderInner,
          boxShadow: `inset 0 1px 0 ${spec.goldSoft}`,
        }}
      >
        {children}
      </div>
    </div>
  );
};
