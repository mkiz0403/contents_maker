import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../src/server/store/db.ts';
import { createStore, StoreError } from '../src/server/store/repo.ts';
import { THEME_VELYB_WINTER as _a } from '../src/shared/defaults.ts';
import { defaultTextSizes } from '../src/shared/tokens.ts';

function fresh() {
  const dir = mkdtempSync(join(tmpdir(), 'pc-store-'));
  const file = join(dir, 'app.db');
  const db = openDb(file);
  const store = createStore(db);
  store.seed();
  return { dir, file, db, store };
}

describe('SQLite 저장소', () => {
  it('빈 폴더에서 파일이 생기고 시드가 한 번만 들어간다', () => {
    const { file, store, db } = fresh();
    expect(existsSync(file)).toBe(true);
    store.seed();
    expect(store.listClinics().map((c) => c.name)).toEqual(['블리비', 'THE CELL']);
    const velyb = store.listClinics()[0];
    expect(store.listBranches(velyb.id).map((b) => b.nameJa)).toEqual(['江南駅店', '明洞店', '弘大店']);
    expect(store.listTemplates(velyb.id).map((t) => `${t.name}:${t.frame}`)).toEqual(['블리비 겨울:a', '블리비 가을:b', '더셀 12월:c']);
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[]).map((r) => r.name);
    expect(tables).toEqual(['assets', 'branches', 'clinics', 'projects', 'templates']);
  });

  it('홍대 작업에서 명동 시트를 저장하면 목록·다시 열기·복사에 명동 지점이 쓰인다', () => {
    const { store, db, file } = fresh();
    const clinic = store.listClinics()[0];
    const [, myeongdong, hongdae] = store.listBranches(clinic.id);
    const p = store.createProject(clinic.id, store.listTemplates(clinic.id)[0].id, '12월 가격표', hongdae.id);
    const sheet = { clinic: clinic.name, branch: myeongdong.nameJa, priceColumn: null, footnotes: [], categories: [] };
    expect(store.updateProject(p.id, { sheet }).branchId).toBe(myeongdong.id);

    // 이전 버전에서 홍대점에 연결한 명동 시트도 다시 열면 바로잡는다.
    db.prepare('UPDATE projects SET branch_id = ? WHERE id = ?').run(hongdae.id, p.id);
    db.exec('PRAGMA user_version = 3');
    db.close();
    const reopened = openDb(file);
    const current = createStore(reopened);
    expect(current.listProjects(clinic.id)[0].branchId).toBe(myeongdong.id);
    expect(current.getProject(p.id).sheet).toEqual(sheet);
    expect(current.copyProject(p.id).branchId).toBe(myeongdong.id);
    reopened.close();
  });

  it('다시 열어도 자료가 남는다', () => {
    const { file, store, db } = fresh();
    const c = store.createClinic('새 클리닉', null);
    db.close();
    const again = createStore(openDb(file));
    expect(again.getClinic(c.id).name).toBe('새 클리닉');
  });

  it('작업은 템플릿을 복사해 가지며, 템플릿을 고쳐도 먼저 만든 작업은 그대로다', () => {
    const { store } = fresh();
    const clinic = store.listClinics()[0];
    const base = store.listTemplates(clinic.id)[0];
    const mine = store.copyTemplate(base.id, clinic.id, '겨울 2');
    const p = store.createProject(clinic.id, mine.id, '강남역점 12월');
    expect(p.theme.band).toBe('#195A9E');
    expect(p.textSizes.sizes.ig.name).toBe(28);
    const ts = structuredClone(mine.textSizes); ts.sizes.ig.name = 22;
    store.updateTemplate(mine.id, { theme: { ...mine.theme, band: '#000000' }, textSizes: ts });
    const again = store.getProject(p.id);
    expect(again.theme.band).toBe('#195A9E');
    expect(again.textSizes.sizes.ig.name).toBe(28);
    // 고친 템플릿으로 새 작업을 만들면 새 값이 들어간다
    expect(store.createProject(clinic.id, mine.id, '1월').textSizes.sizes.ig.name).toBe(22);
  });

  it('작업을 고쳐 템플릿으로 저장하면 그 값이 템플릿에 들어간다', () => {
    const { store } = fresh();
    const clinic = store.listClinics()[0];
    const base = store.listTemplates(clinic.id)[0];
    const p = store.createProject(clinic.id, base.id, '작업');
    const ts = structuredClone(p.textSizes); ts.sizes.line.price = 40;
    store.updateProject(p.id, { theme: { ...p.theme, band: '#112233' }, textSizes: ts });
    const t = store.saveAsTemplate(p.id, '내 겨울');
    expect(t.builtin).toBe(false);
    expect(t.theme.band).toBe('#112233');
    expect(t.textSizes.sizes.line.price).toBe(40);
    expect(() => store.saveAsTemplate(p.id, '내 겨울')).toThrow(/이미 있습니다/);
    expect(() => store.saveAsTemplate(p.id, '', base.id)).toThrow(/기본 템플릿/);
    store.updateProject(p.id, { theme: { ...p.theme, band: '#445566' } });
    expect(store.saveAsTemplate(p.id, '', t.id).theme.band).toBe('#445566');
  });

  it('템플릿 설명 한 줄: 기본 템플릿은 틀 설명, 만들기·복사·고치기·저장을 따라간다', () => {
    const { store } = fresh();
    const clinic = store.listClinics()[0];
    const base = store.listTemplates(clinic.id);
    expect(base.map((t) => t.description)).toEqual(['카테고리 띠가 있는 템플릿', '항목마다 카드가 있는 템플릿', '2단 리스트 템플릿']);
    store.seed(); // 켤 때마다 다시 맞춰도 같다
    expect(store.getTemplate(base[0].id).description).toBe('카테고리 띠가 있는 템플릿');
    const made = store.createTemplate(clinic.id, '설명 시험', 'a', base[0].theme, base[0].textSizes, 'menu', '  띠가   있는\n템플릿 ');
    expect(made.description).toBe('띠가 있는 템플릿'); // 공백·줄바꿈은 한 칸으로
    expect(store.copyTemplate(made.id, clinic.id).description).toBe('띠가 있는 템플릿');
    expect(store.updateTemplate(made.id, { name: '설명 시험 고침' }).description).toBe('띠가 있는 템플릿'); // 설명을 안 주면 그대로
    expect(store.updateTemplate(made.id, { description: '' }).description).toBe('');
    expect(() => store.updateTemplate(made.id, { description: 'x'.repeat(81) })).toThrow(/80자/);
    expect(store.updateTemplate(base[0].id, { description: '기본 설명 수정' }).description).toBe('기본 설명 수정');
  });

  it('템플릿으로 저장하면 작업이 저장한 템플릿을 가리키고, 덮어쓰기는 이름·설명도 바꾼다', () => {
    const { store } = fresh();
    const clinic = store.listClinics()[0];
    const base = store.listTemplates(clinic.id)[0];
    const p = store.createProject(clinic.id, base.id, '작업');
    expect(p.templateId).toBe(base.id);
    const t1 = store.saveAsTemplate(p.id, '블리비 템플릿1', undefined, '카테고리 띠 · 글자 작게');
    expect(t1).toMatchObject({ name: '블리비 템플릿1', description: '카테고리 띠 · 글자 작게', frame: 'a', builtin: false });
    expect(store.getProject(p.id).templateId).toBe(t1.id);
    expect(store.listProjects(clinic.id)[0].templateName).toBe('블리비 템플릿1');
    // 같은 템플릿을 쓰는 다른 작업
    const other = store.createProject(clinic.id, t1.id, '다른 작업');
    // 덮어쓰기: 이름·설명·디자인을 바꾼다. 다른 작업의 디자인은 그대로, 이름은 새 이름으로 보인다
    store.updateProject(p.id, { theme: { ...p.theme, band: '#010203' } });
    const t2 = store.saveAsTemplate(p.id, '블리비 템플릿1 고침', t1.id, '새 설명');
    expect(t2).toMatchObject({ id: t1.id, name: '블리비 템플릿1 고침', description: '새 설명' });
    expect(t2.theme.band).toBe('#010203');
    expect(store.getProject(other.id).theme.band).toBe(p.theme.band);
    expect(store.listProjects(clinic.id).find((x) => x.id === other.id)?.templateName).toBe('블리비 템플릿1 고침');
    // 덮어쓸 때 이름을 비우거나 설명을 안 주면 그대로 둔다
    expect(store.saveAsTemplate(p.id, '', t1.id)).toMatchObject({ name: '블리비 템플릿1 고침', description: '새 설명' });
    // 덮어쓰며 다른 템플릿과 같은 이름으로는 못 바꾼다. 실패하면 작업도 그대로 가리킨다
    expect(() => store.saveAsTemplate(p.id, '블리비 가을', t1.id)).toThrow(/이미 있습니다/);
    expect(() => store.saveAsTemplate(p.id, '블리비 템플릿1 고침')).toThrow(/이미 있습니다/);
    expect(store.getProject(p.id).templateId).toBe(t1.id);
  });

  it('덮어쓰기는 이 작업의 템플릿에만 된다: 다른 내 템플릿 · 다른 틀 · 다른 클리닉 · 기본 템플릿은 409', () => {
    const { store } = fresh();
    const [velyb, cell] = store.listClinics();
    const base = store.listTemplates(velyb.id);
    const p = store.createProject(velyb.id, base[0].id, '작업');
    const own = store.saveAsTemplate(p.id, '내 것');
    const other = store.copyTemplate(base[0].id, velyb.id, '다른 내 템플릿'); // 같은 클리닉 · 같은 틀
    const frameB = store.copyTemplate(base[1].id, velyb.id, '틀 B 템플릿');
    const cellA = store.copyTemplate(base[0].id, cell.id, '더셀 쪽 틀 A');
    const status = (fn: () => unknown) => { try { fn(); return 0; } catch (e) { return e instanceof StoreError ? `${e.status} ${e.message}` : String(e); } };
    expect(status(() => store.saveAsTemplate(p.id, '', other.id))).toMatch(/^409 이 작업의 템플릿에만/);
    expect(status(() => store.saveAsTemplate(p.id, '', frameB.id))).toMatch(/^409 디자인 틀이 다른/);
    expect(status(() => store.saveAsTemplate(p.id, '', cellA.id))).toMatch(/^409 다른 클리닉/);
    expect(status(() => store.saveAsTemplate(p.id, '', base[0].id))).toMatch(/^409 기본 템플릿/);
    expect(store.getTemplate(other.id).name).toBe('다른 내 템플릿'); // 막힌 덮어쓰기는 아무것도 바꾸지 않는다
    expect(store.getProject(p.id).templateId).toBe(own.id);
    expect(store.saveAsTemplate(p.id, '', own.id).id).toBe(own.id);
  });

  it('기본 템플릿은 디자인을 수정하고 재시작 뒤에도 유지한다', () => {
    const { store } = fresh();
    const clinic = store.listClinics()[0];
    const base = store.listTemplates(clinic.id)[0];
    const theme = { ...base.theme, price: '#123456' };
    store.updateTemplate(base.id, { theme, name: '공용 겨울', description: '겨울 행사' });
    store.seed();
    expect(store.getTemplate(base.id).theme.price).toBe('#123456');
    expect(store.getTemplate(base.id)).toMatchObject({ name: '공용 겨울', description: '겨울 행사' });
    expect(store.listTemplates(clinic.id).filter(t => t.builtin)).toHaveLength(3);
    expect(() => store.deleteTemplate(base.id)).toThrow(StoreError);
    const copy = store.copyTemplate(base.id, clinic.id);
    expect(copy.name).toBe('공용 겨울 2');
    expect(copy.builtin).toBe(false);
  });

  it('다른 클리닉의 템플릿·작업은 목록에 보이지 않고, 다른 클리닉으로 복사할 수 있다', () => {
    const { store } = fresh();
    const [velyb, cell] = store.listClinics();
    const mine = store.copyTemplate(store.listTemplates(velyb.id)[0].id, velyb.id, '블리비 전용');
    store.createProject(velyb.id, mine.id, '블리비 작업');
    expect(store.listTemplates(cell.id).some((t) => t.name === '블리비 전용')).toBe(false);
    expect(store.listProjects(cell.id)).toEqual([]);
    expect(() => store.createProject(cell.id, mine.id, 'x')).toThrow(/다른 클리닉/);
    const moved = store.copyTemplate(mine.id, cell.id);
    expect(store.listTemplates(cell.id).some((t) => t.id === moved.id)).toBe(true);
  });

  it('작업이 남은 클리닉은 지울 수 없고, 비우면 지워진다', () => {
    const { store } = fresh();
    const c = store.createClinic('임시', null);
    const p = store.createProject(c.id, store.listTemplates(c.id)[0].id, '작업');
    expect(() => store.deleteClinic(c.id)).toThrow(/남아 있어/);
    store.deleteProject(p.id);
    store.deleteClinic(c.id);
    expect(store.listClinics().some((x) => x.id === c.id)).toBe(false);
    // 기본 템플릿은 클리닉을 지워도 남는다
    expect(store.listTemplates(store.listClinics()[0].id).filter((t) => t.builtin)).toHaveLength(3);
  });

  it('같은 이름의 클리닉·지점은 두 번 만들어지지 않는다', () => {
    const { store } = fresh();
    expect(() => store.createClinic('블리비', null)).toThrow(/이미 있습니다/);
    const v = store.listClinics()[0];
    const a = store.ensureBranch(v.id, '江南駅店'), b = store.ensureBranch(v.id, '釜山店', '부산점');
    expect(a.id).toBe(store.listBranches(v.id)[0].id);
    expect(store.listBranches(v.id).map((x) => x.nameJa)).toContain(b.nameJa);
  });

  it('깨진 저장값은 열지 않고 이유를 알려 준다', () => {
    const { store, db } = fresh();
    const c = store.listClinics()[0];
    const p = store.createProject(c.id, store.listTemplates(c.id)[0].id, '작업');
    db.prepare("UPDATE projects SET theme_json = '{\"band\":1}' WHERE id = ?").run(p.id);
    expect(() => store.getProject(p.id)).toThrow(/형식에 맞지 않아/);
    db.prepare("UPDATE projects SET theme_json = 'not json' WHERE id = ?").run(p.id);
    expect(() => store.getProject(p.id)).toThrow(/JSON 아님/);
  });

  it('글자 크기가 12–60 밖이면 저장하지 않는다', () => {
    const { store } = fresh();
    const c = store.listClinics()[0];
    const p = store.createProject(c.id, store.listTemplates(c.id)[0].id, '작업');
    const ts = structuredClone(p.textSizes); ts.sizes.ig.name = 61;
    expect(() => store.updateProject(p.id, { textSizes: ts })).toThrow();
  });

  it('작업의 디자인 틀은 템플릿이 정해 바꿀 수 없고, 배치는 틀·크기마다 따로 저장된다', () => {
    const { store } = fresh();
    const c = store.listClinics()[0];
    const p = store.createProject(c.id, store.listTemplates(c.id)[0].id, '작업');
    expect(p.frame).toBe('a');
    const layout = { place: { 'a:ig': [['x'], ['y']], 'b:line': [['z']] }, fill: { 'a:ig': ['x'] }, pulls: { 'c:ig': ['q'] }, notes: { 'a:ig': [1, 2], 'a:line': [] } };
    const next = store.updateProject(p.id, { layout });
    expect(next.frame).toBe('a');
    expect(store.getProject(p.id).layout).toEqual(layout);
    // 틀 바꾸기는 409로 막고 아무것도 바꾸지 않는다. 같은 틀을 보내는 것은 된다
    let err: unknown;
    try { store.updateProject(p.id, { frame: 'c', layout: {} }); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(StoreError);
    expect((err as StoreError).status).toBe(409);
    expect((err as StoreError).message).toMatch(/틀은 바꿀 수 없습니다/);
    expect(store.getProject(p.id)).toMatchObject({ frame: 'a', layout });
    expect(store.updateProject(p.id, { frame: 'a' }).layout).toEqual(layout);
    // 옛 키(ig·line)나 모르는 키는 새로 저장하지 않는다
    expect(() => store.updateProject(p.id, { layout: { place: { ig: [['x']] } } as never })).toThrow();
    expect(() => store.updateProject(p.id, { frame: 'z' as never })).toThrow();
    // 주석 페이지 번호는 0 이상의 정수만
    expect(() => store.updateProject(p.id, { layout: { notes: { 'a:ig': [-1] } } })).toThrow();
    expect(() => store.updateProject(p.id, { layout: { notes: { 'a:ig': [1.5] } } })).toThrow();
    // 템플릿으로 저장하면 작업의 틀(= 처음 고른 템플릿의 틀)로 저장된다
    expect(store.saveAsTemplate(p.id, '틀 A 템플릿').frame).toBe('a');
  });

  it('옛 형식 배치(ig·line 키)로 저장된 작업은 그 작업의 틀 키로 읽는다', () => {
    const { store, db } = fresh();
    const c = store.listClinics()[0];
    const p = store.createProject(c.id, store.listTemplates(c.id)[1].id, '옛 작업'); // 틀 B
    db.prepare('UPDATE projects SET layout_json = ? WHERE id = ?').run(JSON.stringify({ place: { ig: [['a'], ['b']] }, fill: { line: ['a'] }, pulls: { ig: ['b'] } }), p.id);
    const got = store.getProject(p.id);
    expect(got.layout).toEqual({ place: { 'b:ig': [['a'], ['b']] }, fill: { 'b:line': ['a'] }, pulls: { 'b:ig': ['b'] } });
    // 다시 저장하면 새 키로 남는다
    store.updateProject(p.id, { name: '옛 작업 2' });
    expect(JSON.parse((db.prepare('SELECT layout_json AS j FROM projects WHERE id = ?').get(p.id) as { j: string }).j)).toEqual(got.layout);
  });

  it('마이그레이션을 순서대로 적용하고, 새 것을 적용하기 전에 백업 파일을 만든다', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pc-mig-'));
    const mig = join(dir, 'migrations');
    mkdirSync(mig);
    writeFileSync(join(mig, '001_a.sql'), 'CREATE TABLE a (x);');
    const file = join(dir, 'app.db');
    const v = (db: ReturnType<typeof openDb>) => (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    let db = openDb(file, mig);
    expect(v(db)).toBe(1);
    db.exec('INSERT INTO a VALUES (7)');
    db.close();
    expect(existsSync(join(dir, 'backup'))).toBe(false);
    writeFileSync(join(mig, '002_b.sql'), 'ALTER TABLE a ADD COLUMN y; CREATE TABLE b (z);');
    db = openDb(file, mig);
    expect(v(db)).toBe(2);
    expect(db.prepare('SELECT x, y FROM a').get()).toEqual({ x: 7, y: null });
    db.close();
    expect(readdirSync(join(dir, 'backup')).some((f) => /^app-v1-\d+\.db$/.test(f))).toBe(true);
    // 실패한 마이그레이션은 되돌린다
    writeFileSync(join(mig, '003_bad.sql'), 'CREATE TABLE c (q); THIS IS NOT SQL;');
    expect(() => openDb(file, mig)).toThrow();
    db = openDb(file, mkdtempSync(join(tmpdir(), 'pc-empty-')));
    expect(v(db)).toBe(2);
    expect(db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'c'").get()).toEqual({ n: 0 });
    db.close();
  });
});

describe('지점별 작업 · 템플릿 종류 (2026-12-10)', () => {
  it('새 작업은 지점에 넣어 둘 수 있고, 목록에 지점 이름·템플릿 이름·시트 유무가 같이 온다', () => {
    const { store } = fresh();
    const velyb = store.listClinics()[0];
    const [gangnam, myeongdong] = store.listBranches(velyb.id);
    const tpl = store.listTemplates(velyb.id)[0];
    const a = store.createProject(velyb.id, tpl.id, '강남 12월', gangnam.id);
    const b = store.createProject(velyb.id, tpl.id, '지점 없음');
    expect(a.branchId).toBe(gangnam.id);
    expect(b.branchId).toBeNull();
    const rows = store.listProjects(velyb.id);
    expect(rows.map((r) => [r.name, r.branchId, r.branch, r.templateName, r.hasSheet])).toEqual([
      ['지점 없음', null, null, '블리비 겨울', false],
      ['강남 12월', gangnam.id, '江南駅店', '블리비 겨울', false],
    ]);
    // 지점 목록에 작업 수가 붙는다
    expect(store.listBranches(velyb.id).map((x) => [x.nameJa, x.projectCount])).toEqual([['江南駅店', 1], ['明洞店', 0], ['弘大店', 0]]);
    // 작업의 지점을 옮길 수 있다
    expect(store.updateProject(b.id, { branchId: myeongdong.id }).branchId).toBe(myeongdong.id);
    expect(store.updateProject(b.id, { branchId: null }).branchId).toBeNull();
    // 다른 클리닉의 지점은 안 된다
    const other = store.createClinic('다른 곳', null);
    const ob = store.ensureBranch(other.id, '他店');
    expect(() => store.createProject(velyb.id, tpl.id, 'x', ob.id)).toThrow(/다른 클리닉의 지점/);
    expect(() => store.updateProject(b.id, { branchId: ob.id })).toThrow(/다른 클리닉의 지점/);
    expect(() => store.createProject(velyb.id, tpl.id, 'x', 9999)).toThrow(StoreError);
    // 작업을 복사하면 지점도 따라간다
    expect(store.copyProject(a.id).branchId).toBe(gangnam.id);
  });

  it('템플릿 이름은 기본 템플릿과도 겹칠 수 없고, 이름을 안 바꾸는 고치기는 옛 겹침이 있어도 된다', () => {
    const { store, db } = fresh();
    const velyb = store.listClinics()[0];
    const base = store.listTemplates(velyb.id)[0];
    const p = store.createProject(velyb.id, base.id, '작업');
    expect(() => store.saveAsTemplate(p.id, '블리비 겨울')).toThrow(/이미 있습니다/);
    expect(() => store.createTemplate(velyb.id, '블리비 가을', 'a', base.theme, base.textSizes)).toThrow(/이미 있습니다/);
    const mine = store.saveAsTemplate(p.id, '내 겨울');
    expect(() => store.updateTemplate(mine.id, { name: '더셀 12월' })).toThrow(/이미 있습니다/);
    // 옛 자료: DB 색인은 클리닉 안에서만 보므로 기본 템플릿과 같은 이름이 이미 들어 있을 수 있다 → 테마만 고치기와 덮어쓰기는 된다
    db.prepare("UPDATE templates SET name = '블리비 겨울' WHERE id = ?").run(mine.id);
    const ts = structuredClone(mine.textSizes); ts.sizes.ig.name = 20;
    expect(store.updateTemplate(mine.id, { textSizes: ts }).textSizes.sizes.ig.name).toBe(20);
    expect(store.saveAsTemplate(p.id, '', mine.id)).toMatchObject({ id: mine.id, name: '블리비 겨울' }); // 이름을 안 바꾸는 덮어쓰기
    expect(store.saveAsTemplate(p.id, '블리비 겨울', mine.id).id).toBe(mine.id); // 지금 이름 그대로 보내도 된다
    expect(() => store.updateTemplate(mine.id, { name: '블리비 가을' })).toThrow(/이미 있습니다/);
    expect(store.updateTemplate(mine.id, { name: '겨울 사본' }).name).toBe('겨울 사본');
  });

  it('클리닉 이름 바꾸기: 같은 이름은 거절, 빈 이름은 거절', () => {
    const { store } = fresh();
    const c = store.createClinic('임시', null);
    expect(store.updateClinic(c.id, '임시 2', 'TEMP')).toMatchObject({ name: '임시 2', nameJa: 'TEMP' });
    expect(store.getClinic(c.id).name).toBe('임시 2');
    expect(() => store.updateClinic(c.id, '블리비', null)).toThrow(/이미 있습니다/);
    expect(() => store.updateClinic(c.id, '  ', null)).toThrow(StoreError);
    expect(() => store.updateClinic(9999, 'x', null)).toThrow(StoreError);
  });

  it('작업이 있는 지점은 지울 수 없고, 비우면 지워진다', () => {
    const { store } = fresh();
    const velyb = store.listClinics()[0];
    const gangnam = store.listBranches(velyb.id)[0];
    const p = store.createProject(velyb.id, store.listTemplates(velyb.id)[0].id, '작업', gangnam.id);
    let err: unknown;
    try { store.deleteBranch(gangnam.id); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(StoreError);
    expect((err as StoreError).status).toBe(409);
    expect((err as StoreError).message).toMatch(/작업이 1개/);
    store.deleteProject(p.id);
    store.deleteBranch(gangnam.id);
    expect(store.listBranches(velyb.id).map((b) => b.nameJa)).toEqual(['明洞店', '弘大店']);
    expect(() => store.deleteBranch(gangnam.id)).toThrow(StoreError);
  });

  it('템플릿은 종류(kind)를 가지며, 기본·복사·저장한 템플릿 모두 메뉴판이다', () => {
    const { store } = fresh();
    const velyb = store.listClinics()[0];
    const base = store.listTemplates(velyb.id);
    expect(base.map((t) => t.kind)).toEqual(['menu', 'menu', 'menu']);
    expect(store.copyTemplate(base[0].id, velyb.id).kind).toBe('menu');
    const p = store.createProject(velyb.id, base[0].id, '작업');
    expect(store.saveAsTemplate(p.id, '내 템플릿').kind).toBe('menu');
    const hours = store.createTemplate(velyb.id, '운영시간 틀', 'a', base[0].theme, base[0].textSizes, 'hours');
    expect(hours.kind).toBe('hours');
    expect(store.getTemplate(hours.id).kind).toBe('hours');
    expect(store.copyTemplate(hours.id, velyb.id).kind).toBe('hours');
  });

  it('v1 저장소(kind 열 없음)를 열면 002가 kind를 메뉴판으로 채운다', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pc-v1-'));
    const mig = join(dir, 'migrations');
    mkdirSync(mig);
    const real = join(process.cwd(), 'src/server/store/migrations');
    writeFileSync(join(mig, '001_init.sql'), readFileSync(join(real, '001_init.sql')));
    const file = join(dir, 'app.db');
    let db = openDb(file, mig);
    // v1 형식 그대로 템플릿 한 개를 넣어 둔다(지금 저장소의 seed는 kind 열을 쓰므로 쓰지 않는다)
    db.prepare("INSERT INTO clinics (name, name_ja, created_at, updated_at) VALUES ('옛 클리닉', NULL, 't', 't')").run();
    db.prepare("INSERT INTO templates (clinic_id, name, frame, theme_json, text_sizes_json, builtin, created_at, updated_at) VALUES (NULL, '옛 템플릿', 'a', ?, ?, 1, 't', 't')")
      .run(JSON.stringify(_a()), JSON.stringify(defaultTextSizes('a')));
    expect(() => db.prepare('SELECT kind FROM templates').all()).toThrow();
    db.close();
    db = openDb(file, real);
    expect((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(4);
    const store = createStore(db);
    const old = store.listTemplates(store.listClinics()[0].id).find((t) => t.name === '옛 템플릿');
    expect(old?.kind).toBe('menu');
    expect(old?.description).toBe('카테고리 띠가 있는 템플릿');
    expect(store.copyTemplate(old!.id, store.listClinics()[0].id).kind).toBe('menu');
    expect(readdirSync(join(dir, 'backup')).some((f) => /^app-v1-\d+\.db$/.test(f))).toBe(true);
    db.close();
  });

  it('v2 저장소(설명 열 없음)를 열면 003이 설명을 틀에 맞는 문장으로 채우고, 먼저 백업한다', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pc-v2-'));
    const mig = join(dir, 'migrations');
    mkdirSync(mig);
    const real = join(process.cwd(), 'src/server/store/migrations');
    for (const f of ['001_init.sql', '002_template_kind.sql']) writeFileSync(join(mig, f), readFileSync(join(real, f)));
    const file = join(dir, 'app.db');
    let db = openDb(file, mig);
    db.prepare("INSERT INTO clinics (name, name_ja, created_at, updated_at) VALUES ('옛 클리닉', NULL, 't', 't')").run();
    const cid = (db.prepare('SELECT id FROM clinics').get() as { id: number }).id;
    for (const [name, frame] of [['옛 A', 'a'], ['옛 B', 'b'], ['옛 C', 'c']]) {
      db.prepare("INSERT INTO templates (clinic_id, name, kind, frame, theme_json, text_sizes_json, builtin, created_at, updated_at) VALUES (?, ?, 'menu', ?, ?, ?, 0, 't', 't')")
        .run(cid, name, frame, JSON.stringify(_a()), JSON.stringify(defaultTextSizes(frame as 'a')));
    }
    expect(() => db.prepare('SELECT description FROM templates').all()).toThrow();
    db.close();
    db = openDb(file, real);
    expect((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(4);
    const store = createStore(db);
    expect(store.listTemplates(cid).map((t) => `${t.name}:${t.description}`)).toEqual(['옛 A:카테고리 띠가 있는 템플릿', '옛 B:항목마다 카드가 있는 템플릿', '옛 C:2단 리스트 템플릿']);
    expect(readdirSync(join(dir, 'backup')).some((f) => /^app-v2-\d+\.db$/.test(f))).toBe(true);
    db.close();
  });
});

import { themeSchema as _themeSchema } from '../src/shared/schema.ts';
import { THEME_THECELL as _c, THEME_VELYB_AUTUMN as _b } from '../src/shared/defaults.ts';
describe('기본 템플릿 테마', () => {
  it('세 개 모두 저장 형식 검사를 통과한다 (통과하지 못하면 그 템플릿의 작업을 고칠 수 없다)', () => {
    for (const t of [_a, _b, _c]) expect(_themeSchema.safeParse(t()).success).toBe(true);
  });
});
