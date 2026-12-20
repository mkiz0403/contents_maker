// 로컬 서버 API (SPEC 14.3절). 화면은 이 API만 쓴다.
import { chooseExportFolder, ensureExportDirectory, saveSelectedFiles } from './export-folder.ts';
import { Hono } from 'hono';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { frameSchema, kindSchema, layoutSchema, sheetSchema, textSizesSchema, themeSchema } from '../shared/schema.ts';
import { analyzeSheet, parseSheet, verify } from '../shared/sheet.ts';
import { exportBranchName } from '../shared/export-names.ts';
import { fileBase } from '../shared/tokens.ts';
import { z } from 'zod';
import { StoreError, type Store } from './store/repo.ts';

const MIME: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
export interface ExportFile { size: string; page: number; file: string; url: string; width: number; height: number }
export type Exporter = (projectId: number, origin: string, outDir: string, baseName: string, pages?: string[]) => Promise<ExportFile[]>;

const id = (v: string | undefined) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new StoreError('잘못된 번호입니다', 400);
  return n;
};
const body = async <T extends z.ZodTypeAny>(c: { req: { json: () => Promise<unknown> } }, schema: T): Promise<z.infer<T>> => {
  let raw: unknown;
  try { raw = await c.req.json(); } catch { throw new StoreError('요청 본문을 읽지 못했습니다', 400); }
  const r = schema.safeParse(raw);
  if (!r.success) throw new StoreError('입력값이 형식에 맞지 않습니다: ' + r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ').slice(0, 300), 400);
  return r.data;
};
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function createApp(store: Store, dataDir: string, exporter?: Exporter) {
  const app = new Hono();
  const uploads = join(dataDir, 'uploads'), exportsDir = join(dataDir, 'exports');
  mkdirSync(uploads, { recursive: true });
  mkdirSync(exportsDir, { recursive: true });

  app.onError((err, c) => {
    if (err instanceof StoreError) return c.json({ error: err.message }, err.status as 400);
    console.error(err);
    return c.json({ error: '서버에서 문제가 생겼습니다: ' + (err instanceof Error ? err.message : String(err)) }, 500);
  });

  // 다른 사이트의 페이지가 이 컴퓨터의 서버로 보내는 요청을 막는다 (브라우저는 그런 요청에 Origin을 붙인다)
  app.use('/api/*', async (c, next) => {
    const origin = c.req.header('origin');
    if (c.req.method !== 'GET' && origin && !LOCAL.test(origin)) throw new StoreError('이 컴퓨터에서만 쓸 수 있습니다', 403);
    await next();
  });

  app.get('/api/health', (c) => c.json({ ok: true }));

  // ----- 클리닉
  const name = z.string().max(200);
  const clinicBody = z.object({ name, nameJa: name.nullable().optional() });
  app.get('/api/clinics', (c) => c.json(store.listClinics()));
  app.post('/api/clinics', async (c) => { const b = await body(c, clinicBody); return c.json(store.createClinic(b.name, b.nameJa ?? null), 201); });
  app.get('/api/clinics/:id', (c) => c.json(store.getClinic(id(c.req.param('id')))));
  app.patch('/api/clinics/:id', async (c) => { const b = await body(c, clinicBody); return c.json(store.updateClinic(id(c.req.param('id')), b.name, b.nameJa ?? null)); });
  app.delete('/api/clinics/:id', (c) => { store.deleteClinic(id(c.req.param('id'))); return c.json({ ok: true }); });

  // ----- 지점
  app.get('/api/clinics/:id/branches', (c) => c.json(store.listBranches(id(c.req.param('id')))));
  app.post('/api/clinics/:id/branches', async (c) => {
    const b = await body(c, z.object({ nameJa: name, nameKo: name.nullable().optional() }));
    return c.json(store.ensureBranch(id(c.req.param('id')), b.nameJa, b.nameKo ?? null), 201);
  });
  app.delete('/api/branches/:id', (c) => { store.deleteBranch(id(c.req.param('id'))); return c.json({ ok: true }); });

  // ----- 템플릿
  app.get('/api/clinics/:id/templates', (c) => c.json(store.listTemplates(id(c.req.param('id')))));
  const desc = z.string().max(200); // 길이 한도(DESC_MAX)는 저장소가 공백을 정리한 뒤 본다
  app.post('/api/clinics/:id/templates', async (c) => {
    const b = await body(c, z.object({ name, description: desc.optional(), kind: kindSchema.optional(), frame: frameSchema, theme: themeSchema, textSizes: textSizesSchema }));
    return c.json(store.createTemplate(id(c.req.param('id')), b.name, b.frame, b.theme, b.textSizes, b.kind ?? 'menu', b.description ?? ''), 201);
  });
  app.patch('/api/templates/:id', async (c) => {
    const b = await body(c, z.object({ name: name.optional(), description: desc.optional(), theme: themeSchema.optional(), textSizes: textSizesSchema.optional() }));
    return c.json(store.updateTemplate(id(c.req.param('id')), b));
  });
  app.delete('/api/templates/:id', (c) => { store.deleteTemplate(id(c.req.param('id'))); return c.json({ ok: true }); });
  app.post('/api/templates/:id/copy', async (c) => {
    const b = await body(c, z.object({ clinicId: z.number().int(), name: name.optional() }));
    return c.json(store.copyTemplate(id(c.req.param('id')), b.clinicId, b.name), 201);
  });

  // ----- 작업
  app.get('/api/clinics/:id/projects', (c) => c.json(store.listProjects(id(c.req.param('id')))));
  app.post('/api/clinics/:id/projects', async (c) => {
    const b = await body(c, z.object({ templateId: z.number().int(), name, branchId: z.number().int().nullable().optional() }));
    return c.json(store.createProject(id(c.req.param('id')), b.templateId, b.name, b.branchId ?? null), 201);
  });
  app.get('/api/projects/:id', (c) => c.json(store.getProject(id(c.req.param('id')))));
  app.patch('/api/projects/:id', async (c) => {
    const b = await body(c, z.object({
      name: z.string().optional(), frame: frameSchema.optional(), branchId: z.number().int().nullable().optional(), sheetInput: z.string().nullable().optional(),
      sheet: sheetSchema.nullable().optional(), theme: themeSchema.optional(), textSizes: textSizesSchema.optional(), layout: layoutSchema.optional(),
    }));
    return c.json(store.updateProject(id(c.req.param('id')), b));
  });
  app.delete('/api/projects/:id', (c) => { store.deleteProject(id(c.req.param('id'))); return c.json({ ok: true }); });
  app.post('/api/projects/:id/copy', (c) => c.json(store.copyProject(id(c.req.param('id'))), 201));
  app.post('/api/projects/:id/save-as-template', async (c) => {
    const b = await body(c, z.object({ name: name.optional(), description: desc.optional(), overwriteId: z.number().int().optional() }));
    return c.json(store.saveAsTemplate(id(c.req.param('id')), b.name ?? '', b.overwriteId, b.description), 201);
  });

  // ----- 이미지 올리기 (배경·타이틀·도장). 같은 파일은 같은 이름이 된다
  app.post('/api/uploads', async (c) => {
    const form = await c.req.parseBody();
    const f = form.file;
    if (!(f instanceof File)) throw new StoreError('파일이 없습니다', 400);
    const ext = extname(f.name).toLowerCase();
    if (!MIME[ext]) throw new StoreError('PNG·JPG·WebP 이미지만 올릴 수 있습니다', 400);
    const buf = Buffer.from(await f.arrayBuffer());
    if (buf.length > 20 * 1024 * 1024) throw new StoreError('20MB보다 큰 파일은 올릴 수 없습니다', 400);
    const name = createHash('sha256').update(buf).digest('hex').slice(0, 32) + ext;
    if (!existsSync(join(uploads, name))) writeFileSync(join(uploads, name), buf);
    const kind = form.kind === 'title' ? 'title' : form.kind === 'background' ? 'background' : 'other';
    const clinicId = Number(form.clinicId) || null;
    store.addAsset(clinicId, kind, `/uploads/${name}`);
    return c.json({ url: `/uploads/${name}` }, 201);
  });
  const serveFrom = (dir: string, rel: string) => {
    const parts = rel.split('/').filter(Boolean);
    if (parts.some((p) => p !== basename(p) || p.startsWith('.'))) return null;
    const file = join(dir, ...parts);
    const type = MIME[extname(file).toLowerCase()];
    if (!type || !existsSync(file)) return null;
    return new Response(new Uint8Array(readFileSync(file)), { headers: { 'content-type': type, 'cache-control': 'no-cache' } });
  };
  app.get('/uploads/:name', (c) => serveFrom(uploads, c.req.param('name') ?? '') ?? c.notFound());
  app.get('/exports/:pid/:name', (c) => serveFrom(exportsDir, `${c.req.param('pid')}/${c.req.param('name')}`) ?? c.notFound());

  const previewDir = join(exportsDir, '.preview');
  app.get('/export-preview/:name', c => serveFrom(previewDir, c.req.param('name')) ?? c.notFound());

  // ----- PNG 저장. 가격이 원본과 다르면 서버에서도 막는다
  app.post('/api/projects/:id/export', async (c) => {
    if (!exporter) throw new StoreError('PNG 저장 기능이 꺼져 있습니다', 501);
    const p = store.getProject(id(c.req.param('id')));
    if (!p.sheet) throw new StoreError('아직 시트를 넣지 않았습니다', 409);
    // 원본과 대조하지 못하면 통과가 아니라 막는다
    const an = p.sheetInput ? analyzeSheet(parseSheet(p.sheetInput)) : null;
    if (!an || !an.ok) throw new StoreError('원본 시트가 없어 가격을 확인하지 못했습니다. 시트를 다시 넣어 주세요', 409);
    const rv = verify(p.sheet, an, p.sheet.branch);
    if (rv.blocks.length) throw new StoreError(`가격 확인에서 막힌 행이 ${rv.blocks.length}건 있습니다. 고친 뒤 저장해 주세요`, 409);
    let origin = c.req.header('origin') || '';
    if (!origin) { try { origin = new URL(c.req.header('referer') || c.req.url).origin; } catch { origin = ''; } }
    if (!LOCAL.test(origin)) throw new StoreError('이 컴퓨터에서만 저장할 수 있습니다', 403);
    const options = z.object({ allSelected: z.boolean().optional(), pages: z.array(z.string().regex(/^(ig|line):[1-9]\d*$/)).min(1).optional() });
    const { pages, allSelected = true } = c.req.header('content-type')?.includes('application/json') ? await body(c, options) : {};
    const folder = pages ? process.env.E2E_PNG_FOLDER || await chooseExportFolder() : null;
    if (pages && !folder) return c.json(null);
    const outDir = folder ? mkdtempSync(join(exportsDir, '.stage-')) : join(exportsDir, String(p.id));
    try {
      const files = await exporter(p.id, origin, outDir, fileBase(p.name), pages);
      // PNG를 만드는 동안 내용이 바뀌었으면 확인하지 않은 값이 찍혔을 수 있으니 버린다
      const after = store.getProject(p.id);
      const snap = (x: typeof p) => JSON.stringify([x.name, x.branchId, x.frame, x.sheetInput, x.sheet, x.theme, x.textSizes, x.layout]);
      if (snap(after) !== snap(p)) {
        for (const f of files) rmSync(join(outDir, f.file), { force: true });
        throw new StoreError('PNG를 만드는 동안 내용이 바뀌었습니다. 다시 저장해 주세요', 409);
      }
      if (pages && files.length !== new Set(pages).size) throw new StoreError('페이지 구성이 바뀌었습니다. 저장 창을 다시 열어 주세요', 409);
      if (!folder) return c.json({ dir: outDir, files });
      mkdirSync(previewDir, { recursive: true });
      const branch = p.branchId == null ? null : store.getBranch(p.branchId);
      const dir = allSelected ? ensureExportDirectory(folder, exportBranchName(branch)) : folder;
      const saved = saveSelectedFiles(files, outDir, dir, branch, allSelected, p.layout.cover);
      for (const [i, f] of saved.entries()) {
        const name = `${p.id}-${f.size}-${f.page}.png`;
        renameSync(join(outDir, files[i].file), join(previewDir, name));
        f.url = `/export-preview/${name}`;
      }
      return c.json({ dir, files: saved });
    } finally {
      if (folder) rmSync(outDir, { recursive: true, force: true });
    }
  });

  return app;
}
