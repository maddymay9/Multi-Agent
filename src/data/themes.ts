import { StudioLayoutStyle, StudioOrnateThemeId, StudioThemeId } from '../types';

export interface StudioThemeMeta {
  id: StudioThemeId;
  name: string;
  description: string;
  isLight: boolean;
  themeColor: string;
  swatches: [string, string, string];
}

export interface StudioOrnateThemeMeta {
  id: StudioOrnateThemeId;
  name: string;
  thaiLabel: string;
  description: string;
  motifLabel: string;
  isLight: boolean;
  themeColor: string;
  swatches: [string, string, string, string];
}

export const STUDIO_THEMES: StudioThemeMeta[] = [
  {
    id: 'midnight',
    name: 'Midnight IDE',
    description: 'โทนน้ำเงินเข้มคลาสสิก สบายตาสำหรับสายเขียนงานและโค้ด',
    isLight: false,
    themeColor: '#0b1120',
    swatches: ['#0b1120', '#162033', '#38bdf8'],
  },
  {
    id: 'paper',
    name: 'Paper Light',
    description: 'โหมดสว่างโทนกระดาษอุ่น อ่านข้อความยาวๆ ชัดเจนตอนกลางวัน',
    isLight: true,
    themeColor: '#f8fafc',
    swatches: ['#f8fafc', '#ffffff', '#0284c7'],
  },
  {
    id: 'nord',
    name: 'Nord Frost',
    description: 'โทนฟ้าเทาเย็นแบบสแกนดิเนเวีย ลดความล้าของดวงตา',
    isLight: false,
    themeColor: '#1d2430',
    swatches: ['#1d2430', '#2e3440', '#88c0d0'],
  },
  {
    id: 'tokyo',
    name: 'Tokyo Violet',
    description: 'โทนม่วงครามยามค่ำคืน สดใส คมชัดสไตล์ Tokyo Night',
    isLight: false,
    themeColor: '#13111c',
    swatches: ['#13111c', '#1f1c2e', '#a78bfa'],
  },
  {
    id: 'espresso',
    name: 'Espresso Warm',
    description: 'โทนน้ำตาลกาแฟอุ่น ลดแสงสีฟ้า เหมาะกับนั่งคิดงานดึกๆ',
    isLight: false,
    themeColor: '#16120f',
    swatches: ['#16120f', '#241e19', '#f59e0b'],
  },
  {
    id: 'forest',
    name: 'Forest Terminal',
    description: 'โทนเขียวเข้มคอนโซล เรียบนิ่ง โฟกัสสูง',
    isLight: false,
    themeColor: '#0b1512',
    swatches: ['#0b1512', '#13241f', '#34d399'],
  },
];

export const STUDIO_ORNATE_THEMES: StudioOrnateThemeMeta[] = [
  {
    id: 'celestial-atelier',
    name: 'Celestial Observatory',
    thaiLabel: 'หอดูดาวทองคำ',
    description: 'ท้องฟ้ารอยัลอินดิโกประดับวงแหวนดาราศาสตร์ SVG และขอบทองหรูหรา',
    motifLabel: 'Astrolabe & Constellation SVG',
    isLight: false,
    themeColor: '#090f28',
    swatches: ['#090f28', '#15224d', '#f0c56e', '#93c5fd'],
  },
  {
    id: 'botanical-noir',
    name: 'Botanical Conservatory',
    thaiLabel: 'เรือนกระจกมรกต',
    description: 'มรกตกำมะหยี่ตัดลายเส้นใบไม้พฤกษศาสตร์และซุ้มโค้งเรือนกระจกวิกตอเรียน',
    motifLabel: 'Botanical Ferns & Arch SVG',
    isLight: false,
    themeColor: '#061c16',
    swatches: ['#061c16', '#0d3126', '#4ade9f', '#e6c785'],
  },
  {
    id: 'kyoto-sakura',
    name: 'Kyoto Lantern',
    thaiLabel: 'เกียวโตยามค่ำ',
    description: 'โทนพลัมแดงเข้มประดับดวงจันทร์ กิ่งซากุระเรืองแสง และลายคลื่นเซไกฮะ',
    motifLabel: 'Sakura Branch & Seigaiha SVG',
    isLight: false,
    themeColor: '#1c0a1a',
    swatches: ['#1c0a1a', '#2e122b', '#fb9bb8', '#fbbf6a'],
  },
  {
    id: 'porcelain-gilded',
    name: 'Gilded Ivory Atelier',
    thaiLabel: 'พอร์ซเลนทอง (สว่าง)',
    description: 'กระดาษงาช้างพิพิธภัณฑ์ ลายเส้นเข็มทิศสถาปัตยกรรมและทองเหลืองขัดเงา',
    motifLabel: 'Architectural Engraving SVG',
    isLight: true,
    themeColor: '#f6f0e2',
    swatches: ['#f6f0e2', '#fffcf5', '#b47824', '#0f6b66'],
  },
];

export function getActiveVisualPalette(
  themeId: StudioThemeId,
  layoutStyle: StudioLayoutStyle = 'clean',
  ornateThemeId: StudioOrnateThemeId = 'celestial-atelier'
): {
  isLight: boolean;
  themeColor: string;
  accent: string;
  secondary: string;
  bg: string;
  surface: string;
  label: string;
} {
  if (layoutStyle === 'ornate') {
    const ornate =
      STUDIO_ORNATE_THEMES.find((t) => t.id === ornateThemeId) || STUDIO_ORNATE_THEMES[0];
    return {
      isLight: ornate.isLight,
      themeColor: ornate.themeColor,
      bg: ornate.swatches[0],
      surface: ornate.swatches[1],
      accent: ornate.swatches[2],
      secondary: ornate.swatches[3],
      label: `${ornate.name} · ${ornate.thaiLabel}`,
    };
  }
  const clean = STUDIO_THEMES.find((t) => t.id === themeId) || STUDIO_THEMES[0];
  return {
    isLight: clean.isLight,
    themeColor: clean.themeColor,
    bg: clean.swatches[0],
    surface: clean.swatches[1],
    accent: clean.swatches[2],
    secondary: clean.swatches[2],
    label: clean.name,
  };
}

export function applyStudioThemeToDom(
  themeId: StudioThemeId,
  layoutStyle: StudioLayoutStyle = 'clean',
  ornateThemeId: StudioOrnateThemeId = 'celestial-atelier'
) {
  const cleanMeta = STUDIO_THEMES.find((t) => t.id === themeId) || STUDIO_THEMES[0];
  const ornateMeta =
    STUDIO_ORNATE_THEMES.find((t) => t.id === ornateThemeId) || STUDIO_ORNATE_THEMES[0];
  const root = document.documentElement;

  root.setAttribute('data-layout-style', layoutStyle);
  root.setAttribute('data-theme', cleanMeta.id);
  root.setAttribute('data-ornate-theme', ornateMeta.id);

  const isLight = layoutStyle === 'ornate' ? ornateMeta.isLight : cleanMeta.isLight;
  if (isLight) {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      layoutStyle === 'ornate' ? ornateMeta.themeColor : cleanMeta.themeColor
    );
  }
}
