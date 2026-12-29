// 앱 상태와 동작. 화면 시안(docs/prototype/index.html)의 S와 함수들을 그대로 옮기고,
// 저장만 localStorage 대신 로컬 서버(API)로 바꿨다. 화면(React 컴포넌트)은 S를 읽어 그리고, 동작은 여기 함수를 부른다.
import { defaultTheme } from '../../shared/defaults.ts';
import { PULL_MIN, notesByMode, pct } from '../../shared/paginate.ts';
import { allItems, analyzeSheet, fixIssue, normalizeByColumns, parseSheet, verify, type Analysis, type AnalysisResult, type Issue, type Review } from '../../shared/sheet.ts';
import { FONTS, SIZES, TEXT_MAX, TEXT_MIN, clampTextSize, defaultTextSizes, normFonts, sizesFor } from '../../shared/tokens.ts';
import type { BadgeKind, Branch, Clinic, FontKey, Frame, Layout, LayoutKey, PriceCategory, PriceItem, PriceSheet, Project, ProjectSummary, SizeKey, Template, TextField, TextSizes, Theme } from '../../shared/types.ts';
import { api, type ExportResult, type ProjectPatch } from '../api.ts';
import { ensureFonts, layoutSheet } from '../engine/layout.ts';
import type { LaidBlock, LaidPage } from '../engine/render.ts';
import { FIX_LABEL, NO_MISTAKES, applyMistakes, issueKey, planMove, type Mistakes } from './logic.ts';

export type Step = 1 | 2 | 3;
export type Tab = 'content' | 'theme';
/** home: 작업 목록(클리닉 → 지점 → 작업 카드). edit: 기존 3단계 편집 화면 */
export type View = 'home' | 'edit';
export type HomeTab = 'works' | 'templates';
/** 작업 목록의 지점 거르기: 모든 지점 / 지점 없음 / 지점 번호 */
export type BranchFilter = 'all' | 'none' | number;
export type Dlg = null | 'new' | 'tpl' | 'clinic' | 'clinicEdit' | 'branch' | 'tplRename' | 'tplDesign' | 'export' | 'confirm';
/** 지우기처럼 되돌릴 수 없는 일을 묻는 확인 대화상자의 내용 */
export interface Confirm { title: string; body: string; note?: string; verb: string; run: () => void | Promise<unknown> }
export type Layouts = Record<SizeKey, LaidPage[]>;
export interface PageCtl { unpull: boolean; pull: null | { id: string; ok: boolean; s: number; name: string } }
export type MoveCtl = { kind: 'off'; label: string } | { kind: 'on'; to: number };
/** 내용 칸이 그리는 나눔의 사본. 입력 중에는 바꾸지 않는다(시안의 renderContent가 다시 그리는 때에만 새로 뜬다) */
export interface ContentView {
  pages: LaidPage[]; tpl: Frame; size: SizeKey; manual: boolean;
  pageOf: Map<string, number>; blockPage: Map<string, number>;
  ctl: PageCtl[]; forced: boolean[]; move: Map<string, MoveCtl>;
}

const LAST_CLINIC = 'price-card:last-clinic', LAST_BRANCH = 'price-card:last-branch:';
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* 저장 못 해도 계속 쓴다 */ } },
};

export const S = {
  // 서버에서 읽은 목록
  ready: false,
  clinics: [] as Clinic[], clinicId: null as number | null,
  projects: [] as ProjectSummary[], templates: [] as Template[], branches: [] as Branch[],
  // 작업 목록 화면
  view: 'home' as View, homeTab: 'works' as HomeTab, branchFilter: 'all' as BranchFilter,
  renameTpl: null as Template | null, // 「이름 바꾸기」 대화상자가 가리키는 템플릿
  confirm: null as Confirm | null, // 지우기 확인 대화상자
  // 지금 작업 (projectId가 null이면 아직 서버에 없다: 「정리하기」 때 만든다)
  projectId: null as number | null, templateId: null as number | null, templateName: '',
  step: 1 as Step, input: '', inAn: null as AnalysisResult | null, // 붙여넣기 칸과 그 읽은 내용
  an: null as Analysis | null, sheetInput: null as string | null, // 지금 표(sheet)를 정리한 원본
  pickedBranch: null as string | null, branch: null as string | null, branchId: null as number | null, clinic: '', clinicAuto: true, sheet: null as PriceSheet | null,
  mistakes: NO_MISTAKES(), review: null as Review | null, onlyIssues: false, acked: new Set<string>(),
  tpl: 'a' as Frame, size: 'ig' as SizeKey, page: 0, sel: null as string | null, tab: 'content' as Tab,
  theme: defaultTheme('a'), textSizes: defaultTextSizes('a'), layout: {} as Layout,
  layouts: { ig: [], line: [] } as Layouts, cv: null as ContentView | null,
  // 화면 상태
  normalizing: false, dlg: null as Dlg, full: null as { sz: SizeKey; i: number } | null,
  exporting: false, exportRes: null as ExportResult | null,
  toast: { msg: '', on: false }, tourI: -1, saveState: 'saved' as 'saved' | 'saving' | 'error',
};

// ----- 다시 그리기
let version = 0;
const subs = new Set<() => void>();
export const emit = () => { version++; subs.forEach((f) => f()); };
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getVersion = () => version;
// 화면이 다시 그려진 뒤에 할 일(초점 옮기기 등)
const afterQ: (() => void)[] = [];
export const after = (fn: () => void) => { afterQ.push(fn); };
export const runAfter = () => { afterQ.splice(0).forEach((f) => f()); };

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s);
let toastT: number | undefined;
export function toast(msg: string) {
  S.toast = { msg, on: true };
  window.clearTimeout(toastT);
  toastT = window.setTimeout(() => { S.toast = { ...S.toast, on: false }; emit(); }, 3600);
  emit();
}
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const inTour = () => S.tourI >= 0;

// ===== 저장 (로컬 서버) =====
// 저장은 한 번에 하나씩, 보낸 순서대로 한다. flush()가 돌려주는 값은 "지금까지 고친 것이 모두 저장됐는가"다.
type Key = keyof ProjectPatch;
const dirty = new Set<Key>();
let dirtyId: number | null = null; // 고친 내용이 어느 작업의 것인지. 다른 작업으로 넘어가기 전에는 반드시 flush한다
let saveT: number | undefined;
let chain: Promise<boolean> = Promise.resolve(true);
function buildPatch(keys: Key[]): ProjectPatch {
  const p: ProjectPatch = {};
  for (const k of keys) {
    if (k === 'name') { if (S.clinic.trim()) p.name = S.clinic.trim(); } // 빈 이름은 보내지 않는다(치는 중일 수 있다)
    else if (k === 'branchId') p.branchId = S.branchId;
    else if (k === 'sheetInput') p.sheetInput = S.sheetInput;
    else if (k === 'sheet') p.sheet = S.sheet;
    else if (k === 'theme') p.theme = S.theme;
    else if (k === 'textSizes') p.textSizes = S.textSizes;
    else if (k === 'layout') p.layout = S.layout;
  }
  return p;
}
export function flush(keepalive = false): Promise<boolean> {
  window.clearTimeout(saveT);
  chain = chain.then(async () => {
    // 둘러보기 중에는 S가 견본 사본이라 보내지 않는다(둘러보기를 시작할 때 먼저 flush한다)
    if (!dirty.size || dirtyId == null || inTour() || S.projectId !== dirtyId) return !dirty.size;
    const keys = [...dirty], id = dirtyId;
    dirty.clear();
    const patch = buildPatch(keys);
    if (!Object.keys(patch).length) { S.saveState = 'saved'; emit(); return true; }
    S.saveState = 'saving';
    try {
      await api.updateProject(id, patch, keepalive);
      S.saveState = dirty.size ? 'saving' : 'saved';
      emit();
      return true;
    } catch (e) {
      keys.forEach((k) => dirty.add(k)); // 다음에 고칠 때나 저장이 필요한 동작에서 다시 보낸다
      S.saveState = 'error';
      toast('저장하지 못했습니다: ' + errMsg(e));
      return false;
    }
  });
  return chain;
}
/** 고친 항목을 적어 두고 1초 뒤 자동 저장 */
function markDirty(...keys: Key[]) {
  if (inTour() || S.projectId == null) return; // 둘러보기는 견본 사본으로 돌리므로 저장하지 않는다
  dirtyId = S.projectId;
  keys.forEach((k) => dirty.add(k));
  if (keys.length === 1 && keys[0] === 'name' && !S.clinic.trim()) { dirty.delete('name'); if (!dirty.size) return; }
  S.saveState = 'saving';
  window.clearTimeout(saveT);
  saveT = window.setTimeout(() => void flush(), 1000);
}
/** 「작업 저장」·⌘S */
export function save() {
  if (inTour()) { toast('둘러보기 중에는 저장하지 않습니다. 끝나면 하던 작업으로 돌아갑니다'); return; }
  void flush().then((ok) => { if (ok) toast('작업을 저장했습니다'); });
}

// ===== 클리닉 · 작업 · 템플릿 =====
export const clinicOf = () => S.clinics.find((c) => c.id === S.clinicId) ?? null;
/** 작업 없이 바로 붙여넣기 시작할 때 쓰는 템플릿: 블리비 → 블리비 겨울, THE CELL → 더셀 12월, 그 밖 → 블리비 겨울 */
export function defaultTemplate(): Template | null {
  const c = clinicOf();
  const want = c && /THE ?CELL|더셀/i.test(`${c.name} ${c.nameJa ?? ''}`) ? 'c' : 'a';
  const builtin = S.templates.filter((t) => t.builtin);
  return builtin.find((t) => t.frame === want) ?? builtin[0] ?? S.templates[0] ?? null;
}
function resetWork() {
  const t = defaultTemplate();
  Object.assign(S, {
    projectId: null, templateId: t?.id ?? null, templateName: t?.name ?? '',
    step: 1, input: '', inAn: null, an: null, sheetInput: null, pickedBranch: null, branch: null, branchId: null, clinic: '', clinicAuto: true, sheet: null,
    mistakes: NO_MISTAKES(), review: null, onlyIssues: false, acked: new Set<string>(),
    tpl: t?.frame ?? 'a', size: 'ig', page: 0, sel: null, tab: 'content',
    theme: structuredClone(t?.theme ?? defaultTheme('a')), textSizes: structuredClone(t?.textSizes ?? defaultTextSizes('a')), layout: {},
    layouts: { ig: [], line: [] }, cv: null, saveState: 'saved',
  });
}
async function loadClinic(id: number) {
  const [projects, templates, branches] = await Promise.all([api.projects(id), api.templates(id), api.branches(id)]);
  Object.assign(S, { clinicId: id, projects, templates, branches });
  ls.set(LAST_CLINIC, String(id));
  // 마지막에 보던 지점을 다시 고른다(지워진 지점이면 모든 지점)
  const raw = ls.get(LAST_BRANCH + id);
  S.branchFilter = raw === 'none' ? 'none' : branches.some((b) => String(b.id) === raw) ? Number(raw) : 'all';
}
export async function refreshLists() {
  const id = S.clinicId;
  if (id == null) return;
  try {
    const [projects, templates, branches] = await Promise.all([api.projects(id), api.templates(id), api.branches(id)]);
    if (S.clinicId !== id) return; // 기다리는 사이 다른 클리닉으로 갔으면 버린다
    S.projects = projects; S.templates = templates; S.branches = branches;
    if (typeof S.branchFilter === 'number' && !branches.some((b) => b.id === S.branchFilter)) S.branchFilter = 'all';
    emit();
  } catch { /* 목록은 다음에 다시 읽는다 */ }
}
function adopt(p: Project) {
  const an = p.sheetInput ? analyzeSheet(parseSheet(p.sheetInput)) : null;
  Object.assign(S, {
    projectId: p.id, templateId: p.templateId, templateName: S.templates.find((t) => t.id === p.templateId)?.name ?? '',
    input: p.sheetInput ?? '', inAn: an, an: an?.ok ? an : null, sheetInput: p.sheetInput,
    pickedBranch: null, branch: p.sheet?.branch ?? (an?.ok ? an.branches[0] ?? null : null), branchId: p.branchId, clinic: p.name, clinicAuto: false, sheet: p.sheet,
    mistakes: NO_MISTAKES(), review: null, onlyIssues: false, acked: new Set<string>(),
    tpl: p.frame, size: 'ig', page: 0, sel: null, tab: 'content',
    theme: p.theme, textSizes: p.textSizes, layout: p.layout, layouts: { ig: [], line: [] }, cv: null, saveState: 'saved',
  });
  S.step = 1; S.view = 'edit'; S.dlg = null;
  if (S.sheet && S.an) {
    S.review = verify(S.sheet, S.an, S.sheet.branch);
    goStep(S.review.blocks.length ? 2 : 3); // 시안의 「저장한 작업 열기」와 같다: 막힘이 있으면 가격 확인, 없으면 만들기
  } else emit();
}
/** 저장한 작업을 연다. 먼저 지금 작업을 끝까지 저장한다(저장 못 하면 넘어가지 않는다). */
export async function openProject(id: number): Promise<boolean> {
  if (inTour()) return false;
  if (!(await flush())) return false;
  try {
    const p = await api.project(id);
    if (p.clinicId !== S.clinicId) await loadClinic(p.clinicId);
    adopt(p);
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
/** 편집 화면 → 작업 목록. 먼저 지금 작업을 끝까지 저장한다(저장 못 하면 돌아가지 않는다) */
export async function goHome(): Promise<boolean> {
  if (inTour()) return false;
  if (S.view === 'home') return true;
  if (!(await flush())) { emit(); return false; }
  resetWork();
  S.view = 'home'; S.dlg = null;
  emit();
  void refreshLists();
  return true;
}
export async function switchClinic(id: number) {
  if (inTour() || id === S.clinicId) return;
  if (!(await flush())) { emit(); return; }
  try { await loadClinic(id); resetWork(); S.view = 'home'; emit(); } catch (e) { toast(errMsg(e)); }
}
export function setBranchFilter(v: BranchFilter) {
  S.branchFilter = v;
  if (S.clinicId != null) ls.set(LAST_BRANCH + S.clinicId, String(v));
  emit();
}
export function setHomeTab(t: HomeTab) { S.homeTab = t; emit(); }
/** 지금 거르기에 맞는 작업들(최근 수정 순은 서버가 정렬) */
export function filteredProjects(): ProjectSummary[] {
  const f = S.branchFilter;
  return S.projects.filter((p) => (f === 'all' ? true : f === 'none' ? p.branchId == null : p.branchId === f));
}
export const branchOf = (id: number | null | undefined) => (id == null ? null : S.branches.find((b) => b.id === id) ?? null);
export async function addClinic(name: string, nameJa: string): Promise<boolean> {
  try {
    const c = await api.createClinic(name, nameJa.trim() || null);
    if (!(await flush())) return false;
    S.clinics = await api.clinics();
    await loadClinic(c.id);
    resetWork();
    S.view = 'home'; S.dlg = null;
    toast(`클리닉 「${c.name}」을 추가했습니다`);
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
export async function updateClinic(name: string, nameJa: string): Promise<boolean> {
  if (S.clinicId == null) return false;
  try {
    const c = await api.updateClinic(S.clinicId, name, nameJa.trim() || null);
    S.clinics = await api.clinics();
    S.dlg = null;
    toast(`클리닉 이름을 「${c.name}」으로 바꿨습니다`);
    emit();
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
/** 작업이 없는 클리닉만 지울 수 있다(서버가 막는다). 지우면 첫 클리닉으로 간다 */
export async function removeClinic(): Promise<boolean> {
  const c = clinicOf();
  if (!c) return false;
  try {
    await api.deleteClinic(c.id);
    S.clinics = await api.clinics();
    S.dlg = null;
    const next = S.clinics[0];
    if (next) { await loadClinic(next.id); resetWork(); } else Object.assign(S, { clinicId: null, projects: [], templates: [], branches: [] });
    S.view = 'home';
    toast(`클리닉 「${c.name}」을 지웠습니다`);
    emit();
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
export async function addBranch(nameJa: string, nameKo: string): Promise<boolean> {
  if (S.clinicId == null) return false;
  try {
    const b = await api.addBranch(S.clinicId, nameJa, nameKo.trim() || null);
    await refreshLists();
    setBranchFilter(b.id);
    S.dlg = null;
    toast(`지점 「${b.nameJa}」을 추가했습니다`);
    emit();
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
export async function removeBranch(id: number) {
  try {
    await api.deleteBranch(id);
    if (S.branchFilter === id) setBranchFilter('all');
    await refreshLists();
    toast('지점을 지웠습니다');
  } catch (e) { toast(errMsg(e)); }
}
export async function createWork(name: string, templateId: number, branchId: number | null = null): Promise<boolean> {
  if (S.clinicId == null) return false;
  if (!(await flush())) return false;
  try {
    const p = await api.createProject(S.clinicId, templateId, name.trim() || '가격표', branchId);
    adopt(p);
    S.dlg = null;
    toast(`새 작업 「${p.name}」을 만들었습니다`);
    void refreshLists();
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
/** 템플릿 탭의 「이름·설명 바꾸기」. 이 템플릿을 쓰는 작업의 「선택한 템플릿」 칸에도 바뀐 이름·설명이 보인다(작업의 디자인은 그대로) */
export async function renameTemplate(id: number, name: string, description: string): Promise<boolean> {
  try {
    const t = await api.renameTemplate(id, name, description);
    S.dlg = null; S.renameTpl = null;
    putTemplate(t);
    await refreshLists();
    toast(`템플릿 「${t.name}」의 이름·설명을 저장했습니다`);
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
/** 서버가 돌려준 템플릿을 목록에 바로 반영한다(목록을 다시 읽기 전에도 칸이 새 이름·설명을 보이게) */
function putTemplate(t: Template) {
  const i = S.templates.findIndex((x) => x.id === t.id);
  S.templates = i < 0 ? [...S.templates, t] : S.templates.map((x) => (x.id === t.id ? t : x));
  if (S.templateId === t.id) S.templateName = t.name;
}
/** 이 작업의 「선택한 템플릿」. 템플릿이 지워졌으면 null */
export const curTemplate = (): Template | null => (S.templateId == null ? null : S.templates.find((t) => t.id === S.templateId) ?? null);
/** 키 순서와 상관없이 같은 값인가 */
const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v);
const sameValue = (a: unknown, b: unknown) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
/** 테마 칸에서 고쳐 색·배경·글자 크기 등이 템플릿과 달라졌는가(「템플릿과 달라짐」 표시). 템플릿이 없거나 틀이 다른 옛 작업은 따로 보여 주므로 false */
export function differsFromTemplate(): boolean {
  const t = curTemplate();
  if (!t || t.frame !== S.tpl || inTour()) return false; // 둘러보기 견본은 템플릿과 비교하지 않는다
  return !sameValue(t.theme, S.theme) || !sameValue(t.textSizes, S.textSizes);
}
/** 기본 템플릿도 복사하면 이 클리닉의 「내 템플릿」이 된다 */
export async function duplicateTemplate(id: number) {
  if (S.clinicId == null) return;
  try { const t = await api.copyTemplate(id, S.clinicId); await refreshLists(); toast(`템플릿 「${t.name}」을 만들었습니다`); } catch (e) { toast(errMsg(e)); }
}
export async function removeTemplate(id: number) {
  try { await api.deleteTemplate(id); await refreshLists(); toast('템플릿을 지웠습니다'); } catch (e) { toast(errMsg(e)); }
}
export async function openTemplateDesign(t: Template, sample: Promise<PriceSheet>) {
  resetWork();
  Object.assign(S, { dlg: 'tplDesign', templateId: t.id, tpl: t.frame, tab: 'theme',
    theme: structuredClone(t.theme), textSizes: structuredClone(t.textSizes) });
  const draft = S.theme;
  emit();
  try {
    const sheet = await sample;
    await ensureFonts(sheet, draft, S.textSizes, t.frame);
    if (S.theme === draft) { S.sheet = sheet; relayout(); }
  } catch (e) { if (S.theme === draft) toast(errMsg(e)); }
}
export async function saveDesign() {
  const id = S.templateId;
  if (S.dlg !== 'tplDesign' || id == null) return;
  try {
    const draft = S.theme;
    const t = await api.saveTemplateDesign(id, draft, S.textSizes);
    if (t.builtin || S.clinicId === t.clinicId) putTemplate(t);
    if (S.dlg === 'tplDesign' && S.theme === draft) closeDlg();
    toast(`템플릿 「${t.name}」의 디자인을 저장했습니다`);
  } catch (e) { toast(errMsg(e)); }
}
export function openRenameTpl(t: Template) { S.renameTpl = t; S.dlg = 'tplRename'; emit(); }
/** 지우기 확인을 띄운다(window.confirm 대신 시안의 작은 대화상자). 「지우기」를 누르면 run을 실행한다 */
export function askConfirm(c: Confirm) { S.confirm = c; S.dlg = 'confirm'; emit(); }
export function runConfirm() { const c = S.confirm; S.confirm = null; S.dlg = null; emit(); if (c) void c.run(); }
export async function renameWork(id: number, name: string): Promise<boolean> {
  try {
    if (id === S.projectId && !(await flush())) return false;
    const p = await api.updateProject(id, { name });
    if (id === S.projectId) { S.clinic = p.name; S.clinicAuto = false; }
    await refreshLists();
    toast('작업명을 저장했습니다');
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
export async function copyWork(id: number) {
  try { if (id === S.projectId && !(await flush())) return; const p = await api.copyProject(id); await refreshLists(); toast(`「${p.name}」을 만들었습니다`); } catch (e) { toast(errMsg(e)); }
}
export async function deleteWork(id: number) {
  try {
    if (id === S.projectId) { window.clearTimeout(saveT); dirty.clear(); await chain; }
    await api.deleteProject(id);
    if (id === S.projectId) resetWork();
    await refreshLists();
    toast('작업을 지웠습니다');
  } catch (e) { toast(errMsg(e)); }
}
/**
 * 「선택한 템플릿」 칸의 저장 창: 이름·설명과 지금 작업의 색·배경·글자 크기를 새 템플릿으로 저장하거나 이 작업의 템플릿에 덮어쓴다.
 * 저장한 뒤 이 작업은 저장한 템플릿을 가리킨다(서버도 같이 바꾼다).
 */
export async function saveTemplate(name: string, description: string, overwriteId?: number): Promise<boolean> {
  if (S.projectId == null || inTour()) { toast('둘러보기 중에는 템플릿을 저장하지 않습니다'); return false; }
  try {
    if (!(await flush())) return false; // 저장이 안 됐으면 옛 값이 템플릿에 들어가므로 만들지 않는다
    const pid = S.projectId;
    const t = await api.saveAsTemplate(pid, name, description, overwriteId);
    if (S.projectId === pid) S.templateId = t.id;
    putTemplate(t);
    S.dlg = null;
    toast(overwriteId != null ? `템플릿 「${t.name}」에 덮어썼습니다` : `새 템플릿 「${t.name}」으로 저장했습니다. 새 작업을 만들 때 고를 수 있습니다`);
    void refreshLists();
    return true;
  } catch (e) { toast(errMsg(e)); return false; }
}
export function openDlg(d: Dlg) { if (d === 'new') void refreshLists(); S.dlg = d; emit(); }
export function closeDlg() { if (S.exporting) return; if (S.dlg === 'tplDesign') resetWork(); S.dlg = null; S.full = null; S.confirm = null; emit(); }

let bootP: Promise<void> | null = null;
/** 처음 한 번: 클리닉 목록을 읽고 작업 목록 화면에서 시작한다(마지막에 보던 클리닉·지점으로). 사용자 결정 2026-12-10. */
export function boot(): Promise<void> {
  bootP ??= (async () => {
    try {
      S.clinics = await api.clinics();
      const lastC = Number(ls.get(LAST_CLINIC));
      const cid = S.clinics.find((c) => c.id === lastC)?.id ?? S.clinics[0]?.id;
      if (cid != null) { await loadClinic(cid); resetWork(); }
      S.view = 'home';
    } catch (e) { toast(errMsg(e)); }
    S.ready = true;
    emit();
  })();
  return bootP;
}

// ===== 노선 띠 (단계) =====
export function goStep(n: Step) {
  if (n === 2 && !S.sheet) return;
  if (n === 3 && (!S.review || S.review.blocks.length)) return;
  S.step = n;
  if (n === 2) refreshReview();
  if (n === 3) {
    relayout();
    void ensureFonts(S.sheet, S.theme, S.textSizes, S.tpl).then(() => { if (S.step === 3) relayout(); });
  }
  emit();
  window.scrollTo(0, 0);
}
function refreshReview() { if (S.sheet && S.an) S.review = verify(S.sheet, S.an, S.sheet.branch); }

// ===== 1단계: 시트 넣기 =====
const autoName = () => {
  const c = clinicOf();
  return [inTour() ? 'velyB' : c?.nameJa || c?.name || '', S.branch || ''].filter(Boolean).join(' ');
};
export function onInput(text: string) {
  S.input = text;
  if (!text.trim()) { S.pickedBranch = null; S.inAn = null; emit(); return; }
  const an = analyzeSheet(parseSheet(text));
  S.inAn = an;
  if (!an.ok || !an.branches.includes(S.pickedBranch ?? '')) S.pickedBranch = null;
  if (an.ok) {
    // 작업을 만들 때 고른 지점이 시트에도 있으면 그 지점을 먼저 고른다
    const mine = branchOf(S.branchId)?.nameJa;
    if (!S.branch || !an.branches.includes(S.branch)) S.branch = (mine && an.branches.includes(mine) ? mine : an.branches[0]) || null;
    if (!S.clinic || S.clinicAuto) { S.clinic = autoName(); S.clinicAuto = true; }
  }
  emit();
}
export function pickBranch(b: string) {
  S.branch = b; S.pickedBranch = b;
  if (S.clinicAuto) S.clinic = autoName();
  emit();
  after(() => document.querySelector<HTMLInputElement>(`#detect input[name=branch][value="${CSS.escape(b)}"]`)?.focus());
}
export function setWorkName(v: string) {
  S.clinic = v; S.clinicAuto = false;
  if (S.sheet) { S.sheet.clinic = v; markDirty('name', 'sheet'); } else markDirty('name');
  emit();
}
export async function loadSample() {
  try {
    const res = await fetch(S.tpl === 'c' ? '/sample/thecell.tsv' : '/sample/velyb.tsv');
    if (!res.ok) throw new Error('견본 시트를 읽지 못했습니다');
    onInput(await res.text());
    after(() => $('#btnNormalize')?.focus());
  } catch (e) { toast(errMsg(e)); }
}
export function openFile(f: File | undefined) {
  if (!f) return;
  if (/\.xlsx?$/i.test(f.name)) { toast('XLSX는 아직 지원하지 않습니다. 붙여넣기나 CSV·TSV 파일을 써 주세요'); return; }
  void f.text().then(onInput);
}
/** 열 이름으로 정리한다(AI 아님). 시험용 실수는 켰을 때만 섞는다. */
function normalize(an: Analysis, branch: string | null): PriceSheet {
  const sheet = normalizeByColumns(an, branch, S.clinic);
  applyMistakes(sheet, S.mistakes);
  return sheet;
}
/** 시트와 작업 지점을 같은 자동 저장 요청에 담는다. */
function doNormalize() {
  if (!S.inAn?.ok) return;
  S.an = S.inAn; S.sheetInput = S.input;
  if (!inTour() && S.branch && (S.branchId != null || S.pickedBranch === S.branch)) {
    const branchId = S.branches.find((b) => b.nameJa === S.branch)?.id ?? null;
    if (S.branchId !== branchId) {
      S.branchId = branchId;
      markDirty('branchId');
    }
  }
  S.sheet = normalize(S.an, S.branch);
  S.layout = S.layout.cover ? { cover: S.layout.cover } : {}; // 다시 정리하면 항목 id가 바뀌므로 직접 배치·당기기·꽉 채우기도 처음으로
  S.acked = new Set(); S.page = 0; S.sel = null;
  S.review = verify(S.sheet, S.an, S.sheet.branch);
  markDirty('name', 'sheetInput', 'sheet', 'layout');
  goStep(2);
}
/** 정리 → 가격 대조 → 2단계. 등록 지점은 현재 클리닉의 시트 지점명으로 찾는다. */
export function normalizeNow() {
  if (S.normalizing || !S.inAn?.ok) return;
  S.normalizing = true;
  emit();
  const pid = S.projectId, tour = inTour();
  window.setTimeout(() => {
    try {
      if (inTour() !== tour) return; // 둘러보기를 그 사이 열거나 닫았으면 멈춘다
      if (!tour && (pid == null || S.projectId !== pid || S.view !== 'edit')) throw new Error(pid == null ? '작업 목록에서 「새 작업」을 먼저 만들어 주세요' : '정리하는 사이 다른 화면으로 가서 정리를 멈췄습니다');
      doNormalize();
      void refreshLists();
    } catch (e) { toast(errMsg(e)); }
    S.normalizing = false;
    emit();
  }, 450);
}

// ===== 2단계: 가격 확인 =====
export function setOnlyIssues(on: boolean) { S.onlyIssues = on; emit(); }
export function renormalize(quiet?: boolean) {
  if (!S.an || !S.sheet) return;
  S.sheet = normalize(S.an, S.sheet.branch);
  S.layout = S.layout.cover ? { cover: S.layout.cover } : {}; S.acked = new Set();
  refreshReview();
  markDirty('sheet', 'layout');
  emit();
  if (!quiet) toast('원본에서 다시 정리했습니다');
}
export function setMistake(k: keyof Mistakes, on: boolean) { S.mistakes = { ...S.mistakes, [k]: on }; renormalize(true); }
export function fixByKey(key: string) {
  const iss = S.review?.issues.find((i) => issueKey(i) === key);
  if (iss && S.sheet && S.an) fixIssue(S.sheet, S.an, iss);
  refreshReview();
  markDirty('sheet');
}
export function fixInReview(key: string) { fixByKey(key); emit(); toast('원본 값으로 고쳤습니다'); }
export function ack(key: string) { S.acked.add(key); emit(); }
export function fixAllBlocks() {
  if (!S.sheet || !S.an) return;
  for (let i = 0; i < 30; i++) {
    const b = verify(S.sheet, S.an, S.sheet.branch).blocks.find((x: Issue) => FIX_LABEL[x.kind]);
    if (!b) break;
    fixIssue(S.sheet, S.an, b);
  }
  refreshReview();
  markDirty('sheet');
  emit();
}

// ===== 3단계: 만들기 =====
let DRAG: string | null = null;
let relayoutT: number | undefined;
// 끄는 중에는 다시 그리지 않는다(끄는 요소가 사라지면 끌기가 끊긴다). 끌기가 끝나면 그린다.
export function scheduleRelayout() {
  window.clearTimeout(relayoutT);
  relayoutT = window.setTimeout(() => { if (DRAG) { scheduleRelayout(); return; } relayout(); }, 140);
}
const lay = (size: SizeKey, opts?: Parameters<typeof layoutSheet>[6]) => layoutSheet(S.sheet!, S.theme, S.textSizes, S.tpl, size, S.layout, opts);
export function relayout() {
  if (!S.sheet || (!S.an && S.dlg !== 'tplDesign')) return;
  if (S.an) S.review = verify(S.sheet, S.an, S.sheet.branch);
  const sizes = sizesFor(S.tpl);
  if (!sizes.includes(S.size)) S.size = 'ig';
  S.layouts = { ig: lay('ig'), line: sizes.includes('line') ? lay('line') : [] };
  const pages = S.layouts[S.size];
  if (S.page >= pages.length) S.page = Math.max(0, pages.length - 1);
  // 입력 중에는 내용 칸의 나눔을 다시 뜨지 않는다(행이 다른 자리로 옮겨 가면 입력이 끊긴다). 표시(빨간 행 등)는 바로 바뀐다.
  if (S.tab === 'content' && !(document.activeElement as HTMLElement | null)?.closest?.('#paneContent')) renderContent();
  emit();
}
export const layoutKey = (): LayoutKey => `${S.tpl}:${S.size}`;
export function blockCat(bid: string): PriceCategory | undefined { return S.sheet?.categories.find((x) => bid === x.id || bid.startsWith(x.id + '_')); }
/** 이 페이지가 「○페이지로 넘기기」 때문에 시작됐는지 */
export function forcedStart(p: LaidPage): boolean {
  const b = p.blocks[0];
  if (S.tpl === 'c' || !b || b.cont || p.manual) return false;
  const c = blockCat(b.id);
  return !!(c && c.pageBreakBefore && c.items[0] && b.items[0] && c.items[0].id === b.items[0].id);
}
export const blockTitle = (b: LaidBlock) => (S.tpl === 'b' ? b.items[0]?.name : b.title) || '';
/** 내용 칸이 그릴 나눔과 버튼 정보를 지금 상태로 다시 뜬다(시안의 renderContent) */
export function renderContent() {
  const sh = S.sheet;
  if (!sh) { S.cv = null; return; }
  const pages = S.layouts[S.size], tpl = S.tpl, size = S.size;
  const manual = !!pages[0]?.manual;
  const pageOf = new Map<string, number>(), blockPage = new Map<string, number>();
  pages.forEach((p, pi) => p.blocks.forEach((b) => { if (!blockPage.has(b.id)) blockPage.set(b.id, pi); b.items.forEach((x) => pageOf.set(x.id, pi)); }));
  const forced = pages.map((p) => !manual && forcedStart(p));
  // 페이지 머리: 당긴 장이면 「되돌리기」, 이 장 맨 위 카드를 앞 장에 넣을 수 있으면 「N페이지로 당기기 · N%」, 안 되면 이유
  const ctl: PageCtl[] = pages.map((p, pi) => {
    const unpull = p.blocks.some((b) => b.pulled);
    const b0 = p.blocks[0];
    if (tpl === 'c' || manual || pi === 0 || !b0 || b0.cont || forcedStart(p)) return { unpull, pull: null };
    // 앞 장에 넣어 보고(하한 없이) 필요한 비율을 잰다
    const ps = lay(size, { extraPull: b0.id, minScale: 0 });
    const np = ps.findIndex((q) => q.blocks.some((b) => b.items.some((x) => x.id === b0.items[0].id)));
    if (np !== pi - 1) return { unpull, pull: null };
    const s = ps[np].scale || 1;
    return { unpull, pull: { id: b0.id, ok: s >= PULL_MIN, s, name: blockTitle(b0) } };
  });
  // 카테고리 오른쪽 버튼(자동 나눔일 때): 페이지 번호로 말한다. 저장은 pageBreakBefore 하나(IG·LINE 공통), 번호는 지금 크기 기준으로 계산.
  const move = new Map<string, MoveCtl>();
  if (tpl !== 'c' && !manual) {
    const pageFirst = new Set(pages.map((p) => p.blocks[0]?.items[0]?.id).filter(Boolean));
    sh.categories.forEach((c, ci) => {
      const id = c.items[0]?.id, pi = id ? pageOf.get(id) : undefined;
      if (!ci || !id || pi == null) return;
      if (c.pageBreakBefore) {
        c.pageBreakBefore = false;
        const back = lay(size).findIndex((p) => p.blocks.some((b) => b.items.some((x) => x.id === id)));
        c.pageBreakBefore = true;
        move.set(c.id, { kind: 'off', label: back >= 0 && back < pi ? `${back + 1}페이지로 되돌리기` : '자동으로 되돌리기' });
      } else if (!pageFirst.has(id)) move.set(c.id, { kind: 'on', to: pi + 2 }); // 이미 페이지 맨 위면 넘겨도 바뀌는 게 없다
    });
  }
  S.cv = { pages, tpl, size, manual, pageOf, blockPage, ctl, forced, move };
}
export function goPage(i: number, revealContent = false) {
  const n = S.layouts[S.size].length;
  S.page = Math.max(-1, Math.min(i, n - 1));
  if (revealContent) {
    setTab('content');
    after(() => $(`#paneContent [data-drop-page="${S.page}"]`)?.scrollIntoView({ block: 'start' }));
  }
  emit();
}
export function selectItem(id: string, fromPreview: boolean) {
  S.sel = id;
  if (fromPreview) {
    if (S.tab !== 'content') setTab('content');
    after(() => {
      const row = $(`#paneContent [data-row="${CSS.escape(id)}"]`);
      if (row) { row.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); row.querySelector('input')?.focus({ preventScroll: true }); }
    });
  }
  emit();
}
/** 내용 칸의 행에 초점이 들어옴: 그 행을 고르고 그 페이지를 보여 준다 */
export function focusRow(id: string) {
  if (S.sel === id) return;
  S.sel = id;
  const pi = S.layouts[S.size].findIndex((p) => p.blocks.some((b) => b.items.some((x) => x.id === id)));
  if (pi >= 0 && pi !== S.page) S.page = pi;
  emit();
}
export function setTab(t: Tab) {
  S.tab = t;
  if (t === 'content') renderContent();
  emit();
}
export function setSize(s: SizeKey) {
  if (!sizesFor(S.tpl).includes(s)) return;
  S.size = s; S.page = 0;
  relayout(); renderContent(); emit();
}
export const warnsFor = (id: string) => [...new Set([...S.layouts.ig, ...S.layouts.line].flatMap((p) => p.warns.filter((w) => w.id === id).map((w) => w.w)))];

// ----- 내용 고치기
const findItem = (id: string) => (S.sheet ? allItems(S.sheet).find(({ it }) => it.id === id) : undefined);
export function editItem(id: string, fn: (it: PriceItem) => void) {
  const f = findItem(id); if (!f) return;
  fn(f.it);
  S.sel = id;
  markDirty('sheet'); scheduleRelayout(); emit();
}
export const editName = (id: string, v: string) => editItem(id, (it) => { it.name = v; });
export const editDesc = (id: string, v: string) => editItem(id, (it) => { it.descLines = v ? [v] : []; });
export const editBadge = (id: string, v: BadgeKind) => editItem(id, (it) => { it.badge = v; });
export const editPrice = (id: string, v: string) => editItem(id, (it) => { const d = v.normalize('NFKC').replace(/\D/g, ''); it.price = d ? Number(d) : 0; });
export function editCat(id: string, fn: (c: PriceCategory) => void) {
  const c = S.sheet?.categories.find((x) => x.id === id); if (!c) return;
  fn(c);
  markDirty('sheet'); scheduleRelayout(); emit();
}
export function reorderCategory(id: string, targetId: string, below: boolean) {
  const cats = S.sheet?.categories;
  if (!cats || id === targetId) return;
  const from = cats.findIndex(c => c.id === id);
  const target = cats.findIndex(c => c.id === targetId);
  if (from < 0 || target < 0) return;
  const to = target + Number(below) - Number(from < target);
  if (from === to) return;
  const [category] = cats.splice(from, 1);
  cats.splice(to, 0, category);
  markDirty('sheet');
  relayout(); renderContent(); emit();
}
export function editNote(i: number, v: string) { if (!S.sheet) return; S.sheet.footnotes[i] = v; markDirty('sheet'); scheduleRelayout(); emit(); }
/** 틀 C: 「다음 열에서 시작」·「전체 폭」 */
export function setCatFlag(id: string, flag: 'break' | 'full' | 'single', on: boolean) {
  const c = S.sheet?.categories.find((x) => x.id === id); if (!c) return;
  if (flag === 'break') c.pageBreakBefore = on;
  else if (flag === 'single') c.span = on ? 'full-single' : 'full';
  else c.span = on ? 'full' : 'column';
  markDirty('sheet');
  relayout(); renderContent(); emit();
}
export function fixInContent(key: string) { fixByKey(key); relayout(); renderContent(); emit(); toast('원본 가격으로 되돌렸습니다'); }

// ----- 넘기기 · 당기기
function setKeyed<T>(field: 'place' | 'fill' | 'pulls' | 'notes', key: LayoutKey, value: T | undefined) {
  const rec = { ...(S.layout[field] as Partial<Record<LayoutKey, T>> | undefined) };
  if (value === undefined) delete rec[key]; else rec[key] = value;
  const next = { ...S.layout } as Record<string, unknown>;
  if (Object.keys(rec).length) next[field] = rec; else delete next[field];
  S.layout = next as Layout;
}
/** keep(id, key)로 남길 당김만 남긴다 */
function setPulls(keep: (id: string, key: LayoutKey) => boolean) {
  (Object.entries(S.layout.pulls || {}) as [LayoutKey, string[]][]).forEach(([k, ids]) => { const v = ids.filter((id) => keep(id, k)); setKeyed('pulls', k, v.length ? v : undefined); });
}
export function setBreak(ci: number, on: boolean) {
  const c = S.sheet?.categories[ci]; if (!c || !!c.pageBreakBefore === on) return;
  c.pageBreakBefore = on;
  if (on) setPulls((id) => id !== c.id && !id.startsWith(c.id + '_')); // 넘긴 카테고리는 당긴 것도 푼다(모든 틀·크기)
  markDirty('sheet', 'layout');
  relayout(); if (S.tab === 'content') renderContent(); emit();
}
export function toggleBreak(catId: string, on: boolean) {
  if (!S.sheet) return;
  const ci = S.sheet.categories.findIndex((x) => x.id === catId), c = S.sheet.categories[ci];
  if (!c) return;
  setBreak(ci, on);
  const pi = S.layouts[S.size].findIndex((p) => p.blocks.some((b) => b.items.some((x) => x.id === c.items[0]?.id)));
  toast(on ? `「${c.title}」부터 ${pi + 1}페이지에서 시작합니다` : `「${c.title}」을 ${pi + 1}페이지로 되돌렸습니다`);
  after(() => ($(`#paneContent [data-break][data-id="${CSS.escape(c.id)}"]`) || $(`#paneContent .cat[data-cat="${CSS.escape(c.id)}"] .cat-in`))?.focus());
}
function pullCard(blockId: string, on: boolean) {
  // 당기기는 지금 보고 있는 틀·크기에만 적용한다
  const pk = layoutKey();
  if (on) setKeyed('pulls', pk, [...new Set([...(S.layout.pulls?.[pk] || []), blockId])]);
  else setPulls((id, k) => !(k === pk && id === blockId));
  markDirty('layout');
  relayout(); if (S.tab === 'content') renderContent(); emit();
}
export function pull(id: string) {
  pullCard(id, true);
  const pages = S.layouts[S.size], pi = pages.findIndex((p) => p.blocks.some((b) => b.id === id && b.pulled));
  toast(`${pi + 1}페이지에 넣고 그 장 카드를 ${pct(pages[pi]?.scale || 1)}%로 줄였습니다`);
  after(() => $(`#paneContent [data-unpull="${pi}"]`)?.focus());
}
export function unpull(pi: number) {
  const ids = S.layouts[S.size][pi]?.blocks.filter((b) => b.pulled).map((b) => b.id) || [];
  ids.forEach((id) => pullCard(id, false));
  toast(`${pi + 1}페이지를 원래 크기로 되돌렸습니다`);
  after(() => [...document.querySelectorAll<HTMLElement>('#paneContent [data-pull]')].find((b) => ids.includes(b.dataset.pull || ''))?.focus());
}

// ----- 카드 끌어 옮기기 · 꽉 채우기 (틀 C는 2단 배치라 쓰지 않는다)
/** 지금 보이는 나눔을 블록 id 목록으로 뜬다. 한 페이지보다 커서 나뉜 카테고리는 처음 나온 페이지에 통째로 둔다. */
export function currentPlace(): string[][] {
  const seen = new Set<string>();
  return S.layouts[S.size].map((p) => p.blocks.map((b) => b.id).filter((id) => !seen.has(id) && seen.add(id)));
}
function setFillList(key: LayoutKey, list: string[]) { setKeyed('fill', key, list.length ? [...new Set(list)] : undefined); }
export function moveBlock(id: string, toPage: number, ref: string | null, after_: boolean) {
  if (!S.sheet || !id || S.tpl === 'c') return;
  const key = layoutKey(), cur = currentPlace(), before = JSON.stringify(cur.filter((p) => p.length));
  if (!cur.some((p) => p.includes(id))) return; // 지금 크기·틀에 없는 카드(끌기 상태가 남아 있던 경우)
  const fillIdx = S.layouts[S.size].map((p, i) => (p.fillOn ? i : -1)).filter((i) => i >= 0);
  // 페이지마다 고른 주석은 장 번호가 아니라 그 장에 있던 내용(옮기는 카드가 아닌 첫 카드의 첫 항목)으로 기억했다가, 다시 나눈 뒤 그 항목이 있는 장에 단다
  const notesKept = !!S.layout.notes?.[key];
  const noteAnchors = notesKept ? S.layouts[S.size].flatMap((p) => {
    if (!p.notes) return [];
    const a = (p.blocks.find((b) => b.id !== id) ?? p.blocks[0])?.items[0]?.id;
    return a ? [a] : [];
  }) : [];
  const r = planMove(cur, fillIdx, id, toPage, ref, after_);
  if (JSON.stringify(r.place) === before) { emit(); return; } // 제자리에 놓음: 바꾸지 않는다(자동 나눔도 그대로)
  // 꽉 채우기는 페이지 맨 위 항목 id로 저장하므로, 옮긴 뒤 각 장의 맨 위 항목으로 다시 적는다
  const firstItem = (bid: string) => { const c = blockCat(bid); return S.tpl === 'b' && c ? bid.slice(c.id.length + 1) : c?.items[0]?.id; };
  setKeyed('place', key, r.place);
  setFillList(key, r.fill.map((i) => firstItem(r.place[i][0])).filter((x): x is string => !!x));
  markDirty('layout');
  relayout();
  if (notesKept) {
    const laid = S.layouts[S.size], was = JSON.stringify(S.layout.notes?.[key]);
    setNotePages(key, noteAnchors.map((a) => laid.findIndex((p) => p.blocks.some((b) => b.items.some((x) => x.id === a)))).filter((i) => i >= 0), laid.length);
    if (JSON.stringify(S.layout.notes?.[key]) !== was) relayout();
    // 고른 번호가 장 밖이 돼 엔진이 옮겼으면 그린 대로 저장한다
    const drawn = notePages(), stored = S.layout.notes?.[key];
    if (stored && !same(drawn, stored)) setNotePages(key, drawn, S.layouts[S.size].length);
  }
  const pages = S.layouts[S.size], pi = pages.findIndex((p) => p.blocks.some((b) => b.id === id));
  if (pi >= 0) S.page = pi;
  renderContent(); emit();
  const p = pages[pi], c = blockCat(id), name = S.tpl === 'b' ? c?.items.find((x) => id === `${c.id}_${x.id}`)?.name : c?.title;
  toast(`「${name || '카드'}」을 ${pi + 1}페이지로 옮겼습니다${p && p.scale < 1 ? ` · 넘쳐서 카드를 ${pct(p.scale)}%로 줄였습니다` : ''}`);
}
export function resetPlace() {
  setKeyed('place', layoutKey(), undefined);
  markDirty('layout');
  relayout(); renderContent(); emit();
  toast(`${SIZES[S.size].label}·틀 ${S.tpl.toUpperCase()}를 자동 나눔으로 되돌렸습니다`);
}
export function toggleFill(pi: number) {
  if (S.tpl === 'c') return;
  const fid = S.layouts[S.size][pi]?.blocks[0]?.items[0]?.id; if (!fid) return;
  const key = layoutKey(), cur = new Set(S.layout.fill?.[key] || []), on = !cur.has(fid);
  if (on) cur.add(fid); else cur.delete(fid);
  setFillList(key, [...cur]);
  markDirty('layout');
  relayout(); if (S.tab === 'content') renderContent(); emit();
  pi = S.layouts[S.size].findIndex((q) => q.blocks[0]?.items[0]?.id === fid);
  const p = S.layouts[S.size][pi];
  if (!p) return;
  if (!on) toast(`${pi + 1}페이지 꽉 채우기를 껐습니다`);
  else if (p.scale < 1) toast(`${pi + 1}페이지가 넘쳐서 카드를 ${pct(p.scale)}%로 줄여 맞췄습니다`);
  else if (p.scale > 1) toast(`${pi + 1}페이지 카드를 ${pct(p.scale)}%로 키워 꽉 채웠습니다${p.fillCapped ? '. 글자가 카드 폭에 들어가는 만큼만 키우고, 남는 자리는 카드 높이로 채웠습니다' : ''}`);
  else toast(`${pi + 1}페이지 남는 자리를 카드 높이로 채웠습니다${p.fillCapped ? '. 키우면 글자가 카드 폭을 넘어서 크기는 그대로 두었습니다' : ''}`);
}
/** 테마 칸 「모두 켜기 / 모두 끄기」: 지금 크기·틀의 모든 장 꽉 채우기를 한 번에 켜거나 끈다 */
export function setFillAll(on: boolean) {
  if (S.tpl === 'c') return;
  const pages = S.layouts[S.size];
  setFillList(layoutKey(), on ? pages.map((p) => p.blocks[0]?.items[0]?.id).filter((x): x is string => !!x) : []);
  markDirty('layout');
  relayout(); if (S.tab === 'content') renderContent(); emit();
  toast(on ? `${SIZES[S.size].label} ${pages.length}장을 모두 꽉 채웠습니다` : `${SIZES[S.size].label} 꽉 채우기를 모두 껐습니다`);
}

// ----- 페이지마다 주석
/** 지금(또는 size) 크기·틀에서 주석이 들어간 페이지 번호(0부터) */
export const notePages = (size: SizeKey = S.size) => S.layouts[size].map((p, i) => (p.notes ? i : -1)).filter((i) => i >= 0);
/** 주석 페이지 목록을 저장한다. 테마의 주석 위치로 나오는 것과 같으면 지워서 테마를 따르게 한다 */
function setNotePages(key: LayoutKey, list: number[], n: number) {
  const pages = [...new Set(list)].filter((i) => i >= 0 && i < n).sort((a, b) => a - b);
  const byTheme = Array.from({ length: n }, (_, i) => i).filter((i) => notesByMode(S.theme.notes, i));
  setKeyed('notes', key, same(pages, byTheme) ? undefined : pages);
}
/**
 * 주석을 넣고 빼면 그 장 높이가 바뀌어 자동 나눔이 다시 될 수 있다. 꽉 채우기는 장 맨 위 항목 id로 기억하므로,
 * 다시 나눈 뒤에도 같은 번호의 장이 꽉 채운 채로 남게 맨 위 항목으로 다시 적는다.
 */
function relayoutKeepingFill(fillBefore: boolean[]) {
  relayout();
  if (S.tpl === 'c' || !S.sheet) return;
  const pages = S.layouts[S.size];
  if (pages.every((p, i) => !!p.fillOn === !!fillBefore[i])) return;
  setFillList(layoutKey(), pages.map((p, i) => (fillBefore[i] ? p.blocks[0]?.items[0]?.id : undefined)).filter((x): x is string => !!x));
  markDirty('layout'); // 테마만 바꾼 경우에도 다시 적은 꽉 채우기가 저장돼야 PNG·다시 열기가 화면과 같다
  relayout();
}
export function toggleNotes(pi: number) {
  const pages = S.layouts[S.size];
  if (!S.sheet?.footnotes.length || !pages[pi]) return;
  const cur = new Set(notePages()), on = !cur.has(pi), n0 = pages.length;
  if (on) cur.add(pi); else cur.delete(pi);
  setNotePages(layoutKey(), [...cur], n0);
  markDirty('layout');
  relayoutKeepingFill(pages.map((p) => p.fillOn));
  // 장이 줄어 고른 번호가 장 밖이 되면 엔진이 마지막 장으로 옮긴다. 그린 대로 저장해 둔다(화면·저장·PNG가 같게)
  const drawn = notePages(), n1 = S.layouts[S.size].length;
  if (S.layout.notes?.[layoutKey()] && !same(drawn, S.layout.notes[layoutKey()])) setNotePages(layoutKey(), drawn, n1);
  S.page = Math.min(pi, n1 - 1); // 바뀐 장을 미리보기에 보여 준다
  if (S.tab === 'content') renderContent();
  emit();
  // 장이 줄어 고른 장이 없어졌으면 주석을 어디로 옮겼는지 이유와 함께 알린다
  const gone = [...cur].filter((i) => i >= n1);
  toast(`${pi + 1}페이지에 주석을 ${on ? '넣었습니다' : '뺐습니다'}${n1 !== n0 ? ` · ${SIZES[S.size].label}이 ${n1}장이 되었습니다` : ''}${gone.length && drawn.length ? ` · ${gone.map((i) => i + 1).join('·')}페이지가 없어져 주석을 ${drawn[drawn.length - 1] + 1}페이지로 옮겼습니다` : ''}`);
}
/** 테마의 주석 위치를 바꾼다. 페이지마다 고른 것(모든 크기·틀)은 지우고 새 위치를 따르게 한다 */
export function setNotesMode(mode: Theme['notes']) {
  const had = Object.keys(S.layout.notes || {}).length > 0, fillBefore = S.layouts[S.size].map((p) => p.fillOn);
  S.theme.notes = mode;
  if (S.layout.notes) { const next = { ...S.layout }; delete next.notes; S.layout = next; markDirty('layout'); }
  markDirty('theme');
  relayoutKeepingFill(fillBefore);
  if (S.tab === 'content') renderContent();
  emit();
  if (had) toast('페이지마다 고른 주석을 지우고 테마의 주석 위치로 맞췄습니다');
}
/** 지금 크기·틀의 페이지별 주석을 지우고 테마의 주석 위치로 되돌린다 */
export function resetNotes() {
  const fillBefore = S.layouts[S.size].map((p) => p.fillOn);
  setKeyed('notes', layoutKey(), undefined);
  markDirty('layout');
  relayoutKeepingFill(fillBefore);
  if (S.tab === 'content') renderContent();
  emit();
  toast(`${SIZES[S.size].label}·틀 ${S.tpl.toUpperCase()} 주석을 테마대로 되돌렸습니다`);
}
// 끌기: 끄는 동안에는 화면을 다시 그리지 않는다. 놓을 때 한 번만 moveBlock.
function clearDropMarks() { document.querySelectorAll('.drop-before,.drop-after,.drop-in').forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-in')); }
function dropTarget(e: DragEvent): { el: Element; page: number; ref: string | null; after: boolean; mark: string } | null {
  const t = e.target as Element | null;
  if (!t?.closest) return null;
  const pg = t.closest<HTMLElement>('#strip [data-page]');
  if (pg) return { el: pg, page: Number(pg.dataset.page), ref: null, after: false, mark: 'drop-in' };
  const br = t.closest<HTMLElement>('#paneContent [data-drop-page]');
  if (br) { const page = Number(br.dataset.dropPage); return { el: br, page, ref: currentPlace()[page]?.[0] || null, after: false, mark: 'drop-in' }; }
  const card = t.closest<HTMLElement>('#stagePage [data-cat]') || t.closest<HTMLElement>('#paneContent [data-block]');
  if (card) {
    const bid = card.dataset.block || card.dataset.cat || '', r = card.getBoundingClientRect(), aft = e.clientY > r.top + r.height / 2;
    const page = S.layouts[S.size].findIndex((p) => p.blocks.some((b) => b.id === bid));
    return { el: card, page, ref: bid, after: aft, mark: aft ? 'drop-after' : 'drop-before' };
  }
  const st = t.closest('#stage');
  if (st) return { el: st, page: S.page, ref: null, after: false, mark: 'drop-in' };
  return null;
}
function endDrag() { DRAG = null; clearDropMarks(); document.body.classList.remove('is-drag'); }
/** 문서 전체에 끌기 듣개를 단다. 돌려주는 함수로 뗀다. */
export function wireDrag(): () => void {
  const ac = new AbortController(), o = { signal: ac.signal };
  // 끄는 중에 화면이 다시 그려져 dragend가 오지 않은 경우를 대비해, 다음 누름에서 끌기 상태를 푼다
  document.addEventListener('pointerdown', () => { if (DRAG) endDrag(); }, { capture: true, signal: ac.signal });
  document.addEventListener('dragstart', (e) => {
    const g = (e.target as Element | null)?.closest?.<HTMLElement>('[data-drag]');
    if (!g || S.step !== 3 || S.tpl === 'c' || !e.dataTransfer) { endDrag(); return; }
    DRAG = g.dataset.drag || null;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', DRAG || '');
    const box = g.closest('#paneContent [data-block]');
    if (box && e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(box, 24, 18);
    requestAnimationFrame(() => { if (DRAG) document.body.classList.add('is-drag'); });
  }, o);
  document.addEventListener('dragover', (e) => {
    if (!DRAG) return;
    const d = dropTarget(e);
    clearDropMarks();
    if (!d || d.page < 0) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    d.el.classList.add(d.mark);
  }, o);
  document.addEventListener('drop', (e) => {
    if (!DRAG) return;
    const d = dropTarget(e), id = DRAG;
    e.preventDefault();
    endDrag();
    if (!d || d.page < 0 || d.ref === id) return;
    // 페이지 목록·미리보기 바탕처럼 자리를 고르지 않는 곳에 자기 페이지로 놓으면 아무것도 하지 않는다
    if (d.ref == null && S.layouts[S.size][d.page]?.blocks.some((b) => b.id === id)) return;
    moveBlock(id, d.page, d.ref, d.after);
  }, o);
  document.addEventListener('dragend', endDrag, o);
  return () => { ac.abort(); endDrag(); };
}

// ----- 테마 · 글자 크기
export function editTheme(fn: (t: Theme) => void) { fn(S.theme); markDirty('theme'); scheduleRelayout(); emit(); }
const coverUploads: Partial<Record<SizeKey, symbol>> = {};
export function editCover(change: NonNullable<Layout['cover']>) {
  if ('ig' in change) delete coverUploads.ig;
  if ('line' in change) delete coverUploads.line;
  S.layout = { ...S.layout, cover: { ...S.layout.cover, ...change } };
  markDirty('layout'); emit();
}
export async function uploadCover(file?: File) {
  if (!file || S.clinicId == null) return;
  const { size, projectId, theme } = S;
  const request = Symbol();
  coverUploads[size] = request;
  try {
    const url = await api.upload(file, 'background', S.clinicId);
    if (coverUploads[size] === request && S.projectId === projectId && S.theme === theme) editCover({ [size]: url });
  } catch (e) { toast(errMsg(e)); }
}
export async function uploadImage(file: File | undefined, kind: 'background' | 'title') {
  if (!file || S.clinicId == null) return;
  try {
    const draft = S.theme, size = S.size;
    const url = await api.upload(file, kind, S.clinicId);
    if (S.theme !== draft) return;
    editTheme((t) => {
      if (kind === 'title') { t.title.src = url; t.title[size].show = true; }
      else if (size === 'line') t.bg.line.src = url;
      else t.bg.src = url;
    });
    toast(kind === 'background' ? '배경을 바꿨습니다' : '타이틀 이미지를 넣었습니다');
  } catch (e) { toast(errMsg(e)); }
}
function setTextSizes(next: TextSizes) { S.textSizes = next; markDirty('textSizes'); scheduleRelayout(); emit(); }
export function setTextSize(field: TextField, raw: string) {
  const v = clampTextSize(raw);
  if (v == null) { toast('숫자를 넣어 주세요'); emit(); return; }
  if (String(v) !== raw.trim()) toast(`글자 크기는 ${TEXT_MIN}–${TEXT_MAX}px 사이여야 해서 ${v}px로 맞췄습니다`);
  const next = structuredClone(S.textSizes);
  next.sizes[S.size][field] = v;
  setTextSizes(next);
}
export function setAutoShrink(on: boolean) { setTextSizes({ ...S.textSizes, autoShrink: on }); }
export function resetTextSizes() {
  const d = defaultTextSizes(S.tpl);
  const hadFonts = !!normFonts(S.textSizes.fonts, S.tpl);
  // 글꼴은 IG·LINE 공통이라 「기본값으로」를 누르면 두 크기 모두 틀의 처음 글꼴로 돌아간다
  const next: TextSizes = { ...S.textSizes, sizes: { ...S.textSizes.sizes, [S.size]: d.sizes[S.size] } };
  delete next.fonts;
  setTextSizes(next);
  toast(`${SIZES[S.size].label} 글자 크기를 틀 ${S.tpl.toUpperCase()}의 기본값으로 되돌렸습니다${hadFonts ? ' · 글꼴도 처음 글꼴로 되돌렸습니다' : ''}`);
}
/** 글자 종류 하나의 글꼴을 바꾼다(IG·LINE 공통). 그 글꼴을 받은 뒤 다시 잰다 — 받기 전에 재면 대신 글꼴 폭으로 나뉜다 */
export function setFont(field: TextField, font: FontKey) {
  if (!FONTS[font]) return;
  const next = structuredClone(S.textSizes);
  const fonts = normFonts({ ...next.fonts, [field]: font }, S.tpl);
  if (fonts) next.fonts = fonts; else delete next.fonts;
  setTextSizes(next);
  const id = S.projectId;
  void ensureFonts(S.sheet, S.theme, S.textSizes, S.tpl).then(() => { if (S.projectId === id && S.step === 3) scheduleRelayout(); });
}

// ===== PNG 저장 =====
export function openExport() { S.exportRes = null; S.dlg = 'export'; emit(); }
export function openFull(sz: SizeKey, i: number) { S.full = { sz, i }; emit(); }
export function closeFull() { S.full = null; emit(); }
export async function doExport(pages: string[], allSelected: boolean) {
  if (S.exporting) return;
  if (inTour() || S.projectId == null) { toast('둘러보기 중에는 PNG를 만들지 않습니다. 끝나면 하던 작업에서 저장하세요'); return; }
  if (S.review?.blocks.length) return;
  S.exporting = true; S.exportRes = null;
  emit();
  try {
    if (await flush()) { // 저장이 안 됐으면 옛 내용이 찍히므로 만들지 않는다
      const res = await api.exportPngs(S.projectId, pages, allSelected);
      S.exportRes = res;
      if (res) toast(`PNG ${res.files.length}장을 저장했습니다`);
    }
  } catch (e) { toast(errMsg(e)); }
  S.exporting = false;
  emit();
}

// ===== 둘러보기 =====
const catSwitch = (ci: number) => { const c = S.sheet?.categories[ci]; return c ? $(`#paneContent .cat[data-cat="${CSS.escape(c.id)}"] .cat-h`) : null; };
const catName = (ci: number) => S.sheet?.categories[ci]?.title || '네 번째 카테고리';
let SAMPLE = '';
interface TourStep { step: Step; sel: string | (() => Element | null); title: string; body: () => string; run?: () => void }
export const TOUR: TourStep[] = [
  { step: 1, sel: '#pasteBox', title: '1. 시트 붙여넣기', body: () => '구글 시트에서 가격표 탭을 통째로 복사해 이 칸에 붙여넣습니다. 둘러보기는 견본 시트(velyB 江南駅店 12월)로 따로 돌리고 저장하지 않습니다. 끝나면 하던 작업으로 그대로 돌아갑니다.',
    run: () => { if (!S.input.trim()) onInput(SAMPLE); } },
  { step: 1, sel: '#detect .facts', title: '읽은 내용', body: () => '머리글 행, 가격 열, 주석을 알아서 찾습니다. 가격 열은 이름에 「価格」·「가격」이 든 열이고, 가격은 이 열의 칸 하나하고만 맞춰 봅니다.' },
  { step: 1, sel: '#detect .branches', title: '지점 고르기', body: () => '한 탭에 지점이 여러 개 있으면 여기서 하나를 고릅니다. 고른 지점의 행만 씁니다. 견본에는 江南駅店 하나만 있습니다.' },
  { step: 1, sel: '#btnNormalize', title: '정리하기', body: () => '누르면 표를 가격표 형식으로 정리합니다. 아직은 AI 대신 열 이름으로 정리합니다. 둘러보기에서는 AI가 할 법한 실수 3가지를 일부러 섞어 둡니다. 「다음」을 누르면 대신 눌러 드립니다.' },
  { step: 2, sel: '#gate', title: '2. 가격 확인', body: () => '정리한 결과를 원본 시트와 한 줄씩 맞춰 봅니다. 가격이 다르거나 빠진 행이 있으면 「막힘」이 되고, 고칠 때까지 다음 단계로 넘어가지 않습니다.',
    run: () => { if (!S.sheet) { if (!S.inAn?.ok) onInput(S.input || SAMPLE); doNormalize(); } } },
  { step: 2, sel: '#rvBody tr:first-child td:first-child', title: '「시트 행」 숫자', body: () => `맨 앞 숫자는 구글 시트 왼쪽에 있는 행 번호입니다. ${S.an?.headerRow ?? 1}행은 머리글이라 No 1이 ${(S.an?.headerRow ?? 1) + 1}행입니다. 틀린 곳을 시트에서 바로 찾아갈 수 있게 이 번호를 씁니다.` },
  { step: 2, sel: '#rvBody tr.is-block .st', title: '원본 값으로 고치기', body: () => '빨간 행은 결과가 원본과 다른 곳입니다. 버튼을 누르면 원본 시트의 값으로 바뀝니다. 「다음」을 누르면 막힌 행을 모두 대신 고칩니다.' },
  { step: 2, sel: '#gate', title: '막힘이 풀림', body: () => '막힘이 0이 되면 「만들기로 넘어가기」가 켜집니다. 노란 행(글자가 조금 다름)은 확인만 하면 되는 경고라 넘어가는 것을 막지 않습니다.', run: () => fixAllBlocks() },
  { step: 2, sel: '#sim', title: '시험용 스위치', body: () => '시험용 칸입니다. AI 실수를 켜고 끄며 가격 확인이 어떻게 막는지 직접 볼 수 있습니다. 평소 작업에서는 모두 꺼져 있습니다.' },
  { step: 3, sel: '#strip', title: '3. 만들기 · 페이지 목록', body: () => '카드 높이를 재서 한 장에 들어가는 만큼씩 자동으로 나눴습니다. 01·02·03은 PNG 파일 번호, 「2–6행」은 그 장에 들어간 구글 시트 행, 막대는 그 장이 얼마나 찼는지입니다.',
    run: () => { if (S.review?.blocks.length) fixAllBlocks(); if (S.step !== 3) goStep(3); } },
  { step: 3, sel: '#stage', title: '미리보기 = 나올 PNG', body: () => '미리보기는 PNG를 찍는 화면과 같습니다. 항목을 누르면 오른쪽에 그 행이 열립니다. 방금 세 번째 항목을 눌러 두었습니다.',
    run: () => { setTab('content'); if (S.page !== 0) goPage(0); const it = S.layouts[S.size][0]?.blocks.flatMap((b) => b.items)[2]; if (it) selectItem(it.id, true); } },
  { step: 3, sel: '#paneContent .it.sel', title: '내용 고치기', body: () => '시술명·가격·시술 내용·가격 구분을 고치면 미리보기와 페이지 나눔이 바로 바뀝니다. 가격을 원본과 다르게 바꾸면 그 행이 빨개지고 PNG 저장이 잠깁니다.' },
  { step: 3, sel: () => catSwitch(3), title: '「○페이지로 넘기기」', body: () => `카테고리 오른쪽 버튼입니다. 누르면 앞 페이지에 자리가 남아 있어도 그 카테고리부터 다음 페이지에서 시작합니다. 넘긴 카테고리에는 「○페이지로 되돌리기」가 생깁니다. 지금 「${catName(3)}」을 넘겨 두었습니다.`,
    run: () => { setTab('content'); setBreak(3, true); } },
  { step: 3, sel: '#strip', title: '넘긴 결과', body: () => `1페이지가 짧아지고 「${catName(3)}」부터 2페이지가 시작됐습니다. 그 페이지에는 「직접 넘김」이 붙습니다. 「다음」을 누르면 되돌려서 자동 나눔으로 돌립니다.`,
    run: () => setBreak(3, true) },
  { step: 3, sel: '.strip .grp', title: '크기와 선택한 템플릿', body: () => 'IG(1080×1350)와 LINE(1040×937)을 눌러 오가 보세요. 같은 내용을 크기에 맞게 다시 나눕니다. 아래 「선택한 템플릿」은 이 작업을 만든 템플릿입니다. 틀(카테고리 띠·항목마다 카드·2단 리스트)은 템플릿이 정하고, 테마 칸에서 고친 색·글자 크기는 거기서 새 템플릿으로 저장하거나 덮어씁니다.',
    run: () => setBreak(3, false) },
  { step: 3, sel: () => $('#paneContent .cat-h .grip'), title: '카드 끌어 옮기기 · 꽉 채우기', body: () => '⋮⋮을 잡고 카드를 다른 페이지 자리나 왼쪽 페이지 목록에 끌어 놓으면 그 페이지로 옮겨집니다. 미리보기의 카드도 끌 수 있고, 맨 아래 「새 페이지」에 놓으면 장이 하나 늘어납니다. 넘치는 장은 카드를 자동으로 줄입니다. 남는 자리가 있으면 미리보기 아래나 페이지 머리의 「꽉 채우기」로 카드를 키워 채웁니다. 옮긴 배치는 크기·틀마다 따로 저장되고, 「자동 나눔으로 되돌리기」로 풀 수 있습니다.' },
  { step: 3, sel: '#paneTheme', title: '테마', body: () => '띠 색, 가격 색, 배경, 주석 위치, 글자 크기를 바꿉니다. 자주 바꾸는 것만 보이고 뱃지 색·위치 같은 나머지는 「더 보기」에 있습니다.', run: () => setTab('theme') },
  { step: 3, sel: '#btnExport', title: 'PNG 저장', body: () => '다 되면 누릅니다. 장수와 파일 이름을 확인하고 한 장씩 1:1로 볼 수 있습니다. 「PNG 저장」을 누르면 PNG를 한 번에 만들어 저장 폴더에 넣습니다.', run: () => setTab('content') },
];
let tourTarget: Element | null = null;
export const tourResolve = () => { const st = TOUR[S.tourI]; if (!st) return null; return typeof st.sel === 'function' ? st.sel() : $(st.sel); };
export const tourEl = () => { if (!tourTarget || !tourTarget.isConnected) tourTarget = tourResolve(); return tourTarget; };
function tourShow(i: number) {
  S.tourI = i;
  const st = TOUR[i];
  if (st.step === 1 && S.step !== 1) goStep(1);
  st.run?.();
  if (st.step !== S.step) goStep(st.step);
  tourTarget = null;
  emit();
  requestAnimationFrame(() => {
    tourTarget = tourResolve();
    tourTarget?.scrollIntoView({ block: 'nearest' });
    $('#tourNext')?.focus({ preventScroll: true });
  });
}
// 둘러보기는 사용자 작업의 사본을 떠 두고 견본으로 돌린 뒤, 끝나면 그대로 되돌린다
const TOUR_KEYS = ['view', 'dlg', 'projectId', 'templateId', 'templateName', 'step', 'input', 'inAn', 'an', 'sheetInput', 'pickedBranch', 'branch', 'branchId', 'clinic', 'clinicAuto', 'sheet', 'mistakes', 'review', 'onlyIssues', 'acked', 'tpl', 'size', 'page', 'sel', 'tab', 'theme', 'textSizes', 'layout', 'saveState'] as const;
let tourSnap: Record<string, unknown> | null = null;
let tourStarting = false;
export async function tourStart() {
  if (inTour() || tourStarting || S.normalizing || S.exporting) return;
  tourStarting = true;
  try {
    await flush(); // 하던 작업을 먼저 저장해 둔다. 둘러보기 중에는 아무것도 저장하지 않는다
    if (!SAMPLE) SAMPLE = await (await fetch('/sample/velyb.tsv')).text();
  } catch { /* 견본을 못 읽으면 빈 칸으로 시작한다 */ }
  tourStarting = false;
  const src = S as unknown as Record<string, unknown>;
  tourSnap = Object.fromEntries(TOUR_KEYS.map((k) => [k, structuredClone(src[k])]));
  S.tourI = 0;
  const tourTemplate = S.templates.find(t => t.builtin && t.frame === 'a');
  Object.assign(S, {
    view: 'edit', projectId: null, templateId: tourTemplate?.id ?? null, templateName: tourTemplate?.name ?? '', an: null, inAn: null, sheetInput: null, sheet: null, review: null, acked: new Set<string>(), sel: null, page: 0, onlyIssues: false,
    mistakes: { price: true, drop: true, text: true }, tpl: 'a', size: 'ig', tab: 'content', theme: defaultTheme('a'), textSizes: defaultTextSizes('a'), layout: {},
    pickedBranch: null, branch: null, branchId: null, clinic: '', clinicAuto: true, layouts: { ig: [], line: [] }, cv: null, dlg: null, full: null,
  });
  onInput(SAMPLE);
  goStep(1);
  tourShow(0);
}
function tourRestore() {
  if (!tourSnap) return;
  Object.assign(S, tourSnap, { layouts: { ig: [], line: [] }, cv: null });
  tourSnap = null;
  if (S.sheet && S.an) { relayout(); renderContent(); }
}
export function tourEnd() {
  S.tourI = -1; tourTarget = null;
  tourRestore();
  emit();
  after(() => $('#btnTour')?.focus({ preventScroll: true }));
}
export function tourNext() { if (S.tourI >= TOUR.length - 1) tourEnd(); else tourShow(S.tourI + 1); }
export function tourPrev() { if (S.tourI > 0) tourShow(S.tourI - 1); }
