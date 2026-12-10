// 화면 시안(docs/prototype/index.html)의 순수 계산을 옮긴 것. DOM도 상태도 건드리지 않는다.
import { allItems, type Issue } from '../../shared/sheet.ts';
import { pct } from '../../shared/paginate.ts';
import type { PriceSheet } from '../../shared/types.ts';
import type { LaidPage } from '../engine/render.ts';

export interface Mistakes { price: boolean; drop: boolean; text: boolean }
export const NO_MISTAKES = (): Mistakes => ({ price: false, drop: false, text: false });

/** 시험용: AI가 할 법한 실수를 일부러 넣는다. sheet를 직접 바꾼다. */
export function applyMistakes(sheet: PriceSheet, m: Partial<Mistakes>): void {
  const items = allItems(sheet);
  if (m.price) {
    const trap = items.find(({ it }) => /\d{1,3}(,\d{3})+J/.test(it.descLines.join(' '))) || items[1];
    if (trap) trap.it.price = (trap.it.price ?? 0) * 10;
  }
  if (m.text) {
    const t = items.find(({ it }) => it.name.includes('ツヤ')) || items[2];
    if (t) t.it.name = t.it.name.includes('ツヤ') ? t.it.name.replace('ツヤ', 'つや') : t.it.name + '！';
  }
  if (m.drop && items.length > 10) {
    const { it, cat } = items[10];
    cat.items = cat.items.filter((x) => x !== it);
    if (!cat.items.length) sheet.categories = sheet.categories.filter((x) => x !== cat);
  }
}

export const FIX_LABEL: Partial<Record<Issue['kind'], string>> = { price: '원본 값으로 고치기', dup: '중복 지우기', norow: '이 행 지우기', missing: '원본 행 넣기', name: '원본 글자로', desc: '원본 글자로', cat: '원본 글자로' };
export const issueKey = (i: Issue) => `${i.kind}:${i.itemId || ''}:${i.row ?? ''}:${i.note ?? ''}`;

export const pad = (n: number) => String(n).padStart(2, '0');
export function rowsLabel(rows: number[], short?: boolean): string {
  if (!rows.length) return '새 항목';
  const a = Math.min(...rows), b = Math.max(...rows), r = a === b ? `${a}행` : `${a}–${b}행`;
  return short ? r : `시트 ${r}`;
}
/** 페이지가 줄었거나 키워졌으면 그 비율 글자. 없으면 null */
export const scaleWord = (p: LaidPage) => (p.scale < 1 ? `${pct(p.scale)}% 축소` : p.scale > 1 ? `${pct(p.scale)}% 확대` : null);

/**
 * 블록 id를 toPage(0부터, 페이지 수와 같으면 새 페이지)로 옮긴다. ref가 있으면 그 블록 앞(after면 뒤)에, 없으면 그 페이지 끝에 넣는다.
 * fillIdx: 꽉 채우기를 켠 페이지 번호(지금 나눔 기준). 돌려주는 fill도 옮긴 뒤의 페이지 번호다.
 */
export function planMove(place: string[][], fillIdx: number[], id: string, toPage: number, ref: string | null, after: boolean): { place: string[][]; fill: number[] } {
  const fill = new Set(fillIdx);
  const pages = place.map((ids, i) => ({ ids: [...ids], fill: fill.has(i) }));
  const from = pages.findIndex((p) => p.ids.includes(id));
  if (from >= 0) pages[from].ids = pages[from].ids.filter((x) => x !== id);
  if (toPage >= pages.length) { pages.push({ ids: [], fill: false }); toPage = pages.length - 1; }
  const tgt = pages[Math.max(0, toPage)];
  let at = ref && ref !== id ? tgt.ids.indexOf(ref) : -1;
  if (at < 0) at = tgt.ids.length; else if (after) at += 1;
  tgt.ids.splice(at, 0, id);
  const kept = pages.filter((p) => p.ids.length);
  return { place: kept.map((p) => p.ids), fill: kept.map((p, i) => (p.fill ? i : -1)).filter((i) => i >= 0) };
}
