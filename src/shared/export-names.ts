import type { Branch } from './types.ts';

/** 공백은 살리고 경로 구분자와 숨김 이름을 피한다. 번호·확장자를 붙일 여유도 남긴다. */
export function exportPathPart(value: string, fallback: string) {
  const safe = value.trim().replace(/[\\/:*?"<>|]/g, '_');
  const encoder = new TextEncoder();
  let result = '', bytes = 0;
  for (const character of safe) {
    const part = character.codePointAt(0)! < 32 ? '_' : character;
    bytes += encoder.encode(part).length;
    if (bytes > 230) break;
    result += part;
  }
  return result.trim().replace(/^[.\s]+/, '') || fallback;
}

export function exportBranchName(branch: Branch | null) {
  return exportPathPart(branch?.nameKo || branch?.nameJa || '', '지점 없음');
}

export function exportPageName(branch: Branch | null, selectedPageNumber: number) {
  return `${exportBranchName(branch)}-${String(selectedPageNumber + 1).padStart(2, '0')}.png`;
}
