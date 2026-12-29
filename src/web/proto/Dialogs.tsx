// 대화상자. PNG 저장·1:1 보기는 화면 시안의 것을 옮겼고, 나머지(새 작업·템플릿·클리닉·지점)는 시안의 대화상자 틀로 새로 만든 것이다.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DESC_MAX, FRAME_INFO, TEMPLATE_KINDS, templateDesc } from '../../shared/kinds.ts';
import { SIZES, sizesFor } from '../../shared/tokens.ts';
import { pageHtml } from '../engine/render.ts';
import { Ic } from './Icons.tsx';
import { exportPageName, exportBranchName } from '../../shared/export-names.ts';
import { CoverPage } from '../components/CoverPage.tsx';
import { ThemePane, Thumb } from './Make.tsx';
import { TemplatePreview } from './Preview.tsx';
import { S, addBranch, addClinic, askConfirm, branchOf, clinicOf, closeDlg, closeFull, createWork, curTemplate, defaultTemplate, doExport, openFull, removeClinic, renameTemplate, runConfirm, saveDesign, setSize, saveTemplate, updateClinic } from './store.ts';

export const fmtSaved = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** 시안과 같은 <dialog>. open이 켜지면 showModal로 연다. 안쪽은 열려 있을 때만 그린다. */
function Dlg({ open, onClose, id, label, className, locked, children }: { open: boolean; onClose: () => void; id: string; label: string; className?: string; locked?: boolean; children: () => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const want = useRef(open);
  useEffect(() => {
    want.current = open;
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  // Esc로 닫히면 상태도 닫는다. 닫으면 안 되는 때(PNG를 만드는 중)에 닫혔으면 다시 연다
  const closed = () => {
    if (!want.current) return;
    onClose();
    window.setTimeout(() => { const d = ref.current; if (want.current && d && !d.open) d.showModal(); }, 0);
  };
  return <dialog ref={ref} id={id} className={className} aria-labelledby={label} onClose={closed} onCancel={(e) => { if (locked) e.preventDefault(); }}>{open && children()}</dialog>;
}
const CloseBtn = ({ id, onClick, disabled }: { id?: string; onClick: () => void; disabled?: boolean }) => <button type="button" className="icb" id={id} aria-label="닫기" disabled={disabled} onClick={onClick}><Ic name="close" /></button>;

export function Dialogs() {
  return (
    <>
      <Dlg open={S.dlg === 'export'} onClose={closeDlg} id="exportDlg" label="expH" locked={S.exporting}>{() => <ExportBody />}</Dlg>
      <Dlg open={!!S.full} onClose={closeFull} id="fullDlg" label="fullH">{() => <FullBody />}</Dlg>
      <Dlg open={S.dlg === 'new'} onClose={closeDlg} id="newDlg" label="newH" className="dlg-m">{() => <NewBody />}</Dlg>
      <Dlg open={S.dlg === 'tpl'} onClose={closeDlg} id="tplDlg" label="tplH" className="dlg-s">{() => <TemplateBody />}</Dlg>
      <Dlg open={S.dlg === 'clinic'} onClose={closeDlg} id="clinicDlg" label="clH" className="dlg-s">{() => <ClinicBody />}</Dlg>
      <Dlg open={S.dlg === 'clinicEdit'} onClose={closeDlg} id="clinicEditDlg" label="clEH" className="dlg-s">{() => <ClinicEditBody />}</Dlg>
      <Dlg open={S.dlg === 'branch'} onClose={closeDlg} id="branchDlg" label="brH" className="dlg-s">{() => <BranchBody />}</Dlg>
      <Dlg open={S.dlg === 'tplDesign'} onClose={closeDlg} id="designDlg" label="designH" className="dlg-m">{() => <DesignBody />}</Dlg>
      <Dlg open={S.dlg === 'tplRename'} onClose={closeDlg} id="renameDlg" label="rnH" className="dlg-s">{() => <RenameTplBody />}</Dlg>
      <Dlg open={S.dlg === 'confirm'} onClose={closeDlg} id="confirmDlg" label="cfH" className="dlg-s">{() => <ConfirmBody />}</Dlg>
    </>
  );
}

// ===== PNG 저장: 파일 목록 · 작은 그림 · 1:1 보기. 「저장」을 누르면 서버가 같은 화면을 찍어 PNG로 만든다 =====
function ExportBody() {
  const groups = sizesFor(S.tpl).map((sz) => ({ sz, pages: S.layout.cover?.[sz] ? [null, ...S.layouts[sz]] : S.layouts[sz] }));
  const [excluded, setExcluded] = useState(new Set<string>());
  const keysFor = (size: string, length: number) => Array.from({ length }, (_, i) => `${size}:${i + 1}`);
  const selected = groups.flatMap(g => keysFor(g.sz, g.pages.length)).filter(key => !excluded.has(key));
  const toggle = (keys: string[], checked: boolean) => {
    S.exportRes = null;
    setExcluded(previous => {
      const next = new Set(previous);
      for (const key of keys) { if (checked) next.delete(key); else next.add(key); }
      return next;
    });
  };
  const warns = groups.flatMap((g) => g.pages.flatMap((p) => p?.warns ?? []));
  const total = groups.reduce((a, g) => a + g.pages.length, 0);
  const allSelected = selected.length === total;
  const res = S.exportRes, busy = S.exporting, blocked = !!S.review?.blocks.length;
  const made = new Map((res?.files || []).map((f) => [`${f.size}:${f.page}`, f])); // 서버가 만든 파일 이름이 기준이다
  return (
    <>
      <header className="dlg-h"><h2 id="expH">PNG 저장 <span className="muted num" id="expCount">{total}장</span></h2><CloseBtn id="expClose" onClick={closeDlg} disabled={busy} /></header>
      <div className="dlg-b" id="expBody">
        {warns.length > 0 && <div className="callout warn" role="status"><Ic name="alert" /><div><b>넘침 경고 {warns.length}건</b><p>{[...new Set(warns.map((w) => w.w))].join(' · ')}</p></div></div>}
        {groups.map((g) => {
          const sz = SIZES[g.sz];
          const keys = keysFor(g.sz, g.pages.length);
          const selectedKeys = keys.filter(key => !excluded.has(key));
          const count = selectedKeys.length;
          return (
            <section className="exp-g" key={g.sz}><h3><label><input type="checkbox" checked={count > 0 && count === keys.length} disabled={busy || !keys.length}
              ref={el => { if (el) el.indeterminate = count > 0 && count < keys.length; }}
              onChange={e => toggle(keys, e.target.checked)} /> {sz.label} 전체 선택</label> <span className="muted num">{sz.w} × {sz.h} px · {g.pages.length}장</span></h3>
              <ol className="exp-list">{g.pages.map((p, i) => {
                const pageIndex = i - Number(!!S.layout.cover?.[g.sz]);
                const f = made.get(keys[i]);
                return (
                  <li key={i}><label><input type="checkbox" disabled={busy} checked={!excluded.has(keys[i])} onChange={e => toggle([keys[i]], e.target.checked)} /> {sz.label} {p ? `${pageIndex + 1}장` : '표지'}</label>{p ? <Thumb size={g.sz} page={p} tw={150} /> : <CoverPage frame={S.tpl} size={g.sz} cover={S.layout.cover} branch={S.sheet?.branch} width={150} />}
                    <span className="exp-f num">{f?.file ?? (!excluded.has(keys[i]) ? exportPageName(branchOf(S.branchId), pageIndex + 1) : '선택 안 됨')}{f?.url && <a href={f.url} download={f.file}>내려받기</a>}</span>
                    <button type="button" className="btn sm" data-full={`${g.sz}:${i}`} onClick={() => openFull(g.sz, pageIndex)}><Ic name="scan" />1:1로 보기</button></li>
                );
              })}</ol>
            </section>
          );
        })}
      </div>
      <footer className="dlg-f">
        <span className="fine" id="expNote">{res
          ? <>PNG {res.files.length}장을 저장했습니다. 저장 폴더: <code id="expDir">{res.dir}</code></>
          : busy ? 'PNG를 만드는 중입니다. 잠시만 기다려 주세요…'
            : !allSelected ? '선택한 PNG를 고른 폴더에 바로 저장합니다.'
            : `IG는 「${exportBranchName(branchOf(S.branchId))}」 폴더에, LINE은 그 안의 「LINE」 폴더에 저장합니다.`}</span>
        <button type="button" className="btn" id="expCancel" disabled={busy} onClick={closeDlg}>닫기</button>
        <button type="button" className="btn pri" id="expSave" disabled={busy || blocked || !selected.length} onClick={() => void doExport(selected, allSelected)}><Ic name="download" />{busy ? 'PNG 만드는 중…' : <>PNG <span className="num" id="expCount2">{selected.length}장</span> 저장</>}</button>
      </footer>
    </>
  );
}
function FullBody() {
  const f = S.full!, p = S.layouts[f.sz][f.i];
  if (!p && f.i !== -1) return null;
  return (
    <>
      <header className="dlg-h"><h2 id="fullH">{SIZES[f.sz].label} {p ? `${f.i + 1}장` : '표지'} <span className="muted num">{SIZES[f.sz].w} × {SIZES[f.sz].h} px · 100%</span></h2><CloseBtn id="fullClose" onClick={closeFull} /></header>
      {p ? <div className="dlg-b full-b" id="fullBody" dangerouslySetInnerHTML={{ __html: pageHtml(S.theme, S.textSizes, S.tpl, f.sz, p, {}) }} /> : <div className="dlg-b full-b" id="fullBody"><CoverPage frame={S.tpl} size={f.sz} cover={S.layout.cover} branch={S.sheet?.branch} /></div>}
    </>
  );
}

// ===== 새 작업: 이름 · 지점 · 종류별 템플릿 카드(미리보기 + 제목 + 틀) =====
function NewBody() {
  const c = clinicOf();
  const f = S.branchFilter;
  const first = typeof f === 'number' ? branchOf(f) : null;
  const month = new Date().getMonth() + 1;
  const [name, setName] = useState(`${first ? (first.nameKo || first.nameJa) + ' ' : ''}${month}월 가격표`);
  const [branchId, setBranchId] = useState<number | null>(first?.id ?? null);
  const [tid, setTid] = useState<number | null>(defaultTemplate()?.id ?? null);
  const [busy, setBusy] = useState(false);
  const branch = branchOf(branchId);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (tid == null || busy) return; setBusy(true); void createWork(name, tid, branchId).then(() => setBusy(false)); }} style={{ display: 'contents' }}>
      <header className="dlg-h"><h2 id="newH">새 작업 <span className="muted">{c?.name}{branch && <> · <span className="jp">{branch.nameJa}</span></>}</span></h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b">
        <div className="new-top">
          <label className="field"><span>작업 이름</span><input id="newName" value={name} autoComplete="off" autoFocus required onChange={(e) => setName(e.target.value)} /></label>
          {S.branches.length > 0 && (
            <label className="field"><span>지점</span>
              <select id="newBranch" className="selbox" value={branchId ?? ''} onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">지점 없음</option>
                {S.branches.map((b) => <option key={b.id} value={b.id}>{b.nameJa}{b.nameKo ? ` · ${b.nameKo}` : ''}</option>)}
              </select>
            </label>
          )}
        </div>
        <fieldset className="tpl-pick"><legend>템플릿</legend>
          {TEMPLATE_KINDS.map((k) => {
            const list = S.templates.filter((t) => t.kind === k.key);
            return (
              <div className="tpl-kind" key={k.key} data-kind={k.key}>
                <h3>{k.label} <span className="num muted">{k.ready ? `${list.length}개` : '추후'}</span></h3>
                {!list.length ? <p className="fine">{k.ready ? '이 종류의 템플릿이 없습니다.' : k.note}</p> : (
                  <div className="tcards">{list.map((t) => (
                    <label className="tcard" key={t.id} data-tpl={t.name}>
                      <input type="radio" name="newTpl" value={t.id} checked={tid === t.id} onChange={() => setTid(t.id)} />
                      <span className="tcard-pv"><TemplatePreview t={t} /></span>
                      <span className="tcard-t">{t.name}<small className="tcard-d">{templateDesc(t)}</small><small>틀 {t.frame.toUpperCase()} · {t.builtin ? '기본' : '내 템플릿'}</small></span>
                    </label>
                  ))}</div>
                )}
              </div>
            );
          })}
        </fieldset>
      </div>
      <footer className="dlg-f"><span className="fine">템플릿의 틀·색·배경·글자 크기를 복사해 시작합니다. 틀은 작업 안에서 바꾸지 않습니다. 나중에 템플릿을 고쳐도 이 작업의 디자인은 바뀌지 않습니다.</span><button type="button" className="btn" onClick={closeDlg}>취소</button><button type="submit" className="btn pri" disabled={tid == null || busy}>만들기</button></footer>
    </form>
  );
}
/** 이 클리닉에서 안 쓰는 이름: 「이름 2」, 「이름 3」… */
function freeName(base: string) {
  const taken = new Set(S.templates.map((t) => t.name));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}
/**
 * 「선택한 템플릿」 칸의 저장 창(2026-12-10): 이름·설명을 고쳐 새 템플릿으로 저장하거나, 이 작업의 템플릿에 덮어쓴다.
 * 덮어쓰기는 이 작업의 템플릿이 내 템플릿이고 틀이 같을 때만 된다(기본 템플릿은 덮어쓸 수 없다).
 */
function TemplateBody() {
  const cur = curTemplate();
  const fit = !!cur && cur.frame === S.tpl;
  const canOverwrite = fit && !cur.builtin;
  const base = cur?.name ?? '새 템플릿';
  const suggest = freeName(base);
  const [mode, setMode] = useState<'new' | 'over'>('new');
  const [name, setName] = useState(suggest);
  const [nameTouched, setNameTouched] = useState(false);
  const [desc, setDesc] = useState(fit ? templateDesc(cur) : FRAME_INFO[S.tpl].desc);
  const [busy, setBusy] = useState(false);
  // 이름을 손대지 않았으면 고른 곳에 맞는 이름을 넣어 준다(새로 저장 → 겹치지 않는 이름, 덮어쓰기 → 지금 이름)
  const pick = (m: 'new' | 'over') => { setMode(m); if (!nameTouched) setName(m === 'over' && cur ? cur.name : suggest); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (busy) return; setBusy(true); void saveTemplate(name, desc, mode === 'over' && cur ? cur.id : undefined).then(() => setBusy(false)); }} style={{ display: 'contents' }}>
      <header className="dlg-h"><h2 id="tplH">템플릿 저장 <span className="muted">틀 {S.tpl.toUpperCase()} · {FRAME_INFO[S.tpl].title}</span></h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b">
        <label className="field"><span>템플릿 이름</span><input id="tplName" value={name} autoComplete="off" autoFocus required maxLength={200} placeholder="예: 블리비 템플릿1" onChange={(e) => { setName(e.target.value); setNameTouched(true); }} /></label>
        <label className="field"><span>설명 한 줄 (선택 · 비우면 「{FRAME_INFO[S.tpl].desc}」)</span><input id="tplDesc" value={desc} autoComplete="off" maxLength={DESC_MAX} placeholder={FRAME_INFO[S.tpl].desc} onChange={(e) => setDesc(e.target.value)} /></label>
        <fieldset className="branches"><legend>저장할 곳</legend>
          <label className="chip"><input type="radio" name="tplMode" checked={mode === 'new'} onChange={() => pick('new')} /><span>새 템플릿으로 저장</span></label>
          {canOverwrite
            ? <label className="chip"><input type="radio" name="tplMode" checked={mode === 'over'} onChange={() => pick('over')} /><span>「{cur.name}」에 덮어쓰기</span></label>
            : <p className="fine" id="tplNoOver">{!cur ? '이 작업의 템플릿이 지워져 새 템플릿으로만 저장할 수 있습니다.' : cur.builtin ? `「${cur.name}」은 기본 템플릿이라 덮어쓸 수 없습니다.` : `「${cur.name}」은 틀이 달라 덮어쓸 수 없습니다.`}</p>}
        </fieldset>
      </div>
      <footer className="dlg-f"><span className="fine">{mode === 'over'
        ? `「${cur?.name}」의 이름·설명을 바꾸고 디자인을 이 작업의 것으로 바꿉니다. 이 템플릿을 쓰는 다른 작업에도 바뀐 이름·설명이 보이고, 그 작업들의 디자인은 그대로입니다.`
        : '이름·설명과 지금 작업의 색·배경·뱃지·주석 위치·글자 크기를 저장합니다. 시트 내용과 가격, 페이지 배치는 들어가지 않습니다.'}</span>
        <button type="button" className="btn" onClick={closeDlg}>취소</button><button type="submit" className="btn pri" disabled={busy}>저장</button></footer>
    </form>
  );
}
function ClinicBody() {
  const [name, setName] = useState('');
  const [ja, setJa] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (busy) return; setBusy(true); void addClinic(name, ja).then(() => setBusy(false)); }} style={{ display: 'contents' }}>
      <header className="dlg-h"><h2 id="clH">클리닉 추가</h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b">
        <label className="field"><span>클리닉 이름</span><input id="clinicName" value={name} autoComplete="off" autoFocus required placeholder="예: 블리비" onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>일본어·영문 이름 (선택 · 작업 이름과 파일 이름 앞에 붙습니다)</span><input id="clinicJa" value={ja} autoComplete="off" placeholder="예: velyB" onChange={(e) => setJa(e.target.value)} /></label>
      </div>
      <footer className="dlg-f"><span className="fine">새 클리닉도 기본 템플릿 3개로 바로 시작할 수 있습니다.</span><button type="button" className="btn" onClick={closeDlg}>취소</button><button type="submit" className="btn pri" disabled={busy}>추가</button></footer>
    </form>
  );
}
function ClinicEditBody() {
  const c = clinicOf();
  const [name, setName] = useState(c?.name ?? '');
  const [ja, setJa] = useState(c?.nameJa ?? '');
  const [busy, setBusy] = useState(false);
  const n = S.projects.length; // 클리닉 목록의 작업 수는 켤 때 읽은 값이라 낡을 수 있다. 작업 목록은 홈에 올 때마다 다시 읽는다
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (busy) return; setBusy(true); void updateClinic(name, ja).then(() => setBusy(false)); }} style={{ display: 'contents' }}>
      <header className="dlg-h"><h2 id="clEH">클리닉 이름 바꾸기</h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b">
        <label className="field"><span>클리닉 이름</span><input id="clinicEditName" value={name} autoComplete="off" autoFocus required onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>일본어·영문 이름 (선택)</span><input id="clinicEditJa" value={ja} autoComplete="off" onChange={(e) => setJa(e.target.value)} /></label>
      </div>
      <footer className="dlg-f">
        <button type="button" className="btn sm ghost" id="btnDelClinic" disabled={busy || n > 0} title={n > 0 ? `작업이 ${n}개 남아 있어 지울 수 없습니다` : '이 클리닉과 그 템플릿·지점을 지웁니다'} onClick={() => askConfirm({ title: '클리닉 지우기', body: `클리닉 「${c?.name}」을 지울까요?`, note: '이 클리닉의 템플릿과 지점도 함께 지워지며 되돌릴 수 없습니다.', verb: '클리닉 지우기', run: removeClinic })}>클리닉 지우기</button>
        <span className="sp" /><button type="button" className="btn" onClick={closeDlg}>취소</button><button type="submit" className="btn pri" disabled={busy}>저장</button>
      </footer>
    </form>
  );
}
function BranchBody() {
  const c = clinicOf();
  const [ja, setJa] = useState('');
  const [ko, setKo] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (busy) return; setBusy(true); void addBranch(ja, ko).then(() => setBusy(false)); }} style={{ display: 'contents' }}>
      <header className="dlg-h"><h2 id="brH">지점 추가 <span className="muted">{c?.name}</span></h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b">
        <label className="field"><span>지점 이름 (시트에 적힌 그대로 · 일본어)</span><input id="branchJa" className="jp" value={ja} autoComplete="off" autoFocus required placeholder="예: 江南駅店" onChange={(e) => setJa(e.target.value)} /></label>
        <label className="field"><span>한국어 이름 (선택 · 새 작업 이름에 씁니다)</span><input id="branchKo" value={ko} autoComplete="off" placeholder="예: 강남역점" onChange={(e) => setKo(e.target.value)} /></label>
      </div>
      <footer className="dlg-f"><span className="fine">시트의 지점 열과 같은 이름이면 시트를 넣을 때 그 지점 행이 먼저 골라집니다.</span><button type="button" className="btn" onClick={closeDlg}>취소</button><button type="submit" className="btn pri" disabled={busy}>추가</button></footer>
    </form>
  );
}
/** 지우기 확인: 제목 · 결과 한 줄 · 취소 / 지우기 */
function ConfirmBody() {
  const c = S.confirm;
  if (!c) return null;
  return (
    <>
      <header className="dlg-h"><h2 id="cfH">{c.title}</h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b cf-b"><p>{c.body}</p>{c.note && <p>{c.note}</p>}</div>
      <footer className="dlg-f"><span className="sp" /><button type="button" className="btn" onClick={closeDlg} autoFocus>취소</button><button type="button" className="btn stop" id="confirmRun" onClick={runConfirm}>{c.verb}</button></footer>
    </>
  );
}
function DesignBody() {
  const [busy, setBusy] = useState(false);
  const page = S.layouts[S.size][0];
  return <>
    <header className="dlg-h"><h2 id="designH">{curTemplate()?.name} · 디자인 수정</h2></header>
    <div className="dlg-b design-body" inert={busy}>
      <aside>{page && <Thumb size={S.size} page={page} tw={220} />}</aside>
      <div id="paneTheme">
        <div className="tf"><span className="tf-l">크기</span><span className="tf-c">{sizesFor(S.tpl).map((size) =>
          <button key={size} className="btn sm" aria-pressed={size === S.size} onClick={() => setSize(size)}>{SIZES[size].label}</button>)}</span></div>
        <ThemePane />
      </div>
    </div>
    <footer className="dlg-f"><button className="btn" onClick={closeDlg} disabled={busy}>취소</button>
      <button className="btn pri" disabled={busy} onClick={() => { setBusy(true); void saveDesign().finally(() => setBusy(false)); }}>디자인 저장</button></footer>
  </>;
}

function RenameTplBody() {
  const t = S.renameTpl;
  const [name, setName] = useState(t?.name ?? '');
  const [desc, setDesc] = useState(t ? templateDesc(t) : '');
  const [busy, setBusy] = useState(false);
  if (!t) return null;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (busy) return; setBusy(true); void renameTemplate(t.id, name, desc).then(() => setBusy(false)); }} style={{ display: 'contents' }}>
      <header className="dlg-h"><h2 id="rnH">이름·설명 바꾸기 <span className="muted">틀 {t.frame.toUpperCase()} · {FRAME_INFO[t.frame].title}</span></h2><CloseBtn onClick={closeDlg} /></header>
      <div className="dlg-b">
        <label className="field"><span>템플릿 이름</span><input id="renameTplName" value={name} autoComplete="off" autoFocus required maxLength={200} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>설명 한 줄 (선택 · 비우면 「{FRAME_INFO[t.frame].desc}」)</span><input id="renameTplDesc" value={desc} autoComplete="off" maxLength={DESC_MAX} placeholder={FRAME_INFO[t.frame].desc} onChange={(e) => setDesc(e.target.value)} /></label>
      </div>
      <footer className="dlg-f"><span className="fine">이 템플릿을 쓰는 작업의 「선택한 템플릿」 칸에도 바뀐 이름·설명이 보입니다. 작업 이름과 디자인은 바뀌지 않습니다.</span><button type="button" className="btn" onClick={closeDlg}>취소</button><button type="submit" className="btn pri" disabled={busy}>저장</button></footer>
    </form>
  );
}
