// 가격표 렌더: 미리보기·썸네일·PNG가 모두 같은 HTML을 쓴다 (화면 시안의 pageHtml을 옮김)
import { C_TOKENS, DEFAULT_FONTS, FONTS, SIZES, TOKENS, fontsOf, wonStack } from '../../shared/tokens.ts';
import type { BadgeKind, Frame, PriceItem, SizeKey, TextField, TextSizes, Theme } from '../../shared/types.ts';

// nameBreak·descBreak: 구분자에서 줄을 바꾸고 줄여도 덩어리 하나가 칸보다 넓을 때, 그 덩어리 안에서도 줄을 바꾼다(가격 칸을 덮지 않게).
// keep = 띄어쓰기·괄호에서만, even = 글자 사이에서 고르게(pc.css의 seg-break·seg-even)
export type SegBreak = 'keep' | 'even';
export interface Fit { name?: number; desc?: number; wrap?: boolean; nameWrap?: boolean; nameBreak?: SegBreak; descBreak?: SegBreak; warn: string[] }
// lang="ja": 장음(ー)·작은 가나가 줄 맨 앞에 오지 않게 하는 일본어 줄바꿈 규칙(line-break:strict)이 언어를 알아야 적용된다
const textAttrs = (cls: string, b?: SegBreak) => (b ? `class="${cls} seg-break${b === 'even' ? ' seg-even' : ''}" lang="ja"` : `class="${cls}"`);
export type LaidItem = PriceItem & { _h: number; _fit?: Fit };
export interface LaidBlock { id: string; title: string | null; cont?: boolean; pulled?: boolean; items: LaidItem[]; splitAt?: number }
export interface LaidPage {
  blocks: LaidBlock[]; // A·B: 위에서 아래로. C: left + right + full 순서(목록용)
  cols?: { left: LaidBlock[]; right: LaidBlock[]; full: LaidBlock[]; fullTop: number };
  gap: number; scale: number; manual: boolean; fillOn: boolean; fillCapped: boolean;
  notes: string[] | null; fill: number; natFill: number; rows: number[]; warns: { id: string | null; w: string }[];
}

export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const fmtNum = (n: number | null) => Number(n || 0).toLocaleString('en-US');
export const formatPrice = (n: number | null, frame: Frame) => (frame === 'c' ? `${fmtNum(n)} ₩` : `₩${fmtNum(n)}`);

function descSegments(line: string, leadPlus = false): string {
  // 구분자(/ +)에서만 줄이 바뀌도록 덩어리로 나눈다. 틀 C는 더셀처럼 「+」가 다음 줄 맨 앞에 오고, 「/」는 A·B처럼 줄 끝에 남는다
  const parts = String(line || '').split(leadPlus ? /\s+(?=[+＋]\s)|(?<=\s[/／])\s+/ : /(?<=\s[/+＋])\s+/);
  // 덩어리 안에서 줄을 바꿀 때(seg-break) 「+」만 줄 끝에 남지 않게, 맨 앞 「+」 뒤 공백은 줄바꿈 없는 공백(NBSP)으로 둔다
  return parts.map((p) => `<span class="seg">${esc(leadPlus ? p.replace(/^([+＋])\s+/, '$1 ') : p)}</span>`).join(' ');
}
export function badgeHtml(theme: Theme, kind: BadgeKind): string {
  if (!theme.showBadge || !kind || kind === 'none') return '';
  const b = theme.badges[kind];
  return `<span class="pc-badge" style="background:${esc(b.bg)};color:${esc(b.fg)}">${esc(b.label)}</span>`;
}
export function itemInner(theme: Theme, frame: Frame, it: PriceItem, fit?: Fit): string {
  const f = fit || { warn: [] };
  const nameStyle = f.name || f.nameWrap ? ` style="${f.name ? `font-size:${f.name}px;` : ''}${f.nameWrap ? 'white-space:normal' : ''}"` : '';
  const descStyle = f.desc || f.wrap ? ` style="${f.desc ? `font-size:${f.desc}px;` : ''}${f.wrap ? 'white-space:normal' : ''}"` : '';
  const price = frame === 'c'
    ? `<div class="pc-price">${fmtNum(it.price)}<span class="won">₩</span></div>`
    : `<div class="pc-price"><span class="won">₩</span>${fmtNum(it.price)}</div>`;
  return `<div class="pc-left"><div ${textAttrs('pc-name', f.nameBreak)}${nameStyle}>${frame === 'c' ? descSegments(it.name, true) : esc(it.name)}</div>${it.descLines.filter(Boolean).map((l) => `<div ${textAttrs('pc-desc', f.descBreak)}${descStyle}>${descSegments(l, frame === 'c')}</div>`).join('')}</div>`
    + `<div class="pc-right">${badgeHtml(theme, it.badge)}${price}</div>`;
}
const bandStyle = (theme: Theme) => (/gradient\(/.test(theme.band) ? `background-image:${esc(theme.band.trim())}` : `background:${esc(theme.band.trim())}`);

/** 글자 종류별 글꼴(--ff-*). 측정(layout.ts)과 그림이 같은 값을 쓴다. 글꼴 이름의 따옴표는 style 속성 안이라 esc로 바꾼다 */
function fontVars(ts: TextSizes, frame: Frame): string {
  const f = fontsOf(ts, frame);
  const stack = (k: TextField) => esc((FONTS[f[k]] ?? FONTS[DEFAULT_FONTS[frame][k]]).stack);
  return `;--ff-name:${stack('name')};--ff-desc:${stack('desc')};--ff-price:${stack('price')};--ff-won:${esc(wonStack(FONTS[f.price] ? f.price : DEFAULT_FONTS[frame].price))}`
    + `;--ff-badge:${stack('badge')};--ff-category:${stack('category')};--ff-footnote:${stack('footnote')}`;
}
export function canvasVars(theme: Theme, ts: TextSizes, frame: Frame, size: SizeKey): string {
  const t = TOKENS[frame][size], s = ts.sizes[size];
  return `width:${t.w}px;height:${t.h}px;--x:${t.x}px;--hdr:${t.header}px;--col-gap:${C_TOKENS.colGap}px;--name-c:${esc(theme.nameColor)};--desc-c:${esc(theme.descColor)};--price-c:${esc(theme.price)};--band-text:${esc(theme.bandText)};`
    + `--note-w:${t.noteW}px;--bottom:${theme.contentBottom?.[size] ?? t.bottom}px;--fs-name:${s.name}px;--fs-desc:${s.desc}px;--fs-price:${s.price}px;--fs-badge:${s.badge}px;--fs-category:${s.category}px;--fs-footnote:${s.footnote}px`
    + (t.itemPadding == null ? '' : `;--item-padding:${t.itemPadding}px`) + fontVars(ts, frame);
}
export function backgroundSrc(bg: Theme['bg'], size: SizeKey): string | null {
  return size === 'line' ? bg.line.src ?? bg.src : bg.src;
}

function bgHtml(theme: Theme, size: SizeKey): string {
  const src = backgroundSrc(theme.bg, size);
  const y = size === 'line' && theme.bg.line.src ? 0 : theme.bg[size].y;
  if (!src) return `<div class="pc-bg" style="background:${esc(theme.bg.fill)}"></div>`;
  return `<div class="pc-bg" style="background:url('${esc(encodeURI(src))}') 0 ${y}px / ${SIZES[size].w}px auto no-repeat, ${esc(theme.bg.fill)}"></div>`;
}
function titleHtml(theme: Theme, size: SizeKey): string {
  const p = theme.title[size];
  if (!theme.title.src || !p.show) return '';
  return `<img class="pc-title" src="${esc(encodeURI(theme.title.src))}" style="left:${p.x}px;top:${p.y}px;width:${p.w == null ? '100%' : p.w + 'px'}" alt="">`;
}
export interface RenderOpts { selected?: string | null; drag?: boolean }

function itemsHtml(theme: Theme, frame: Frame, items: LaidItem[], opts: RenderOpts): string {
  return items.map((it) => `<div class="pc-item${opts.selected === it.id ? ' is-sel' : ''}" data-item="${esc(it.id)}" style="height:${it._h}px">${itemInner(theme, frame, it, it._fit)}</div>`).join('');
}
function cardHtml(theme: Theme, frame: Frame, b: LaidBlock, opts: RenderOpts): string {
  const drag = opts.drag ? ` draggable="true" data-drag="${esc(b.id)}"` : '';
  const band = frame === 'b' ? '' : `<h2 class="pc-band" style="${bandStyle(theme)}">${esc(b.title || '')}</h2>`;
  if (b.splitAt != null) {
    return `<section class="pc-card" data-cat="${esc(b.id)}"${drag}>${band}<div class="pc-split"><div>${itemsHtml(theme, frame, b.items.slice(0, b.splitAt), opts)}</div><div>${itemsHtml(theme, frame, b.items.slice(b.splitAt), opts)}</div></div></section>`;
  }
  return `<section class="pc-card${frame === 'b' ? ' pc-card-b' : ''}" data-cat="${esc(b.id)}"${drag}>${band}${itemsHtml(theme, frame, b.items, opts)}</section>`;
}

export function pageHtml(theme: Theme, ts: TextSizes, frame: Frame, size: SizeKey, page: LaidPage, opts: RenderOpts = {}): string {
  const t = TOKENS[frame][size];
  const top = theme.contentTop[size];
  const notes = page.notes ? `<footer class="pc-notes">${page.notes.map((n) => `<p>※ ${esc(n)}</p>`).join('')}</footer>` : '';
  let body: string;
  if (frame === 'c' && page.cols) {
    const col = (bs: LaidBlock[]) => `<div class="pc-col" style="gap:${page.gap}px">${bs.map((b) => cardHtml(theme, frame, b, opts)).join('')}</div>`;
    const full = page.cols.full.length ? `<div class="pc-full" style="top:${page.cols.fullTop}px;display:flex;flex-direction:column;gap:${page.gap}px">${page.cols.full.map((b) => cardHtml(theme, frame, b, opts)).join('')}</div>` : '';
    body = `<div class="pc-cols" style="top:${top}px">${col(page.cols.left)}${col(page.cols.right)}</div>${full}`;
  } else {
    // 줄이거나 키운 장: 카드 영역을 1/scale 폭으로 그린 뒤 scale을 걸어, 보이는 카드 폭은 다른 장과 같게 둔다
    const s = page.scale || 1;
    const shrink = s !== 1 ? `;right:auto;width:${((t.w - t.x * 2) / s).toFixed(2)}px;transform:scale(${s.toFixed(4)});transform-origin:0 0` : '';
    body = `<div class="pc-cards" style="top:${top}px;gap:${page.gap}px${shrink}">${page.blocks.map((b) => cardHtml(theme, frame, b, opts)).join('')}</div>`;
  }
  return `<div class="pc pc-${frame} pc-${size}" style="${canvasVars(theme, ts, frame, size)}">${bgHtml(theme, size)}${body}${titleHtml(theme, size)}${notes}</div>`;
}
