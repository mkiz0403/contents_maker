import { describe, expect, it } from 'vitest';
import { fileBase, sizesFor } from '../src/shared/tokens.ts';
import { NO_MISTAKES, applyMistakes, planMove } from '../src/web/proto/logic.ts';
import type { PriceSheet } from '../src/shared/types.ts';

describe('카드 옮기기 계획(planMove)', () => {
  const place = [['a', 'b'], ['c'], ['d', 'e']];
  it('다른 페이지 끝으로 옮긴다', () => {
    expect(planMove(place, [], 'c', 0, null, false).place).toEqual([['a', 'b', 'c'], ['d', 'e']]);
  });
  it('가리킨 카드의 앞이나 뒤에 넣는다', () => {
    expect(planMove(place, [], 'e', 0, 'b', false).place).toEqual([['a', 'e', 'b'], ['c'], ['d']]);
    expect(planMove(place, [], 'e', 0, 'a', true).place).toEqual([['a', 'e', 'b'], ['c'], ['d']]);
  });
  it('페이지 수와 같은 번호면 새 페이지를 만든다', () => {
    expect(planMove(place, [], 'a', 3, null, false).place).toEqual([['b'], ['c'], ['d', 'e'], ['a']]);
  });
  it('빈 페이지는 없애고, 꽉 채우기 번호는 옮긴 뒤의 페이지 번호로 돌려준다', () => {
    const r = planMove(place, [1, 2], 'c', 2, null, false);
    expect(r.place).toEqual([['a', 'b'], ['d', 'e', 'c']]);
    expect(r.fill).toEqual([1]);
  });
  it('제자리에 놓으면 그대로다', () => {
    expect(planMove(place, [], 'c', 1, null, false).place).toEqual(place);
  });
});

describe('파일 이름 · 크기', () => {
  it('작업 이름을 파일 이름 앞부분으로 바꾼다', () => {
    expect(fileBase('velyB 江南駅店')).toBe('velyB-江南駅店');
    expect(fileBase('  a/b:c  ')).toBe('a_b_c');
    expect(fileBase('')).toBe('price');
    expect(fileBase('x'.repeat(80))).toHaveLength(60);
  });
  it('틀 C는 IG만 만든다', () => {
    expect(sizesFor('a')).toEqual(['ig', 'line']);
    expect(sizesFor('b')).toEqual(['ig', 'line']);
    expect(sizesFor('c')).toEqual(['ig']);
  });
});

describe('시험용 실수', () => {
  const item = (id: string, name: string, price: number, desc: string[] = []) => ({ id, name, descLines: desc, badge: 'none' as const, price, sourceRow: 2 });
  const sheet = (): PriceSheet => ({ clinic: 'x', branch: null, priceColumn: { index: 1, header: '販売価格' }, footnotes: [], categories: [{ id: 'c', title: null, items: Array.from({ length: 12 }, (_, i) => item(`i${i}`, i === 0 ? 'ツヤ肌' : `n${i}`, 1000 * (i + 1), i === 1 ? ['10,000J'] : [])) }] });
  it('모두 꺼져 있으면 아무것도 바꾸지 않는다', () => {
    const s = sheet();
    applyMistakes(s, NO_MISTAKES());
    expect(s).toEqual(sheet());
  });
  it('켜면 가격 10배 · 행 빠짐 · 글자 바뀜을 넣는다', () => {
    const s = sheet();
    applyMistakes(s, { price: true, drop: true, text: true });
    const items = s.categories[0].items;
    expect(items).toHaveLength(11);
    expect(items.find((x) => x.id === 'i1')?.price).toBe(20000);
    expect(items[0].name).toBe('つや肌');
  });
});
