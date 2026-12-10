// 편집 화면 전체. 화면 시안(docs/prototype/index.html)의 <body>를 같은 DOM·클래스·id로 옮겼다.
// 시안에 없는 것은 클리닉·지점 고르기·작업 목록(Home.tsx)·새 작업·템플릿·글자 크기·틀 C뿐이다(Dialogs.tsx, Make.tsx).
import { Fragment, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { isDataRow, type Issue } from '../../shared/sheet.ts';
import { sizesFor } from '../../shared/tokens.ts';
import { fmtNum } from '../engine/render.ts';
import { Dialogs } from './Dialogs.tsx';
import { Home } from './Home.tsx';
import { Ic, Sprite } from './Icons.tsx';
import { FIX_LABEL, issueKey, type Mistakes } from './logic.ts';
import { Badge, Step3 } from './Make.tsx';
import {
  S, TOUR, ack, boot, fixInReview, flush, getVersion, goHome, goPage, goStep, loadSample, normalizeNow, onInput, openDlg, openExport, openFile, pickBranch,
  renormalize, runAfter, save, scheduleRelayout, setBranchFilter, setMistake, setOnlyIssues, setWorkName, subscribe, switchClinic, tourEl, tourEnd, tourNext, tourPrev, tourStart, wireDrag,
  type Step,
} from './store.ts';

export function ProtoApp() {
  useSyncExternalStore(subscribe, getVersion);
  useEffect(() => { void boot(); }, []);
  useLayoutEffect(() => { runAfter(); });
  useEffect(() => wireDrag(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && S.sheet) { e.preventDefault(); save(); return; }
      if (S.tourI >= 0) {
        if (e.key === 'Escape') { e.preventDefault(); tourEnd(); return; }
        if (!t?.closest?.('input,textarea,select')) {
          if (e.key === 'ArrowRight') { e.preventDefault(); tourNext(); return; }
          if (e.key === 'ArrowLeft') { e.preventDefault(); tourPrev(); return; }
        }
        return;
      }
      if (S.step !== 3 || document.querySelector('dialog[open]') || t?.closest?.('input,textarea,select,[role=tab]')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goPage(S.page + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goPage(S.page - 1); }
    };
    const onHide = () => void flush(true); // 창을 닫는 중에도 요청이 끝까지 가게 keepalive
    const onFonts = () => { if (S.step === 3) scheduleRelayout(); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('pagehide', onHide);
    document.fonts?.addEventListener('loadingdone', onFonts);
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('pagehide', onHide); document.fonts?.removeEventListener('loadingdone', onFonts); };
  }, []);
  return (
    <>
      <Sprite />
      <div className="app" data-save={S.saveState} data-ready={S.ready} data-view={S.view}>
        <Top />
        {S.view === 'home' ? <Home /> : <>
          <Route />
          <Step1 />
          <Step2 />
          <Step3 />
        </>}
      </div>
      <Dialogs />
      <Toast />
      <Tour />
    </>
  );
}

function Top() {
  const r = S.review, blocked = !!(r && r.blocks.length), tour = S.tourI >= 0;
  const counts = sizesFor(S.tpl).map((s) => `${s === 'ig' ? 'IG' : 'LINE'} ${S.layouts[s].length}`).join(' · ');
  if (S.view === 'home') {
    const f = S.branchFilter, bf = f === 'all' ? 'all' : f === 'none' ? 'none' : String(f);
    return (
      <header className="top">
        <span className="brand">가격표 생성기</span>
        <span className="top-cl">
          <label className="sr-only" htmlFor="clinicSel">클리닉</label>
          <select className="top-sel" id="clinicSel" value={S.clinicId ?? ''} disabled={tour || !S.clinics.length} onChange={(e) => void switchClinic(Number(e.target.value))}>
            {S.clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" className="icb" id="btnEditClinic" aria-label="클리닉 이름 바꾸기" title="클리닉 이름 바꾸기 · 지우기" disabled={tour || S.clinicId == null} onClick={() => openDlg('clinicEdit')}><Ic name="edit" /></button>
          <button type="button" className="btn sm ghost" id="btnAddClinic" disabled={tour} onClick={() => openDlg('clinic')}><Ic name="plus" />클리닉 추가</button>
        </span>
        <span className="top-cl top-br">
          {S.branches.length > 0 && <>
            <label className="sr-only" htmlFor="branchSel">지점</label>
            <select className="top-sel" id="branchSel" value={bf} disabled={tour} onChange={(e) => setBranchFilter(e.target.value === 'all' ? 'all' : e.target.value === 'none' ? 'none' : Number(e.target.value))}>
              <option value="all">모든 지점</option>
              {S.branches.map((b) => <option key={b.id} value={b.id}>{b.nameJa}{b.nameKo ? ` · ${b.nameKo}` : ''}{b.projectCount ? ` (${b.projectCount})` : ''}</option>)}
              <option value="none">지점 없음</option>
            </select>
          </>}
          <button type="button" className="btn sm ghost" id="btnAddBranch" disabled={tour || S.clinicId == null} onClick={() => openDlg('branch')}><Ic name="plus" />지점 추가</button>
        </span>
        <span className="sp" />
        <button type="button" className="btn ghost" id="btnTour" onClick={() => void tourStart()}><Ic name="help" />둘러보기</button>
      </header>
    );
  }
  return (
    <header className="top">
      <span className="brand">가격표 생성기</span>
      <button type="button" className="btn ghost" id="btnWorks" disabled={tour} title="작업 목록으로 돌아갑니다 (지금 작업은 저장됩니다)" onClick={() => void goHome()}><Ic name="left" />작업 목록</button>
      <span className="proj" id="projLabel">{S.sheet || S.projectId != null ? `${S.clinic}${S.templateName ? ` · 템플릿 「${S.templateName}」` : ''}` : ''}</span>
      <span className="sp" />
      <button type="button" className="btn ghost" id="btnTour" onClick={() => void tourStart()}><Ic name="help" />둘러보기</button>
      <div className="top-actions" id="topActions" hidden={S.step !== 3}>
        <button type="button" className="btn" id="btnSave" title="⌘S" onClick={save}><Ic name="save" />작업 저장</button>
        <button type="button" className="btn pri" id="btnExport" disabled={blocked} title={blocked ? `가격 확인에 막힘 ${r!.blocks.length}건이 있어 저장할 수 없습니다` : ''} onClick={openExport}><Ic name="download" />PNG 저장 <small className="num" id="expTop">{blocked ? `막힘 ${r!.blocks.length}건` : counts}</small></button>
      </div>
    </header>
  );
}

// ===== 노선 띠 (단계) =====
const STATE_WORD = { done: '지남', here: '여기', block: '막힘', todo: '아직', next: '아직' } as const;
type StepState = keyof typeof STATE_WORD;
function stepInfo(): { sub: string; state: StepState }[] {
  const r = S.review, blocked = !!(r && r.blocks.length);
  const lines = sizesFor(S.tpl).map((s) => `${s === 'ig' ? 'IG' : 'LINE'} ${S.layouts[s].length}장`).join(' · ');
  return [
    { sub: S.sheet ? `${S.sheet.branch || '지점 없음'} · ${r ? r.dataRows : S.an?.dataCount ?? 0}행` : '붙여넣기', state: S.step === 1 || !S.sheet ? 'here' : 'done' },
    { sub: !r ? '정리한 뒤 원본과 대조' : blocked ? `막힘 ${r.blocks.length}건 · ${S.step === 3 ? '고쳐야 저장' : '고쳐야 넘어감'}` : `${r.resultRows} / ${r.dataRows} 일치 · 빠짐 0 · 중복 0`, state: !S.sheet ? 'todo' : blocked ? 'block' : S.step === 2 ? 'here' : 'done' },
    { sub: S.step === 3 ? `틀 ${S.tpl.toUpperCase()} · ${lines}` : '편집 · PNG 저장', state: !r || (blocked && S.step !== 3) ? 'todo' : S.step === 3 ? 'here' : 'next' },
  ];
}
function Route() {
  const st = stepInfo();
  const rails = useRef<(HTMLSpanElement | null)[]>([]);
  const railOn = useRef<(boolean | undefined)[]>([]);
  const on = [1, 2].map((i) => st[i - 1].state === 'done' && st[i].state !== 'todo');
  // 앞 단계를 막 지났을 때만 선이 한 번 그어진다(시안의 depart)
  useLayoutEffect(() => {
    on.forEach((v, j) => {
      const el = rails.current[j];
      if (el && v && railOn.current[j] === false) { el.classList.remove('depart'); void el.offsetWidth; el.classList.add('depart'); }
      railOn.current[j] = v;
    });
  });
  const names = ['시트 넣기', '가격 확인', '만들기'];
  return (
    <nav className="route" aria-label="작업 단계">
      <ol id="steps">
        {st.map((x, i) => (
          <li key={i}>
            {i > 0 && <span className="rail" aria-hidden="true" data-on={String(on[i - 1])} ref={(el) => { rails.current[i - 1] = el; }} />}
            <button type="button" className="stp" data-go={i + 1} data-state={x.state} disabled={x.state === 'todo'} aria-current={S.step === i + 1 ? 'step' : undefined} onClick={() => goStep((i + 1) as Step)}>
              <span className="stp-dot" aria-hidden="true" /><span className="stp-txt"><b>{names[i]}</b><small><span className="stp-st">{STATE_WORD[x.state]}</span><span className="stp-sub">{x.sub}</span></small></span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

// ===== 1단계: 시트 넣기 =====
function Step1() {
  const fileIn = useRef<HTMLInputElement>(null);
  return (
    <main className="step s1" id="step1" hidden={S.step !== 1}>
      <div className="paste">
        <div className="paste-h">
          <h1>시트 붙여넣기</h1>
          <p>구글 시트에서 가격표 탭을 모두 선택(⌘A)해 복사(⌘C)하고 아래 칸에 붙여넣으세요(⌘V). 머리글 행, 가격 열, 지점은 알아서 찾습니다.</p>
        </div>
        <label className="sr-only" htmlFor="pasteBox">시트 내용</label>
        <textarea id="pasteBox" spellCheck={false} autoComplete="off" placeholder="여기에 붙여넣기" value={S.input} onChange={(e) => onInput(e.target.value)} />
        <div className="paste-tools">
          <button type="button" className="btn" id="btnSample" onClick={() => void loadSample()}><Ic name="paste" />견본 시트로 해 보기</button>
          <button type="button" className="btn" id="btnFile" onClick={() => fileIn.current?.click()}><Ic name="file" />CSV·TSV 파일 열기</button>
          <input type="file" id="fileIn" ref={fileIn} accept=".csv,.tsv,.txt,.xlsx,text/csv,text/tab-separated-values" hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
          <span className="fine">{S.tpl === 'c' ? '견본은 THE CELL 시트 예시입니다(가격은 예시).' : '견본은 velyB 江南駅店 2026년 12월 시트 사본입니다.'}</span>
        </div>
      </div>
      <aside className="side" id="detect" aria-live="polite" aria-label="읽은 내용"><Detect /></aside>
    </main>
  );
}
function Detect() {
  const an = S.inAn;
  if (!an) {
    return (
      <>
        <h2>읽은 내용</h2><p className="muted">왼쪽 칸에 시트를 붙여넣으면 머리글 행, 가격 열, 지점을 찾아 여기에 보여 줍니다.</p>
        <p className="fine">처음이면 견본 시트로 세 단계를 한 번 따라가 보세요. 단계마다 무엇을 보는지 설명하고, 다음 단계는 대신 눌러 드립니다.</p>
        <button type="button" className="btn" data-tour-start style={{ marginTop: 16 }} onClick={() => void tourStart()}><Ic name="help" />견본으로 둘러보기</button>
      </>
    );
  }
  if (!an.ok) return <><h2>읽은 내용</h2><div className="callout block" role="alert"><Ic name="x" /><div><b>표를 읽지 못했습니다</b><p>{an.error}</p></div></div></>;
  const hasNote = an.body.some((r) => r.cells.some((c) => c.startsWith('※')));
  const p = an.col.price;
  return (
    <>
      <h2>읽은 내용</h2>
      <dl className="facts">
        <div><dt>머리글</dt><dd className="num">{an.headerRow}행</dd></div>
        <div><dt>가격이 있는 행</dt><dd className="num">{an.dataCount}행</dd></div>
        <div><dt>가격 열</dt><dd>{String.fromCharCode(65 + p)}열 <span className="jp">「{an.header[p]}」</span></dd></div>
        <div><dt>주석</dt><dd>{hasNote ? '※ 아래 문장을 주석으로 씀' : '없음'}</dd></div>
      </dl>
      {an.branches.length
        ? <fieldset className="branches"><legend>지점</legend>{an.branches.map((b) => (
          <label className="chip" key={b}><input type="radio" name="branch" value={b} checked={b === S.branch} onChange={() => pickBranch(b)} /><span><span className="jp">{b}</span><small className="num">{an.body.filter((r) => isDataRow(an, r) && r.cells[an.col.branch] === b).length}행</small></span></label>
        ))}</fieldset>
        : <p className="muted">지점 열이 없어 모든 행을 씁니다.</p>}
      <label className="field"><span>작업 이름</span><input id="clinicIn" value={S.clinic} autoComplete="off" onChange={(e) => setWorkName(e.target.value)} /></label>
      <button type="button" className="btn pri wide" id="btnNormalize" disabled={S.normalizing} onClick={normalizeNow}>{S.normalizing ? '정리하는 중…' : <>정리하고 가격 확인하기 <Ic name="arrow" /></>}</button>
      <p className="fine">아직 AI 정리가 연결되지 않아 열 이름으로 정리합니다. AI가 할 법한 실수 3가지는 다음 화면 오른쪽에서 시험 삼아 켜 볼 수 있습니다.</p>
    </>
  );
}

// ===== 2단계: 가격 확인 =====
const MISTAKES: [keyof Mistakes, string, string][] = [
  ['price', '가격 10배', '시술 내용에 「10,000J」 같은 숫자가 있는 항목의 가격을 잘못 읽음'],
  ['drop', '행 빠짐', '11번째 항목을 빠뜨림'],
  ['text', '글자 바뀜', '시술명의 「ツヤ」를 「つや」로 바꿈'],
];
function Step2() {
  const r = S.review, sheet = S.sheet, an = S.an;
  const show = S.step === 2 && r && sheet && an;
  const blocks = r?.blocks.length ?? 0, warns = r ? r.warns.filter((w) => !S.acked.has(issueKey(w))).length : 0;
  return (
    <main className="step s2" id="step2" hidden={S.step !== 2}>
      <div className="rv">
        <h1 className="sr-only">가격 확인</h1>
        <div className="gate" id="gate" data-state={blocks ? 'block' : warns ? 'warn' : 'ok'}>
          <span className="gate-ic" aria-hidden="true"><Ic name="x" className="ic i-block" /><Ic name="alert" className="ic i-warn" /><Ic name="ok" className="ic i-ok" /></span>
          <div className="gate-t" id="gateText" role="status" aria-live="polite">
            {r && (blocks
              ? <><b>막힘 {blocks}건</b><span>빨간 행을 고쳐야 만들기로 넘어갑니다</span></>
              : warns ? <><b>가격 {r.resultRows}개 모두 원본과 일치</b><span>글자 경고 {warns}건은 확인만 하면 됩니다</span></>
                : <><b>가격 {r.resultRows}개 모두 원본과 일치</b><span>빠짐 0 · 중복 0 · 글자 다름 0</span></>)}
          </div>
          <button type="button" className="btn pri" id="btnToMake" disabled={!r || !!blocks} onClick={() => goStep(3)}>만들기로 넘어가기<Ic name="arrow" /></button>
        </div>
        <div className="rv-meta" id="rvMeta">
          {show && <>
            <span>가격 열 <b>{String.fromCharCode(65 + an.col.price)}열</b> <span className="jp">「{an.header[an.col.price]}」</span></span>
            <span>원본 데이터 <b className="num">{r.dataRows}행</b> · 정리 결과 <b className="num">{r.resultRows}개</b></span>
            <span>「시트 행」은 구글 시트 왼쪽의 행 번호입니다 ({an.headerRow}행은 머리글이라 No 1 = {an.headerRow + 1}행)</span>
            {r.colWarn && <span className="warn-t">{r.colWarn}</span>}
          </>}
        </div>
        <div className="rv-bar">
          <span className="cnt"><i className="dot-b" aria-hidden="true" />막힘 <b className="num" id="cntBlock">{blocks}</b></span>
          <span className="cnt"><i className="dot-w" aria-hidden="true" />경고 <b className="num" id="cntWarn">{warns}</b></span>
          <label className="sw"><input type="checkbox" role="switch" id="onlyIssues" checked={S.onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} /><span>문제만 보기</span></label>
        </div>
        <div className="rv-tw" tabIndex={0} aria-label="원본 대조 표">
          <table className="rv-t">
            <thead><tr><th scope="col" title="구글 시트 왼쪽의 행 번호">시트 행</th><th scope="col">카테고리</th><th scope="col">시술명</th><th scope="col">시술 내용</th><th scope="col">가격 구분</th><th scope="col" className="r">결과 가격</th><th scope="col" className="r">원본 가격</th><th scope="col">상태</th></tr></thead>
            <tbody id="rvBody">{show && <ReviewRows />}</tbody>
          </table>
        </div>
      </div>
      <aside className="sim" id="sim" aria-labelledby="simH">
        <h2 id="simH">시험용 · AI 실수 흉내</h2>
        <p>아직 AI 정리가 연결되지 않았습니다. AI가 할 법한 실수를 일부러 넣어 가격 확인이 잡아내는지 보여 줍니다. 끄면 실수 없이 정리한 결과가 됩니다.</p>
        {MISTAKES.map(([k, t, d]) => <label className="ck" key={k}><input type="checkbox" data-mis={k} checked={S.mistakes[k]} onChange={(e) => setMistake(k, e.target.checked)} /><span><b>{t}</b>{d}</span></label>)}
        <button type="button" className="btn" id="btnRenorm" onClick={() => renormalize()}><Ic name="redo" />원본에서 다시 정리</button>
      </aside>
    </main>
  );
}
function ReviewRows() {
  const r = S.review!, sheet = S.sheet!, an = S.an!;
  const c = an.col, byRow = new Map(an.rows.map((x) => [x.n, x]));
  const issuesBy = new Map<string, Issue[]>();
  r.issues.forEach((i) => { if (!i.itemId) return; issuesBy.set(i.itemId, [...(issuesBy.get(i.itemId) || []), i]); });
  const acked = (x: Issue) => S.acked.has(issueKey(x));
  const rank = (iss: Issue[]) => (iss.some((x) => x.level === 'block') ? 2 : iss.some((x) => x.level === 'warn' && !acked(x)) ? 1 : 0);
  type Line = { it: (typeof sheet.categories)[number]['items'][number]; cat: (typeof sheet.categories)[number]; iss: Issue[]; loose?: undefined } | { loose: Issue; iss: Issue[] };
  const lines: Line[] = sheet.categories.flatMap((cat) => cat.items.map((it) => ({ it, cat, iss: issuesBy.get(it.id) || [] })));
  // 항목에 붙지 않는 문제(결과에서 빠진 행·가격을 읽지 못한 행·가격 열·주석)도 한 줄씩 보여 준다
  r.issues.filter((i) => !i.itemId).forEach((i) => lines.push({ loose: i, iss: [i] }));
  // 원본 행 번호 순서 그대로. 원본에 없는 새 행은 맨 아래. 문제 행은 색으로만 구분한다.
  const rowOf = (L: Line) => (L.loose ? (L.loose.kind === 'column' ? -1 : L.loose.row ?? Infinity) : L.it.sourceRow ?? Infinity);
  lines.sort((a, b) => { const x = rowOf(a), y = rowOf(b); return x === y ? 0 : x - y; });
  const warnActs = (x: Issue, fix: ReactNode) => (acked(x)
    ? <span className="st-ack"><Ic name="check" />확인함 · {x.msg}</span>
    : <><span className="st-w"><Ic name="alert" />{x.msg}</span>{fix}<button type="button" className="btn sm ghost" data-ack={issueKey(x)} onClick={() => ack(issueKey(x))}>이대로 둘게요</button></>);
  const out: ReactNode[] = [];
  for (const L of lines) {
    const k = rank(L.iss), lvl = k === 2 ? 'block' : k === 1 ? 'warn' : 'ok';
    if (S.onlyIssues && lvl === 'ok') continue;
    if (L.loose) {
      const m = L.loose, src = m.row != null ? byRow.get(m.row) : undefined, key = issueKey(m);
      if (m.kind === 'missing') {
        out.push(<tr className="is-block" key={key}><td className="num c-row">{m.row}</td><td className="jp">{src?.cells[c.category]}</td><td className="jp">{m.name}</td><td className="jp muted desc-c">{src?.cells[c.desc]}</td><td /><td className="num r price bad">없음</td><td className="num r src">₩{fmtNum(m.expected as number)}</td><td><div className="st"><span className="st-b"><Ic name="x" />결과에서 빠졌습니다</span><button type="button" className="btn sm" data-fix={key} onClick={() => fixInReview(key)}>원본 행 넣기</button></div></td></tr>);
      } else {
        const st = m.level === 'block' ? <span className="st-b"><Ic name="x" />{m.msg}</span> : warnActs(m, null);
        out.push(<tr className={`is-${lvl}`} key={key}><td className="num c-row">{m.row ?? '—'}</td><td className="jp">{src?.cells[c.category]}</td><td className="jp">{m.name}</td><td className="jp muted desc-c">{src?.cells[c.desc]}</td><td /><td className={'num r price' + (m.kind === 'unread' ? ' bad' : '')}>{m.kind === 'unread' ? '읽지 못함' : ''}</td><td className="num r src">{m.kind === 'unread' ? String(m.expected ?? '') : ''}</td><td><div className="st">{st}</div></td></tr>);
      }
      continue;
    }
    const { it, cat } = L, src = it.sourceRow != null ? byRow.get(it.sourceRow) : undefined;
    const priceIss = L.iss.find((x) => x.kind === 'price'), nameIss = L.iss.find((x) => x.kind === 'name');
    const actions = L.iss.map((x) => {
      const key = issueKey(x);
      const fix = FIX_LABEL[x.kind] ? <button type="button" className="btn sm" data-fix={key} onClick={() => fixInReview(key)}>{FIX_LABEL[x.kind]}</button> : null;
      if (x.level === 'block') return <Fragment key={key}><span className="st-b"><Ic name="x" />{x.msg}</span>{fix}</Fragment>;
      return <Fragment key={key}>{warnActs(x, fix)}</Fragment>;
    });
    out.push(
      <tr className={`is-${lvl}`} key={it.id}><td className="num c-row">{it.sourceRow ?? '새 행'}</td><td className="jp">{cat.title || '—'}</td>
        <td className="jp">{nameIss ? <><span className="diff-a">{it.name}</span><span className="diff-b">원본 {String(nameIss.expected ?? '')}</span></> : it.name}{it.nameKo && <small className="ko">{it.nameKo}</small>}</td>
        <td className="jp muted desc-c">{it.descLines.join(' ')}</td><td><Badge kind={it.badge} /></td>
        <td className={'num r price' + (priceIss ? ' bad' : '')}>₩{fmtNum(it.price)}</td><td className="num r src">{src ? src.cells[c.price] : ''}</td><td><div className="st">{actions.length ? actions : <span className="st-ok">일치</span>}</div></td></tr>,
    );
  }
  if (!out.length) return <tr><td colSpan={8} className="empty">문제가 있는 행이 없습니다. 「문제만 보기」를 끄면 {r.resultRows}개가 모두 보입니다.</td></tr>;
  return <>{out}</>;
}

// ===== 알림 =====
function Toast() {
  const ref = useRef<HTMLDivElement>(null);
  const { msg, on } = S.toast;
  const inDlg = S.dlg != null;
  // 대화상자(맨 위 층)가 열려 있으면 알림이 그 뒤에 가려지므로, 그때만 알림도 맨 위 층으로 올린다
  useEffect(() => {
    const el = ref.current;
    if (!el || !el.showPopover) return;
    if (on && inDlg) { el.setAttribute('popover', 'manual'); try { el.hidePopover(); } catch { /* 닫혀 있었다 */ } el.showPopover(); }
    else if (el.hasAttribute('popover')) { try { el.hidePopover(); } catch { /* 닫혀 있었다 */ } el.removeAttribute('popover'); }
  }, [msg, on, inDlg]);
  return <div className={'toast' + (on ? ' on' : '')} id="toast" ref={ref} role="status" aria-live="polite">{msg}</div>;
}

// ===== 둘러보기 =====
function Tour() {
  const ring = useRef<HTMLDivElement>(null), pop = useRef<HTMLElement>(null);
  const i = S.tourI, on = i >= 0, st = on ? TOUR[i] : null;
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    // 가리키는 곳에 테두리를 두르고, 설명 상자를 그 옆 빈 자리에 놓는다(시안의 tourPlace). 화면이 바뀌어도 따라가게 매 프레임 다시 잰다
    const place = () => {
      const rg = ring.current, pp = pop.current;
      if (!rg || !pp) return;
      const el = tourEl();
      const vw = innerWidth, vh = innerHeight, pw = pp.offsetWidth, ph = pp.offsetHeight;
      if (!el || !el.isConnected || !el.getClientRects().length) {
        rg.style.opacity = '0';
        pp.style.left = Math.round((vw - pw) / 2) + 'px'; pp.style.top = Math.round((vh - ph) / 2) + 'px';
        return;
      }
      const r = el.getBoundingClientRect(), g = 6;
      const L = Math.max(2, r.left - g), T = Math.max(2, r.top - g), R = Math.min(vw - 2, r.right + g), B = Math.min(vh - 2, r.bottom + g);
      Object.assign(rg.style, { opacity: '1', left: L + 'px', top: T + 'px', width: R - L + 'px', height: B - T + 'px' });
      const fitR = R + 12 + pw <= vw - 8, fitL = L - 12 - pw >= 8, fitB = B + 12 + ph <= vh - 8, fitA = T - 12 - ph >= 8;
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));
      let left: number, top: number;
      const side = () => { left = fitR ? R + 12 : L - 12 - pw; top = clamp(r.height > vh * 0.45 ? r.top + 24 : r.top + r.height / 2 - ph / 2, 16, vh - ph - 16); };
      const vert = (below: boolean) => { left = clamp(r.left, 16, vw - pw - 16); top = below ? B + 12 : T - 12 - ph; };
      if (r.height > vh * 0.45 && (fitR || fitL)) side();
      else if (fitB) vert(true);
      else if (fitL || fitR) side();
      else if (fitA) vert(false);
      else { left = (vw - pw) / 2; top = clamp(B + 12, 16, vh - ph - 16); }
      pp.style.left = Math.round(left!) + 'px'; pp.style.top = Math.round(top!) + 'px';
    };
    const loop = () => { place(); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return (
    <div className="tour" id="tour" hidden={!on}>
      <div className="tour-ring" id="tourRing" ref={ring} />
      <section className="tour-pop" id="tourPop" ref={pop} role="dialog" aria-labelledby="tourT" aria-describedby="tourB">
        <h2 id="tourT">{st?.title}</h2>
        <p id="tourB" aria-live="polite">{st?.body()}</p>
        <div className="tour-f"><span className="num" id="tourN">{on ? `${i + 1} / ${TOUR.length}` : ''}</span><span className="sp" />
          <button type="button" className="btn ghost" id="tourEnd" onClick={tourEnd}>그만 보기</button>
          <button type="button" className="btn" id="tourPrev" disabled={i <= 0} onClick={tourPrev}>이전</button>
          <button type="button" className="btn pri" id="tourNext" onClick={tourNext}>{i === TOUR.length - 1 ? '마치기' : '다음'}</button>
        </div>
      </section>
    </div>
  );
}
