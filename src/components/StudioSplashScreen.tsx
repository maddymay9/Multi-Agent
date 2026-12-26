import React, { useEffect, useState } from 'react';
import { SplashMode, StudioLayoutStyle, StudioOrnateThemeId, StudioThemeId } from '../types';
import { getActiveVisualPalette } from '../data/themes';
import { APP_VERSION } from '../data/changelog';
import {
  ORNATE_THEME_SPECS,
  OrnateCornerFlourish,
  OrnateRibbonBadge,
  OrnateThemeEmblem,
} from './OrnateSvgArt';

interface StudioSplashScreenProps {
  mode: SplashMode;
  themeId: StudioThemeId;
  layoutStyle: StudioLayoutStyle;
  ornateTheme: StudioOrnateThemeId;
  idbReady: boolean;
  teamsCount: number;
  filesCount: number;
  onFinish: () => void;
}

export const StudioSplashScreen: React.FC<StudioSplashScreenProps> = ({
  mode,
  themeId,
  layoutStyle,
  ornateTheme,
  idbReady,
  teamsCount,
  filesCount,
  onFinish,
}) => {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [exiting, setExiting] = useState(false);

  const palette = getActiveVisualPalette(themeId, layoutStyle, ornateTheme);
  const isFast = mode === 'fast';
  const isOrnate = layoutStyle === 'ornate';
  const ornateSpec = ORNATE_THEME_SPECS[ornateTheme];

  const statusSteps = [
    { label: 'ทีม AI', detail: `เตรียมทีม AI (${teamsCount} ทีม)` },
    {
      label: 'Workbench',
      detail: idbReady
        ? `ซิงก์ไฟล์ Workbench (${filesCount} ไฟล์)`
        : 'กำลังเชื่อมต่อคลังไฟล์...',
    },
    { label: 'พร้อมลุย', detail: 'สตูดิโอพร้อมทำงานแล้ว' },
  ];

  useEffect(() => {
    if (mode === 'off') {
      onFinish();
      return;
    }

    const step1Delay = isFast ? 170 : 380;
    const step2Delay = isFast ? 350 : 780;
    const exitDelay = isFast ? 540 : 1220;
    const finishDelay = exitDelay + 280;

    const t1 = window.setTimeout(() => setPhaseIndex(1), step1Delay);
    const t2 = window.setTimeout(() => setPhaseIndex(2), step2Delay);
    const t3 = window.setTimeout(() => setExiting(true), exitDelay);
    const t4 = window.setTimeout(() => onFinish(), finishDelay);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [mode, isFast, onFinish]);

  if (mode === 'off') return null;

  const progressPct = phaseIndex === 0 ? 36 : phaseIndex === 1 ? 78 : 100;
  const fgPrimary = palette.isLight ? '#1e1b18' : '#fdf8f5';
  const fgMuted = palette.isLight ? '#6b5f52' : '#c8b8c4';
  const frameBorder = isOrnate ? ornateSpec.borderOuter : `${palette.accent}44`;
  const frameInnerBorder = isOrnate ? ornateSpec.borderInner : `${palette.accent}24`;
  const cardBg = isOrnate
    ? ornateSpec.cardFill
    : palette.isLight
    ? 'rgba(255, 255, 255, 0.84)'
    : 'rgba(13, 20, 36, 0.78)';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="กำลังเปิด Agent Workbench Studio"
      style={{
        backgroundColor: palette.bg,
        color: fgPrimary,
        backgroundImage: palette.isLight
          ? `radial-gradient(circle at 20% 20%, ${palette.accent}2c, transparent 52%), radial-gradient(circle at 82% 78%, ${palette.secondary}26, transparent 54%), linear-gradient(155deg, ${palette.bg} 0%, ${palette.surface} 100%)`
          : `radial-gradient(circle at 22% 18%, ${palette.accent}34, transparent 48%), radial-gradient(circle at 82% 82%, ${palette.secondary}2e, transparent 52%), radial-gradient(circle at 50% 44%, ${palette.accent}1a, transparent 58%)`,
      }}
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-5 transition-all duration-300 ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Painterly Soft Bokeh Aura Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full blur-3xl opacity-45"
        style={{ backgroundColor: palette.accent }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-20 h-80 w-80 rounded-full blur-3xl opacity-35"
        style={{ backgroundColor: palette.secondary }}
      />

      {/* Centered Luxury Splash Card */}
      <div className="relative z-10 w-full max-w-[360px]">
        <div
          className="relative rounded-[28px] border p-1.5 backdrop-blur-xl shadow-2xl"
          style={{
            borderColor: frameBorder,
            background: palette.isLight
              ? 'rgba(255,252,245,0.65)'
              : 'rgba(255,255,255,0.04)',
            boxShadow: `0 24px 64px -18px rgba(0,0,0,0.68), 0 0 42px -12px ${palette.accent}35`,
          }}
        >
          {/* 4 Illustrated Corner Flourishes in Ornate Mode (or subtle precision corners in Clean) */}
          {isOrnate ? (
            <>
              <OrnateCornerFlourish theme={ornateTheme} corner="tl" size="sm" uid="splash" />
              <OrnateCornerFlourish theme={ornateTheme} corner="tr" size="sm" uid="splash" />
              <OrnateCornerFlourish theme={ornateTheme} corner="bl" size="sm" uid="splash" />
              <OrnateCornerFlourish theme={ornateTheme} corner="br" size="sm" uid="splash" />
            </>
          ) : null}

          <div
            className="relative flex flex-col items-center overflow-hidden rounded-[22px] border px-6 py-8 text-center"
            style={{
              backgroundColor: cardBg,
              borderColor: frameInnerBorder,
            }}
          >
            {/* Soft Watermark Emblem behind card */}
            {isOrnate && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -bottom-10 opacity-[0.1]"
              >
                <OrnateThemeEmblem theme={ornateTheme} size={170} uid="splash-wm" />
              </div>
            )}

            {/* DEAD-CENTER MEDALLION STACK (100% symmetric flex/grid centering!) */}
            <div className="relative mb-5 flex items-center justify-center">
              {/* Left & Right Delicate Winged Accents */}
              {isOrnate && (
                <>
                  <div
                    aria-hidden="true"
                    className="h-[1px] w-9 mr-2"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${ornateSpec.gold})`,
                    }}
                  />
                </>
              )}

              {/* 136x136 Strictly Centered Orbital Container */}
              <div className="relative grid h-[136px] w-[136px] place-items-center shrink-0">
                {/* Ambient Halo Glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 rounded-full blur-xl opacity-55"
                  style={{
                    background: `radial-gradient(circle, ${palette.accent}66 0%, transparent 72%)`,
                  }}
                />

                {/* Outer Rotating Filigree Ring (HTML div rotated around exact 50% 50% center!) */}
                <div
                  aria-hidden="true"
                  className="studio-spin-slow pointer-events-none absolute inset-0 grid place-items-center"
                >
                  <svg viewBox="0 0 136 136" className="block h-[136px] w-[136px]" fill="none">
                    <circle
                      cx="68"
                      cy="68"
                      r="64"
                      stroke={isOrnate ? ornateSpec.gold : palette.accent}
                      strokeOpacity="0.42"
                      strokeWidth="1"
                      strokeDasharray="3 6"
                    />
                    <circle
                      cx="68"
                      cy="68"
                      r="55"
                      stroke={palette.accent}
                      strokeOpacity="0.65"
                      strokeWidth="1.25"
                      strokeDasharray="64 285"
                      strokeLinecap="round"
                    />
                    {/* 3 Symmetrically Placed Orbital Pearls */}
                    <circle cx="68" cy="4" r="3" fill={palette.accent} />
                    <circle cx="123.4" cy="100" r="2.6" fill={palette.secondary} />
                    <circle cx="12.6" cy="100" r="2.6" fill={isOrnate ? ornateSpec.gold : palette.accent} />
                  </svg>
                </div>

                {/* Inner Counter-Rotating Precision Ring */}
                <div
                  aria-hidden="true"
                  className="studio-spin-reverse pointer-events-none absolute inset-0 grid place-items-center"
                >
                  <svg viewBox="0 0 136 136" className="block h-[136px] w-[136px]" fill="none">
                    <circle
                      cx="68"
                      cy="68"
                      r="46"
                      stroke={palette.secondary}
                      strokeOpacity="0.4"
                      strokeWidth="1"
                      strokeDasharray="8 7"
                    />
                  </svg>
                </div>

                {/* Dead-Center Medallion Disc (Flex-centered, breathing smoothly in place) */}
                <div
                  className="studio-emblem-breathe relative z-10 flex h-[84px] w-[84px] items-center justify-center rounded-full border-2 shadow-2xl"
                  style={{
                    background: palette.isLight
                      ? 'radial-gradient(circle, #fffdf8 0%, #f3e6cc 100%)'
                      : `radial-gradient(circle, ${palette.surface} 0%, ${palette.bg} 100%)`,
                    borderColor: isOrnate ? ornateSpec.gold : `${palette.accent}88`,
                    boxShadow: `0 0 28px ${palette.accent}42, inset 0 0 0 3px ${frameInnerBorder}`,
                  }}
                >
                  {isOrnate ? (
                    <OrnateThemeEmblem
                      theme={ornateTheme}
                      size={62}
                      uid="splash-crest"
                      className="block"
                    />
                  ) : (
                    <svg
                      viewBox="0 0 48 48"
                      className="block h-11 w-11"
                      fill="none"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="clean-crest-g" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stopColor={palette.accent} />
                          <stop offset="100%" stopColor={palette.secondary} />
                        </linearGradient>
                      </defs>
                      <path
                        d="M24 7L39 15.5L24 24L9 15.5L24 7Z"
                        fill="url(#clean-crest-g)"
                      />
                      <path
                        d="M9.5 24.5L24 32.75L38.5 24.5"
                        stroke={palette.accent}
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12.5 32.5L24 39L35.5 32.5"
                        stroke={palette.secondary}
                        strokeOpacity="0.82"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              </div>

              {isOrnate && (
                <div
                  aria-hidden="true"
                  className="h-[1px] w-9 ml-2"
                  style={{
                    background: `linear-gradient(270deg, transparent, ${ornateSpec.gold})`,
                  }}
                />
              )}
            </div>

            {/* Editorial Title + Ribbon */}
            <div
              className="text-[10px] font-semibold uppercase tracking-[0.26em]"
              style={{ color: isOrnate ? ornateSpec.gold : palette.accent }}
            >
              {isOrnate ? ornateSpec.eyebrow : 'MULTI-AGENT CREATIVE STUDIO'}
            </div>

            <h1
              className={`mt-1.5 text-2xl font-bold tracking-wide ${
                isOrnate ? 'ornate-display-font' : ''
              }`}
            >
              AGENT WORKBENCH
            </h1>

            <div className="mt-2.5 flex justify-center">
              {isOrnate ? (
                <OrnateRibbonBadge theme={ornateTheme} label={`${palette.label} · ${APP_VERSION}`} />
              ) : (
                <div className="text-xs font-mono tabular-nums" style={{ color: fgMuted }}>
                  {palette.label} · {APP_VERSION}
                </div>
              )}
            </div>

            {/* Progress Track & Boot Stepper */}
            <div className="mt-6 w-full space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="truncate pr-2" style={{ color: fgPrimary }}>
                  {statusSteps[phaseIndex].detail}
                </span>
                <span
                  className="font-mono tabular-nums shrink-0 font-semibold"
                  style={{ color: palette.accent }}
                >
                  {progressPct}%
                </span>
              </div>

              <div
                className="relative h-1.5 w-full overflow-hidden rounded-full"
                style={{
                  backgroundColor: palette.isLight
                    ? 'rgba(15, 23, 42, 0.1)'
                    : 'rgba(255, 255, 255, 0.12)',
                }}
              >
                <div
                  className="relative h-full rounded-full transition-all duration-300 ease-out overflow-hidden"
                  style={{
                    width: `${progressPct}%`,
                    background: `linear-gradient(90deg, ${palette.accent}, ${palette.secondary})`,
                    boxShadow: `0 0 14px ${palette.accent}90`,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="studio-progress-shimmer absolute inset-0 block"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-1 text-[10.5px] font-medium pt-0.5">
                {statusSteps.map((step, idx) => {
                  const reached = idx <= phaseIndex;
                  return (
                    <div
                      key={step.label}
                      className="flex items-center gap-1.5 transition-opacity duration-200"
                      style={{
                        color: reached ? fgPrimary : fgMuted,
                        opacity: reached ? 1 : 0.5,
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: reached ? palette.accent : fgMuted,
                        }}
                      />
                      <span>{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Skip Button */}
            <button
              type="button"
              onClick={() => {
                setExiting(true);
                window.setTimeout(onFinish, 140);
              }}
              className="mt-5 rounded-full border px-4 py-1.5 text-[11px] font-medium transition-opacity hover:opacity-100 opacity-75"
              style={{
                borderColor: frameInnerBorder,
                color: fgMuted,
              }}
            >
              แตะเพื่อข้าม
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
