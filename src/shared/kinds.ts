// 템플릿 종류와 디자인 틀의 목록. 새 종류·새 틀은 여기(코드)에 더한다(plan2 3번: 없는 유형은 코드로 적용). 사용자는 각 종류 안에서 템플릿(색·배경·글자 크기 묶음)만 늘린다.
import type { Frame, TemplateKind } from './types.ts';

export interface KindInfo { key: TemplateKind; label: string; note: string; ready: boolean }
export const TEMPLATE_KINDS: KindInfo[] = [
  { key: 'menu', label: '메뉴판', note: '시술명 · 가격 · 시술 내용을 카드로 그리는 가격표', ready: true },
  { key: 'hours', label: '운영시간', note: '추후 구현 — 코드로 틀을 더한 뒤 템플릿을 만들 수 있습니다', ready: false },
];
export const KIND_KEYS = TEMPLATE_KINDS.map((k) => k.key) as [TemplateKind, ...TemplateKind[]];
export const kindInfo = (k: TemplateKind): KindInfo => TEMPLATE_KINDS.find((x) => x.key === k) ?? TEMPLATE_KINDS[0];

/** desc: 템플릿 설명 한 줄의 기본 문장. 기본 템플릿의 설명이고, 설명이 빈 템플릿에도 대신 보인다(마이그레이션 003과 같은 문장) */
export interface FrameInfo { key: Frame; title: string; note: string; desc: string }
export const FRAME_INFO: Record<Frame, FrameInfo> = {
  a: { key: 'a', title: '카테고리 띠', note: '카테고리마다 띠를 두르고 항목을 모읍니다 · IG · LINE', desc: '카테고리 띠가 있는 템플릿' },
  b: { key: 'b', title: '항목마다 카드', note: '항목 하나가 카드 하나입니다 · IG · LINE', desc: '항목마다 카드가 있는 템플릿' },
  c: { key: 'c', title: '2단 리스트', note: '섹션을 두 열로 놓습니다 · IG', desc: '2단 리스트 템플릿' },
};
/** 화면에 보일 템플릿 설명: 적어 둔 설명, 없으면 틀의 기본 문장 */
export const templateDesc = (t: { description?: string; frame: Frame }) => t.description?.trim() || FRAME_INFO[t.frame].desc;
/** 템플릿 설명 길이 한도(한 줄) */
export const DESC_MAX = 80;
