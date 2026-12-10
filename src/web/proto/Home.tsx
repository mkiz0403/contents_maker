// 작업 목록 화면: 클리닉 → 지점 → 작업 카드(미리보기·이름·최근 수정일). 템플릿 탭에서 종류별 템플릿을 복사·이름 바꾸기·지우기.
// 편집 화면(ProtoApp의 3단계)은 그대로 두고 그 앞에 붙는다. 사용자 결정(2026-12-10): 카드 격자형, 앱은 이 화면에서 시작.
import { useState } from 'react';
import { FRAME_INFO, TEMPLATE_KINDS, templateDesc } from '../../shared/kinds.ts';
import type { ProjectSummary, Template } from '../../shared/types.ts';
import { fmtSaved } from './Dialogs.tsx';
import { Ic } from './Icons.tsx';
import { ProjectPreview, sampleSheet, TemplatePreview } from './Preview.tsx';
import { S, after, askConfirm, branchOf, clinicOf, copyWork, renameWork, deleteWork, duplicateTemplate, filteredProjects, openDlg, openProject, openRenameTpl, openTemplateDesign, removeTemplate, setHomeTab } from './store.ts';

export const frameWord = (f: Template['frame']) => `틀 ${f.toUpperCase()} · ${FRAME_INFO[f].title}`;

export function Home() {
  const c = clinicOf();
  const works = filteredProjects();
  const f = S.branchFilter;
  const where = f === 'all' ? '모든 지점' : f === 'none' ? '지점 없음' : branchOf(f)?.nameJa ?? '';
  const last = works[0]?.updatedAt;
  return (
    <main className="home" id="home" aria-label="작업 목록">
      <header className="board-h">
        <div className="tabs" role="tablist" aria-label="보기" onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = S.homeTab === 'works' ? 'templates' : 'works'; setHomeTab(t); after(() => document.getElementById(t === 'works' ? 'tabWorks' : 'tabTemplates')?.focus()); }
        }}>
          <button type="button" role="tab" id="tabWorks" aria-selected={S.homeTab === 'works'} aria-controls="board" tabIndex={S.homeTab === 'works' ? 0 : -1} onClick={() => setHomeTab('works')}>작업 <span className="num muted">{works.length}</span></button>
          <button type="button" role="tab" id="tabTemplates" aria-selected={S.homeTab === 'templates'} aria-controls="board" tabIndex={S.homeTab === 'templates' ? 0 : -1} onClick={() => setHomeTab('templates')}>템플릿 <span className="num muted">{S.templates.length}</span></button>
        </div>
        <p className="board-ctx" id="boardCtx">
          {c ? <>
            <b>{c.name}</b>{S.branches.length > 0 && <> · {typeof f === 'number' ? <span className="jp">{where}</span> : where}</>}
            {S.homeTab === 'works'
              ? <> · 작업 <span className="num">{works.length}</span>개{last && <> · 최근 수정 <span className="num">{fmtSaved(last)}</span></>}</>
              : <> · 템플릿 <span className="num">{S.templates.length}</span>개 · 종류는 코드가 정하고, 각 종류 안에서 템플릿을 늘립니다</>}
          </> : '클리닉을 먼저 추가하세요'}
        </p>
        <button type="button" className="btn pri" id="btnNewWork" disabled={!c || S.tourI >= 0} onClick={() => openDlg('new')}><Ic name="plus" />새 작업</button>
      </header>
      <section className="board" id="board" role="tabpanel" aria-labelledby={S.homeTab === 'works' ? 'tabWorks' : 'tabTemplates'}>
        {S.homeTab === 'works' ? <Works works={works} /> : <Templates />}
      </section>
    </main>
  );
}

function Works({ works }: { works: ProjectSummary[] }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const c = clinicOf();
  if (!c) return <div className="board-empty"><p>아직 클리닉이 없습니다.</p><button type="button" className="btn" onClick={() => openDlg('clinic')}><Ic name="plus" />클리닉 추가</button></div>;
  if (!works.length) {
    const f = S.branchFilter;
    const where = f === 'all' ? `${c.name}에` : f === 'none' ? `${c.name}의 지점 없는 작업이` : <><span className="jp">{branchOf(f)?.nameJa}</span>에</>;
    return (
      <div className="board-empty">
        <p>{where} 저장한 작업이 아직 없습니다.</p>
        <p className="fine">「새 작업」에서 템플릿을 고르면 시트 넣기 → 가격 확인 → 만들기 순서로 이어집니다.</p>
        <button type="button" className="btn pri" onClick={() => openDlg('new')}><Ic name="plus" />새 작업</button>
      </div>
    );
  }
  return (
    <ol className="cards" id="works">
      {works.map((p) => (
        <li key={p.id}>
          <article className="wcard" data-work={p.name} data-id={p.id}>
            <button type="button" className="wcard-pv" aria-label={`「${p.name}」 열기`} onClick={() => void openProject(p.id)}><ProjectPreview p={p} /></button>
            <div className="wcard-b">
              {editing === p.id ? <form className="work-rename" onSubmit={async e => {
                e.preventDefault();
                if (busy || !name.trim()) return;
                setBusy(true);
                try { if (await renameWork(p.id, name.trim())) setEditing(null); }
                finally { setBusy(false); }
              }}>
                <input aria-label="작업명" autoFocus value={name} maxLength={200} onChange={e => setName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Escape' && !busy) setEditing(null); }} />
                <button className="btn sm" disabled={busy || !name.trim()}>저장</button>
                <button type="button" className="btn sm ghost" disabled={busy} onClick={() => setEditing(null)}>취소</button>
              </form> : <h3 className="wcard-t"><button type="button" className="lnk" onClick={() => void openProject(p.id)}>{p.name}</button></h3>}
              <p className="wcard-m">
                {p.branchId == null ? '지점 없음' : branchOf(p.branchId)?.nameKo?.trim() || '한글 지점명 미등록'} · {' '}
                {p.templateName ? `「${p.templateName}」 · ` : ''}틀 {p.frame.toUpperCase()} · {p.hasSheet ? <><span className="num">{p.itemCount}</span>개</> : '시트 없음'}
              </p>
              <p className="wcard-d"><time aria-label={`최근 수정 ${fmtSaved(p.updatedAt)}`} className="num" dateTime={p.updatedAt}>{fmtSaved(p.updatedAt)}</time></p>
              <div className="wcard-a">
                {editing !== p.id && <button type="button" className="btn sm ghost" disabled={busy} onClick={() => { setName(p.name); setEditing(p.id); }}>작업명 수정</button>}
                <button type="button" className="btn sm ghost" onClick={() => void copyWork(p.id)}>복사</button>
                <button type="button" className="btn sm ghost" onClick={() => askConfirm({ title: '작업 지우기', body: `「${p.name}」 작업을 지울까요?`, note: '시트 내용과 배치·PNG 기록이 함께 지워지며 되돌릴 수 없습니다.', verb: '지우기', run: () => deleteWork(p.id) })}>지우기</button>
              </div>
            </div>
          </article>
        </li>
      ))}
    </ol>
  );
}

function Templates() {
  return (
    <div className="kinds">
      {TEMPLATE_KINDS.map((k) => {
        const list = S.templates.filter((t) => t.kind === k.key);
        return (
          <section className="kind" key={k.key} data-kind={k.key} aria-labelledby={`kind-${k.key}`}>
            <h2 className="kind-h" id={`kind-${k.key}`}>{k.key === 'menu' ? '템플릿' : k.label} <span className="num muted">{k.ready ? `${list.length}개` : '추후'}</span><span className="kind-n">{k.note}</span></h2>
            {list.length
              ? <ol className="cards">{list.map((t) => <TemplateCard key={t.id} t={t} />)}</ol>
              : !k.ready
                ? <p className="kind-soon">아직 이 종류의 디자인 틀이 없습니다. 개발자가 코드로 틀을 더하면 여기에서 템플릿을 만들 수 있습니다.</p>
                : <p className="kind-soon">이 종류의 템플릿이 없습니다.</p>}
          </section>
        );
      })}
    </div>
  );
}
function TemplateCard({ t }: { t: Template }) {
  return (
    <li>
      <article className="wcard" data-tpl={t.name} data-id={t.id}>
        <div className="wcard-pv"><TemplatePreview t={t} /></div>
        <div className="wcard-b">
          <h3 className="wcard-t">{t.name}</h3>
          <p className="wcard-m tpl-desc" title={templateDesc(t)}>{templateDesc(t)}</p>
          <p className="wcard-m">{frameWord(t.frame)}</p>
          <p className="wcard-d">{t.builtin ? <span className="tag">기본 · 모든 클리닉</span> : <><span className="muted">수정</span> <time className="num" dateTime={t.updatedAt}>{fmtSaved(t.updatedAt)}</time></>}</p>
          <div className="wcard-a">
            <button type="button" className="btn sm ghost" title={t.builtin ? '복사본은 이 클리닉의 템플릿이 되어 이름을 바꾸거나 지울 수 있습니다' : undefined} onClick={() => void duplicateTemplate(t.id)}>복사</button>
            <button type="button" className="btn sm" onClick={() => void openTemplateDesign(t, sampleSheet(t.frame))}>디자인 수정</button>
            <button type="button" className="btn sm ghost" onClick={() => openRenameTpl(t)}>이름·설명 바꾸기</button>
            {!t.builtin &&
              <button type="button" className="btn sm ghost" onClick={() => askConfirm({ title: '템플릿 지우기', body: `템플릿 「${t.name}」을 지울까요?`, note: '이 템플릿으로 만든 작업은 그대로 남습니다. 되돌릴 수 없습니다.', verb: '지우기', run: () => removeTemplate(t.id) })}>지우기</button>
            }
          </div>
        </div>
      </article>
    </li>
  );
}
