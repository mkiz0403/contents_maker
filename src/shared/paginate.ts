// 페이지 나누기 — 높이 숫자만 받는 순수 함수. 화면 시안의 로직을 그대로 옮겼다.
import { C_TOKENS } from './tokens.ts';

export const PULL_MIN = 0.9; // 당긴 장은 이 비율 아래로 줄이지 않는다
export const SHRINK_WARN = 0.8; // 직접 배치한 장이 이 비율 아래로 줄면 경고
export const FILL_MAX = 1.25; // 꽉 채우기 최대 확대
export const pct = (s: number) => Math.floor(s * 100 + 1e-9);

export interface BItem { id: string; h: number }
export interface Block {
  id: string; title: string | null; h: number; header: number; items: BItem[];
  breakBefore?: boolean; pull?: boolean; pulled?: boolean; cont?: boolean; full?: boolean; singleColumn?: boolean;
}

/** place: 페이지별 블록 id 목록. 없는 id는 버리고, 자리가 없는 블록은 시트 순서상 앞 블록 뒤에 넣는다. */
export function placeBlocks(blocks: Block[], place: string[][]): Block[][] | null {
  const byId = new Map(blocks.map((b) => [b.id, b])), seen = new Set<string>();
  const pages = place.map((ids) => ids.filter((id) => byId.has(id) && !seen.has(id) && seen.add(id)).map((id) => ({ ...byId.get(id)! })));
  if (!seen.size) return null; // 하나도 안 맞으면 자동 나눔으로
  blocks.forEach((b, i) => {
    if (seen.has(b.id)) return;
    seen.add(b.id);
    let pi = 0, at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const p = pages.findIndex((pg) => pg.some((x) => x.id === blocks[j].id));
      if (p >= 0) { pi = p; at = pages[p].findIndex((x) => x.id === blocks[j].id) + 1; break; }
    }
    if (!pages.length) pages.push([]);
    pages[pi].splice(at, 0, { ...b });
  });
  return pages.filter((pg) => pg.length);
}

/** 주석 위치(테마)로 정해지는 기본값: 이 페이지(0부터)에 주석이 들어가는가 */
export const notesByMode = (mode: 'first' | 'all' | 'none', pi: number) => mode === 'all' || (mode === 'first' && pi === 0);
/** 주석이 들어가는 페이지인가. 페이지마다 고른 목록(pages)이 있으면 그것을, 없으면 테마의 주석 위치를 따른다 */
export const notesOnPage = (mode: 'first' | 'all' | 'none', pages: readonly number[] | undefined, pi: number) => (pages ? pages.includes(pi) : notesByMode(mode, pi));

export function paginate(blocks: Block[], firstH: number, otherH: number, gap: number, minScale = PULL_MIN): Block[][] {
  return paginateBy(blocks, (pi) => (pi === 0 ? firstH : otherH), gap, minScale);
}
/** capOf(pi): pi번째 페이지(0부터)에 카드를 놓을 수 있는 높이. 주석이 들어가는 장은 그만큼 낮다. */
export function paginateBy(blocks: Block[], capOf: (pi: number) => number, gap: number, minScale = PULL_MIN): Block[][] {
  const pages: Block[][] = [];
  let cur: Block[] = [], used = 0;
  const cap = () => capOf(pages.length);
  const newPage = () => { pages.push(cur); cur = []; used = 0; };
  for (const b of blocks) {
    if (b.breakBefore && cur.length) newPage();
    const lead = cur.length ? gap : 0;
    if (used + lead + b.h <= cap()) { cur.push({ ...b }); used += lead + b.h; continue; }
    // 당긴 카테고리: 이 장 전체를 minScale까지 줄여서 들어가면 이 장에 남긴다
    if (b.pull && cur.length && used + lead + b.h <= cap() / minScale) { cur.push({ ...b, pulled: true }); used += lead + b.h; continue; }
    // 다음 장(지금 장 번호 + 1)에 통째로 들어가면 다음 장에서 시작한다
    if (cur.length && b.h <= capOf(pages.length + 1)) { newPage(); cur.push({ ...b }); used = b.h; continue; }
    // 한 페이지보다 큰 카테고리: 항목 경계에서 나누고 다음 페이지에 헤더를 반복한다
    let part: Block | null = null, cont = false;
    for (const it of b.items) {
      if (part && used + it.h > cap()) { newPage(); part = null; cont = true; }
      if (!part) {
        if (cur.length && used + gap + b.header + it.h > cap()) newPage();
        used += (cur.length ? gap : 0) + b.header;
        part = { ...b, items: [], h: b.header, cont };
        cur.push(part);
      }
      part.items.push(it); part.h += it.h; used += it.h;
    }
  }
  if (cur.length) pages.push(cur);
  return pages;
}

export function distribute(page: Block[], contentH: number, t: { gap: number; gapMax: number; itemMin: number; itemMax: number }, fill: boolean): { grow: number; gap: number } {
  const n = page.length, items = page.reduce((a, b) => a + b.items.length, 0);
  const base = page.reduce((a, b) => a + b.h, 0) + t.gap * (n - 1);
  let extra = Math.max(0, contentH - base);
  let grow = items ? Math.min(extra / items, t.itemMax - t.itemMin) : 0;
  extra -= grow * items;
  const gapAdd = n > 1 ? Math.min(extra / (n - 1), t.gapMax - t.gap) : 0;
  extra -= gapAdd * (n - 1);
  // 꽉 채우기: 간격 상한까지 넓힌 뒤에도 남는 자리는 카드 높이로 나눠 채운다
  if (fill && items && extra > 0) grow += extra / items;
  return { grow: Math.floor(grow), gap: Math.floor(t.gap + gapAdd) };
}

// ===== 틀 C: 2열 배치 (SPEC 14.4절) =====
export interface ColPage { left: Block[]; right: Block[]; full: Block[] }

/** 전체 폭 섹션: 줄을 순서대로 좌우로 나누되 두 쪽 높이 차가 가장 작은 지점에서 자른다. 왼쪽 줄 수를 돌려준다. */
export function splitFull(items: BItem[]): number {
  const total = items.reduce((a, x) => a + x.h, 0);
  let best = items.length, bestDiff = Infinity, acc = 0;
  for (let i = 1; i <= items.length; i++) {
    acc += items[i - 1].h;
    const diff = Math.abs(acc - (total - acc));
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  }
  return best;
}
export function fullHeight(b: Block): number {
  if (b.singleColumn) return b.h;
  const k = splitFull(b.items);
  const l = b.items.slice(0, k).reduce((a, x) => a + x.h, 0), r = b.items.slice(k).reduce((a, x) => a + x.h, 0);
  return b.header + Math.max(l, r);
}

/**
 * 섹션을 시트 순서대로 왼쪽 열 → 오른쪽 열 → 다음 장으로 채운다.
 * 전체 폭 섹션(full)은 그 장의 두 열 아래에 놓고, 그 높이만큼 두 열의 자리를 줄인다.
 * breakBefore는 "다음 열에서 시작"이다. 열보다 긴 섹션은 줄 경계에서 나누고 헤더를 반복한다.
 */
export function placeColumns(blocks: Block[], colH: number, gap: number): ColPage[] {
  const pages: ColPage[] = [];
  let page: ColPage = { left: [], right: [], full: [] };
  let side: 'left' | 'right' = 'left';
  let used = 0, fullUsed = 0;
  const cap = () => colH - fullUsed;
  const nextCol = () => {
    if (side === 'left') { side = 'right'; used = 0; }
    else { pages.push(page); page = { left: [], right: [], full: [] }; side = 'left'; used = 0; fullUsed = 0; }
  };
  const empty = () => !page.left.length && !page.right.length && !page.full.length;
  for (const b of blocks) {
    if (b.singleColumn && b.items.length) {
      // 긴 1단 카테고리는 시술 경계에서 장을 넘기고 제목을 반복한다.
      let part: Block | undefined;
      for (const item of b.items) {
        const tallest = Math.max(colUsed(page.left, gap), colUsed(page.right, gap));
        const height = tallest + fullUsed + (part ? 0 : b.header + gap) + item.h;
        if (!empty() && height - (tallest ? 0 : gap) > colH) {
          pages.push(page);
          page = { left: [], right: [], full: [] };
          side = 'left'; used = 0; fullUsed = 0;
          part = undefined;
        }
        if (!part) {
          part = { ...b, items: [], h: b.header, cont: item !== b.items[0] };
          page.full.push(part);
          fullUsed += b.header + gap;
        }
        part.items.push(item);
        part.h += item.h;
        fullUsed += item.h;
      }
      continue;
    }
    if (!b.full && page.full.some(section => section.singleColumn)) {
      pages.push(page);
      page = { left: [], right: [], full: [] };
      side = 'left'; used = 0; fullUsed = 0;
    }
    if (b.full) {
      const fh = fullHeight(b) + gap;
      const tallest = Math.max(colUsed(page.left, gap), colUsed(page.right, gap));
      if (!empty() && tallest + fullUsed + fh > colH) { pages.push(page); page = { left: [], right: [], full: [] }; side = 'left'; used = 0; fullUsed = 0; }
      page.full.push({ ...b }); fullUsed += fh;
      continue;
    }
    if (b.breakBefore && page[side].length) nextCol();
    const lead = page[side].length ? gap : 0;
    if (used + lead + b.h <= cap()) { page[side].push({ ...b }); used += lead + b.h; continue; }
    if (page[side].length && b.h <= colH) {
      nextCol();
      if (b.h <= cap()) { page[side].push({ ...b }); used = b.h; continue; }
    }
    let part: Block | null = null, cont = false;
    for (const it of b.items) {
      if (part && used + it.h > cap()) { nextCol(); part = null; cont = true; }
      if (!part) {
        if (page[side].length && used + gap + b.header + it.h > cap()) nextCol();
        used += (page[side].length ? gap : 0) + b.header;
        part = { ...b, items: [], h: b.header, cont };
        page[side].push(part);
      }
      part.items.push(it); part.h += it.h; used += it.h;
    }
  }
  if (!empty()) pages.push(page);
  return pages;
}
export function colUsed(col: Block[], gap: number): number {
  return col.reduce((a, b) => a + b.h, 0) + gap * Math.max(0, col.length - 1);
}
/** 열의 남는 자리를 줄 높이로 나눠 주되 줄마다 최대 +15%까지만 늘린다. 줄당 늘릴 px를 돌려준다. */
export function growRows(col: Block[], colH: number, gap: number): number {
  const items = col.flatMap((b) => b.items);
  if (!items.length) return 0;
  const extra = Math.max(0, colH - colUsed(col, gap));
  const minRow = Math.min(...items.map((x) => x.h));
  return Math.floor(Math.min(extra / items.length, minRow * C_TOKENS.rowGrowMax));
}
