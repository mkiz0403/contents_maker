// 클리닉·지점·템플릿·작업 저장소. 화면과 API는 이 인터페이스만 쓴다(드라이버를 바꿀 수 있게).
import type { Branch, Clinic, Frame, Layout, PriceSheet, Project, ProjectSummary, Template, TemplateKind, TextSizes, Theme } from '../../shared/types.ts';
import { kindSchema, layoutReadSchema, layoutSchema, sheetSchema, textSizesSchema, themeReadSchema, themeSchema } from '../../shared/schema.ts';
import { defaultTextSizes, normFonts } from '../../shared/tokens.ts';
import { DESC_MAX, FRAME_INFO } from '../../shared/kinds.ts';
import { THEME_THECELL, THEME_VELYB_AUTUMN, THEME_VELYB_WINTER } from '../../shared/defaults.ts';
import { now, tx, type Db } from './db.ts';

/** 글자 크기를 검사하고 글꼴 칸을 정리한다(틀 기본값과 같은 글꼴·빈 `fonts`는 지운다).
 *  화면의 「템플릿과 달라짐」은 저장된 값을 그대로 비교하므로, 화면을 거치지 않은 요청도 같은 모양으로 저장한다 */
function cleanTextSizes(textSizes: TextSizes, frame: Frame): TextSizes {
  const ts: TextSizes = textSizesSchema.parse(textSizes);
  const fonts = normFonts(ts.fonts, frame);
  delete ts.fonts;
  if (fonts) ts.fonts = fonts;
  return ts;
}

export class StoreError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}
type R = Record<string, unknown>;

function parseJson<T>(raw: unknown, schema: { safeParse: (v: unknown) => { success: boolean; data?: unknown; error?: { message: string } } }, what: string): T {
  let v: unknown;
  try { v = JSON.parse(String(raw)); } catch { throw new StoreError(`${what} 저장값이 깨져 열 수 없습니다(JSON 아님)`, 500); }
  const r = schema.safeParse(v);
  if (!r.success) throw new StoreError(`${what} 저장값이 형식에 맞지 않아 열 수 없습니다: ${r.error?.message.slice(0, 200)}`, 500);
  return r.data as T;
}
const toTemplate = (r: R): Template => ({
  id: r.id as number, clinicId: (r.clinic_id as number | null) ?? 0, name: r.name as string, kind: (kindSchema.safeParse(r.kind).data ?? 'menu') as TemplateKind, frame: r.frame as Frame,
  description: (r.description as string | null | undefined) ?? '',
  theme: parseJson<Theme>(r.theme_json, themeReadSchema, '템플릿 테마'),
  textSizes: parseJson<TextSizes>(r.text_sizes_json, textSizesSchema, '템플릿 글자 크기'),
  builtin: !!r.builtin, updatedAt: r.updated_at as string,
});
const toProject = (r: R): Project => ({
  id: r.id as number, clinicId: r.clinic_id as number, branchId: r.branch_id as number | null, templateId: r.template_id as number | null,
  name: r.name as string, frame: r.frame as Frame, sheetInput: r.sheet_input as string | null,
  sheet: r.sheet_json ? parseJson<PriceSheet>(r.sheet_json, sheetSchema, '작업 표') : null,
  theme: parseJson<Theme>(r.theme_json, themeReadSchema, '작업 테마'),
  textSizes: parseJson<TextSizes>(r.text_sizes_json, textSizesSchema, '작업 글자 크기'),
  layout: upgradeLayout(parseJson<Record<string, Record<string, unknown> | undefined>>(r.layout_json, layoutReadSchema, '작업 배치'), r.frame as Frame),
  createdAt: r.created_at as string, updatedAt: r.updated_at as string,
});
/** 예전 형식(크기만 있는 키)을 그 작업의 틀을 붙인 키로 바꾼다: { place: { ig: … } } → { place: { 'a:ig': … } } */
function upgradeLayout(raw: Record<string, Record<string, unknown> | undefined>, frame: Frame): Layout {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [field, rec] of Object.entries(raw)) {
    if (!rec) continue;
    if (field === 'cover') { out.cover = rec; continue; }
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (v === undefined) continue;
      const key = k === 'ig' || k === 'line' ? `${frame}:${k}` : k;
      if (!(key in next) || key === k) next[key] = v;
    }
    out[field] = next;
  }
  return out as Layout;
}
/** 템플릿 설명 한 줄: 앞뒤 공백·줄바꿈을 정리하고 길이를 본다 */
function cleanDesc(v: string): string {
  const d = v.replace(/\s+/g, ' ').trim();
  if (d.length > DESC_MAX) throw new StoreError(`템플릿 설명은 ${DESC_MAX}자까지 쓸 수 있습니다`);
  return d;
}
function unique<T>(fn: () => T, msg: string): T {
  try { return fn(); } catch (e) {
    if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new StoreError(msg, 409);
    throw e;
  }
}

export function createStore(db: Db) {
  const getClinic = (id: number): Clinic => {
    const r = db.prepare('SELECT * FROM clinics WHERE id = ?').get(id) as R | undefined;
    if (!r) throw new StoreError('클리닉을 찾지 못했습니다', 404);
    return { id: r.id as number, name: r.name as string, nameJa: r.name_ja as string | null };
  };
  const getTemplate = (id: number): Template => {
    const r = db.prepare('SELECT * FROM templates WHERE id = ?').get(id) as R | undefined;
    if (!r) throw new StoreError('템플릿을 찾지 못했습니다', 404);
    return toTemplate(r);
  };
  const getProject = (id: number): Project => {
    const r = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as R | undefined;
    if (!r) throw new StoreError('작업을 찾지 못했습니다', 404);
    return toProject(r);
  };
  const insertTemplate = (clinicId: number | null, name: string, frame: Frame, theme: Theme, textSizes: TextSizes, builtin = false, kind: TemplateKind = 'menu', description = ''): Template => {
    const t = now();
    const th = themeSchema.parse(theme), ts = cleanTextSizes(textSizes, frame), k = kindSchema.parse(kind), d = cleanDesc(description);
    const r = unique(() => db.prepare('INSERT INTO templates (clinic_id, name, kind, frame, description, theme_json, text_sizes_json, builtin, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(clinicId, name.trim(), k, frame, d, JSON.stringify(th), JSON.stringify(ts), builtin ? 1 : 0, t, t), `같은 이름의 템플릿이 이미 있습니다: ${name}`);
    return getTemplate(Number(r.lastInsertRowid));
  };
  /** 이 클리닉에서 보이는 이름(내 템플릿 + 기본 템플릿) 안에서 겹치면 안 된다. DB 유일 색인은 클리닉 안에서만 보므로 기본 템플릿과의 겹침은 여기서 막는다 */
  const assertTemplateNameFree = (clinicId: number | null, name: string, exceptId = 0) => {
    const dup = db.prepare('SELECT 1 FROM templates WHERE name = ? AND id != ? AND (? IS NULL OR clinic_id = ? OR clinic_id IS NULL)').get(name, exceptId, clinicId, clinicId);
    if (dup) throw new StoreError(`같은 이름의 템플릿이 이미 있습니다: ${name}`, 409);
  };
  const getBranch = (id: number): Branch => {
    const r = db.prepare('SELECT * FROM branches WHERE id = ?').get(id) as R | undefined;
    if (!r) throw new StoreError('지점을 찾지 못했습니다', 404);
    return { id: r.id as number, clinicId: r.clinic_id as number, nameJa: r.name_ja as string, nameKo: r.name_ko as string | null };
  };

  return {
    // ----- 클리닉
    listClinics(): Clinic[] {
      const rows = db.prepare(`SELECT c.*, (SELECT count(*) FROM projects p WHERE p.clinic_id = c.id) AS pc,
        (SELECT count(*) FROM templates t WHERE t.clinic_id = c.id) AS tc,
        (SELECT max(updated_at) FROM projects p WHERE p.clinic_id = c.id) AS last FROM clinics c ORDER BY c.id`).all() as R[];
      return rows.map((r) => ({ id: r.id as number, name: r.name as string, nameJa: r.name_ja as string | null, projectCount: r.pc as number, templateCount: r.tc as number, lastProjectAt: r.last as string | null }));
    },
    getClinic,
    createClinic(name: string, nameJa: string | null): Clinic {
      if (!name.trim()) throw new StoreError('클리닉 이름을 넣어 주세요');
      const t = now();
      const r = unique(() => db.prepare('INSERT INTO clinics (name, name_ja, created_at, updated_at) VALUES (?,?,?,?)').run(name.trim(), nameJa?.trim() || null, t, t), `같은 이름의 클리닉이 이미 있습니다: ${name}`);
      return getClinic(Number(r.lastInsertRowid));
    },
    updateClinic(id: number, name: string, nameJa: string | null): Clinic {
      getClinic(id);
      if (!name.trim()) throw new StoreError('클리닉 이름을 넣어 주세요');
      unique(() => db.prepare('UPDATE clinics SET name = ?, name_ja = ?, updated_at = ? WHERE id = ?').run(name.trim(), nameJa?.trim() || null, now(), id), `같은 이름의 클리닉이 이미 있습니다: ${name}`);
      return getClinic(id);
    },
    deleteClinic(id: number): void {
      getClinic(id);
      const n = (db.prepare('SELECT count(*) AS n FROM projects WHERE clinic_id = ?').get(id) as { n: number }).n;
      if (n > 0) throw new StoreError(`작업이 ${n}개 남아 있어 지울 수 없습니다. 작업을 먼저 지워 주세요`, 409);
      db.prepare('DELETE FROM clinics WHERE id = ?').run(id);
    },

    // ----- 지점
    listBranches(clinicId: number): Branch[] {
      return (db.prepare('SELECT b.*, (SELECT count(*) FROM projects p WHERE p.branch_id = b.id) AS pc FROM branches b WHERE b.clinic_id = ? ORDER BY b.id').all(clinicId) as R[])
        .map((r) => ({ id: r.id as number, clinicId: r.clinic_id as number, nameJa: r.name_ja as string, nameKo: r.name_ko as string | null, projectCount: r.pc as number }));
    },
    getBranch,
    /** 있으면 그 지점을, 없으면 새로 만들어 돌려준다 */
    ensureBranch(clinicId: number, nameJa: string, nameKo: string | null = null): Branch {
      getClinic(clinicId);
      if (!nameJa.trim()) throw new StoreError('지점 이름을 넣어 주세요');
      db.prepare('INSERT OR IGNORE INTO branches (clinic_id, name_ja, name_ko) VALUES (?,?,?)').run(clinicId, nameJa.trim(), nameKo?.trim() || null);
      const r = db.prepare('SELECT * FROM branches WHERE clinic_id = ? AND name_ja = ?').get(clinicId, nameJa.trim()) as R;
      return { id: r.id as number, clinicId, nameJa: r.name_ja as string, nameKo: r.name_ko as string | null };
    },
    /** 작업이 남아 있는 지점은 지우지 않는다(작업이 「지점 없음」으로 조용히 옮겨 가지 않게) */
    deleteBranch(id: number): void {
      getBranch(id);
      const n = (db.prepare('SELECT count(*) AS n FROM projects WHERE branch_id = ?').get(id) as { n: number }).n;
      if (n > 0) throw new StoreError(`작업이 ${n}개 이 지점에 있어 지울 수 없습니다. 작업을 먼저 지우거나 옮겨 주세요`, 409);
      db.prepare('DELETE FROM branches WHERE id = ?').run(id);
    },

    // ----- 템플릿 (틀 + 설명 한 줄 + 테마 + 글자 크기)
    /** 이 클리닉의 템플릿과 모든 클리닉에서 쓰는 기본 템플릿 */
    listTemplates(clinicId: number): Template[] {
      return (db.prepare('SELECT * FROM templates WHERE clinic_id = ? OR clinic_id IS NULL ORDER BY builtin DESC, id').all(clinicId) as R[]).map(toTemplate);
    },
    getTemplate,
    createTemplate(clinicId: number, name: string, frame: Frame, theme: Theme, textSizes: TextSizes, kind: TemplateKind = 'menu', description = ''): Template {
      getClinic(clinicId);
      if (!name.trim()) throw new StoreError('템플릿 이름을 넣어 주세요');
      assertTemplateNameFree(clinicId, name.trim());
      return insertTemplate(clinicId, name, frame, theme, textSizes, false, kind, description);
    },
    updateTemplate(id: number, patch: { name?: string; description?: string; theme?: Theme; textSizes?: TextSizes }): Template {
      const cur = getTemplate(id);
      const name = (patch.name ?? cur.name).trim();
      if (!name) throw new StoreError('템플릿 이름을 넣어 주세요');
      if (name !== cur.name) assertTemplateNameFree(cur.builtin ? null : cur.clinicId, name, id); // 이름을 바꿀 때만 본다(옛 자료에 겹치는 이름이 있어도 테마만 고치는 일은 막지 않는다)
      const desc = cleanDesc(patch.description ?? cur.description);
      const theme = themeSchema.parse(patch.theme ?? cur.theme), ts = cleanTextSizes(patch.textSizes ?? cur.textSizes, cur.frame);
      unique(() => db.prepare('UPDATE templates SET name = ?, description = ?, theme_json = ?, text_sizes_json = ?, updated_at = ? WHERE id = ?').run(name, desc, JSON.stringify(theme), JSON.stringify(ts), now(), id), `같은 이름의 템플릿이 이미 있습니다: ${name}`);
      return getTemplate(id);
    },
    deleteTemplate(id: number): void {
      if (getTemplate(id).builtin) throw new StoreError('기본 템플릿은 지울 수 없습니다', 409);
      db.prepare('DELETE FROM templates WHERE id = ?').run(id);
    },
    copyTemplate(id: number, toClinicId: number, name?: string): Template {
      const src = getTemplate(id);
      getClinic(toClinicId);
      const taken = new Set((db.prepare('SELECT name FROM templates WHERE clinic_id = ? OR clinic_id IS NULL').all(toClinicId) as R[]).map((r) => r.name as string));
      let n = (name ?? src.name).trim() || src.name;
      if (taken.has(n)) { let i = 2; while (taken.has(`${n} ${i}`)) i++; n = `${n} ${i}`; }
      return insertTemplate(toClinicId, n, src.frame, src.theme, src.textSizes, false, src.kind, src.description);
    },

    // ----- 작업
    /** 최근 수정 순. 지점 이름·템플릿 이름은 목록 카드에 바로 쓴다 */
    listProjects(clinicId: number): ProjectSummary[] {
      const rows = db.prepare('SELECT p.id, p.clinic_id, p.branch_id, p.template_id, p.name, p.frame, p.updated_at, p.sheet_json, b.name_ja AS branch, t.name AS template_name FROM projects p LEFT JOIN branches b ON b.id = p.branch_id LEFT JOIN templates t ON t.id = p.template_id WHERE p.clinic_id = ? ORDER BY p.updated_at DESC').all(clinicId) as R[];
      return rows.map((r) => {
        let itemCount = 0;
        try { itemCount = r.sheet_json ? (JSON.parse(r.sheet_json as string) as PriceSheet).categories.reduce((a, c) => a + c.items.length, 0) : 0; } catch { /* 목록에서는 0으로 */ }
        return {
          id: r.id as number, clinicId: r.clinic_id as number, branchId: r.branch_id as number | null, templateId: r.template_id as number | null, name: r.name as string, frame: r.frame as Frame,
          updatedAt: r.updated_at as string, branch: r.branch as string | null, templateName: (r.template_name as string | null) ?? null, itemCount, hasSheet: !!r.sheet_json,
        };
      });
    },
    getProject,
    /** 새 작업: 템플릿의 틀·테마·글자 크기를 복사해 가진다(스냅샷). 틀은 템플릿이 정하고 작업 안에서 바꾸지 않는다(2026-12-10). 나중에 템플릿을 고쳐도 이 작업의 디자인은 바뀌지 않는다. 템플릿 이름·설명은 복사하지 않고 template_id로 읽는다. */
    createProject(clinicId: number, templateId: number, name: string, branchId: number | null = null): Project {
      getClinic(clinicId);
      const tpl = getTemplate(templateId);
      if (tpl.clinicId && tpl.clinicId !== clinicId) throw new StoreError('다른 클리닉의 템플릿입니다. 먼저 이 클리닉으로 복사해 주세요', 409);
      if (!name.trim()) throw new StoreError('작업 이름을 넣어 주세요');
      // 새 작업은 생성 화면에서 고른 지점으로 시작한다
      if (branchId != null && getBranch(branchId).clinicId !== clinicId) throw new StoreError('다른 클리닉의 지점입니다', 400);
      const t = now();
      const r = db.prepare('INSERT INTO projects (clinic_id, branch_id, template_id, name, frame, theme_json, text_sizes_json, layout_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(clinicId, branchId, templateId, name.trim(), tpl.frame, JSON.stringify(tpl.theme), JSON.stringify(tpl.textSizes), '{}', t, t);
      return getProject(Number(r.lastInsertRowid));
    },
    updateProject(id: number, patch: Partial<Pick<Project, 'name' | 'frame' | 'branchId' | 'sheetInput' | 'sheet' | 'theme' | 'textSizes' | 'layout'>>): Project {
      const cur = getProject(id);
      // 틀은 템플릿이 정한다(2026-12-10 사용자 결정). 다른 틀이 필요하면 그 틀의 템플릿으로 새 작업을 만든다
      if (patch.frame !== undefined && patch.frame !== cur.frame) throw new StoreError('작업의 디자인 틀은 바꿀 수 없습니다. 다른 틀은 그 템플릿으로 새 작업을 만들어 주세요', 409);
      const next = { ...cur, ...patch };
      if (!next.name.trim()) throw new StoreError('작업 이름을 넣어 주세요');
      if (next.branchId != null && getBranch(next.branchId).clinicId !== cur.clinicId) throw new StoreError('다른 클리닉의 지점입니다', 400);
      // 예전 화면이 시트만 보내거나 이전 지점 번호를 함께 보내도 같은 지점을 저장한다.
      if (next.branchId != null && next.sheet?.branch) {
        const branch = db.prepare('SELECT id FROM branches WHERE clinic_id = ? AND name_ja = ?').get(cur.clinicId, next.sheet.branch);
        next.branchId = branch ? Number(branch.id) : null;
      }
      db.prepare('UPDATE projects SET name = ?, frame = ?, branch_id = ?, sheet_input = ?, sheet_json = ?, theme_json = ?, text_sizes_json = ?, layout_json = ?, updated_at = ? WHERE id = ?').run(
        next.name.trim(), next.frame, next.branchId, next.sheetInput, next.sheet ? JSON.stringify(sheetSchema.parse(next.sheet)) : null,
        JSON.stringify(themeSchema.parse(next.theme)), JSON.stringify(cleanTextSizes(next.textSizes, next.frame)), JSON.stringify(layoutSchema.parse(next.layout)), now(), id);
      return getProject(id);
    },
    copyProject(id: number): Project {
      const p = getProject(id);
      const t = now();
      const r = db.prepare('INSERT INTO projects (clinic_id, branch_id, template_id, name, frame, sheet_input, sheet_json, theme_json, text_sizes_json, layout_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(p.clinicId, p.branchId, p.templateId, `${p.name} 사본`, p.frame, p.sheetInput, p.sheet ? JSON.stringify(p.sheet) : null, JSON.stringify(p.theme), JSON.stringify(p.textSizes), JSON.stringify(p.layout), t, t);
      return getProject(Number(r.lastInsertRowid));
    },
    deleteProject(id: number): void { getProject(id); db.prepare('DELETE FROM projects WHERE id = ?').run(id); },
    /**
     * 작업의 지금 테마·글자 크기를 이름·설명과 함께 템플릿으로 저장한다(편집 화면 「선택한 템플릿」 칸, 2026-12-10).
     * overwriteId가 있으면 그 템플릿에 덮어쓴다(기본 템플릿·다른 클리닉·다른 틀은 안 됨). 덮어쓸 때 name이 비면 이름을, description이 없으면 설명을 그대로 둔다.
     * 저장한 뒤에는 이 작업이 저장한 템플릿을 가리킨다(칸에 그 이름이 보이고 다음 덮어쓰기도 그 템플릿에 한다).
     */
    saveAsTemplate(projectId: number, name: string, overwriteId?: number, description?: string): Template {
      const p = getProject(projectId);
      return tx(db, () => {
        let t: Template;
        if (overwriteId != null) {
          const target = getTemplate(overwriteId);
          if (target.builtin) throw new StoreError('기본 템플릿에는 덮어쓸 수 없습니다. 새 이름으로 저장해 주세요', 409);
          if (target.clinicId !== p.clinicId) throw new StoreError('다른 클리닉의 템플릿에는 덮어쓸 수 없습니다', 409);
          if (target.frame !== p.frame) throw new StoreError('디자인 틀이 다른 템플릿에는 덮어쓸 수 없습니다', 409);
          // 화면은 이 작업의 템플릿에만 덮어쓰기를 보여 준다. 오래된 탭이나 API로 다른 템플릿을 덮어쓰지 않게 서버도 막는다
          if (target.id !== p.templateId) throw new StoreError('이 작업의 템플릿에만 덮어쓸 수 있습니다. 다른 이름으로 새로 저장해 주세요', 409);
          t = this.updateTemplate(overwriteId, { name: name.trim() || undefined, description, theme: p.theme, textSizes: p.textSizes });
        } else t = this.createTemplate(p.clinicId, name, p.frame, p.theme, p.textSizes, 'menu', description ?? '');
        db.prepare('UPDATE projects SET template_id = ? WHERE id = ?').run(t.id, p.id);
        return t;
      });
    },
    addAsset(clinicId: number | null, kind: 'background' | 'title' | 'other', path: string): void {
      db.prepare('INSERT OR IGNORE INTO assets (clinic_id, kind, path, created_at) VALUES (?,?,?,?)').run(clinicId, kind, path, now());
    },

    /** 처음 한 번: 클리닉 2곳과 블리비 지점 3곳. 기본 템플릿은 빠진 것만 추가해 저장한 디자인을 보존한다. */
    seed(): void {
      tx(db, () => {
        const n = (db.prepare('SELECT count(*) AS n FROM clinics').get() as { n: number }).n;
        const tn = (db.prepare('SELECT count(*) AS n FROM templates WHERE builtin = 1').get() as { n: number }).n;
        if (n === 0 && tn === 0) {
          const velyb = this.createClinic('블리비', 'velyB');
          this.createClinic('THE CELL', 'THE CELL');
          for (const [ja, ko] of [['江南駅店', '강남역점'], ['明洞店', '명동점'], ['弘大店', '홍대점']]) this.ensureBranch(velyb.id, ja, ko);
        }
        const builtins: [string, Frame, Theme][] = [['블리비 겨울', 'a', THEME_VELYB_WINTER()], ['블리비 가을', 'b', THEME_VELYB_AUTUMN()], ['더셀 12월', 'c', THEME_THECELL()]];
        for (const [name, frame, theme] of builtins) {
          const row = db.prepare('SELECT id FROM templates WHERE builtin = 1 AND frame = ?').get(frame) as { id: number } | undefined;
          const desc = FRAME_INFO[frame].desc;
          if (!row) insertTemplate(null, name, frame, theme, defaultTextSizes(frame), true, 'menu', desc);
        }
      });
    },
  };
}
export type Store = ReturnType<typeof createStore>;
