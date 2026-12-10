// 내장 템플릿의 테마 기본값 (SPEC 2절 실측 색, 14.4절)
import type { Frame, Theme } from './types.ts';

const BADGES: Theme['badges'] = {
  event: { label: 'イベント価格', bg: '#FBE0EA', fg: '#DA447B' },
  limited: { label: '限定価格', bg: '#DCF2FF', fg: '#3E6FB3' },
  trial: { label: '体験価格', bg: '#FFF0D5', fg: '#C0782E' },
};
const title = (): Theme['title'] => ({ src: null, ig: { show: true, x: 0, y: 40, w: null }, line: { show: false, x: 0, y: 20, w: null } });

export const THEME_VELYB_WINTER = (): Theme => ({
  band: '#195A9E', bandText: '#FFFFFF', nameColor: '#3B2A27', descColor: '#6F6966', price: '#3B2A25',
  showBadge: true, badges: structuredClone(BADGES),
  bg: { src: '/defaults/bg-velyb-winter.png', fill: '#E9F0F8', ig: { y: 0 }, line: { y: -190 } },
  title: title(), contentTop: { ig: 156, line: 32 }, notes: 'first',
});
export const THEME_VELYB_AUTUMN = (): Theme => ({
  band: '#B4552D', bandText: '#FFFFFF', nameColor: '#3B2A27', descColor: '#6F6966', price: '#E0531F',
  showBadge: true, badges: structuredClone(BADGES),
  bg: { src: null, fill: 'linear-gradient(180deg,#FFEBDF 0%,#FAD3BD 55%,#F4BB9B 100%)', ig: { y: 0 }, line: { y: 0 } },
  title: title(), contentTop: { ig: 148, line: 148 }, contentBottom: { ig: 48, line: 48 }, notes: 'first',
});
export const THEME_THECELL = (): Theme => ({
  band: 'linear-gradient(90deg, #E9CD98 0%, #FFFBF4 25.48%, #D5BD8E 100%)', bandText: '#3A2A1C', nameColor: '#2B2622', descColor: '#2B2622', price: '#0E7A3E',
  showBadge: false, badges: structuredClone(BADGES),
  bg: { src: '/defaults/bg-thecell.png', fill: '#0F2A1E', ig: { y: 0 }, line: { y: -150 } },
  // 금색 도장(オープン記念プライス) 자리. 이미지를 올리면 오른쪽 위에 놓인다
  title: { src: null, ig: { show: true, x: 876, y: 26, w: 170 }, line: { show: false, x: 840, y: 10, w: 150 } },
  contentTop: { ig: 180, line: 150 }, notes: 'none',
});
export function defaultTheme(frame: Frame): Theme {
  return frame === 'c' ? THEME_THECELL() : frame === 'b' ? THEME_VELYB_AUTUMN() : THEME_VELYB_WINTER();
}
