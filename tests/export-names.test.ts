import { expect, it } from 'vitest';
import { exportPathPart } from '../src/shared/export-names.ts';

it('작업명 공백은 유지하고 저장 폴더 밖으로 나가는 경로는 막는다', () => {
  expect(exportPathPart('12월 2주차', '작업')).toBe('12월 2주차');
  expect(exportPathPart('. ..', '작업')).toBe('작업');
  expect(exportPathPart('../명동/겨울', '작업')).toBe('_명동_겨울');
  expect(Buffer.byteLength(exportPathPart('명'.repeat(200), '작업'))).toBeLessThanOrEqual(230);
});
