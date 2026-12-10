import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { allItems, analyzeSheet, fixIssue, normalizeByColumns, parsePrice, parseSheet, verify, type Analysis } from '../src/shared/sheet.ts';

const tsv = readFileSync('docs/etc/sheet-samples/velyb-gangnam-2026-12.tsv', 'utf8');
const load = () => {
  const an = analyzeSheet(parseSheet(tsv)) as Analysis;
  return { an, sheet: normalizeByColumns(an, '江南駅店', 'velyB 江南駅店') };
};

describe('시트 읽기 (블리비 강남역점 12월 사본)', () => {
  it('머리글·가격 열·지점을 찾는다', () => {
    const { an } = load();
    expect(an.ok).toBe(true);
    expect(an.headerRow).toBe(1);
    expect(an.header[an.col.price]).toContain('販売価格');
    expect(an.header[an.col.badge]).toContain('価格区分'); // 가격 구분 열을 가격 열로 잡지 않는다
    expect(an.branches).toEqual(['江南駅店']);
    expect(an.dataCount).toBe(19);
  });
  it('카테고리 13개·항목 19개·주석 2개로 정리하고, 연속된 같은 카테고리는 한 묶음이 된다', () => {
    const { sheet } = load();
    expect(sheet.categories).toHaveLength(13);
    expect(allItems(sheet)).toHaveLength(19);
    expect(sheet.footnotes).toHaveLength(2);
    expect(sheet.categories.find((c) => c.title === 'リフティング・輪郭')?.items).toHaveLength(2);
    const first = sheet.categories[0].items[0];
    expect(first).toMatchObject({ name: 'トーンアップチートキー', badge: 'event', price: 290000, sourceRow: 2 });
    expect(allItems(sheet).map(({ it }) => it.badge).filter((b) => b === 'none')).toHaveLength(0);
  });
  it('가격 표기를 정수로 바꾼다', () => {
    expect(parsePrice('₩290,000')).toBe(290000);
    expect(parsePrice('1750000')).toBe(1750000);
    expect(parsePrice('₩900')).toBe(900);
    expect(parsePrice('')).toBeNull();
  });
  it('따옴표로 감싼 셀과 셀 안 줄바꿈을 읽는다', () => {
    const rows = parseSheet('施術名\t価格\n"A\nB"\t"1,000"\n"say ""hi"""\t2\n');
    expect(rows[1].cells).toEqual(['A\nB', '1,000']);
    expect(rows[2].cells[0]).toBe('say "hi"');
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3]);
  });
  it('머리글이 없으면 이유를 알려 준다', () => {
    const r = analyzeSheet(parseSheet('a\tb\n1\t2\n'));
    expect(r.ok).toBe(false);
  });
});

describe('가격 대조', () => {
  it('정리 결과가 원본과 같으면 문제 0건', () => {
    const { an, sheet } = load();
    const rv = verify(sheet, an, '江南駅店');
    expect(rv.issues).toEqual([]);
    expect(rv.dataRows).toBe(19);
    expect(rv.resultRows).toBe(19);
    expect(rv.colWarn).toBeNull();
  });
  it('가격이 10배가 되면 막는다 — 시술 내용에 같은 숫자(10,000J)가 있어도 가격 칸 하나로만 본다', () => {
    const { an, sheet } = load();
    const trap = allItems(sheet).find(({ it }) => it.name === 'オンダリフティング')!.it; // 내용 10,000J, 가격 ₩10,000
    trap.price = 100000;
    const rv = verify(sheet, an, '江南駅店');
    expect(rv.blocks).toHaveLength(1);
    expect(rv.blocks[0]).toMatchObject({ kind: 'price', expected: 10000, actual: 100000, row: 7 });
    fixIssue(sheet, an, rv.blocks[0]);
    expect(verify(sheet, an, '江南駅店').blocks).toHaveLength(0);
  });
  it('행이 빠지면 막고, 다시 넣으면 원래 자리로 돌아온다', () => {
    const { an, sheet } = load();
    const cat = sheet.categories.find((c) => c.title === 'リフティング・高周波')!;
    cat.items = cat.items.slice(0, 1);
    const rv = verify(sheet, an, '江南駅店');
    expect(rv.blocks.map((b) => b.kind)).toEqual(['missing']);
    expect(rv.blocks[0].row).toBe(11);
    fixIssue(sheet, an, rv.blocks[0]);
    expect(verify(sheet, an, '江南駅店').issues).toEqual([]);
    expect(allItems(sheet).map(({ it }) => it.sourceRow)).toEqual([...Array(19)].map((_, i) => i + 2));
  });
  it('같은 행이 두 번 쓰이면 막는다', () => {
    const { an, sheet } = load();
    sheet.categories[0].items.push({ ...sheet.categories[0].items[0], id: 'dup' });
    const rv = verify(sheet, an, '江南駅店');
    expect(rv.blocks.map((b) => b.kind)).toEqual(['dup']);
  });
  it('글자가 달라지면 경고만 한다', () => {
    const { an, sheet } = load();
    sheet.categories[2].items[0].name = 'しっとり密着つや肌ケア';
    const rv = verify(sheet, an, '江南駅店');
    expect(rv.blocks).toHaveLength(0);
    expect(rv.warns.map((w) => w.kind)).toEqual(['name']);
  });
  it('화면에서 새로 넣은 항목(시트 행 없음)은 대조하지 않는다', () => {
    const { an, sheet } = load();
    sheet.categories[0].items.push({ id: 'new', name: '新', descLines: [], badge: 'none', price: 1, sourceRow: null });
    const rv = verify(sheet, an, '江南駅店');
    expect(rv.blocks).toHaveLength(0);
    expect(rv.warns.map((w) => w.kind)).toEqual(['manual']); // 막지는 않지만 직접 확인하라고 알린다
  });
});

describe('가격 칸 읽기', () => {
  it('금액 하나만 있는 칸만 숫자로 읽는다', () => {
    expect(parsePrice('₩39,000')).toBe(39000);
    expect(parsePrice('39000円')).toBe(39000);
    expect(parsePrice(' 290,000 ')).toBe(290000);
    expect(parsePrice('３９，０００')).toBe(39000); // 전각
    for (const bad of ['39,000円(税込42,900円)', '₩10,000~20,000', '2回 19,800', '1.5万', '要相談', '', '39,00'])
      expect(parsePrice(bad), bad).toBeNull();
  });
  it('금액 하나로 읽지 못한 행은 조용히 빠지지 않는다: 숫자가 있으면 막고, 없으면 경고한다', () => {
    const an = analyzeSheet(parseSheet('施術名\t販売価格\nA\t₩1,000\nB\t39,000円(税込42,900円)\nC\t要相談\n')) as Analysis;
    const rv = verify(normalizeByColumns(an, null, 'x'), an, null);
    expect(rv.blocks.map((b) => [b.kind, b.row])).toEqual([['unread', 3]]);
    expect(rv.warns.map((b) => [b.kind, b.row])).toEqual([['unread', 4]]);
  });
  it('저장된 가격 열이 원본의 가격 열과 다르면 막는다', () => {
    const an = analyzeSheet(parseSheet('施術名\t定価\t販売価格\nA\t2,000\t1,000\n')) as Analysis;
    const sheet = normalizeByColumns(an, null, 'x');
    sheet.priceColumn = { index: 1, header: '定価' };
    sheet.categories[0].items[0].price = 2000;
    expect(verify(sheet, an, null).blocks.map((b) => b.kind).sort()).toEqual(['column', 'price']);
  });
  it('칸 수가 모자란 행의 시술 내용을 고쳐도 빈 줄이 생기지 않는다', () => {
    const an = analyzeSheet(parseSheet('施術名\t販売価格\t施術内容\nA\t1,000\n')) as Analysis;
    const sheet = normalizeByColumns(an, null, 'x');
    fixIssue(sheet, an, { level: 'warn', kind: 'desc', itemId: sheet.categories[0].items[0].id, row: 2, msg: '' });
    expect(sheet.categories[0].items[0].descLines).toEqual([]);
  });
});

describe('더셀 견본 (예시 가격)', () => {
  it('시술 내용·가격 구분 열이 없어도 정리된다', () => {
    const an = analyzeSheet(parseSheet(readFileSync('public/sample/thecell.tsv', 'utf8'))) as Analysis;
    expect(an.ok).toBe(true);
    expect(an.col.desc).toBe(-1);
    expect(an.col.badge).toBe(-1);
    const sheet = normalizeByColumns(an, null, 'THE CELL');
    expect(sheet.categories.map((c) => `${c.title}=${c.items.length}`)).toEqual(['オンダリフト=13', 'サーマクール=9', 'シュリンクユニバース=4', '1DAY パッケージ=6']);
    expect(allItems(sheet).every(({ it }) => it.badge === 'none' && it.descLines.length === 0)).toBe(true);
    expect(verify(sheet, an, null).issues).toEqual([]);
  });
});
