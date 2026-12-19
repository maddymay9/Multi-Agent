import { StudioThemeId } from '../types';

export interface StudioThemeMeta {
  id: StudioThemeId;
  name: string;
  description: string;
  isLight: boolean;
  themeColor: string;
  swatches: [string, string, string];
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

export function applyStudioThemeToDom(themeId: StudioThemeId) {
  const meta = STUDIO_THEMES.find((t) => t.id === themeId) || STUDIO_THEMES[0];
  const root = document.documentElement;
  root.setAttribute('data-theme', meta.id);
  if (meta.isLight) {
    root.classList.remove('dark');
  } else {
    root.classList.add('dark');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', meta.themeColor);
  }
}
