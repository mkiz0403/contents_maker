import { describe, expect, it } from 'vitest';
import { distribute, fullHeight, growRows, notesByMode, notesOnPage, paginate, paginateBy, placeBlocks, placeColumns, splitFull, type Block } from '../src/shared/paginate.ts';
import { clampTextSize, defaultTextSizes } from '../src/shared/tokens.ts';
import { textSizesSchema } from '../src/shared/schema.ts';

const blk = (id: string, rows: number[], extra: Partial<Block> = {}): Block => ({ id, title: id, header: 10, items: rows.map((h, i) => ({ id: `${id}${i}`, h })), h: 10 + rows.reduce((a, b) => a + b, 0), ...extra });
const ids = (pages: Block[][]) => pages.map((p) => p.map((b) => b.id));

describe('페이지 나누기 (A·B)', () => {
  it('들어가는 만큼 채우고 넘치면 다음 장으로 넘긴다. 첫 장은 주석만큼 낮다', () => {
    const bs = [blk('a', [40]), blk('b', [40]), blk('c', [40]), blk('d', [40])];
    expect(ids(paginate(bs, 110, 170, 10))).toEqual([['a', 'b'], ['c', 'd']]);
    expect(ids(paginate(bs, 170, 170, 10))).toEqual([['a', 'b', 'c'], ['d']]);
  });
  it('페이지마다 높이가 다르면(주석을 넣은 장만 낮다) 그 장 높이로 나눈다', () => {
    const bs = [blk('a', [40]), blk('b', [40]), blk('c', [40]), blk('d', [40]), blk('e', [40])];
    // 둘째 장에만 주석: 0장 170 · 1장 110 · 2장 170
    const cap = (pi: number) => (pi === 1 ? 110 : 170);
    expect(ids(paginateBy(bs, cap, 10))).toEqual([['a', 'b', 'c'], ['d', 'e']]);
    expect(ids(paginateBy([...bs, blk('f', [40])], cap, 10))).toEqual([['a', 'b', 'c'], ['d', 'e'], ['f']]);
    // 예전 함수(첫 장·나머지 장)도 같은 결과
    expect(ids(paginate(bs, 110, 170, 10))).toEqual(ids(paginateBy(bs, (pi) => (pi === 0 ? 110 : 170), 10)));
  });
  it('다음 장으로 넘길지는 다음 장 높이로 판단한다', () => {
    // 1장(주석)은 80밖에 없어 b(90)가 통째로 못 들어가므로 항목 사이에서 나눈다
    const bs = [blk('a', [100]), blk('b', [40, 40])];
    const pages = paginateBy(bs, (pi) => (pi === 1 ? 80 : 200), 10, 1);
    expect(ids(pages)).toEqual([['a', 'b'], ['b']]);
  });
  it('주석 위치: 테마 기본값과 페이지마다 고른 목록', () => {
    expect([0, 1, 2].map((i) => notesByMode('first', i))).toEqual([true, false, false]);
    expect([0, 1, 2].map((i) => notesByMode('all', i))).toEqual([true, true, true]);
    expect([0, 1, 2].map((i) => notesByMode('none', i))).toEqual([false, false, false]);
    // 목록이 있으면 테마보다 목록을 따른다(빈 목록 = 어느 장에도 넣지 않음)
    expect([0, 1, 2].map((i) => notesOnPage('first', [2], i))).toEqual([false, false, true]);
    expect([0, 1, 2].map((i) => notesOnPage('all', [], i))).toEqual([false, false, false]);
    expect([0, 1, 2].map((i) => notesOnPage('none', undefined, i))).toEqual([false, false, false]);
  });
  it('「새 페이지에서 시작」을 지킨다', () => {
    const bs = [blk('a', [40]), blk('b', [40], { breakBefore: true }), blk('c', [40])];
    expect(ids(paginate(bs, 500, 500, 10))).toEqual([['a'], ['b', 'c']]);
  });
  it('한 장보다 긴 카테고리는 항목 사이에서 나누고 다음 장에 헤더를 반복한다', () => {
    const pages = paginate([blk('a', [50, 50, 50, 50])], 130, 130, 10);
    expect(pages.map((p) => p[0].items.length)).toEqual([2, 2]);
    expect(pages[1][0].cont).toBe(true);
    expect(pages[1][0].h).toBe(110);
  });
  it('당긴 카테고리는 장 전체를 90%까지 줄여 들어갈 때만 앞 장에 남는다', () => {
    const bs = [blk('a', [80]), blk('b', [10], { pull: true })];
    expect(ids(paginate(bs, 115, 115, 10))).toEqual([['a', 'b']]); // 90+10+20=120 ≤ 115/0.9
    expect(ids(paginate(bs, 100, 100, 10))).toEqual([['a'], ['b']]); // 120 > 100/0.9
  });
  it('직접 배치: 없는 id는 버리고 새 블록은 시트 순서상 앞 블록 뒤에 넣는다', () => {
    const bs = [blk('a', [10]), blk('b', [10]), blk('c', [10]), blk('d', [10])];
    expect(ids(placeBlocks(bs, [['a', 'zz'], ['c', 'b']])!)).toEqual([['a'], ['c', 'd', 'b']]);
    expect(placeBlocks(bs, [['x'], ['y']])).toBeNull(); // 하나도 안 맞으면 자동 나눔으로
    expect(ids(placeBlocks(bs, [['d'], []])!)).toEqual([['a', 'b', 'c', 'd']]);
  });
  it('세로 분배: 항목 높이 → 간격 순으로 늘리고, 꽉 채우기면 남는 자리까지 높이로 채운다', () => {
    const page = [blk('a', [100]), blk('b', [100])];
    const t = { gap: 10, gapMax: 20, itemMin: 100, itemMax: 110 };
    expect(distribute(page, 230, t, false)).toEqual({ grow: 0, gap: 10 });
    expect(distribute(page, 260, t, false)).toEqual({ grow: 10, gap: 20 });
    expect(distribute(page, 300, t, false)).toEqual({ grow: 10, gap: 20 }); // 상한을 넘으면 비워 둔다
    expect(distribute(page, 300, t, true)).toEqual({ grow: 30, gap: 20 }); // 2 × (110 + 30) + 20 = 300
  });
});

describe('2열 배치 (틀 C)', () => {
  it('왼쪽 열 → 오른쪽 열 → 다음 장 순서로 채운다', () => {
    const bs = [blk('a', [60]), blk('b', [60]), blk('c', [60]), blk('d', [60]), blk('e', [60])];
    const pages = placeColumns(bs, 150, 10);
    expect(pages.map((p) => [p.left.map((b) => b.id), p.right.map((b) => b.id)])).toEqual([[['a', 'b'], ['c', 'd']], [['e'], []]]);
  });
  it('열보다 긴 섹션은 줄 사이에서 나누고 다음 열에 헤더를 반복한다', () => {
    const pages = placeColumns([blk('a', [50, 50, 50, 50])], 130, 10);
    expect(pages).toHaveLength(1);
    expect(pages[0].left[0].items).toHaveLength(2);
    expect(pages[0].right[0]).toMatchObject({ cont: true });
    expect(pages[0].right[0].items).toHaveLength(2);
  });
  it('「다음 열에서 시작」을 지킨다', () => {
    const pages = placeColumns([blk('a', [20]), blk('b', [20], { breakBefore: true })], 500, 10);
    expect(pages[0].left.map((b) => b.id)).toEqual(['a']);
    expect(pages[0].right.map((b) => b.id)).toEqual(['b']);
  });
  it('전체 폭 섹션은 좌우 높이 차가 가장 작게 나누고, 두 열 아래 자리가 없으면 다음 장으로 간다', () => {
    const full = blk('f', [30, 30, 30, 30, 40, 80], { full: true });
    expect(splitFull(full.items)).toBe(4); // 120 | 120
    expect(fullHeight(full)).toBe(130);
    const fits = placeColumns([blk('a', [50]), full], 220, 10);
    expect(fits).toHaveLength(1);
    expect(fits[0].full.map((b) => b.id)).toEqual(['f']);
    const over = placeColumns([blk('a', [150]), full], 220, 10);
    expect(over).toHaveLength(2);
    expect(over[1].full.map((b) => b.id)).toEqual(['f']);
  });
  it('전체 폭 섹션 뒤의 섹션은 그 높이만큼 줄어든 열에 들어간다', () => {
    const full = blk('f', [30, 30], { full: true }); // 10 + 30 + gap 10 = 50
    const pages = placeColumns([full, blk('a', [80]), blk('b', [80])], 150, 10);
    expect(pages[0].left.map((b) => b.id)).toEqual(['a']);
    expect(pages[0].right.map((b) => b.id)).toEqual(['b']);
  });
  it('남는 자리는 줄마다 최대 15%까지만 늘린다', () => {
    expect(growRows([blk('a', [100, 100])], 1000, 10)).toBe(15);
    expect(growRows([blk('a', [100, 100])], 230, 10)).toBe(10);
    expect(growRows([], 500, 10)).toBe(0);
  });
});

describe('글자 크기', () => {
  it('12–60 정수로 맞추고, 숫자가 아니면 적용하지 않는다', () => {
    expect(clampTextSize('22')).toBe(22);
    expect(clampTextSize('99')).toBe(60);
    expect(clampTextSize('3')).toBe(12);
    expect(clampTextSize('22.6')).toBe(23);
    expect(clampTextSize('')).toBeNull();
    expect(clampTextSize('abc')).toBeNull();
  });
  it('기본값: 블리비 28/21/36/24, 더셀 18/14/22/18. IG와 LINE이 따로 있고 저장 형식에 맞는다', () => {
    const a = defaultTextSizes('a'), c = defaultTextSizes('c');
    expect([a.sizes.ig.name, a.sizes.ig.badge, a.sizes.ig.price, a.sizes.ig.desc]).toEqual([28, 21, 36, 24]);
    expect([c.sizes.ig.name, c.sizes.ig.badge, c.sizes.ig.price, c.sizes.ig.desc]).toEqual([18, 14, 22, 18]);
    expect(a.sizes.ig).not.toBe(a.sizes.line);
    expect(a.autoShrink).toBe(true);
    for (const f of ['a', 'b', 'c'] as const) expect(textSizesSchema.safeParse(defaultTextSizes(f)).success).toBe(true);
  });
});
