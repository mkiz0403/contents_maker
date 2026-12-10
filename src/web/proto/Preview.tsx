// 작업·템플릿의 첫 페이지 미리보기. 편집 화면과 같은 엔진(layoutSheet → pageHtml)으로 IG 1페이지를 그려 줄여 보인다.
// 측정은 DOM을 쓰므로 한 번에 하나씩 하고, 결과는 (번호 + 수정 시각)으로 기억해 두 번 그리지 않는다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { analyzeSheet, normalizeByColumns, parseSheet } from '../../shared/sheet.ts';
import { SIZES } from '../../shared/tokens.ts';
import type { Frame, PriceSheet, ProjectSummary, Template, TextSizes, Theme } from '../../shared/types.ts';
import { api } from '../api.ts';
import { ensureFonts, layoutSheet } from '../engine/layout.ts';
import { pageHtml } from '../engine/render.ts';

export type Preview = { kind: 'ok'; html: string; pages: number } | { kind: 'empty' } | { kind: 'error'; msg: string };
const cache = new Map<string, Preview>();
const pending = new Map<string, Promise<Preview>>();
let chain: Promise<unknown> = Promise.resolve();
const queue = <T,>(fn: () => Promise<T>): Promise<T> => { const p = chain.then(fn, fn); chain = p.catch(() => undefined); return p; };
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 그림 안의 이미지(배경·타이틀·도장)를 먼저 받아 두어, 타일이 「그림」으로 바뀔 때 머리 그림이 나중에 튀어나오지 않게 한다. 못 받는 이미지는 그냥 넘어간다 */
const imgCache = new Map<string, Promise<void>>();
function preloadImages(html: string): Promise<void> {
  const urls = new Set<string>();
  for (const m of html.matchAll(/(?:src="([^"]+)"|url\((?:&quot;|["'])?([^"')&]+)(?:&quot;|["'])?\))/g)) { const u = m[1] ?? m[2]; if (u && !u.startsWith('data:')) urls.add(u.replace(/&amp;/g, '&')); }
  return Promise.all([...urls].map((u) => {
    let p = imgCache.get(u);
    if (!p) {
      p = new Promise<void>((res) => {
        const im = new Image();
        const t = window.setTimeout(() => { imgCache.delete(u); res(); }, 4000); // 응답이 멈춘 이미지 하나가 뒤 미리보기를 다 막지 않게
        im.onload = () => { window.clearTimeout(t); res(); };
        im.onerror = () => { window.clearTimeout(t); res(); };
        im.src = u;
      });
      imgCache.set(u, p);
    }
    return p;
  })).then(() => undefined);
}
async function renderFirst(sheet: PriceSheet, theme: Theme, ts: TextSizes, frame: Frame): Promise<Preview> {
  await ensureFonts(sheet, theme, ts, frame);
  const pages = layoutSheet(sheet, theme, ts, frame, 'ig', {});
  const p = pages[0];
  if (!p) return { kind: 'empty' };
  const html = pageHtml(theme, ts, frame, 'ig', p, {});
  await preloadImages(html);
  return { kind: 'ok', html, pages: pages.length };
}
function load(key: string, fn: () => Promise<Preview>): Promise<Preview> {
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(key);
  if (!p) {
    p = queue(fn).then(
      (s) => { cache.set(key, s); pending.delete(key); return s; },
      (e) => { pending.delete(key); return { kind: 'error', msg: errMsg(e) } as Preview; }, // 실패는 기억하지 않는다(다음에 다시 그린다)
    );
    pending.set(key, p);
  }
  return p;
}
// 템플릿 미리보기는 견본 시트로 그린다(틀 C는 더셀 견본)
const samples = new Map<string, Promise<PriceSheet>>();
export function sampleSheet(frame: Frame): Promise<PriceSheet> {
  const url = frame === 'c' ? '/sample/thecell.tsv' : '/sample/velyb.tsv';
  let p = samples.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error('견본 시트를 읽지 못했습니다');
      const an = analyzeSheet(parseSheet(await r.text()));
      if (!an.ok) throw new Error(an.error);
      return normalizeByColumns(an, an.branches[0] ?? null, '견본');
    });
    p.catch(() => samples.delete(url));
    samples.set(url, p);
  }
  return p;
}
const projectKey = (p: ProjectSummary) => `p${p.id}:${p.updatedAt}`;
const templateKey = (t: Template) => `t${t.id}:${t.updatedAt}`;
export const projectPreview = (s: ProjectSummary) => load(projectKey(s), async () => {
  if (!s.hasSheet) return { kind: 'empty' };
  const p = await api.project(s.id);
  if (!p.sheet) return { kind: 'empty' };
  return renderFirst(p.sheet, p.theme, p.textSizes, p.frame);
});
export const templatePreview = (t: Template) => load(templateKey(t), async () => renderFirst(await sampleSheet(t.frame), t.theme, t.textSizes, t.frame));

function usePreview(key: string, loader: () => Promise<Preview>): Preview | null {
  const [st, setSt] = useState<Preview | null>(() => cache.get(key) ?? null);
  useEffect(() => {
    let alive = true;
    const hit = cache.get(key);
    if (hit) { setSt(hit); return; }
    setSt(null);
    void loader().then((s) => { if (alive) setSt(s); });
    return () => { alive = false; };
  }, [key]); // key가 곧 loader의 정체다
  return st;
}
/** 칸의 폭을 재서 1080px짜리 페이지를 그 폭에 맞게 줄인다 */
function useWidth(): [React.RefObject<HTMLSpanElement | null>, number] {
  const ref = useRef<HTMLSpanElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** 회색 작업대 타일 위에 놓인 종이 한 장. 상태: 그리는 중 / 시트 없음 / 그리지 못함 / 그림 */
function Tile({ st, label }: { st: Preview | null; label: string }) {
  const [ref, w] = useWidth();
  const inset = 10; // 타일 안쪽 여백
  const sz = SIZES.ig, sc = Math.max(0, w - inset * 2) / sz.w;
  return (
    <span className="pv" ref={ref} data-state={st ? st.kind : 'loading'} role="img" aria-label={label}>
      {st?.kind === 'ok' && w > 0 && (
        <span className="pv-sheet" style={{ width: Math.round(sz.w * sc), height: Math.round(sz.h * sc) }}>
          <span className="pg-sc" style={{ transform: `scale(${sc})` }} dangerouslySetInnerHTML={{ __html: st.html }} />
        </span>
      )}
      {st?.kind === 'empty' && <span className="pv-note">시트를 아직 넣지 않았습니다</span>}
      {st?.kind === 'error' && <span className="pv-note">미리보기를 그리지 못했습니다</span>}
    </span>
  );
}
export function ProjectPreview({ p }: { p: ProjectSummary }) {
  const st = usePreview(projectKey(p), () => projectPreview(p));
  return <Tile st={st} label={`「${p.name}」 1페이지 미리보기`} />;
}
export function TemplatePreview({ t }: { t: Template }) {
  const st = usePreview(templateKey(t), () => templatePreview(t));
  return <Tile st={st} label={`템플릿 「${t.name}」 미리보기(견본 시트)`} />;
}
