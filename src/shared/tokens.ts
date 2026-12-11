// 디자인 틀 수치. A·B는 화면 시안(docs/prototype)의 눈대중 값을 그대로 옮겼다. C는 더셀 참고 이미지 눈대중(SPEC 14.4절).
import type { FontKey, Frame, SizeKey, TextField, TextSizes } from './types.ts';

export interface FrameTokens {
  w: number; h: number; x: number; bottom: number;
  gap: number; gapMax: number; header: number;
  itemPadding?: number; itemMin: number; itemMax: number; noteW: number;
}
export const SIZES: Record<SizeKey, { label: string; w: number; h: number }> = {
  ig: { label: 'IG', w: 1080, h: 1350 },
  line: { label: 'LINE', w: 1040, h: 937 },
};
export const TOKENS: Record<Frame, Record<SizeKey, FrameTokens>> = {
  a: {
    ig: { w: 1080, h: 1350, x: 48, bottom: 40, gap: 20, gapMax: 34, header: 66, itemMin: 104, itemMax: 150, noteW: 690 },
    line: { w: 1040, h: 937, x: 32, bottom: 22, gap: 18, gapMax: 28, header: 64, itemPadding: 20, itemMin: 0, itemMax: 0, noteW: 960 },
  },
  b: {
    ig: { w: 1080, h: 1350, x: 48, bottom: 40, gap: 20, gapMax: 28, header: 0, itemMin: 136, itemMax: 172, noteW: 900 },
    line: { w: 1040, h: 937, x: 32, bottom: 22, gap: 20, gapMax: 28, header: 0, itemPadding: 20, itemMin: 0, itemMax: 0, noteW: 960 },
  },
  // C: 2열. x = 좌우 여백, gap = 섹션 사이, colGap은 아래 C_TOKENS. LINE은 참고 이미지가 없어 IG 값을 줄여 둔 임시값(SPEC Q16)
  c: {
    ig: { w: 1080, h: 1350, x: 28, bottom: 36, gap: 20, gapMax: 20, header: 54, itemMin: 58, itemMax: 70, noteW: 900 },
    line: { w: 1040, h: 937, x: 24, bottom: 24, gap: 16, gapMax: 16, header: 50, itemMin: 56, itemMax: 64, noteW: 900 },
  },
};
export const C_TOKENS = { colGap: 20, rowGrowMax: 0.15, maxLines: 5 };

// 자동 줄이기 허용 폭(px). 지정값에서 이만큼까지만 줄인다 (SPEC 14.2절)
export const SHRINK_ALLOW: Record<Frame, Record<'name' | 'desc', number>> = {
  a: { name: 4, desc: 2 },
  b: { name: 4, desc: 2 },
  c: { name: 2, desc: 2 },
};
export const MAX_LINES: Record<Frame, number> = { a: 3, b: 3, c: C_TOKENS.maxLines };

export const TEXT_MIN = 12;
export const TEXT_MAX = 60;
export const TEXT_FIELDS: { key: TextField; label: string; main: boolean }[] = [
  { key: 'name', label: '시술명', main: true },
  { key: 'badge', label: '가격 구분', main: true },
  { key: 'price', label: '가격', main: true },
  { key: 'desc', label: '시술 내용', main: true },
  { key: 'category', label: '카테고리', main: false },
  { key: 'footnote', label: '주석', main: false },
];

export function defaultTextSizes(frame: Frame): TextSizes {
  if (frame === 'c') {
    // 더셀 참고 이미지에서 글자 폭으로 다시 잰 값(2026-12-09): 시술명 ≈18px, 가격 ≈22px, 섹션 이름 ≈22px
    const s = { name: 18, badge: 14, price: 22, desc: 18, category: 22, footnote: 16 };
    return { sizes: { ig: { ...s }, line: { ...s } }, autoShrink: true };
  }
  const s = { name: 28, badge: 21, price: 36, desc: 24, category: 30, footnote: 19 };
  return { sizes: { ig: { ...s }, line: { ...s, footnote: 18 } }, autoShrink: true };
}
// 가격표 글꼴 (글자 종류마다 고른다, IG·LINE 공통). 모두 @fontsource 로컬 번들(src/web/main.tsx에서 굵기별로 불러옴).
// stack은 pc.css의 기존 값과 같다(기본 글꼴의 그림이 바뀌지 않게). 다만 Montserrat에는 일본어가 없어 뒤에 Noto Sans JP를 더했다
// (기본 가격 칸은 숫자·쉼표만 그리므로 그림은 예전과 같다).
export interface FontInfo { key: FontKey; label: string; family: string; stack: string; note?: string }
export const FONTS: Record<FontKey, FontInfo> = {
  'line-seed': { key: 'line-seed', label: 'LINE Seed JP', family: 'LINE Seed JP', stack: '"LINE Seed JP",sans-serif' },
  noto: { key: 'noto', label: 'Noto Sans JP', family: 'Noto Sans JP', stack: '"Noto Sans JP",sans-serif' },
  montserrat: { key: 'montserrat', label: 'Montserrat', family: 'Montserrat', stack: 'Montserrat,"Noto Sans JP",sans-serif', note: '숫자·영문만' },
  mincho: { key: 'mincho', label: 'Shippori Mincho B1', family: 'Shippori Mincho B1', stack: '"Shippori Mincho B1",serif' },
};
export const FONT_KEYS = Object.keys(FONTS) as [FontKey, ...FontKey[]];
const BASE_FONTS: Record<TextField, FontKey> = { name: 'line-seed', badge: 'noto', price: 'montserrat', desc: 'noto', category: 'line-seed', footnote: 'noto' };
/** 틀마다 처음 글꼴 = 글꼴 고르기 전의 pc.css 그대로 */
export const DEFAULT_FONTS: Record<Frame, Record<TextField, FontKey>> = {
  a: BASE_FONTS, b: BASE_FONTS, c: { ...BASE_FONTS, desc: 'line-seed', price: 'mincho' },
};
/** 글자 종류별 굵기. pc.css와 같게 둔다(글꼴을 미리 받을 때 쓴다). 굵기는 고르지 않는다 */
const BASE_WEIGHT: Record<TextField, number> = { name: 700, badge: 500, price: 700, desc: 400, category: 700, footnote: 500 };
export const FONT_WEIGHT: Record<Frame, Record<TextField, number>> = { a: BASE_WEIGHT, b: BASE_WEIGHT, c: { ...BASE_WEIGHT, name: 400 } };
/** 이 작업에서 실제로 쓰는 글꼴: 고른 것 + 나머지는 틀의 처음 글꼴 */
export const fontsOf = (ts: TextSizes, frame: Frame): Record<TextField, FontKey> => ({ ...DEFAULT_FONTS[frame], ...ts.fonts });
/** 틀의 처음 글꼴과 같은 칸은 지운다. 템플릿과 비교(「템플릿과 달라짐」)할 때 같은 글꼴이 다르게 보이지 않게 */
export function normFonts(fonts: TextSizes['fonts'], frame: Frame): TextSizes['fonts'] {
  const out = Object.fromEntries(Object.entries(fonts ?? {}).filter(([k, v]) => v && v !== DEFAULT_FONTS[frame][k as TextField]));
  return Object.keys(out).length ? out : undefined;
}
/** 가격의 ₩: Montserrat의 ₩는 넓은 W 모양이라 Noto Sans JP 굵게로 그린다(SPEC Q5). 다른 글꼴이면 그 글꼴로 */
// ₩는 Montserrat(예전 기본 그림이 Noto)과 LINE Seed JP(₩ 글자가 없어 시스템 글꼴로 빠짐)일 때 Noto Sans JP로 그린다.
// 명조는 그 스택 그대로 둔다(틀 C의 예전 그림과 같게)
export const WON_NOTO: ReadonlySet<FontKey> = new Set<FontKey>(['montserrat', 'line-seed']);
export const wonStack = (price: FontKey) => (WON_NOTO.has(price) ? FONTS.noto.stack : FONTS[price].stack);

export function clampTextSize(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  if (!Number.isFinite(n) || String(v).trim() === '') return null;
  return Math.min(TEXT_MAX, Math.max(TEXT_MIN, Math.round(n)));
}

/** 틀 C의 LINE은 참고 이미지가 없어 아직 없다(IG만) */
export const sizesFor = (frame: Frame): SizeKey[] => (frame === 'c' ? ['ig'] : ['ig', 'line']);
/** PNG 파일 이름 앞부분. 화면의 파일 목록과 서버가 쓰는 이름이 같도록 한곳에 둔다 */
export const fileBase = (name: string) => (name || '').trim().replace(/\s+/g, '-').replace(/[\\/:*?"<>|]+/g, '_').replace(/^[_.]+|_+$/g, '').slice(0, 60) || 'price';
