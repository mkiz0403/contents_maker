// 시트 읽기 · 열 이름으로 정리 · 가격 대조. 화면 시안(docs/prototype/index.html)의 로직을 그대로 옮겼다.
// 주의: 여기의 normalizeByColumns는 AI가 아니라 "열 이름으로 정리"다. AI 정리(todo Task 16)는 아직 없다.
import type { BadgeKind, PriceCategory, PriceItem, PriceSheet } from './types.ts';

export interface Row { n: number; cells: string[] }

export function parseDelimited(text: string, sep: string): Row[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const t = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
      continue;
    }
    if (ch === '"' && cell === '') { q = true; continue; }
    if (ch === sep) { row.push(cell); cell = ''; continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
    cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map((cells, i) => ({ n: i + 1, cells: cells.map((c) => c.trim()) }));
}
export function parseSheet(text: string): Row[] {
  return parseDelimited(text, text.includes('\t') ? '\t' : ',');
}
/**
 * 칸에 금액이 하나만 있을 때만 숫자로 읽는다. 예: `₩39,000`, `39000円`, `３９，０００`(전각).
 * `39,000円(税込42,900円)`, `10,000~20,000`, `1.5万`, `2回 19,800`처럼 숫자가 둘이거나 단위가 섞이면 읽지 않는다(null).
 * 숫자만 이어 붙이면 틀린 값이 원본·결과 양쪽에서 똑같이 나와 대조를 통과해 버리기 때문이다.
 */
export const parsePrice = (s: unknown): number | null => {
  if (s == null) return null;
  const t = String(s).normalize('NFKC').trim();
  const m = /^[₩¥\\]?\s*(\d{1,3}(?:,\d{3})+|\d+)\s*(?:円|ウォン|원|won|krw|₩)?$/i.exec(t);
  return m ? Number(m[1].replace(/,/g, '')) : null;
};
/** 시술명은 있는데 가격 칸을 금액 하나로 읽지 못한 행. 조용히 빠지지 않게 가격 확인에서 알린다. */
export function unreadRows(an: Analysis, branch: string | null): Row[] {
  const c = an.col;
  return an.body.filter((r) => (r.cells[c.name] || '') !== '' && (r.cells[c.price] || '') !== '' && parsePrice(r.cells[c.price]) == null
    && (c.branch < 0 || !branch || r.cells[c.branch] === branch));
}
const hasKana = (s: string) => /[぀-ヿ]/.test(s || '');
const norm = (s: unknown) => String(s || '').replace(/[\s　]+/g, ' ').trim();

function findCol(header: string[], patterns: RegExp[], avoid?: RegExp): number {
  for (const p of patterns) {
    const i = header.findIndex((h) => p.test(h) && !(avoid && avoid.test(h)));
    if (i >= 0) return i;
  }
  return -1;
}
export interface Cols { branch: number; category: number; name: number; nameKo: number; desc: number; badge: number; price: number }
export interface Analysis {
  ok: true; headerRow: number; header: string[]; col: Cols; rows: Row[]; body: Row[]; branches: string[]; dataCount: number;
}
export type AnalysisResult = Analysis | { ok: false; error: string };

export const isDataRow = (an: Analysis, r: Row) => parsePrice(r.cells[an.col.price]) != null && (r.cells[an.col.name] || '') !== '';

export function analyzeSheet(rows: Row[]): AnalysisResult {
  const hi = rows.findIndex((r) => r.cells.some((c) => /施術名|시술명|メニュー/.test(c)) && r.cells.some((c) => /価格|가격|price/i.test(c)));
  if (hi < 0) return { ok: false, error: '머리글 행을 찾지 못했습니다. 「施術名」과 「価格」 열이 있는 줄까지 함께 복사해 주세요.' };
  const h = rows[hi].cells;
  const col: Cols = {
    branch: findCol(h, [/支店/, /지점/, /branch/i]),
    category: findCol(h, [/カテゴリ/, /카테고리/]),
    name: findCol(h, [/施術名/, /시술명/, /メニュー/]),
    nameKo: findCol(h, [/시술명/]),
    desc: findCol(h, [/施術内容/, /시술 ?내용/]),
    badge: findCol(h, [/価格区分/, /가격 ?구분/]),
    price: findCol(h, [/販売価格/, /価格/, /가격/, /price/i], /区分|구분/),
  };
  if (col.price < 0 || col.name < 0) return { ok: false, error: '가격 열이나 시술명 열을 찾지 못했습니다.' };
  const body = rows.slice(hi + 1);
  const an: Analysis = { ok: true, headerRow: rows[hi].n, header: h, col, rows, body, branches: [], dataCount: 0 };
  const data = body.filter((r) => isDataRow(an, r));
  an.branches = col.branch >= 0 ? [...new Set(data.map((r) => r.cells[col.branch]).filter(Boolean))] : [];
  an.dataCount = data.length;
  return an;
}
export function filterBranch(an: Analysis, branch: string | null): Row[] {
  return an.body.filter((r) => !isDataRow(an, r) || an.col.branch < 0 || !branch || r.cells[an.col.branch] === branch);
}

const BADGE_OF: Record<string, BadgeKind> = { 'イベント価格': 'event', '限定価格': 'limited', '体験価格': 'trial' };
export const newId = (p: string) => `${p}${Math.random().toString(36).slice(2, 9)}`;

function itemFromRow(an: Analysis, r: Row): PriceItem {
  const c = an.col;
  const badgeJa = (r.cells[c.badge] || '').split(' / ')[0].trim();
  const desc = c.desc >= 0 ? r.cells[c.desc] || '' : '';
  return {
    id: newId('i'), name: r.cells[c.name], descLines: desc ? [desc] : [],
    badge: BADGE_OF[badgeJa] || 'none', price: parsePrice(r.cells[c.price]), sourceRow: r.n,
    nameKo: c.nameKo >= 0 && c.nameKo !== c.name ? r.cells[c.nameKo] : '',
  };
}

/** 열 이름으로 정리한다 (AI 아님). 연속된 같은 카테고리는 한 묶음이 된다. */
export function normalizeByColumns(an: Analysis, branch: string | null, clinic: string): PriceSheet {
  const rows = filterBranch(an, branch);
  const c = an.col;
  const cats: PriceCategory[] = [];
  for (const r of rows.filter((x) => isDataRow(an, x))) {
    const title = (c.category >= 0 ? r.cells[c.category] : '') || null;
    let cat = cats[cats.length - 1];
    if (!cat || cat.title !== title) { cat = { id: newId('c'), title, items: [], pageBreakBefore: false }; cats.push(cat); }
    cat.items.push(itemFromRow(an, r));
  }
  const footnotes: string[] = [];
  const mark = rows.findIndex((r) => r.cells.some((x) => x.startsWith('※')));
  if (mark >= 0) for (const r of rows.slice(mark + 1)) {
    if (isDataRow(an, r)) continue;
    const ja = r.cells.find(hasKana);
    if (ja) footnotes.push(ja.replace(/^※\s*/, ''));
  }
  return { clinic, branch: branch || null, priceColumn: { index: c.price, header: an.header[c.price] }, footnotes, categories: cats };
}
export function allItems(sheet: PriceSheet): { it: PriceItem; cat: PriceCategory }[] {
  return sheet.categories.flatMap((c) => c.items.map((it) => ({ it, cat: c })));
}

export type IssueKind = 'norow' | 'dup' | 'noprice' | 'price' | 'name' | 'desc' | 'cat' | 'missing' | 'note' | 'unread' | 'manual' | 'column';
export interface Issue {
  level: 'block' | 'warn'; kind: IssueKind; msg: string;
  itemId?: string; row?: number | null; expected?: string | number | null; actual?: string | number | null; name?: string; note?: number;
}
export interface Review { issues: Issue[]; blocks: Issue[]; warns: Issue[]; dataRows: number; resultRows: number; colWarn: string | null }

/** 결과의 가격을 원본 시트의 같은 행·가격 열 셀 하나와 맞춰 본다 (SPEC 3절 검증 방법) */
export function verify(sheet: PriceSheet, an: Analysis, branch: string | null): Review {
  const c = an.col, byRow = new Map(an.rows.map((r) => [r.n, r]));
  // 가격 열은 항상 원본 머리글에서 다시 찾은 열이다. 저장된 값이 다른 열을 가리키면 막는다.
  const priceIdx = c.price;
  const issues: Issue[] = [];
  if (sheet.priceColumn && sheet.priceColumn.index !== c.price) issues.push({ level: 'block', kind: 'column', msg: `저장된 가격 열이 원본의 가격 열 「${an.header[c.price]}」과 다릅니다. 시트를 다시 정리해 주세요` });
  const used = new Map<number, string>();
  for (const { it, cat } of allItems(sheet)) {
    if (it.sourceRow == null) { // 디자이너가 화면에서 새로 넣은 항목: 대조할 원본이 없으니 경고로 알린다
      issues.push({ level: 'warn', kind: 'manual', itemId: it.id, actual: it.price, name: it.name, msg: '원본 시트에 없는 항목입니다. 가격을 직접 확인해 주세요' });
      continue;
    }
    const r = byRow.get(it.sourceRow);
    if (!r) { issues.push({ level: 'block', kind: 'norow', itemId: it.id, row: it.sourceRow, msg: '원본에 없는 행 번호입니다' }); continue; }
    if (used.has(it.sourceRow)) issues.push({ level: 'block', kind: 'dup', itemId: it.id, row: it.sourceRow, msg: `원본 ${it.sourceRow}행이 두 번 쓰였습니다` });
    used.set(it.sourceRow, it.id);
    const src = parsePrice(r.cells[priceIdx]);
    if (src == null) issues.push({ level: 'block', kind: 'noprice', itemId: it.id, row: r.n, msg: '원본 가격 칸이 비어 있습니다' });
    else if (src !== it.price) issues.push({ level: 'block', kind: 'price', itemId: it.id, row: r.n, expected: src, actual: it.price, msg: '가격이 원본과 다릅니다' });
    const nameSrc = norm(r.cells[c.name]);
    if (!nameSrc.includes(norm(it.name)) || !norm(it.name)) issues.push({ level: 'warn', kind: 'name', itemId: it.id, row: r.n, expected: r.cells[c.name], actual: it.name, msg: '시술명이 원본 글자와 다릅니다' });
    if (c.desc >= 0 && !norm(r.cells[c.desc]).includes(norm(it.descLines.join(' ')))) issues.push({ level: 'warn', kind: 'desc', itemId: it.id, row: r.n, expected: r.cells[c.desc], actual: it.descLines.join(' '), msg: '시술 내용이 원본 글자와 다릅니다' });
    if (c.category >= 0 && cat.title && norm(r.cells[c.category]) !== norm(cat.title)) issues.push({ level: 'warn', kind: 'cat', itemId: it.id, row: r.n, expected: r.cells[c.category], actual: cat.title, msg: '카테고리가 원본과 다릅니다' });
  }
  const data = filterBranch(an, branch).filter((r) => isDataRow(an, r));
  for (const r of data) {
    if (!used.has(r.n)) issues.push({ level: 'block', kind: 'missing', row: r.n, expected: parsePrice(r.cells[c.price]), name: r.cells[c.name], msg: '결과에서 빠졌습니다' });
  }
  for (const r of unreadRows(an, branch)) {
    const raw = r.cells[c.price];
    const hasDigit = /\d/.test(raw.normalize('NFKC'));
    if (used.has(r.n)) continue; // 이미 noprice로 막힘
    issues.push({ level: hasDigit ? 'block' : 'warn', kind: 'unread', row: r.n, expected: raw, name: r.cells[c.name],
      msg: hasDigit ? '가격 칸을 금액 하나로 읽지 못했습니다. 시트의 가격 칸을 금액 하나로 고친 뒤 다시 넣어 주세요' : '가격 칸이 숫자가 아니라 결과에서 뺐습니다' });
  }
  const allText = an.rows.map((r) => norm(r.cells.join(' '))).join('\n');
  sheet.footnotes.forEach((f, i) => { if (!allText.includes(norm(f))) issues.push({ level: 'warn', kind: 'note', note: i, msg: `주석 ${i + 1}이 원본에 없습니다` }); });
  const ph = sheet.priceColumn?.header || '';
  const colWarn = /価格|가격|price/i.test(ph) ? null : '가격 열 이름에 「価格」·「가격」·「Price」가 없습니다';
  return { issues, blocks: issues.filter((x) => x.level === 'block'), warns: issues.filter((x) => x.level === 'warn'), dataRows: data.length, resultRows: allItems(sheet).length, colWarn };
}

/** 문제 하나를 원본 값으로 고친다. sheet를 직접 바꾼다(호출하는 쪽이 사본을 넘긴다). */
export function fixIssue(sheet: PriceSheet, an: Analysis, iss: Issue): void {
  const c = an.col, r = an.rows.find((x) => x.n === iss.row);
  const found = iss.itemId ? allItems(sheet).find(({ it }) => it.id === iss.itemId) : undefined;
  if (iss.kind === 'price' && found) found.it.price = iss.expected as number;
  else if (iss.kind === 'name' && found && r) found.it.name = r.cells[c.name];
  else if (iss.kind === 'desc' && found && r) found.it.descLines = r.cells[c.desc] ? [r.cells[c.desc]] : [];
  else if (iss.kind === 'cat' && found && r) found.cat.title = r.cells[c.category];
  else if ((iss.kind === 'dup' || iss.kind === 'norow') && found) {
    found.cat.items = found.cat.items.filter((x) => x !== found.it);
    if (!found.cat.items.length) sheet.categories = sheet.categories.filter((x) => x !== found.cat);
  } else if (iss.kind === 'missing' && r) {
    const it = itemFromRow(an, r);
    const title = (c.category >= 0 ? r.cells[c.category] : '') || null;
    let cat = sheet.categories.find((x) => x.title === title);
    if (!cat) {
      cat = { id: newId('c'), title, items: [], pageBreakBefore: false };
      const after = sheet.categories.findIndex((x) => x.items[0] && (x.items[0].sourceRow ?? 0) > r.n);
      sheet.categories.splice(after < 0 ? sheet.categories.length : after, 0, cat);
    }
    cat.items.push(it);
    cat.items.sort((a, b) => (a.sourceRow ?? 1e9) - (b.sourceRow ?? 1e9));
  }
}
