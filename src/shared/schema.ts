// 저장 형식 검증 (zod). DB의 JSON 열과 API 입력을 읽고 쓸 때 쓴다.
import { z } from 'zod';
import { KIND_KEYS } from './kinds.ts';
import { FONT_KEYS, TEXT_MAX, TEXT_MIN } from './tokens.ts';

const px = z.number().int().min(TEXT_MIN).max(TEXT_MAX);
const sizeRec = z.object({ name: px, badge: px, price: px, desc: px, category: px, footnote: px });
export const fontKeySchema = z.enum(FONT_KEYS);
const font = fontKeySchema.optional();
// fonts는 2026-12-10에 더했다. 없으면(예전 작업·템플릿) 틀의 처음 글꼴을 쓴다
const fontRec = z.strictObject({ name: font, badge: font, price: font, desc: font, category: font, footnote: font });
export const textSizesSchema = z.object({ sizes: z.object({ ig: sizeRec, line: sizeRec }), autoShrink: z.boolean(), fonts: fontRec.optional() });

// 색·그라데이션 값과 이미지 주소는 style에 그대로 들어가므로 선언을 끝내거나 새로 여는 글자를 받지 않는다
export const CSS_VALUE = /^[^;{}<>\\"']{0,300}$/;
/** 화면과 서버가 같은 규칙을 쓴다: 따옴표·세미콜론·중괄호가 없고, url()이 없고, 300자 이하 */
export const cssValueOk = (v: string) => CSS_VALUE.test(v) && !/url\s*\(/i.test(v);
const cssStrict = z.string().refine(cssValueOk, 'CSS 값에 쓸 수 없는 글자가 있습니다');
const srcStrict = z.string().regex(/^\/(uploads|defaults)\/[A-Za-z0-9._-]+$/, '앱에 올린 이미지 주소만 쓸 수 있습니다').nullable();
const spacing = (height: number) => {
  const pixels = z.number().int().min(0).max(height);
  return z.object({ gap: pixels, gapMax: pixels }).refine((v) => v.gapMax >= v.gap, '최대 간격은 기본 간격 이상이어야 합니다');
};
const makeTheme = (css: z.ZodType<string>, src: z.ZodType<string | null>) => {
const badge = z.object({ label: z.string(), bg: css, fg: css });
const titlePos = z.object({ show: z.boolean(), x: z.number(), y: z.number(), w: z.number().nullable() });
return z.object({
  band: css, bandText: css, nameColor: css, descColor: css, price: css,
  showBadge: z.boolean(),
  badges: z.object({ event: badge, limited: badge, trial: badge }),
  bg: z.object({ src, fill: css, ig: z.object({ y: z.number() }), line: z.object({ y: z.number(), src: src.optional() }) }),
  title: z.object({ src, ig: titlePos, line: titlePos }),
  cardSpacing: z.object({ ig: spacing(1350).optional(), line: spacing(937).optional() }).optional(),
  contentBottom: z.object({ ig: z.number().min(0).max(405), line: z.number().min(0).max(281) }).optional(),
  contentTop: z.object({ ig: z.number(), line: z.number() }),
  notes: z.enum(['first', 'all', 'none']),
});
};
/** 쓸 때 쓰는 엄격한 형식 */
export const themeSchema = makeTheme(cssStrict, srcStrict);
/** 읽을 때만 쓰는 느슨한 형식: 예전 규칙으로 저장된 행도 열 수는 있게 한다(다시 저장할 때는 엄격한 형식으로 검사) */
export const themeReadSchema = makeTheme(z.string(), z.string().nullable());

const item = z.object({
  id: z.string(), name: z.string(), descLines: z.array(z.string()),
  badge: z.enum(['event', 'limited', 'trial', 'none']),
  price: z.number().int().nullable(), sourceRow: z.number().int().nullable(), nameKo: z.string().optional(),
});
const category = z.object({
  id: z.string(), title: z.string().nullable(), items: z.array(item),
  pageBreakBefore: z.boolean().optional(), span: z.enum(['column', 'full', 'full-single']).optional(),
});
export const sheetSchema = z.object({
  clinic: z.string(), branch: z.string().nullable(),
  priceColumn: z.object({ index: z.number().int(), header: z.string() }).nullable(),
  footnotes: z.array(z.string()), categories: z.array(category),
});
// 배치는 틀·크기마다 따로다('a:ig' …). 모르는 키는 조용히 버리지 않고 거절한다
const LAYOUT_KEYS = ['a:ig', 'a:line', 'b:ig', 'b:line', 'c:ig', 'c:line'] as const;
const perKey = <T extends z.ZodTypeAny>(t: T, extra: readonly string[] = []) =>
  z.strictObject(Object.fromEntries([...LAYOUT_KEYS, ...extra].map((k) => [k, t.optional()])) as Record<string, z.ZodOptional<T>>);
const makeLayout = (extra: readonly string[] = []) => z.strictObject({
  cover: z.strictObject({
    ig: srcStrict.optional(), line: srcStrict.optional(),
    logoColor: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    strokeColor: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    textColor: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    strokeWidth: z.number().int().min(0).max(12).optional(),
    fontSize: z.number().int().min(16).max(96).optional(),
  }).optional(),
  place: perKey(z.array(z.array(z.string())), extra).optional(),
  fill: perKey(z.array(z.string()), extra).optional(),
  pulls: perKey(z.array(z.string()), extra).optional(),
  notes: perKey(z.array(z.number().int().min(0).max(999)), extra).optional(),
});
export const layoutSchema = makeLayout();
/** 읽을 때만: 예전 형식(크기만 있는 키 'ig'·'line')도 받는다. 저장소가 그 작업의 틀을 붙여 새 키로 바꾼다 */
export const layoutReadSchema = makeLayout(['ig', 'line']);
export const frameSchema = z.enum(['a', 'b', 'c']);
export const kindSchema = z.enum(KIND_KEYS);
