import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server/app.ts';
import { openDb } from '../src/server/store/db.ts';
import { createStore } from '../src/server/store/repo.ts';

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'pc-api-'));
  const store = createStore(openDb(join(dir, 'app.db')));
  store.seed();
  const hook: { during?: () => Promise<unknown> | void } = {};
  const app = createApp(store, dir, async () => { await hook.during?.(); return [{ size: 'ig', page: 1, file: 'x.png', url: '/exports/1/x.png', width: 1080, height: 1350 }]; });
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, json: (await res.json()) as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  };
  return { call, store, hook };
}

describe('API', () => {
  it('클리닉 → 템플릿 고르기 → 새 작업 → 고치기 → 템플릿으로 저장', async () => {
    const { call } = setup();
    const clinics = (await call('GET', '/api/clinics')).json;
    expect(clinics.map((c: { name: string }) => c.name)).toEqual(['블리비', 'THE CELL']);
    const added = await call('POST', '/api/clinics', { name: '새 클리닉' });
    expect(added.status).toBe(201);
    const cid = added.json.id;
    const tpls = (await call('GET', `/api/clinics/${cid}/templates`)).json;
    expect(tpls).toHaveLength(3); // 새 클리닉도 기본 템플릿 3개로 바로 시작할 수 있다
    const created = await call('POST', `/api/clinics/${cid}/projects`, { templateId: tpls[0].id, name: '12월' });
    expect(created.status).toBe(201);
    const p = created.json;
    const ts = structuredClone(p.textSizes); ts.sizes.ig.name = 22; ts.sizes.ig.price = 40;
    const patched = await call('PATCH', `/api/projects/${p.id}`, { textSizes: ts, theme: { ...p.theme, band: '#123456' } });
    expect(patched.json.textSizes.sizes.ig).toMatchObject({ name: 22, price: 40 });
    const saved = await call('POST', `/api/projects/${p.id}/save-as-template`, { name: '내 템플릿' });
    expect(saved.status).toBe(201);
    const p2 = (await call('POST', `/api/clinics/${cid}/projects`, { templateId: saved.json.id, name: '1월' })).json;
    expect(p2.textSizes.sizes.ig.name).toBe(22);
    expect(p2.theme.band).toBe('#123456');
    expect((await call('GET', `/api/clinics/${cid}/projects`)).json).toHaveLength(2);
  });

  it('작업의 디자인 틀은 바꿀 수 없고(409), 틀별 배치는 고칠 수 있다', async () => {
    const { call } = setup();
    const c = (await call('GET', '/api/clinics')).json[0];
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: 'x' })).json;
    const ok = await call('PATCH', `/api/projects/${p.id}`, { layout: { place: { 'a:ig': [['k']] } } });
    expect(ok.status).toBe(200);
    expect(ok.json.frame).toBe('a');
    expect((await call('GET', `/api/projects/${p.id}`)).json.layout).toEqual({ place: { 'a:ig': [['k']] } });
    const no = await call('PATCH', `/api/projects/${p.id}`, { frame: 'c' });
    expect(no.status).toBe(409);
    expect(no.json.error).toMatch(/틀은 바꿀 수 없습니다/);
    expect((await call('GET', `/api/projects/${p.id}`)).json.frame).toBe('a');
    expect((await call('PATCH', `/api/projects/${p.id}`, { frame: 'd' })).status).toBe(400);
    expect((await call('PATCH', `/api/projects/${p.id}`, { layout: { place: { ig: [['k']] } } })).status).toBe(400);
  });

  it('템플릿 설명: 저장 창(새로 · 덮어쓰기)과 이름·설명 바꾸기로 고치고, 저장하면 작업이 그 템플릿을 가리킨다', async () => {
    const { call } = setup();
    const c = (await call('GET', '/api/clinics')).json[0];
    const base = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    expect(base.description).toBe('카테고리 띠가 있는 템플릿');
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: base.id, name: 'x' })).json;
    const made = await call('POST', `/api/projects/${p.id}/save-as-template`, { name: '블리비 템플릿1', description: '띠 · 글자 작게' });
    expect(made.status).toBe(201);
    expect(made.json).toMatchObject({ name: '블리비 템플릿1', description: '띠 · 글자 작게' });
    expect((await call('GET', `/api/projects/${p.id}`)).json.templateId).toBe(made.json.id);
    const over = await call('POST', `/api/projects/${p.id}/save-as-template`, { name: '블리비 템플릿1', description: '고친 설명', overwriteId: made.json.id });
    expect(over.json).toMatchObject({ id: made.json.id, description: '고친 설명' });
    expect((await call('POST', `/api/projects/${p.id}/save-as-template`, { name: 'x', overwriteId: base.id })).status).toBe(409); // 기본 템플릿
    const renamed = await call('PATCH', `/api/templates/${made.json.id}`, { name: '블리비 템플릿2', description: '탭에서 고침' });
    expect(renamed.json).toMatchObject({ name: '블리비 템플릿2', description: '탭에서 고침' });
    expect((await call('PATCH', `/api/templates/${made.json.id}`, { description: 'x'.repeat(81) })).status).toBe(400);
    expect((await call('PATCH', `/api/templates/${made.json.id}`, { description: 1 })).status).toBe(400);
  });

  it('잘못된 입력은 이유와 함께 거절한다', async () => {
    const { call } = setup();
    expect((await call('POST', '/api/clinics', { name: '' })).status).toBe(400);
    expect((await call('POST', '/api/clinics', { name: '블리비' })).status).toBe(409);
    expect((await call('GET', '/api/projects/999')).status).toBe(404);
    const c = (await call('GET', '/api/clinics')).json[0];
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: 'x' })).json;
    const ts = structuredClone(p.textSizes); ts.sizes.ig.name = 200;
    const bad = await call('PATCH', `/api/projects/${p.id}`, { textSizes: ts });
    expect(bad.status).toBe(400);
    expect(bad.json.error).toMatch(/형식/);
    expect((await call('DELETE', `/api/templates/${t.id}`)).status).toBe(409);
    expect((await call('DELETE', `/api/clinics/${c.id}`)).status).toBe(409);
  });

  it('지점을 골라 새 작업을 만들고, 지점 목록에 작업 수가 붙고, 작업이 있는 지점은 지울 수 없다', async () => {
    const { call } = setup();
    const c = (await call('GET', '/api/clinics')).json[0];
    const branches = (await call('GET', `/api/clinics/${c.id}/branches`)).json;
    expect(branches.map((b: { nameJa: string; projectCount: number }) => [b.nameJa, b.projectCount])).toEqual([['江南駅店', 0], ['明洞店', 0], ['弘大店', 0]]);
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    const made = await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: '강남 12월', branchId: branches[0].id });
    expect(made.status).toBe(201);
    expect(made.json.branchId).toBe(branches[0].id);
    expect((await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: '지점 없음', branchId: null })).json.branchId).toBeNull();
    expect((await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: '지점 생략' })).json.branchId).toBeNull();
    const list = (await call('GET', `/api/clinics/${c.id}/projects`)).json;
    expect(list.map((p: { name: string; branch: string | null; templateName: string; hasSheet: boolean }) => [p.name, p.branch, p.templateName, p.hasSheet])).toEqual([['지점 생략', null, '블리비 겨울', false], ['지점 없음', null, '블리비 겨울', false], ['강남 12월', '江南駅店', '블리비 겨울', false]]);
    expect((await call('GET', `/api/clinics/${c.id}/branches`)).json[0].projectCount).toBe(1);
    // 다른 클리닉의 지점 → 400
    const other = (await call('POST', '/api/clinics', { name: '다른 곳' })).json;
    const ob = (await call('POST', `/api/clinics/${other.id}/branches`, { nameJa: '他店', nameKo: null })).json;
    const bad = await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: 'x', branchId: ob.id });
    expect(bad.status).toBe(400);
    expect(bad.json.error).toMatch(/다른 클리닉의 지점/);
    expect((await call('PATCH', `/api/projects/${made.json.id}`, { branchId: ob.id })).status).toBe(400);
    // 작업이 있는 지점은 409, 빈 지점은 지워진다
    const blocked = await call('DELETE', `/api/branches/${branches[0].id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.json.error).toMatch(/작업이 1개/);
    expect((await call('DELETE', `/api/branches/${branches[1].id}`)).status).toBe(200);
    expect((await call('GET', `/api/clinics/${c.id}/branches`)).json).toHaveLength(2);
  });

  it('템플릿 종류: 기본 템플릿은 메뉴판이고, 만들 때 종류를 줄 수 있으며 모르는 종류는 거절한다', async () => {
    const { call } = setup();
    const c = (await call('GET', '/api/clinics')).json[0];
    const tpls = (await call('GET', `/api/clinics/${c.id}/templates`)).json;
    expect(tpls.map((t: { kind: string }) => t.kind)).toEqual(['menu', 'menu', 'menu']);
    const base = tpls[0];
    const def = await call('POST', `/api/clinics/${c.id}/templates`, { name: '종류 생략', frame: base.frame, theme: base.theme, textSizes: base.textSizes });
    expect(def.status).toBe(201);
    expect(def.json.kind).toBe('menu');
    const hours = await call('POST', `/api/clinics/${c.id}/templates`, { name: '운영시간 틀', kind: 'hours', frame: base.frame, theme: base.theme, textSizes: base.textSizes });
    expect(hours.status).toBe(201);
    expect(hours.json.kind).toBe('hours');
    expect((await call('POST', `/api/clinics/${c.id}/templates`, { name: 'x', kind: 'poster', frame: base.frame, theme: base.theme, textSizes: base.textSizes })).status).toBe(400);
    expect((await call('POST', `/api/templates/${hours.json.id}/copy`, { clinicId: c.id })).json.kind).toBe('hours');
  });

  it('클리닉·템플릿 이름 바꾸기와 클리닉 지우기: 같은 이름은 409, 작업이 없으면 지워진다', async () => {
    const { call } = setup();
    const c0 = (await call('GET', '/api/clinics')).json[0];
    const made = (await call('POST', '/api/clinics', { name: '임시' })).json;
    expect((await call('PATCH', `/api/clinics/${made.id}`, { name: '임시 2', nameJa: 'TEMP' })).json).toMatchObject({ name: '임시 2', nameJa: 'TEMP' });
    expect((await call('PATCH', `/api/clinics/${made.id}`, { name: '블리비' })).status).toBe(409);
    expect((await call('PATCH', `/api/clinics/${made.id}`, { name: '' })).status).toBe(400);
    expect((await call('PATCH', `/api/clinics/${made.id}`, { name: 'x'.repeat(201) })).status).toBe(400);
    const base = (await call('GET', `/api/clinics/${made.id}/templates`)).json[0];
    const mine = (await call('POST', `/api/templates/${base.id}/copy`, { clinicId: made.id })).json;
    expect((await call('PATCH', `/api/templates/${mine.id}`, { name: '내 겨울' })).json).toMatchObject({ name: '내 겨울', kind: 'menu', frame: base.frame });
    expect((await call('PATCH', `/api/templates/${mine.id}`, { name: '블리비 겨울' })).status).toBe(409); // 기본 템플릿 이름과도 겹치면 안 된다
    expect((await call('PATCH', `/api/templates/${base.id}`, { name: '기본은 못 바꿈' })).status).toBe(409);
    expect((await call('DELETE', `/api/clinics/${made.id}`)).status).toBe(200);
    expect((await call('GET', `/api/clinics/${made.id}`)).status).toBe(404);
    expect((await call('POST', `/api/templates/${mine.id}/copy`, { clinicId: c0.id })).status).toBe(404); // 클리닉과 함께 지워진 템플릿
  });

  it('PNG 저장은 가격이 원본과 다르면 서버에서도 막는다', async () => {
    const { call } = setup();
    const c = (await call('GET', '/api/clinics')).json[0];
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: 'x' })).json;
    const origin = { origin: 'http://localhost:5173' };
    expect((await call('POST', `/api/projects/${p.id}/export`, {}, origin)).status).toBe(409); // 시트 없음
    const input = '施術名\t販売価格\nA\t₩1,000\nB\t₩2,000\n';
    const item = (name: string, price: number, row: number) => ({ id: name, name, descLines: [], badge: 'none', price, sourceRow: row });
    const sheet = (bPrice: number) => ({ clinic: 'x', branch: null, priceColumn: { index: 1, header: '販売価格' }, footnotes: [], categories: [{ id: 'c', title: null, items: [item('A', 1000, 2), item('B', bPrice, 3)] }] });
    await call('PATCH', `/api/projects/${p.id}`, { sheetInput: input, sheet: sheet(20000) });
    const blocked = await call('POST', `/api/projects/${p.id}/export`, {}, origin);
    expect(blocked.status).toBe(409);
    expect(blocked.json.error).toMatch(/1건/);
    await call('PATCH', `/api/projects/${p.id}`, { sheet: sheet(2000) });
    const ok = await call('POST', `/api/projects/${p.id}/export`, {}, origin);
    expect(ok.status).toBe(200);
    expect(ok.json.files).toHaveLength(1);
    expect((await call('POST', `/api/projects/${p.id}/export`, {}, { origin: 'http://evil.example' })).status).toBe(403);
  });

  it('PNG 저장: 원본과 대조하지 못하면 막고, 만드는 동안 내용이 바뀌면 버린다', async () => {
    const { call, hook } = setup();
    const c = (await call('GET', '/api/clinics')).json[0];
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: 'x' })).json;
    const origin = { origin: 'http://localhost:5173' };
    const sheet = (price: number, index = 1) => ({ clinic: 'x', branch: null, priceColumn: { index, header: '販売価格' }, footnotes: [], categories: [{ id: 'c', title: null, items: [{ id: 'A', name: 'A', descLines: [], badge: 'none', price, sourceRow: 2 }] }] });
    const exp = () => call('POST', `/api/projects/${p.id}/export`, {}, origin);
    for (const input of [null, '', '머리글 없는 글']) { // 틀린 가격 + 대조할 원본 없음
      await call('PATCH', `/api/projects/${p.id}`, { sheetInput: input, sheet: sheet(9999) });
      expect((await exp()).status, String(input)).toBe(409);
    }
    // 클라이언트가 가격 열을 다른 열(定価)로 바꿔 보내도 통과하지 못한다
    await call('PATCH', `/api/projects/${p.id}`, { sheetInput: '施術名\t定価\t販売価格\nA\t2,000\t1,000\n', sheet: sheet(2000, 1) });
    expect((await exp()).status).toBe(409);
    await call('PATCH', `/api/projects/${p.id}`, { sheet: sheet(1000, 2) });
    expect((await exp()).status).toBe(200);
    // PNG를 만드는 사이 가격이 바뀜
    hook.during = () => call('PATCH', `/api/projects/${p.id}`, { sheet: sheet(1, 2) });
    const raced = await exp();
    expect(raced.status).toBe(409);
    expect(raced.json.error).toMatch(/바뀌었습니다/);
  });

  it('다른 사이트에서 온 변경 요청과 CSS를 끼워 넣는 테마 값을 받지 않는다', async () => {
    const { call } = setup();
    const evil = await call('POST', '/api/clinics', { name: 'x' }, { origin: 'http://evil.example' });
    expect(evil.status).toBe(403);
    const c = (await call('GET', '/api/clinics')).json[0];
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json[0];
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: 'x' })).json;
    expect((await call('PATCH', `/api/projects/${p.id}`, { theme: { ...p.theme, band: 'red;position:fixed' } })).status).toBe(400);
    expect((await call('PATCH', `/api/projects/${p.id}`, { theme: { ...p.theme, bg: { ...p.theme.bg, src: "x')" } } })).status).toBe(400);
    expect((await call('PATCH', `/api/projects/${p.id}`, { theme: { ...p.theme, band: 'linear-gradient(90deg, #fff 0%, rgb(1 2 3 / 50%) 100%)' } })).status).toBe(200);
  });
});

describe('테마 값 규칙', () => {
  it('화면과 서버가 같은 규칙을 쓴다', async () => {
    const { cssValueOk } = await import('../src/shared/schema.ts');
    for (const ok of ['#FFAA00', 'rgb(1 2 3 / 50%)', 'linear-gradient(90deg, #fff 0%, hsl(10 20% 30%) 100%)']) expect(cssValueOk(ok), ok).toBe(true);
    for (const bad of ['red;position:fixed', 'url("a.png"), linear-gradient(red, blue)', 'url(http://x/a.png)', 'x'.repeat(301)]) expect(cssValueOk(bad), bad).toBe(false);
  });
});
