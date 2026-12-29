// 공통 데이터 형식 (SPEC 3절, 14절)
export type BadgeKind = 'event' | 'limited' | 'trial' | 'none';
export type Frame = 'a' | 'b' | 'c';
export type SizeKey = 'ig' | 'line';

export interface PriceItem {
  id: string;
  name: string;
  descLines: string[];
  badge: BadgeKind;
  price: number | null;
  sourceRow: number | null;
  nameKo?: string;
}
export interface PriceCategory {
  id: string;
  title: string | null;
  items: PriceItem[];
  pageBreakBefore?: boolean;
  span?: 'column' | 'full' | 'full-single'; // 틀 C 전용: 두 열 전체 폭
}
export interface PriceSheet {
  clinic: string;
  branch: string | null;
  priceColumn: { index: number; header: string } | null;
  footnotes: string[];
  categories: PriceCategory[];
}

export type TextField = 'name' | 'badge' | 'price' | 'desc' | 'category' | 'footnote';
/** 가격표 글꼴. 목록·글꼴 이름은 shared/tokens.ts의 FONTS */
export type FontKey = 'line-seed' | 'noto' | 'montserrat' | 'mincho';
export interface TextSizes {
  sizes: Record<SizeKey, Record<TextField, number>>; // px 정수, 12–60 (페이지 scale 적용 전)
  autoShrink: boolean;
  /** 글자 종류별 글꼴(IG·LINE 공통). 없는 칸은 틀의 기본 글꼴(DEFAULT_FONTS) — 예전에 저장한 작업·템플릿에는 이 칸이 없다 */
  fonts?: Partial<Record<TextField, FontKey>>;
}

export interface BadgeStyle { label: string; bg: string; fg: string }
export interface Theme {
  band: string; // 단색 또는 linear-gradient(...)
  bandText: string;
  nameColor: string;
  descColor: string;
  price: string;
  showBadge: boolean;
  badges: Record<Exclude<BadgeKind, 'none'>, BadgeStyle>;
  bg: { src: string | null; fill: string; ig: { y: number }; line: { y: number; src?: string | null } };
  // 타이틀·도장 이미지: 카드 위에 겹친다. w가 null이면 캔버스 전체 폭
  title: { src: string | null } & Record<SizeKey, { show: boolean; x: number; y: number; w: number | null }>;
  cardSpacing?: Partial<Record<SizeKey, { gap: number; gapMax: number }>>;
  contentBottom?: Record<SizeKey, number>;
  contentTop: Record<SizeKey, number>;
  notes: 'first' | 'all' | 'none';
}

// 직접 배치·꽉 채우기·당기기·페이지별 주석. 화면 시안처럼 틀·크기마다 따로 가진다: 'a:ig', 'b:line' …
export type LayoutKey = `${Frame}:${SizeKey}`;
export interface Cover {
  ig?: string | null; line?: string | null;
  logoColor?: string; strokeColor?: string; strokeWidth?: number;
  textColor?: string; fontSize?: number;
}
export interface Layout {
  cover?: Cover;
  place?: Partial<Record<LayoutKey, string[][]>>;
  fill?: Partial<Record<LayoutKey, string[]>>;
  pulls?: Partial<Record<LayoutKey, string[]>>;
  /** 주석을 넣을 페이지 번호(0부터). 그 틀·크기에 없으면 테마의 주석 위치(theme.notes)를 따른다 */
  notes?: Partial<Record<LayoutKey, number[]>>;
}

export interface Clinic { id: number; name: string; nameJa: string | null; projectCount?: number; templateCount?: number; lastProjectAt?: string | null }
export interface Branch { id: number; clinicId: number; nameJa: string; nameKo: string | null; projectCount?: number }
/** 템플릿 종류. 목록과 설명은 shared/kinds.ts에 있다. 새 종류는 코드로 더한다 */
export type TemplateKind = 'menu' | 'hours';
export interface Template {
  id: number; clinicId: number; name: string; kind: TemplateKind; frame: Frame;
  /** 이름 아래 설명 한 줄(예: 「카테고리 띠가 있는 템플릿」). 비어 있으면 화면은 틀의 기본 설명(FRAME_INFO.desc)을 보여 준다 */
  description: string;
  theme: Theme; textSizes: TextSizes; builtin: boolean; updatedAt: string;
}
export interface Project {
  id: number; clinicId: number; branchId: number | null; templateId: number | null;
  name: string; frame: Frame;
  sheetInput: string | null; sheet: PriceSheet | null;
  theme: Theme; textSizes: TextSizes; layout: Layout;
  createdAt: string; updatedAt: string;
}
export type ProjectSummary = Pick<Project, 'id' | 'clinicId' | 'branchId' | 'templateId' | 'name' | 'frame' | 'updatedAt'> & { branch: string | null; templateName: string | null; itemCount: number; hasSheet: boolean };
