import { CoverPage, coverDefaults } from '../components/CoverPage.tsx';
import { editCover, uploadCover } from './store.ts';
import { TOKENS } from '../../shared/tokens.ts';
// 3단계 「만들기」: 페이지 목록 · 미리보기 · 내용/테마 칸. 화면 시안의 #step3와 같은 DOM·클래스·id를 쓴다.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { defaultTheme } from '../../shared/defaults.ts';
import { PULL_MIN, pct } from '../../shared/paginate.ts';
import { FRAME_INFO, templateDesc } from '../../shared/kinds.ts';
import { cssValueOk } from '../../shared/schema.ts';
import { FONTS, FONT_KEYS, FONT_WEIGHT, SHRINK_ALLOW, SIZES, TEXT_FIELDS, TEXT_MAX, TEXT_MIN, fontsOf } from '../../shared/tokens.ts';
import type { BadgeKind, FontKey, PriceCategory, PriceItem, SizeKey, TextField, Theme } from '../../shared/types.ts';
import type { Issue } from '../../shared/sheet.ts';
import { backgroundSrc, fmtNum, pageHtml, type LaidPage } from '../engine/render.ts';
import { Ic } from './Icons.tsx';
import { issueKey, pad, rowsLabel, scaleWord } from './logic.ts';
import {
  S, after, curTemplate, differsFromTemplate, forcedStart, editBadge, editCat, editDesc, editName, editNote, editPrice, editTheme, fixInContent, focusRow, goPage, layoutKey, moveBlock, openDlg, pull,
  renderContent, reorderCategory, emit, resetNotes, resetPlace, resetTextSizes, selectItem, setAutoShrink, setCatFlag, setFillAll, setFont, setNotesMode, setSize, setTab, setTextSize,
  toggleBreak, toggleFill, toggleNotes, unpull, uploadImage, warnsFor,
} from './store.ts';

const C_NOTE = '틀 C는 2단으로 자동 배치합니다';

/** 가격표 한 장을 tw 폭으로 줄여 보여 준다(출력 HTML은 그대로 1:1) */
export function Thumb({ size, page, tw }: { size: SizeKey; page: LaidPage; tw: number }) {
  const sz = SIZES[size], sc = tw / sz.w;
  return (
    <span className="pg-th" style={{ width: tw, height: Math.round(sz.h * sc) }}>
      <span className="pg-sc" style={{ transform: `scale(${sc})` }} dangerouslySetInnerHTML={{ __html: pageHtml(S.theme, S.textSizes, S.tpl, size, page, {}) }} />
    </span>
  );
}
export function Badge({ kind, className }: { kind: BadgeKind; className?: string }) {
  if (!S.theme.showBadge || !kind || kind === 'none') return null;
  const b = S.theme.badges[kind];
  return <span className={'pc-badge' + (className ? ' ' + className : '')} style={{ background: b.bg, color: b.fg }}>{b.label}</span>;
}
// 페이지가 줄었거나 키워졌거나 꽉 채움이면 표시
function ScaleTags({ p }: { p: LaidPage }) {
  const w = scaleWord(p);
  return <>{w && <span className="tag">{w}</span>}{p.fillOn && <span className="tag tag-go">꽉 채움</span>}</>;
}

export function Step3() {
  const isC = S.tpl === 'c';
  return (
    <main className="step s3" id="step3" hidden={S.step !== 3}>
      <h1 className="sr-only">만들기</h1>
      <nav className="strip" aria-label="크기, 선택한 템플릿, 페이지">
        <div className="grp"><h2 id="hSize">크기</h2><div className="seg2" role="group" aria-labelledby="hSize">
          {(['ig', 'line'] as SizeKey[]).map((s) => {
            const off = isC && s === 'line';
            return <button key={s} type="button" data-size={s} aria-pressed={S.size === s} disabled={off} title={off ? '틀 C는 아직 IG 크기만 만듭니다' : undefined} onClick={() => setSize(s)}><b>{SIZES[s].label}</b><small className="num">{off || !S.layouts.ig.length ? '–' : `${S.layouts[s].length + Number(!!S.layout.cover?.[s])}장`}</small></button>;
          })}
        </div></div>
        <TemplateCard />
        <div className="grp grow"><h2>페이지</h2><Strip /></div>
        <WarnSum />
      </nav>
      <Stage />
      <section className="panel" aria-label="편집">
        {S.page === -1 ? <CoverPane /> : <>
        <div className="tabs" role="tablist" aria-label="편집 종류" onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = S.tab === 'content' ? 'theme' : 'content'; setTab(t); after(() => document.querySelector<HTMLElement>(`[role=tab][data-tab=${t}]`)?.focus()); }
        }}>
          <button type="button" role="tab" id="tabContent" data-tab="content" aria-selected={S.tab === 'content'} aria-controls="paneContent" tabIndex={S.tab === 'content' ? 0 : -1} onClick={() => setTab('content')}>내용</button>
          <button type="button" role="tab" id="tabTheme" data-tab="theme" aria-selected={S.tab === 'theme'} aria-controls="paneTheme" tabIndex={S.tab === 'theme' ? 0 : -1} onClick={() => setTab('theme')}>테마</button>
        </div>
        <div className="pane" id="paneContent" role="tabpanel" aria-labelledby="tabContent" hidden={S.tab !== 'content'}
          onFocus={(e) => { const r = (e.target as HTMLElement).closest<HTMLElement>('[data-row]'); if (r?.dataset.row) focusRow(r.dataset.row); }}
          onBlur={() => { window.setTimeout(() => { if (S.sheet && S.tab === 'content' && !(document.activeElement as HTMLElement | null)?.closest?.('#paneContent')) { renderContent(); emit(); } }, 0); }}>
          {S.step === 3 && S.tab === 'content' && <ContentPane />}
        </div>
        <div className="pane" id="paneTheme" role="tabpanel" aria-labelledby="tabTheme" hidden={S.tab !== 'theme'}>
          {S.step === 3 && S.tab === 'theme' && <ThemePane />}
        </div>
        </>}
      </section>
    </main>
  );
}

/**
 * 「선택한 템플릿」 칸(2026-12-10, 디자인 틀 A·B·C 버튼 자리). 틀은 템플릿이 정하므로 바꾸는 버튼이 없다.
 * 이름·설명을 고치거나 고친 디자인을 저장할 때는 저장 창(TemplateBody)을 연다.
 */
function TemplateCard() {
  const t = curTemplate();
  const fit = !!t && t.frame === S.tpl; // 예전 A·B·C 버튼으로 틀을 바꾼 작업은 템플릿과 틀이 다르다
  const diff = differsFromTemplate();
  const canOverwrite = fit && !t.builtin;
  return (
    <div className="grp tplc-g"><h2 id="hTpl">선택한 템플릿</h2>
      <section className="tplc" id="tplCard" data-frame={S.tpl} aria-labelledby="hTpl">
        <p className="tplc-n"><b id="tplCardName">{t ? t.name : '템플릿 없음'}</b>
          {t?.builtin && <span className="tag">기본</span>}
          {diff && <span className="tag tag-warn" id="tplDiff" title="이 작업의 색·배경·글자 크기가 지금 템플릿과 다릅니다(이 작업에서 고쳤거나, 다른 작업에서 템플릿을 덮어썼을 수 있습니다). 아래 단추로 템플릿에 저장할 수 있습니다">템플릿과 달라짐</span>}
        </p>
        <p className="tplc-d" id="tplCardDesc">{fit ? templateDesc(t) : FRAME_INFO[S.tpl].desc}</p>
        <p className="tplc-f">틀 {S.tpl.toUpperCase()} · {FRAME_INFO[S.tpl].title}{t && !fit ? ' · 템플릿과 틀이 다름' : !t ? ' · 템플릿이 지워짐' : ''}</p>
        <button type="button" className="btn sm" id="btnSaveTpl" disabled={S.tourI >= 0} onClick={() => openDlg('tpl')}>
          <Ic name="save" />{canOverwrite ? '이름·설명 고치기 / 저장' : '다른 템플릿으로 저장'}
        </button>
      </section>
    </div>
  );
}

function WarnSum() {
  const w = [...S.layouts.ig, ...S.layouts.line].reduce((a, p) => a + p.warns.length, 0);
  return <p className="warn-sum" id="warnSum" aria-live="polite">{S.layouts.ig.length > 0 && (w ? <span className="warn-t"><Ic name="alert" />넘침 경고 {w}건</span> : <span className="muted"><Ic name="check" />넘친 글자 없음</span>)}</p>;
}

function CoverPane() {
  const cover = { ...coverDefaults, ...S.layout.cover };
  return <div className="pane cover-pane"><h2>{SIZES[S.size].label} 표지</h2>
    <label>표지 배경 이미지<input type="file" accept="image/png,image/jpeg,image/webp"
      onChange={e => { void uploadCover(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {cover[S.size] ? <button className="btn sm" onClick={() => editCover({ [S.size]: null })}>표지 배경 삭제</button>
      : <p>배경을 올리면 PNG 첫 장에 표지가 포함됩니다.</p>}
    {([['logoColor', '로고 색'], ['strokeColor', '로고 외곽선 색'], ['textColor', '지점명 색']] as const).filter(([field]) => S.tpl !== 'c' || field === 'textColor').map(([field, label]) =>
      <label key={field}>{label}<input type="color" value={cover[field]} onChange={e => editCover({ [field]: e.target.value })} /></label>)}
    {([['strokeWidth', '로고 외곽선 두께', 0, 12], ['fontSize', '지점명 글자 크기', 16, 96]] as const).filter(([field]) => S.tpl !== 'c' || field === 'fontSize').map(([field, label, min, max]) =>
      <label key={field}>{label}<input type="range" min={min} max={max} value={cover[field]} onChange={e => editCover({ [field]: Number(e.target.value) })} /><output>{cover[field]} px</output></label>)}
  </div>;
}
function Strip() {
  const pages = S.layouts[S.size];
  return (
    <>
      <button aria-label="표지" type="button" className={'pg' + (S.page === -1 ? ' cur' : '')} aria-current={S.page === -1 ? 'page' : undefined} onClick={() => goPage(-1)}>
        <span className="pg-n">표지</span><CoverPage frame={S.tpl} size={S.size} cover={S.layout.cover} branch={S.sheet?.branch} width={64} /><span className="pg-meta">{S.layout.cover?.[S.size] ? 'PNG에 포함' : '배경 추가'}</span>
      </button>
    <ol className="pages" id="strip">
      {pages.map((p, i) => {
        const forced = forcedStart(p);
        return (
          <li key={i}><button type="button" className={'pg' + (i === S.page ? ' cur' : '')} data-page={i} aria-current={i === S.page ? 'page' : undefined} aria-label={`${i + 1}페이지, ${rowsLabel(p.rows)}${p.warns.length ? `, 경고 ${p.warns.length}건` : ''}`} onClick={() => goPage(i, true)}>
            <span className="pg-n num">{pad(i + 1)}</span>
            <Thumb size={S.size} page={p} tw={64} />
            <span className="pg-meta"><span className="num" title={`구글 시트 ${rowsLabel(p.rows, true)}`}>{rowsLabel(p.rows, true)}</span>{p.notes && <span>주석 포함</span>}{forced && <span className="tag">직접 넘김</span>}<ScaleTags p={p} />
              <span className={'fill' + (p.natFill > 1 ? ' over' : '')} title="카드를 최소 간격으로 놓았을 때 이 장을 채우는 정도"><i style={{ width: `${Math.min(100, Math.round(p.natFill * 100))}%` }} /></span>
              <span className="num muted">채움 {Math.round(p.natFill * 100)}%</span>{p.warns.length > 0 && <span className="warn-t">경고 {p.warns.length}</span>}</span>
          </button></li>
        );
      })}
      <li className="pg-new-li"><div className="pg-new" data-page={pages.length} aria-hidden="true"><Ic name="plus" />여기에 놓으면 새 페이지</div></li>
    </ol></>
  );
}

function Stage() {
  const wrap = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(1);
  const sz = SIZES[S.size];
  // 미리보기를 칸에 맞게 줄인다(시안의 fitStage)
  const fit = () => {
    const w = wrap.current;
    if (!w || w.offsetParent === null) return;
    const z = SIZES[S.size];
    setS(Math.max(0.1, Math.min((w.clientWidth - 64) / z.w, (w.clientHeight - 40) / z.h, 1)));
  };
  useLayoutEffect(fit);
  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);
  const pages = S.layouts[S.size], p = pages[S.page];
  const isC = S.tpl === 'c';
  return (
    <section className="well" id="well" aria-label="미리보기">
      <div className="stage-wrap" id="stageWrap" ref={wrap}>
        <div className="stage" id="stage" style={{ width: Math.round(sz.w * s), height: Math.round(sz.h * s) }}>
          {S.page === -1 ? <div style={{ transform: `scale(${s})`, transformOrigin: 'top left' }}>
            <CoverPage frame={S.tpl} size={S.size} cover={S.layout.cover} branch={S.sheet?.branch} /></div> : <div id="stagePage" style={{ transform: `scale(${s})`, ['--sel' as string]: (2.5 / s).toFixed(2) + 'px' }}
            onClick={(e) => { const it = (e.target as HTMLElement).closest<HTMLElement>('[data-item]'); if (it?.dataset.item) selectItem(it.dataset.item, true); }}
            dangerouslySetInnerHTML={{ __html: p ? pageHtml(S.theme, S.textSizes, S.tpl, S.size, p, { selected: S.sel, drag: !isC }) : '' }} />}
        </div>
      </div>
      <div className="cap">
        <span className="cap-l" />
        <button type="button" className="icb" id="pgPrev" aria-label="이전 페이지" disabled={S.page === -1} onClick={() => goPage(S.page - 1)}><Ic name="left" /></button>
        <span className="num" id="stageDim">{S.page === -1 ? `표지 · ${sz.w} × ${sz.h} px` : p ? `${pad(S.page + 1)} / ${pad(pages.length)} · ${sz.w} × ${sz.h} px` : ''}</span>
        <button type="button" className="icb" id="pgNext" aria-label="다음 페이지" disabled={S.page >= pages.length - 1} onClick={() => goPage(S.page + 1)}><Ic name="right" /></button>
        <span className="cap-s">보기 <span className="num" id="stageScale">{Math.round(s * 100)}%</span></span>
        <button type="button" className="btn sm ghost fill-btn" id="btnFill" aria-pressed={!!p?.fillOn} disabled={isC || !p}
          title={isC ? C_NOTE : p?.fillOn ? '이 페이지의 꽉 채우기를 끕니다' : '남는 자리가 없게 이 페이지 카드를 키우고 높이를 늘립니다(넘치면 줄입니다)'} onClick={() => toggleFill(S.page)}><span className="fill-dot" aria-hidden="true" />꽉 채우기</button>
        <span className="num cap-card" id="stageCard">{p && p.scale !== 1 ? `카드 ${pct(p.scale)}%` : ''}</span>
        <span className="cap-hint">{S.page === -1 ? '' : isC ? C_NOTE : '카드를 끌어 왼쪽 페이지에 놓으면 옮겨집니다'}</span>
      </div>
    </section>
  );
}

// ===== 내용 칸 =====
// 손잡이는 마우스용이다. 키보드로는 옆의 페이지 고르기(select)로 같은 일을 한다.
function Grip({ bid, label }: { bid: string; label: string }) {
  if (S.tpl === 'c') return <span className="grip" aria-hidden="true" aria-disabled="true" title={C_NOTE}><Ic name="grip" /></span>;
  return <span className="grip" draggable data-drag={bid} aria-hidden="true" title={`끌어서 다른 페이지로 옮기기 · ${label}`}><Ic name="grip" /></span>;
}
function PageSel({ bid, pi, n, label, cls = '' }: { bid: string; pi: number | undefined; n: number; label: string; cls?: string }) {
  const off = S.tpl === 'c';
  return (
    <>
      <label className="sr-only" htmlFor={`ps_${bid}`}>「{label}」이 들어갈 페이지</label>
      <select className={'pg-sel num' + cls} id={`ps_${bid}`} data-place={bid} title={off ? C_NOTE : '이 카드가 들어갈 페이지'} disabled={off} value={pi ?? 0}
        onChange={(e) => { moveBlock(bid, Number(e.target.value), null, false); after(() => document.querySelector<HTMLElement>(`#paneContent [data-place="${CSS.escape(bid)}"]`)?.focus()); }}>
        {Array.from({ length: n }, (_, i) => <option key={i} value={i}>{i + 1}페이지</option>)}
        <option value={n}>새 페이지</option>
      </select>
    </>
  );
}
/** 가격 칸: 치는 동안은 친 그대로 두고, 칸을 벗어나면 쉼표를 넣어 다시 적는다 */
function PriceInput({ it, bad }: { it: PriceItem; bad: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input className="num" id={`pr_${it.id}`} inputMode="numeric" data-edit="price" data-id={it.id} value={draft ?? fmtNum(it.price)} aria-invalid={bad || undefined}
    onChange={(e) => { setDraft(e.target.value); editPrice(it.id, e.target.value); }} onBlur={() => setDraft(null)} />;
}
function PriceErr({ pe }: { pe: Issue }) {
  return <p className="it-err"><Ic name="x" /><span>원본 시트 가격은 ₩{fmtNum(pe.expected as number)}입니다. 가격을 바꾸려면 시트를 고쳐 다시 넣으세요.</span><button type="button" className="btn sm" data-fixc={issueKey(pe)} onClick={() => fixInContent(issueKey(pe))}>원본 값으로</button></p>;
}

/** 주석이 들어가는 장을 말로: 「IG 1페이지」 「IG 1·3페이지」 「IG 모든 페이지」 「넣지 않음」 */
function notesWhere(pages: LaidPage[], label: string): string {
  const on = pages.map((p, i) => (p.notes ? i + 1 : 0)).filter(Boolean);
  if (!on.length) return '넣지 않음';
  if (on.length === pages.length && pages.length > 1) return `${label} 모든 페이지`;
  return `${label} ${on.join('·')}페이지`;
}

const categoryDragType = 'application/x-category-order';

function ContentPane() {
  const [dropMark, setDropMark] = useState('');
  const sh = S.sheet, cv = S.cv;
  if (!sh || !cv) return null;
  const { pages, manual, pageOf, blockPage, tpl } = cv;
  const sz = SIZES[cv.size], isC = tpl === 'c';
  const priceBlock = new Map((S.review?.issues || []).filter((i) => i.kind === 'price').map((i) => [i.itemId, i]));
  const badgeKinds: BadgeKind[] = ['event', 'limited', 'trial', 'none'];
  let prev = -1, first = true, brkN = 0;

  const fillBtn = (pi: number) => (
    <button type="button" className="btn sm ghost pg-mv fill-btn" data-fill={pi} aria-pressed={!!pages[pi].fillOn} disabled={isC}
      title={isC ? C_NOTE : pages[pi].fillOn ? '꽉 채우기를 끕니다' : `남는 자리가 없게 ${pi + 1}페이지 카드를 키우고 높이를 늘립니다`}
      onClick={() => { toggleFill(pi); after(() => document.querySelector<HTMLElement>(`#paneContent [data-fill="${pi}"]`)?.focus()); }}><span className="fill-dot" aria-hidden="true" />꽉 채우기</button>
  );
  // 페이지 머리 오른쪽: ① (자동 나눔일 때) 당긴 장이면 「되돌리기」, 이 장 맨 위 카드를 앞 장에 넣을 수 있으면 「N페이지로 당기기 · N%」, 안 되면 이유 ② 꽉 채우기
  const pageCtl = (pi: number) => {
    const c = cv.ctl[pi];
    return (
      <>
        {c?.unpull && <button type="button" className="btn sm ghost pg-mv" data-unpull={pi} title="당겨 넣은 카드를 다음 페이지로 돌리고 이 장을 원래 크기로 돌립니다" onClick={() => unpull(pi)}>되돌리기</button>}
        {c?.pull && (c.pull.ok
          ? <button type="button" className="btn sm ghost pg-mv" data-pull={c.pull.id} title={`「${c.pull.name}」을 ${pi}페이지에 넣고 ${pi}페이지 카드를 ${pct(c.pull.s)}%로 줄입니다 (${sz.label}·틀 ${tpl.toUpperCase()}만)`} onClick={() => pull(c.pull!.id)}><Ic name="left" />{pi}페이지로 당기기 · {pct(c.pull.s)}%</button>
          : <span className="cat-pg pg-no" title={`「${c.pull.name}」을 ${pi}페이지에 넣으려면 그 장을 ${pct(c.pull.s)}%까지 줄여야 합니다. ${pct(PULL_MIN)}% 아래로는 줄이지 않습니다. 카드를 끌어 놓으면 더 줄여서라도 넣습니다.`}>{pi}페이지에 자리 없음 · {pct(c.pull.s)}% 필요</span>)}
        {fillBtn(pi)}
      </>
    );
  };
  const brk = (pi: number) => {
    const p = pages[pi], cls = first ? ' first' : '';
    first = false; prev = pi;
    return (
      <div key={`brk${brkN++}`} className={'ct-break' + cls} role="separator" aria-label={`${pi + 1}페이지 시작`} data-drop-page={pi}>
        <b className="num">{pi + 1}페이지</b><span className="num muted">{sz.label} · {rowsLabel(p.rows)}</span>{cv.forced[pi] && <span className="tag">직접 넘김</span>}<ScaleTags p={p} /><span className="brk-r">{pageCtl(pi)}</span>
      </div>
    );
  };
  const moveCtl = (c: PriceCategory) => {
    const m = cv.move.get(c.id);
    if (!m) return null;
    if (m.kind === 'off') return <button type="button" className="btn sm ghost pg-mv" data-break="off" data-id={c.id} title="직접 넘긴 것을 풀고 자동으로 나눕니다" onClick={() => toggleBreak(c.id, false)}><Ic name="left" />{m.label}</button>;
    return <button type="button" className="btn sm ghost pg-mv" data-break="on" data-id={c.id} title={`앞 페이지에 자리가 남아 있어도 이 카테고리부터 ${m.to}페이지에서 시작합니다 (IG·LINE 모두)`} onClick={() => toggleBreak(c.id, true)}>{m.to}페이지로 넘기기<Ic name="right" /></button>;
  };
  // bid: 틀 B에서 이 항목이 곧 카드(블록)이므로 손잡이와 페이지 고르기를 행에 단다
  const row = (it: PriceItem, bid: string | null) => {
    const w = warnsFor(it.id), pe = priceBlock.get(it.id);
    return (
      <div key={it.id} className={'it' + (S.sel === it.id ? ' sel' : '') + (pe ? ' bad' : '')} data-row={it.id} data-block={bid ?? undefined}>
        <span className="it-no num" title="구글 시트 행 번호">{bid && <Grip bid={bid} label={it.name} />}<span>{it.sourceRow ?? '+'}</span></span>
        <label className="sr-only" htmlFor={`nm_${it.id}`}>시술명</label><input className="jp" id={`nm_${it.id}`} data-edit="name" data-id={it.id} value={it.name} title={it.name} onChange={(e) => editName(it.id, e.target.value)} />
        <span className="it-bd"><Badge kind={it.badge} /></span>
        <span className="pr-wrap"><span aria-hidden="true">₩</span><label className="sr-only" htmlFor={`pr_${it.id}`}>가격</label><PriceInput it={it} bad={!!pe} /></span>
        <div className="ex">
          <label htmlFor={`ds_${it.id}`}>시술 내용</label><input className="jp" id={`ds_${it.id}`} data-edit="desc" data-id={it.id} value={it.descLines.join(' ')} onChange={(e) => editDesc(it.id, e.target.value)} />
          <label htmlFor={`bd_${it.id}`}>가격 구분</label><select className="jp" id={`bd_${it.id}`} data-edit="badge" data-id={it.id} value={it.badge} onChange={(e) => editBadge(it.id, e.target.value as BadgeKind)}>
            {badgeKinds.map((k) => <option key={k} value={k}>{k === 'none' ? '없음' : S.theme.badges[k].label}</option>)}
          </select>
          {bid && <><span className="ex-l" aria-hidden="true">페이지</span><PageSel bid={bid} pi={blockPage.get(bid)} n={pages.length} label={it.name} cls=" ex-sel" /></>}
        </div>
        {pe && <PriceErr pe={pe} />}
        {w.length > 0 && <p className="it-warn"><Ic name="alert" /><span>{w.join(' · ')}</span></p>}
      </div>
    );
  };
  // 틀 A·C: 카테고리 = 카드. 손잡이와 페이지 고르기를 카테고리 머리에 단다. 틀 C는 그 자리에 「다음 열에서 시작」·「전체 폭」을 둔다
  const titleDrag = (id: string) => ({
    draggable: !manual,
    title: manual ? undefined : '제목을 끌어 카테고리 순서 변경',
    onDragStart: (e: React.DragEvent) => {
      if (manual) return;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(categoryDragType, id);
    },
    onDragEnd: () => setDropMark(''),
  });
  const catHead = (c: PriceCategory, ci: number) => (
    <div className="cat-h" data-insert={dropMark === c.id + ':before' ? 'before' : dropMark === c.id + ':after' ? 'after' : undefined}
      onDragOver={e => {
        if (manual || !e.dataTransfer.types.includes(categoryDragType)) return;
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        setDropMark(c.id + (e.clientY >= rect.top + rect.height / 2 ? ':after' : ':before'));
      }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropMark(''); }}
      onDrop={e => {
        const id = e.dataTransfer.getData(categoryDragType);
        if (manual || !id) return;
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        setDropMark('');
        reorderCategory(id, c.id, e.clientY >= rect.top + rect.height / 2);
      }}>
      {tpl !== 'b'
        ? <><Grip bid={c.id} label={c.title || ''} /><label className="sr-only" htmlFor={`ct_${c.id}`}>카테고리 이름</label><span className="cat-title" {...titleDrag(c.id)} onClick={e => e.currentTarget.querySelector('input')?.focus()}><input className="jp cat-in" id={`ct_${c.id}`} data-edit="cat" data-id={c.id} value={c.title || ''} onChange={(e) => editCat(c.id, (x) => { x.title = e.target.value; })} /></span></>
        : <span {...titleDrag(c.id)} className="jp cat-lbl">{c.title || ''}</span>}
      {!manual && <select className="cat-order" aria-label={`${c.title || `카테고리 ${ci + 1}`} 순서 이동`} value=""
        disabled={sh.categories.length < 2} onChange={e => {
          const position = Number(e.target.value);
          const target = sh.categories[Math.max(0, position - 1)];
          if (target) reorderCategory(c.id, target.id, position > 0);
        }}>
        <option value="" disabled>순서 이동</option>
        <option value={0} disabled={ci === 0}>맨 앞으로</option>
        <option value={sh.categories.length} disabled={ci === sh.categories.length - 1}>맨 뒤로</option>
        {sh.categories.slice(0, -1).map((target, index) => target.id !== c.id &&
          <option key={target.id} value={index + 1} disabled={index + 1 === ci}>
            {index + 1}. {target.title || '이름 없는 카테고리'} 다음으로
          </option>)}
      </select>}
      {isC && <>
        <label className="sw sm" title="이 섹션을 다음 열(오른쪽 열이나 다음 장)에서 시작합니다"><input type="checkbox" role="switch" checked={!!c.pageBreakBefore} disabled={ci === 0} onChange={(e) => setCatFlag(c.id, 'break', e.target.checked)} /><span>다음 열에서 시작</span></label>
        <label className="sw sm" title="두 열의 전체 너비를 사용합니다"><input type="checkbox" role="switch" checked={c.span === 'full' || c.span === 'full-single'} onChange={(e) => setCatFlag(c.id, 'full', e.target.checked)} /><span>전체 폭</span></label>
        {(c.span === 'full' || c.span === 'full-single') && <label>단 수 <select aria-label="전체 폭 단 수" value={c.span}
          onChange={e => setCatFlag(c.id, 'single', e.target.value === 'full-single')}>
          <option value="full-single">1단</option><option value="full">2단</option>
        </select></label>}
      </>}
      {!isC && !manual && ci > 0 && moveCtl(c)}
      {tpl !== 'b' && <PageSel bid={c.id} pi={blockPage.get(c.id)} n={pages.length} label={c.title || ''} />}
    </div>
  );
  const grip = <Ic name="grip" />;
  const hint = isC
    ? <p className="pane-hint">왼쪽 숫자는 <b>구글 시트의 행 번호</b>입니다. <b>1페이지·2페이지</b>는 PNG 한 장씩입니다. 틀 C는 섹션을 왼쪽 열 → 오른쪽 열 → 다음 장 순서로 자동으로 놓습니다. 카테고리 오른쪽의 「다음 열에서 시작」·「전체 폭」으로 배치를 바꿉니다. 카드 끌어 옮기기·「꽉 채우기」·「당기기」는 틀 C에서 쓰지 않습니다. 미리보기에서 항목을 누르면 그 행이 열립니다.</p>
    : manual
      ? <>
        <div className="manual-bar"><span><b>직접 배치</b> · {sz.label} · 틀 {tpl.toUpperCase()} — 옮긴 대로 나눕니다. 넘치는 장은 카드를 자동으로 줄입니다.</span><button type="button" className="btn sm" data-auto="1" onClick={resetPlace}><Ic name="redo" />자동 나눔으로 되돌리기</button></div>
        <p className="pane-hint">{grip}을 잡고 카드를 다른 페이지 자리나 왼쪽 페이지 목록에 끌어 놓으면 옮겨집니다. 「꽉 채우기」를 켜면 그 장의 남는 자리가 없게 카드를 키웁니다. 왼쪽 숫자는 <b>구글 시트의 행 번호</b>입니다.</p>
      </>
      : <p className="pane-hint">왼쪽 숫자는 <b>구글 시트의 행 번호</b>입니다. <b>1페이지·2페이지</b>는 PNG 한 장씩입니다. {grip}을 잡고 카드를 다른 페이지 자리나 왼쪽 페이지 목록에 끌어 놓으면 그 페이지로 옮겨지고, 넘치면 카드를 자동으로 줄입니다. 「꽉 채우기」를 켜면 그 장의 남는 자리가 없게 카드를 키웁니다. 「○페이지로 넘기기」·「○페이지로 당기기」도 그대로 쓸 수 있습니다. 미리보기에서 항목을 누르면 그 행이 열립니다.</p>;

  const body: ReactNode[] = [];
  if (manual) {
    // 직접 배치: 페이지 → 카드 순서대로 보여 준다(시트 순서와 다를 수 있다)
    pages.forEach((p, pi) => {
      body.push(brk(pi));
      let open: { c: PriceCategory; rows: ReactNode[] } | null = null;
      const close = () => { if (open) body.push(<section key={`s${pi}_${open.c.id}_${body.length}`} className="cat" data-cat={open.c.id}>{catHead(open.c, 1)}{open.rows}</section>); open = null; };
      p.blocks.forEach((b) => {
        const c = sh.categories.find((x) => b.id === x.id || b.id.startsWith(x.id + '_'));
        if (!c) return;
        if (tpl === 'a') { body.push(<section key={`s${pi}_${b.id}_${body.length}`} className="cat" data-cat={c.id} data-block={b.id}>{catHead(c, 1)}{c.items.map((it) => row(it, null))}</section>); return; }
        if (open?.c.id !== c.id) { close(); open = { c, rows: [] }; }
        b.items.forEach((x) => { const it = c.items.find((y) => y.id === x.id); if (it) open!.rows.push(row(it, b.id)); });
      });
      close();
    });
  } else {
    sh.categories.forEach((c, ci) => {
      const fp = c.items[0] ? pageOf.get(c.items[0].id) : undefined;
      if (fp != null && fp !== prev) body.push(brk(fp));
      const rows: ReactNode[] = [];
      c.items.forEach((it, k) => { const pi = pageOf.get(it.id); if (k > 0 && pi != null && pi !== prev) rows.push(brk(pi)); rows.push(row(it, tpl === 'b' ? `${c.id}_${it.id}` : null)); });
      body.push(<section key={c.id} className="cat" data-cat={c.id} data-block={tpl === 'a' ? c.id : undefined}>{catHead(c, ci)}{rows}</section>);
    });
  }
  return (
    <>
      {hint}
      <div className="ct-head" aria-hidden="true"><span>시트 행</span><span>시술명</span><span>가격 구분</span><span className="r">가격</span></div>
      {body}
      <section className="cat notes"><div className="cat-h"><span className="cat-lbl">주석</span><span className="cat-pg">{notesWhere(pages, sz.label)} · 앞에 ※가 붙습니다 · 페이지마다 켜고 끄기는 테마 칸에서</span></div>
        {sh.footnotes.map((n, i) => <Fragment key={i}><label className="sr-only" htmlFor={`fn_${i}`}>주석 {i + 1}</label><textarea className="jp" id={`fn_${i}`} rows={3} data-edit="note" data-i={i} value={n} onChange={(e) => editNote(i, e.target.value)} /></Fragment>)}
      </section>
    </>
  );
}

// ===== 테마 칸 =====
/** 숫자 칸: 치는 동안은 그대로 두고, 칸을 벗어나거나 Enter를 누르면 적용한다 */
function NumField({ value, onCommit, label, min = TEXT_MIN, max = TEXT_MAX }: { value: number; onCommit: (v: string) => void; label: string; min?: number; max?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { if (draft != null && draft !== String(value)) onCommit(draft); setDraft(null); };
  return <input className="mono num ts-in" type="number" inputMode="numeric" min={min} max={max} step={1} value={draft ?? String(value)} aria-label={label}
    onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
}
/** 띠 색: 색 고르기 + 값(단색이나 linear-gradient). 브라우저나 서버가 못 읽는 값은 적용하지 않고 알린다 */
function BandField() {
  const T = S.theme;
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const apply = (raw: string) => {
    const v = raw.trim();
    const ok = cssValueOk(v) && (/gradient\(/.test(v) ? CSS.supports('background-image', v) : CSS.supports('color', v));
    setErr(!ok);
    if (ok) editTheme((t) => { t.band = v; });
  };
  return (
    <>
      <div className="tf"><span className="tf-l" id="lbBand">카테고리 띠</span><span className="tf-c">
        <input type="color" aria-labelledby="lbBand" data-th="bandColor" value={/^#[0-9a-f]{6}$/i.test(T.band) ? T.band : '#195A9E'} onChange={(e) => { setDraft(null); apply(e.target.value); }} />
        <input className="mono" aria-label="띠 색 값 또는 그라데이션" data-th="band" value={draft ?? T.band} spellCheck={false} onChange={(e) => { setDraft(e.target.value); apply(e.target.value); }} onBlur={() => { if (!err) setDraft(null); }} />
      </span></div>
      <p className="tf-err" id="bandErr" role="alert" hidden={!err}>색 값을 읽지 못했습니다. 예: #195A9E 또는 linear-gradient(90deg, #E9CD98 0%, #D5BD8E 100%)</p>
    </>
  );
}
const hex = (v: string, fallback = '#000000') => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback);

export function ThemePane() {
  const T = S.theme, sz = S.size, tpl = S.tpl, ts = S.textSizes;
  const top = T.contentTop[sz];
  const spacing = T.cardSpacing?.[sz] ?? TOKENS[tpl][sz];
  const bottom = T.contentBottom?.[sz] ?? TOKENS[tpl][sz].bottom;
  const bgSrc = backgroundSrc(T.bg, sz);
  const defaults = defaultTheme(tpl);
  const defBg = defaults.bg.src;
  const pick = (k: string) => document.querySelector<HTMLInputElement>(`#paneTheme input[data-th=${k}]`)?.click();
  const set = (fn: (t: Theme) => void) => editTheme(fn);
  const pageScale = S.layouts[sz][S.page]?.scale ?? 1;
  const allow = SHRINK_ALLOW[tpl];
  const hint = (f: TextField) => {
    const v = ts.sizes[sz][f], parts: string[] = [];
    if (ts.autoShrink && (f === 'name' || f === 'desc') && allow[f] > 0) parts.push(`길면 ${Math.max(TEXT_MIN, v - allow[f])}px까지`);
    if (Math.abs(pageScale - 1) > 0.004) parts.push(`이 장에서는 ${Math.round(v * pageScale)}px`);
    if (f === 'badge' && !T.showBadge) parts.push('가격 구분이 꺼진 템플릿');
    return parts.join(' · ');
  };
  // 글꼴: 고른 것 + 나머지는 틀의 처음 글꼴. 템플릿과 다른 칸은 테두리와 「템플릿과 다름」으로 알린다(틀이 다른 옛 작업은 비교하지 않음)
  const fonts = fontsOf(ts, tpl);
  const tplNow = curTemplate();
  const tplFonts = tplNow && tplNow.frame === tpl ? fontsOf(tplNow.textSizes, tpl) : null;
  const fontNote = (f: TextField) => (fonts[f] === 'montserrat' ? `${FONTS.montserrat.label}은 ${FONTS.montserrat.note} · ${f === 'price' ? '₩' : '일본어'}는 Noto Sans JP`
    : f === 'price' && fonts[f] === 'line-seed' ? `${FONTS['line-seed'].label}에는 ₩가 없어 ₩는 Noto Sans JP` : '');
  const badgeKinds: Exclude<BadgeKind, 'none'>[] = ['event', 'limited', 'trial'];
  const pagesNow = S.layouts[sz], isC = tpl === 'c';
  const hasFoot = !!S.sheet?.footnotes.length;
  const notesCustom = !!S.layout.notes?.[layoutKey()];
  const allFill = pagesNow.length > 0 && pagesNow.every((p) => p.fillOn);
  return (
    <>
      {S.dlg !== 'tplDesign' && <p className="pane-hint">템플릿 「{curTemplate()?.name || '없음'}」 · 틀 {tpl.toUpperCase()} · {SIZES[sz].label}. 자주 바꾸는 것만 위에 두었습니다. 고친 것은 왼쪽 「선택한 템플릿」에서 템플릿으로 저장합니다.</p>}
      {tpl !== 'b' && <BandField key={S.projectId ?? 0} />}
      <div className="tf"><span className="tf-l" id="lbPrice">가격 숫자</span><span className="tf-c"><input type="color" aria-labelledby="lbPrice" data-th="price" value={hex(T.price)} onChange={(e) => set((t) => { t.price = e.target.value; })} /><span className="mono">{T.price}</span></span></div>
      <div className="tf"><span className="tf-l">{sz === 'line' ? 'LINE 배경 · 1040×937' : '공통 배경'}</span><span className="tf-c">
        {bgSrc ? <img className="bg-th" src={encodeURI(bgSrc)} alt="지금 배경" /> : <span className="bg-th" style={{ background: T.bg.fill }} role="img" aria-label="기본 그라데이션 배경" />}
        <button type="button" className="btn sm" data-pick="bgFile" onClick={() => pick('bgFile')}>{sz === 'line' && !T.bg.line.src ? '전용 이미지 등록' : '이미지 바꾸기'}</button>
        <input type="file" accept="image/png,image/jpeg,image/webp" data-th="bgFile" hidden onChange={(e) => { void uploadImage(e.target.files?.[0], 'background'); e.target.value = ''; }} />
        {sz === 'line' && T.bg.line.src && <button type="button" className="btn sm ghost" data-th="lineBgReset" onClick={() => set((t) => { delete t.bg.line.src; })}>공통 배경 사용</button>}
        {sz === 'ig' && bgSrc !== defBg && <button type="button" className="btn sm ghost" data-th="bgReset" onClick={() => set((t) => { t.bg.src = defBg; })}>기본으로</button>}
      </span></div>
      {(['top', 'bottom'] as const).map((side) => {
        const upper = side === 'top';
        const label = upper ? '상단 패딩' : '하단 패딩';
        const id = upper ? 'thTop' : 'thBottom';
        const value = upper ? top : bottom;
        const defaultPx = upper ? defaults.contentTop[sz] : (defaults.contentBottom?.[sz] ?? TOKENS[tpl][sz].bottom);
        const max = Math.round(SIZES[sz].h * 0.3);
        const apply = (raw: string) => {
          if (!raw.trim() || !Number.isFinite(Number(raw))) return;
          const px = Math.max(0, Math.min(max, Math.round(Number(raw))));
          set((t) => {
            if (upper) t.contentTop[sz] = px;
            else {
              t.contentBottom ??= { ig: TOKENS[tpl].ig.bottom, line: TOKENS[tpl].line.bottom };
              t.contentBottom[sz] = px;
            }
          });
        };
        return <div className="tf col" key={side}>
          <label className="tf-l" htmlFor={id}>{label} · {SIZES[sz].label}</label>
          <span className="tf-c">
            <input type="range" id={id} min={0} max={max} data-th={side} value={value} onChange={(e) => apply(e.target.value)} />
            <NumField key={sz} value={value} min={0} max={max} label={label + ' (px)'} onCommit={apply} /><span className="mono">px</span>
            <button type="button" className="btn sm ghost" aria-label={label + ' 기본값으로'} onClick={() => apply(String(defaultPx))}>기본값으로</button>
          </span>
        </div>;
      })}
      {bgSrc && !(sz === 'line' && T.bg.line.src) && <div className="tf col"><label className="tf-l" htmlFor="thBgY">배경 세로 위치 · {SIZES[sz].label}</label><span className="tf-c"><input type="range" id="thBgY" min={-420} max={0} data-th="bgY" value={T.bg[sz].y} onChange={(e) => set((t) => { t.bg[sz].y = Number(e.target.value); })} /><output className="num" htmlFor="thBgY">{T.bg[sz].y}px</output></span></div>}
      {tpl !== 'c' && <fieldset className="tf"><legend className="tf-l">카드 사이 간격 · {SIZES[sz].label}</legend><span className="tf-c">
        {(['gap', 'gapMax'] as const).map((key) => {
          const label = key === 'gap' ? '기본값' : '최댓값';
          const apply = (raw: string) => {
            if (!raw.trim() || !Number.isFinite(Number(raw))) return;
            const px = Math.max(0, Math.min(SIZES[sz].h, Math.round(Number(raw))));
            const gap = key === 'gap' ? px : spacing.gap;
            const gapMax = Math.max(gap, key === 'gapMax' ? px : spacing.gapMax);
            set((t) => { t.cardSpacing = { ...t.cardSpacing, [sz]: { gap, gapMax } }; });
          };
          return <label className="mini" key={key}>{label}
            <NumField key={sz} value={spacing[key]} min={key === 'gap' ? 0 : spacing.gap} max={SIZES[sz].h}
              label={`카드 사이 간격 ${label} (px)`} onCommit={apply} /> px
          </label>;
        })}
        <button type="button" className="btn sm ghost" onClick={() => set((t) => {
          if (!t.cardSpacing) return;
          delete t.cardSpacing[sz];
          if (!Object.keys(t.cardSpacing).length) delete t.cardSpacing;
        })}>기본값으로</button>
      </span></fieldset>}
      <fieldset className="tf"><legend className="tf-l">주석</legend><span className="tf-c seg-in">
        {([['first', '첫 페이지만'], ['all', '모든 페이지'], ['none', '넣지 않음']] as [Theme['notes'], string][]).map(([k, l]) => (
          <label key={k}><input type="radio" name="notes" value={k} data-th="notes" checked={T.notes === k} onChange={() => setNotesMode(k)} />{l}</label>
        ))}
        {/* 페이지마다 켜고 끄기: 지금 크기·틀에만 적용. 위 라디오(테마)를 다시 고르면 지워진다 */}
        {S.dlg !== 'tplDesign' && <span className="pg-chips" role="group" aria-label={`페이지마다 주석 · ${SIZES[sz].label}`}>
          {pagesNow.map((p, i) => (
            <button key={i} type="button" className="btn sm ghost fill-btn pg-chip" data-notes-page={i} aria-pressed={!!p.notes} disabled={!hasFoot}
              aria-label={`${i + 1}페이지 주석`} title={hasFoot ? `${i + 1}페이지에 주석을 ${p.notes ? '뺍니다' : '넣습니다'}` : '시트에 주석이 없습니다'}
              onClick={() => toggleNotes(i)}><span className="fill-dot" aria-hidden="true" /><span className="num">{pad(i + 1)}</span></button>
          ))}
          <span className="muted fine">{!hasFoot ? '시트에 주석이 없습니다' : notesCustom ? `${SIZES[sz].label} · 페이지마다 고름` : `${SIZES[sz].label} · 페이지를 눌러 켜고 끕니다`}</span>
          {hasFoot && notesCustom && <button type="button" className="btn sm ghost" data-th="notesReset" onClick={resetNotes}>테마대로</button>}
        </span>}
      </span></fieldset>
      {S.dlg !== 'tplDesign' && <div className="tf"><span className="tf-l" id="lbFill">꽉 채우기</span><span className="tf-c">
        <span className="pg-chips" role="group" aria-labelledby="lbFill">
          {pagesNow.map((p, i) => (
            <button key={i} type="button" className="btn sm ghost fill-btn pg-chip" data-fill-page={i} aria-pressed={!!p.fillOn} disabled={isC}
              aria-label={`${i + 1}페이지 꽉 채우기`} title={isC ? C_NOTE : p.fillOn ? `${i + 1}페이지 꽉 채우기를 끕니다` : `남는 자리가 없게 ${i + 1}페이지 카드를 키우고 높이를 늘립니다`}
              onClick={() => { goPage(i); toggleFill(i); }}><span className="fill-dot" aria-hidden="true" /><span className="num">{pad(i + 1)}</span></button>
          ))}
          {!isC && pagesNow.length > 1 && <button type="button" className="btn sm ghost" data-th="fillAll" onClick={() => setFillAll(!allFill)}>{allFill ? '모두 끄기' : '모두 켜기'}</button>}
          <span className="muted fine">{isC ? C_NOTE : `${SIZES[sz].label} · 미리보기 아래 「꽉 채우기」와 같습니다`}</span>
        </span>
      </span></div>}

      {/* 추가: 글자 크기 (지금 크기 IG/LINE에만 적용) · 글꼴 (IG·LINE 공통) */}
      <p className="pane-hint" id="tsHint"><b>글자 크기 · 글꼴</b> · {SIZES[sz].label} · {TEXT_MIN}–{TEXT_MAX}px. 숫자를 넣거나 글꼴을 고르면 미리보기와 페이지 나눔이 바로 바뀝니다. 글꼴은 IG · LINE이 같습니다.</p>
      {TEXT_FIELDS.map((f) => {
        const fk = fonts[f.key], changed = !!tplFonts && tplFonts[f.key] !== fk;
        const note = [hint(f.key), fontNote(f.key), changed ? '템플릿과 다름' : ''].filter(Boolean).join(' · ');
        return (
          <div className="tf" key={f.key}><span className="tf-l">{f.label}</span><span className="tf-c">
            <NumField key={`${sz}:${f.key}:${S.projectId ?? 0}`} value={ts.sizes[sz][f.key]} label={`${f.label} 글자 크기`} onCommit={(v) => setTextSize(f.key, v)} /><span className="mono">px</span>
            <select className={`font-sel${changed ? ' changed' : ''}`} data-font={f.key} aria-label={`${f.label} 글꼴`} aria-describedby={note ? `fontNote-${f.key}` : undefined} value={fk}
              style={{ fontFamily: FONTS[fk].stack, fontWeight: FONT_WEIGHT[tpl][f.key] }} onChange={(e) => setFont(f.key, e.target.value as FontKey)}>
              {FONT_KEYS.map((k) => <option key={k} value={k}>{FONTS[k].label}</option>)}
            </select>
            {note && <span className="muted fine" id={`fontNote-${f.key}`}>{note}</span>}
          </span></div>
        );
      })}
      <div className="tf"><span className="tf-l">맞춤</span><span className="tf-c">
        <label className="mini"><input type="checkbox" data-th="noShrink" checked={!ts.autoShrink} onChange={(e) => setAutoShrink(!e.target.checked)} />자동으로 줄이지 않기</label>
        <button type="button" className="btn sm ghost" onClick={resetTextSizes}>기본값으로</button>
      </span></div>

      <details className="more"><summary><Ic name="right" />더 보기 <span className="muted">뱃지 색 · 글자 색 · 타이틀 이미지</span></summary>
        {badgeKinds.map((k) => (
          <div className="tf" key={k}><span className="tf-l"><span className="pc-badge mini-badge" style={{ background: T.badges[k].bg, color: T.badges[k].fg }}>{T.badges[k].label}</span></span><span className="tf-c">
            <label className="mini">바탕 <input type="color" data-th="badgeBg" data-k={k} value={hex(T.badges[k].bg)} onChange={(e) => set((t) => { t.badges[k].bg = e.target.value; })} /></label>
            <label className="mini">글자 <input type="color" data-th="badgeFg" data-k={k} value={hex(T.badges[k].fg)} onChange={(e) => set((t) => { t.badges[k].fg = e.target.value; })} /></label>
          </span></div>
        ))}
        <div className="tf"><span className="tf-l" id="lbName">시술명 글자</span><span className="tf-c"><input type="color" data-th="nameColor" value={hex(T.nameColor)} aria-labelledby="lbName" onChange={(e) => set((t) => { t.nameColor = e.target.value; })} /></span></div>
        <div className="tf"><span className="tf-l" id="lbDesc">시술 내용 글자</span><span className="tf-c"><input type="color" data-th="descColor" value={hex(T.descColor)} aria-labelledby="lbDesc" onChange={(e) => set((t) => { t.descColor = e.target.value; })} /></span></div>
        <div className="tf"><span className="tf-l">타이틀 이미지</span><span className="tf-c">
          <button type="button" className="btn sm" data-pick="titleFile" onClick={() => pick('titleFile')}>{T.title.src ? '바꾸기' : '올리기'}</button>
          <input type="file" accept="image/png,image/jpeg,image/webp" data-th="titleFile" hidden onChange={(e) => { void uploadImage(e.target.files?.[0], 'title'); e.target.value = ''; }} />
          {T.title.src
            ? <label className="mini"><input type="checkbox" data-th="titleShow" checked={T.title[sz].show} onChange={(e) => set((t) => { t.title[sz].show = e.target.checked; })} />{SIZES[sz].label}에 보이기</label>
            : <span className="muted">배경에 타이틀이 박혀 있으면 비워 둡니다</span>}
        </span></div>
      </details>
    </>
  );
}
