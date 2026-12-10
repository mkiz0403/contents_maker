// 글자 종류별 글꼴 고르기 (2026-12-10). 처음 글꼴은 고르기 전 pc.css와 같아야 한다(만든 PNG가 바뀌지 않게).
import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server/app.ts';
import { openDb } from '../src/server/store/db.ts';
import { createStore } from '../src/server/store/repo.ts';
import { textSizesSchema } from '../src/shared/schema.ts';
import { DEFAULT_FONTS, FONTS, defaultTextSizes, fontsOf, normFonts, wonStack } from '../src/shared/tokens.ts';
import { defaultTheme } from '../src/shared/defaults.ts';
import { canvasVars } from '../src/web/engine/render.ts';

/** canvasVars의 --ff-* 값(style 속성 안이라 따옴표는 &quot;) */
const ff = (style: string) => Object.fromEntries([...style.matchAll(/--ff-([a-z]+):((?:&quot;|[^;])+)/g)].map((m) => [m[1], m[2].replace(/&quot;/g, '"')]));

describe('글꼴', () => {
  it('처음 글꼴은 고르기 전 pc.css 값과 같다 (틀 A·B / 틀 C)', () => {
    const a = ff(canvasVars(defaultTheme('a'), defaultTextSizes('a'), 'a', 'ig'));
    expect(a).toEqual({
      name: '"LINE Seed JP",sans-serif', desc: '"Noto Sans JP",sans-serif', price: 'Montserrat,"Noto Sans JP",sans-serif', won: '"Noto Sans JP",sans-serif',
      badge: '"Noto Sans JP",sans-serif', category: '"LINE Seed JP",sans-serif', footnote: '"Noto Sans JP",sans-serif',
    });
    expect(ff(canvasVars(defaultTheme('b'), defaultTextSizes('b'), 'b', 'line'))).toEqual(a);
    const c = ff(canvasVars(defaultTheme('c'), defaultTextSizes('c'), 'c', 'ig'));
    expect(c).toMatchObject({ name: '"LINE Seed JP",sans-serif', desc: '"LINE Seed JP",sans-serif', price: '"Shippori Mincho B1",serif', won: '"Shippori Mincho B1",serif' });
  });

  it('고른 글꼴은 IG·LINE 모두에 들어가고, style 속성을 깨는 따옴표는 남지 않는다', () => {
    const ts = { ...defaultTextSizes('a'), fonts: { name: 'mincho', desc: 'montserrat' } as const };
    for (const size of ['ig', 'line'] as const) {
      const style = canvasVars(defaultTheme('a'), ts, 'a', size);
      expect(style).not.toContain('"');
      expect(ff(style)).toMatchObject({ name: '"Shippori Mincho B1",serif', desc: 'Montserrat,"Noto Sans JP",sans-serif', category: '"LINE Seed JP",sans-serif' });
    }
  });

  it('₩: 가격이 Montserrat · LINE Seed JP(₩ 글자 없음)이면 Noto Sans JP, 다른 글꼴이면 그 글꼴', () => {
    expect(wonStack('montserrat')).toBe(FONTS.noto.stack);
    expect(wonStack('mincho')).toBe(FONTS.mincho.stack);
    expect(wonStack('noto')).toBe(FONTS.noto.stack);
    expect(wonStack('line-seed')).toBe(FONTS.noto.stack);
    const c = ff(canvasVars(defaultTheme('c'), { ...defaultTextSizes('c'), fonts: { price: 'montserrat' } }, 'c', 'ig'));
    expect(c.won).toBe(FONTS.noto.stack);
  });

  it('fontsOf는 고르지 않은 칸을 틀의 처음 글꼴로 채우고, normFonts는 처음 글꼴과 같은 칸을 지운다', () => {
    expect(fontsOf(defaultTextSizes('c'), 'c')).toEqual(DEFAULT_FONTS.c);
    expect(fontsOf({ ...defaultTextSizes('a'), fonts: { price: 'mincho' } }, 'a')).toEqual({ ...DEFAULT_FONTS.a, price: 'mincho' });
    expect(normFonts({ name: 'line-seed', price: 'mincho' }, 'a')).toEqual({ price: 'mincho' });
    expect(normFonts({ name: 'line-seed' }, 'a')).toBeUndefined();
    expect(normFonts({ desc: 'line-seed' }, 'c')).toBeUndefined(); // 틀 C의 시술 내용은 처음부터 LINE Seed JP
    expect(normFonts({ desc: 'line-seed' }, 'a')).toEqual({ desc: 'line-seed' });
  });

  it('저장 형식: 글꼴 칸이 없는 예전 값도 읽고, 모르는 글꼴·모르는 칸은 받지 않는다', () => {
    expect(textSizesSchema.safeParse(defaultTextSizes('a')).success).toBe(true);
    expect(textSizesSchema.safeParse({ ...defaultTextSizes('a'), fonts: { name: 'mincho' } }).success).toBe(true);
    expect(textSizesSchema.safeParse({ ...defaultTextSizes('a'), fonts: { name: 'Arial' } }).success).toBe(false);
    expect(textSizesSchema.safeParse({ ...defaultTextSizes('a'), fonts: { title: 'mincho' } }).success).toBe(false);
  });

  it('API: 글꼴은 작업에 저장되고, 템플릿으로 저장하면 그 템플릿으로 만든 새 작업도 같은 글꼴이다', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pc-font-'));
    const store = createStore(openDb(join(dir, 'app.db')));
    store.seed();
    const app = createApp(store, dir);
    const call = async (method: string, path: string, body?: unknown) => {
      const res = await app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, json: (await res.json()) as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
    };
    const c = (await call('GET', '/api/clinics')).json[0];
    const t = (await call('GET', `/api/clinics/${c.id}/templates`)).json.find((x: { frame: string }) => x.frame === 'a');
    expect(t.textSizes.fonts).toBeUndefined(); // 기본 템플릿은 처음 글꼴(칸 없음) — 예전 작업과 비교해도 같다
    const p = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: t.id, name: '글꼴' })).json;
    const ts = { ...p.textSizes, fonts: { name: 'mincho', footnote: 'line-seed' } };
    const patched = await call('PATCH', `/api/projects/${p.id}`, { textSizes: ts });
    expect(patched.status).toBe(200);
    expect((await call('GET', `/api/projects/${p.id}`)).json.textSizes.fonts).toEqual({ name: 'mincho', footnote: 'line-seed' });
    expect((await call('PATCH', `/api/projects/${p.id}`, { textSizes: { ...p.textSizes, fonts: { name: 'Comic Sans' } } })).status).toBe(400);
    const saved = await call('POST', `/api/projects/${p.id}/save-as-template`, { name: '명조 템플릿' });
    expect(saved.status).toBe(201);
    expect(saved.json.textSizes.fonts).toEqual({ name: 'mincho', footnote: 'line-seed' });
    const p2 = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: saved.json.id, name: '다음 달' })).json;
    expect(p2.textSizes.fonts).toEqual({ name: 'mincho', footnote: 'line-seed' });
    // 화면을 거치지 않은 요청도 같은 모양으로 저장한다: 처음 글꼴과 같은 칸 · 빈 fonts는 지운다(「템플릿과 달라짐」이 잘못 켜지지 않게)
    await call('PATCH', `/api/projects/${p.id}`, { textSizes: { ...p.textSizes, fonts: { name: 'line-seed', price: 'mincho' } } });
    expect((await call('GET', `/api/projects/${p.id}`)).json.textSizes.fonts).toEqual({ price: 'mincho' });
    await call('PATCH', `/api/projects/${p.id}`, { textSizes: { ...p.textSizes, fonts: {} } });
    expect('fonts' in (await call('GET', `/api/projects/${p.id}`)).json.textSizes).toBe(false);
    const tc = (await call('GET', `/api/clinics/${c.id}/templates`)).json.find((x: { frame: string }) => x.frame === 'c');
    const pc = (await call('POST', `/api/clinics/${c.id}/projects`, { templateId: tc.id, name: '틀 C' })).json;
    await call('PATCH', `/api/projects/${pc.id}`, { textSizes: { ...pc.textSizes, fonts: { price: 'mincho', desc: 'noto' } } }); // 틀 C의 가격 처음 글꼴은 명조
    expect((await call('GET', `/api/projects/${pc.id}`)).json.textSizes.fonts).toEqual({ desc: 'noto' });
    const t2 = await call('PATCH', `/api/templates/${saved.json.id}`, { textSizes: { ...p.textSizes, fonts: { name: 'line-seed' } } });
    expect(t2.status).toBe(200);
    expect('fonts' in t2.json.textSizes).toBe(false);
  });
});
