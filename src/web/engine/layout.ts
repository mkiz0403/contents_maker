// 측정 → 나누기 → 채우기. 브라우저 DOM으로 높이를 재고, 나눔은 shared/paginate의 순수 함수가 한다.
import { allItems } from '../../shared/sheet.ts';
import {
  FILL_MAX, PULL_MIN, SHRINK_WARN, colUsed, distribute, fullHeight, growRows, notesOnPage, paginateBy, pct, placeBlocks, placeColumns, splitFull,
  type Block,
} from '../../shared/paginate.ts';
import { C_TOKENS, FONTS, FONT_WEIGHT, MAX_LINES, SHRINK_ALLOW, TEXT_MIN, TOKENS, fontsOf, wonStack } from '../../shared/tokens.ts';
import type { Frame, Layout, LayoutKey, PriceSheet, SizeKey, TextField, TextSizes, Theme } from '../../shared/types.ts';
import { canvasVars, esc, itemInner, type Fit, type LaidBlock, type LaidItem, type LaidPage, type SegBreak } from './render.ts';

let measureRoot: HTMLDivElement | null = null;
function ensureMeasureRoot(): HTMLDivElement {
  if (measureRoot?.isConnected) return measureRoot;
  measureRoot = document.createElement('div');
  measureRoot.setAttribute('aria-hidden', 'true');
  measureRoot.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;contain:layout';
  document.body.appendChild(measureRoot);
  return measureRoot;
}

interface FitCtx { frame: Frame; name: number; desc: number; autoShrink: boolean }

/** 글자 맞춤: 지정값에서 시작해 (자동 줄이기가 켜져 있으면) 허용 폭까지 1px씩 줄이고, 그래도 넘치면 구분자 앞 줄바꿈, 그래도 넘치면 경고 */
function fitItem(el: HTMLElement, c: FitCtx): Fit {
  const left = el.querySelector<HTMLElement>('.pc-left')!, name = el.querySelector<HTMLElement>('.pc-name')!;
  const descs = [...el.querySelectorAll<HTMLElement>('.pc-desc')];
  const over = (x: HTMLElement) => x.scrollWidth > left.clientWidth + 1;
  const fit: Fit = { warn: [] };
  const allow = SHRINK_ALLOW[c.frame];
  const nameMin = c.autoShrink ? Math.max(TEXT_MIN, c.name - allow.name) : c.name;
  const descMin = c.autoShrink ? Math.max(TEXT_MIN, c.desc - allow.desc) : c.desc;
  const maxLines = MAX_LINES[c.frame];
  const segOver = (d: HTMLElement) => [...d.querySelectorAll<HTMLElement>('.seg')].some((s) => s.offsetWidth > left.clientWidth + 1);
  // 꽉 채우기가 같은 칸을 다른 폭으로 다시 잴 때를 위해, 지난번 줄바꿈 상태(white-space·덩어리 안 줄바꿈)를 지우고 시작한다
  [name, ...descs].forEach((x) => { x.style.whiteSpace = ''; x.classList.remove('seg-break', 'seg-even'); x.removeAttribute('lang'); });
  /** 칸보다 넓은 덩어리 안에서 줄을 바꾼다. 띄어쓰기·괄호에서만 바꿔도 들어가면 keep, 아니면 글자 사이에서 고르게(even) */
  const breakInside = (els: HTMLElement[]): SegBreak => {
    const segs = els.flatMap((x) => [...x.querySelectorAll<HTMLElement>('.seg')]);
    els.forEach((x) => { x.classList.add('seg-break'); x.lang = 'ja'; }); // render.ts의 textAttrs와 같게
    segs.forEach((s) => { s.style.overflowWrap = 'normal'; });
    const even = segs.some((s) => s.scrollWidth > s.clientWidth + 1);
    segs.forEach((s) => { s.style.overflowWrap = ''; });
    if (even) els.forEach((x) => x.classList.add('seg-even'));
    return even ? 'even' : 'keep';
  };

  let px = c.name;
  name.style.fontSize = px + 'px';
  if (c.frame === 'c') {
    // 틀 C: 시술명도 구분자 앞에서 먼저 줄을 바꾸고, 덩어리 하나가 폭을 넘을 때만 줄인다
    if (over(name)) { name.style.whiteSpace = 'normal'; fit.nameWrap = true; }
    while (segOver(name) && px > nameMin) { px--; name.style.fontSize = px + 'px'; }
    if (segOver(name)) {
      // 덩어리가 칸보다 넓으면 가격 칸을 덮지 않게 덩어리 안에서도 줄을 바꾼다
      fit.nameBreak = breakInside([name]);
      fit.warn.push(`시술명이 ${px}px로도 칸에 들어가지 않아 구분자가 아닌 곳에서도 줄을 바꿨습니다`);
    }
  } else {
    while (over(name) && px > nameMin) { px--; name.style.fontSize = px + 'px'; }
    if (over(name)) { name.style.whiteSpace = 'normal'; fit.nameWrap = true; fit.warn.push(`시술명이 ${px}px로도 한 줄에 들어가지 않습니다`); }
  }
  if (px !== c.name) fit.name = px;

  let dpx = c.desc;
  const setD = (v: number) => descs.forEach((d) => { d.style.fontSize = v + 'px'; });
  setD(dpx);
  const dOver = () => descs.some(over);
  if (c.frame !== 'c') while (dOver() && dpx > descMin) { dpx--; setD(dpx); }
  if (dOver()) {
    descs.forEach((d) => { d.style.whiteSpace = 'normal'; });
    fit.wrap = true;
    if (c.frame === 'c') while (descs.some(segOver) && dpx > descMin) { dpx--; setD(dpx); }
    if (descs.some(segOver)) {
      fit.descBreak = breakInside(descs);
      fit.warn.push(`시술 내용이 ${dpx}px로도 칸에 들어가지 않아 구분자가 아닌 곳에서도 줄을 바꿨습니다`);
    }
  }
  if (dpx !== c.desc) fit.desc = dpx;
  if (fit.wrap || fit.nameWrap) {
    const lh = c.frame === 'c' ? 1.55 : 1.4;
    const lines = descs.reduce((a, d) => a + Math.round(d.offsetHeight / (dpx * lh)), 0) + (c.frame === 'c' ? Math.round(name.offsetHeight / (px * lh)) : 0);
    if (lines > maxLines) fit.warn.push(`시술 내용이 ${maxLines}줄을 넘습니다`);
  }
  return fit;
}

export interface LayoutOpts { extraPull?: string; minScale?: number }

export function layoutSheet(sheet: PriceSheet, theme: Theme, ts: TextSizes, frame: Frame, size: SizeKey, layout: Layout = {}, opts: LayoutOpts = {}): LaidPage[] {
  const t = { ...TOKENS[frame][size], ...(frame !== 'c' && theme.cardSpacing?.[size]) };
  const root = ensureMeasureRoot();
  const fullW = t.w - t.x * 2;
  const colW = frame === 'c' ? (fullW - C_TOKENS.colGap) / 2 : fullW;
  const ctx: FitCtx = { frame, name: ts.sizes[size].name, desc: ts.sizes[size].desc, autoShrink: ts.autoShrink };
  // 틀 B는 항목마다 카드 1장
  const cats = frame === 'b'
    ? sheet.categories.flatMap((c) => c.items.map((it) => ({ ...c, id: c.id + '_' + it.id, items: [it], pageBreakBefore: !!c.pageBreakBefore && c.items[0] === it })))
    : sheet.categories;
  // 당긴 카드·직접 배치·꽉 채우기는 틀·크기마다 따로 저장한다: layout.pulls = { 'a:ig': ['c3'], 'b:line': ['c5_i9'] }
  const key: LayoutKey = `${frame}:${size}`;
  const pulls = new Set([...(layout.pulls?.[key] || []), ...(opts.extraPull ? [opts.extraPull] : [])]);
  const padY = t.itemPadding ?? (frame === 'c' ? 10 : 14);
  // 1) 항목 자연 높이 재기. 전체 폭 섹션(C)은 선택한 단 너비로 잰다
  const widthOf = (c: { span?: string }) => {
    if (frame !== 'c' || !c.span || c.span === 'column') return colW;
    return c.span === 'full-single' ? fullW : (fullW - 1) / 2;
  };
  root.innerHTML = `<div class="pc pc-${frame} pc-${size}" style="${canvasVars(theme, ts, frame, size)};height:auto">`
    + cats.map((c) => `<div style="width:${widthOf(c).toFixed(2)}px" class="m-col"><section class="pc-card${frame === 'b' ? ' pc-card-b' : ''}">${c.items.map((it) => `<div class="pc-item" data-m="${esc(it.id)}" style="min-height:${t.itemMin}px;padding-top:${padY}px;padding-bottom:${padY}px">${itemInner(theme, frame, it)}</div>`).join('')}</section></div>`).join('')
    + `<footer class="pc-notes" style="position:static;padding-top:20px" data-notes>${sheet.footnotes.map((n) => `<p>※ ${esc(n)}</p>`).join('')}</footer></div>`;
  const fits = new Map<string, Fit>(), hs = new Map<string, number>();
  root.querySelectorAll<HTMLElement>('[data-m]').forEach((el) => {
    fits.set(el.dataset.m!, fitItem(el, ctx));
    hs.set(el.dataset.m!, Math.max(t.itemMin, Math.ceil(el.offsetHeight)));
  });
  // 주석 높이는 시트에 주석이 있으면 늘 잰다(테마가 「넣지 않음」이어도 페이지마다 켤 수 있다)
  const hasNotes = sheet.footnotes.length > 0;
  const noteH = hasNotes ? Math.ceil(root.querySelector<HTMLElement>('[data-notes]')!.offsetHeight) + 14 : 0;
  // 2) 나누기
  const top = theme.contentTop[size];
  const baseH = t.h - top - (theme.contentBottom?.[size] ?? t.bottom);
  const blocks: Block[] = cats.map((c) => {
    const items = c.items.map((it) => ({ id: it.id, h: hs.get(it.id)! }));
    return { id: c.id, title: c.title, breakBefore: !!c.pageBreakBefore, pull: pulls.has(c.id), singleColumn: frame === 'c' && c.span === 'full-single', full: frame === 'c' && (c.span === 'full' || c.span === 'full-single'), header: t.header, items, h: t.header + items.reduce((a, b) => a + b.h, 0) };
  });
  // 주석은 페이지마다 고른 목록(layout.notes)이 있으면 그것을, 없으면 테마의 주석 위치를 따른다
  let notePages = layout.notes?.[key];
  /** 장이 줄어 목록 번호가 장 수(n) 밖에 있으면 마지막 장에 넣는다(주석이 어느 장에서도 사라지지 않게). 바뀌었으면 true */
  const clampNotes = (n: number) => {
    if (!hasNotes || !notePages || n < 1 || notePages.every((i) => i < n)) return false;
    notePages = [...new Set(notePages.map((i) => Math.min(i, n - 1)))];
    return true;
  };
  const notesAt = (pi: number) => hasNotes && notesOnPage(theme.notes, notePages, pi);
  /** pi번째 페이지에서 카드가 쓸 수 있는 높이 */
  const capOf = (pi: number) => baseH - (notesAt(pi) ? noteH : 0);
  const itemById = new Map(allItems(sheet).map(({ it }) => [it.id, it]));
  const laid = (b: Block, grow: number): LaidBlock => ({ id: b.id, title: b.title, cont: b.cont, pulled: !!b.pulled, items: b.items.map((x) => ({ ...itemById.get(x.id)!, _h: x.h + grow, _fit: fits.get(x.id) }) as LaidItem) });
  const fitWarns = (bs: LaidBlock[]) => bs.flatMap((b) => b.items.flatMap((it) => (it._fit?.warn || []).map((w) => ({ id: it.id as string | null, w }))));
  const rowsOf = (bs: LaidBlock[]) => bs.flatMap((b) => b.items.map((it) => it.sourceRow)).filter((n): n is number => n != null);
  const notesFor = (pi: number) => (notesAt(pi) ? sheet.footnotes : null);

  if (frame === 'c') {
    // 틀 C: 왼쪽 열 → 오른쪽 열 → 다음 장. 주석이 한 장에라도 들어가면 주석 뺀 높이를 모든 장에 쓴다(단순화)
    const anyNotes = hasNotes && (notePages ? notePages.length > 0 : theme.notes !== 'none');
    const colH = anyNotes ? baseH - noteH : baseH;
    const colPages = placeColumns(blocks, colH, t.gap);
    clampNotes(colPages.length); // 열 높이는 이미 주석을 뺀 높이라 다시 놓을 필요는 없다
    return colPages.map((pg, pi) => {
      const fullH = pg.full.reduce((a, b) => a + fullHeight(b) + t.gap, 0);
      const cap = colH - fullH;
      const mk = (col: Block[]) => { const g = growRows(col, cap, t.gap); return col.map((b) => laid(b, g)); };
      const left = mk(pg.left), right = mk(pg.right);
      const usedOf = (col: LaidBlock[]) => col.reduce((a, b) => a + t.header + b.items.reduce((c, x) => c + x._h, 0), 0) + t.gap * Math.max(0, col.length - 1);
      const tallest = Math.max(usedOf(left), usedOf(right));
      const full = pg.full.map((b) => {
        const lb = laid(b, 0);
        if (b.singleColumn) return lb;
        const k = splitFull(b.items);
        // 좌우 높이를 맞춘다: 짧은 쪽 줄을 늘려 채운다
        const hOf = (xs: LaidItem[]) => xs.reduce((a, x) => a + x._h, 0);
        const L = lb.items.slice(0, k), Rr = lb.items.slice(k);
        const target = Math.max(hOf(L), hOf(Rr));
        for (const side of [L, Rr]) { if (!side.length) continue; const add = (target - hOf(side)) / side.length; side.forEach((x) => { x._h += add; }); }
        return { ...lb, splitAt: k };
      });
      const all = [...left, ...right, ...full];
      const warns = fitWarns(all);
      const used = (tallest ? tallest + (full.length ? t.gap : 0) : 0) + Math.max(0, fullH - t.gap);
      if (Math.max(colUsed(pg.left, t.gap), colUsed(pg.right, t.gap)) > cap + 1 || fullH - t.gap > colH + 1) warns.push({ id: null, w: '섹션이 이 페이지 영역을 넘습니다' });
      return {
        blocks: all, cols: { left, right, full, fullTop: top + tallest + (tallest ? t.gap : 0) },
        gap: t.gap, scale: 1, manual: false, fillOn: false, fillCapped: false, notes: notesFor(pi), fill: Math.min(1, used / colH), natFill: used / colH, rows: rowsOf(all), warns,
      };
    });
  }

  // 직접 배치(카드를 다른 페이지로 옮김)가 있으면 그 나눔을 쓰고, 넘기기·당기기는 쓰지 않는다
  const manualPages = layout.place?.[key] ? placeBlocks(blocks, layout.place[key]!) : null;
  const manual = !!manualPages;
  const split = (): Block[][] => {
    if (!manualPages) return paginateBy(blocks, capOf, t.gap, opts.minScale ?? PULL_MIN);
    // 한 장보다 큰 카드가 든 장만 나눈다. 나뉜 장도 최종 페이지 번호로 높이를 정한다.
    // 「한 장보다 큰」은 이 장과 다음 장 중 높은 쪽으로 잰다(예전 규칙 그대로: 첫 장 주석 때문에 조금 넘치는 카드는 나누지 않고 장을 줄인다)
    const out: Block[][] = [];
    for (const pg of manualPages) {
      const at = out.length;
      if (pg.some((b) => b.h > Math.max(capOf(at), capOf(at + 1)))) out.push(...paginateBy(pg.map((b) => ({ ...b, breakBefore: false, pull: false })), (k) => capOf(at + k), t.gap, 1));
      else out.push(pg);
    }
    return out;
  };
  let pages = split();
  if (clampNotes(pages.length)) pages = split();
  // 꽉 채우기를 켠 페이지는 그 장 맨 위 항목 id로 기억한다
  const fillSet = new Set(layout.fill?.[key] || []);
  // 3) 채우기
  return pages.map((pg0, pi) => {
    let pg = pg0;
    const contentH = capOf(pi);
    const natural = pg.reduce((a, b) => a + b.h, 0) + t.gap * (pg.length - 1);
    const fillOn = fillSet.has(pg0[0]?.items[0]?.id);
    let scale = 1, capped = false;
    if (natural > contentH && (manual || fillOn || pg.some((b) => b.pulled))) scale = contentH / natural;
    else if (fillOn && natural < contentH) {
      // 키우면 카드 안쪽 폭이 colW ÷ scale로 좁아진다. 그 폭에서 글자를 다시 맞추고 높이를 다시 재서,
      // 「다시 잰 높이 × scale ≤ 영역 높이」이면서 새 경고가 없는 가장 큰 scale을 찾는다.
      const els = pg.flatMap((b) => b.items.map((x) => root.querySelector<HTMLElement>(`[data-m="${CSS.escape(x.id)}"]`))).filter((x): x is HTMLElement => !!x);
      const cols = [...new Set(els.map((el) => el.closest<HTMLElement>('.m-col')!))];
      const setW = (w: number) => cols.forEach((c) => { c.style.width = w.toFixed(2) + 'px'; });
      const warnN = (fs: Map<string, Fit>) => [...fs.values()].reduce((a, f) => a + f.warn.length, 0);
      const baseWarn = warnN(new Map(els.map((el) => [el.dataset.m!, fits.get(el.dataset.m!)!])));
      const measureAt = (sc: number) => {
        setW(colW / sc);
        const f = new Map<string, Fit>(), h = new Map<string, number>();
        els.forEach((el) => {
          f.set(el.dataset.m!, fitItem(el, ctx)); h.set(el.dataset.m!, Math.max(t.itemMin, Math.ceil(el.offsetHeight)));
        });
        const nat = pg.reduce((a, b) => a + b.header + b.items.reduce((c, x) => c + h.get(x.id)!, 0), 0) + t.gap * (pg.length - 1);
        return { f, h, ok: nat * sc <= contentH + 0.5 && warnN(f) <= baseWarn };
      };
      let lo = 1, hi = Math.min(FILL_MAX, contentH / natural);
      let best: ReturnType<typeof measureAt> | null = null;
      const top0 = measureAt(hi);
      if (top0.ok) { lo = hi; best = top0; }
      else for (let k = 0; k < 7; k++) { const mid = (lo + hi) / 2, r = measureAt(mid); if (r.ok) { lo = mid; best = r; } else hi = mid; }
      setW(colW);
      if (best && lo > 1.005) {
        scale = lo;
        best.f.forEach((v, k) => fits.set(k, v));
        best.h.forEach((v, k) => hs.set(k, v));
        pg = pg.map((b) => { const items = b.items.map((x) => ({ ...x, h: hs.get(x.id)! })); return { ...b, items, h: b.header + items.reduce((a, x) => a + x.h, 0) }; });
      }
      capped = scale < Math.min(FILL_MAX, contentH / natural) - 0.01;
    }
    const areaH = contentH / scale;
    const d = distribute(pg, areaH, t, fillOn);
    const used = pg.reduce((a, b) => a + b.h + b.items.length * d.grow, 0) + d.gap * (pg.length - 1);
    const pBlocks = pg.map((b) => laid(b, d.grow));
    const warns = fitWarns(pBlocks);
    if (used > areaH + 1) warns.push({ id: null, w: '카드가 이 페이지 영역을 넘습니다' });
    if (scale < SHRINK_WARN) warns.push({ id: null, w: `카드가 ${pct(scale)}%로 작아졌습니다. 카드를 다른 페이지로 옮겨 주세요` });
    return { blocks: pBlocks, gap: d.gap, scale, manual, fillOn, fillCapped: capped, notes: notesFor(pi), fill: Math.min(1, used / areaH),
      natFill: fillOn ? Math.min(1, used / areaH) : (pg.reduce((a, b) => a + b.h, 0) + t.gap * (pg.length - 1)) / areaH, rows: rowsOf(pBlocks), warns };
  });
}

/** 측정 전에 글꼴을 받아 둔다. 글꼴 파일이 글자 묶음별로 나뉘어 있어 실제로 쓰는 글자를 넘겨야 한다.
 *  ts·frame을 주면 글자 종류마다 고른 글꼴(fontsOf)도 그 굵기로 받는다. */
export async function ensureFonts(sheet: PriceSheet | null, theme: Theme, ts?: TextSizes, frame?: Frame): Promise<void> {
  const txt = (sheet ? allItems(sheet).map(({ it, cat }) => it.name + (cat.title || '') + it.descLines.join('')).join('') + sheet.footnotes.join('') : '')
    + Object.values(theme.badges).map((b) => b.label).join('') + '※₩0123456789,';
  const uniq = [...new Set(txt)].join('');
  const picked: Promise<unknown>[] = [];
  if (ts && frame) {
    const f = fontsOf(ts, frame), w = FONT_WEIGHT[frame];
    for (const k of Object.keys(f) as TextField[]) {
      const info = FONTS[f[k]];
      // 글꼴 이름 하나가 아니라 스택 전체로 부른다. Montserrat에는 일본어가 없어 일본어가 다음 글꼴(Noto Sans JP)로 그려지는데,
      // 그 굵기(예: 시술명 700)를 여기서 받아 두지 않으면 PNG 화면이 대신 글꼴로 재고 나눔이 미리보기와 달라진다
      if (info) picked.push(document.fonts.load(`${w[k]} 24px ${info.stack}`, uniq));
    }
    if (FONTS[f.price]) picked.push(document.fonts.load(`700 24px ${wonStack(f.price)}`, '₩'));
  }
  await Promise.all([
    document.fonts.load('700 28px "LINE Seed JP"', uniq), document.fonts.load('400 20px "LINE Seed JP"', uniq),
    document.fonts.load('400 24px "Noto Sans JP"', uniq), document.fonts.load('500 21px "Noto Sans JP"', uniq), document.fonts.load('700 36px "Noto Sans JP"', '₩'),
    document.fonts.load('700 36px Montserrat', '0123456789,'), document.fonts.load('700 24px "Shippori Mincho B1"', '0123456789,₩'),
    ...picked,
  ]).catch(() => undefined);
}
