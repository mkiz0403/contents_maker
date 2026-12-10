import type { Branch, Clinic, Frame, Project, ProjectSummary, Template, TextSizes, Theme } from '../shared/types.ts';

export class ApiError extends Error {}
async function req<T>(method: string, path: string, body?: unknown, keepalive = false): Promise<T> {
  let res: Response;
  try {
    const text = body === undefined ? undefined : JSON.stringify(body);
    // keepalive 요청은 본문이 64KB를 넘으면 브라우저가 거절한다. 큰 본문은 일반 요청으로 보낸다
    const ka = keepalive && text !== undefined && new Blob([text]).size < 60000;
    res = await fetch(path, { method, headers: text === undefined ? undefined : { 'content-type': 'application/json' }, body: text, keepalive: ka });
  } catch {
    throw new ApiError('로컬 서버에 연결하지 못했습니다. 앱을 다시 켜 주세요.');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(data.error || `요청이 실패했습니다 (${res.status})`);
  return data as T;
}
export interface ExportResult { dir: string; files: { size: string; page: number; file: string; url: string; width: number; height: number }[] }
/** 작업에서 고칠 수 있는 것. 틀(frame)은 템플릿이 정하므로 보내지 않는다(서버도 바꾸기를 막는다, 2026-12-10) */
export type ProjectPatch = Partial<Pick<Project, 'name' | 'branchId' | 'sheetInput' | 'sheet' | 'theme' | 'textSizes' | 'layout'>>;

export const api = {
  clinics: () => req<Clinic[]>('GET', '/api/clinics'),
  clinic: (id: number) => req<Clinic>('GET', `/api/clinics/${id}`),
  createClinic: (name: string, nameJa: string | null) => req<Clinic>('POST', '/api/clinics', { name, nameJa }),
  updateClinic: (id: number, name: string, nameJa: string | null) => req<Clinic>('PATCH', `/api/clinics/${id}`, { name, nameJa }),
  deleteClinic: (id: number) => req<{ ok: true }>('DELETE', `/api/clinics/${id}`),
  branches: (clinicId: number) => req<Branch[]>('GET', `/api/clinics/${clinicId}/branches`),
  addBranch: (clinicId: number, nameJa: string, nameKo: string | null) => req<Branch>('POST', `/api/clinics/${clinicId}/branches`, { nameJa, nameKo }),
  deleteBranch: (id: number) => req<{ ok: true }>('DELETE', `/api/branches/${id}`),
  templates: (clinicId: number) => req<Template[]>('GET', `/api/clinics/${clinicId}/templates`),
  createTemplate: (clinicId: number, name: string, frame: Frame, theme: Theme, textSizes: TextSizes) => req<Template>('POST', `/api/clinics/${clinicId}/templates`, { name, frame, theme, textSizes }),
  saveTemplateDesign: (id: number, theme: Theme, textSizes: TextSizes) => req<Template>('PATCH', `/api/templates/${id}`, { theme, textSizes }),
  renameTemplate: (id: number, name: string, description: string) => req<Template>('PATCH', `/api/templates/${id}`, { name, description }),
  deleteTemplate: (id: number) => req<{ ok: true }>('DELETE', `/api/templates/${id}`),
  copyTemplate: (id: number, clinicId: number, name?: string) => req<Template>('POST', `/api/templates/${id}/copy`, { clinicId, name }),
  projects: (clinicId: number) => req<ProjectSummary[]>('GET', `/api/clinics/${clinicId}/projects`),
  createProject: (clinicId: number, templateId: number, name: string, branchId: number | null = null) => req<Project>('POST', `/api/clinics/${clinicId}/projects`, { templateId, name, branchId }),
  project: (id: number) => req<Project>('GET', `/api/projects/${id}`),
  updateProject: (id: number, patch: ProjectPatch, keepalive = false) => req<Project>('PATCH', `/api/projects/${id}`, patch, keepalive),
  deleteProject: (id: number) => req<{ ok: true }>('DELETE', `/api/projects/${id}`),
  copyProject: (id: number) => req<Project>('POST', `/api/projects/${id}/copy`),
  saveAsTemplate: (id: number, name: string, description: string, overwriteId?: number) => req<Template>('POST', `/api/projects/${id}/save-as-template`, { name, description, overwriteId }),
  exportPngs: (id: number, pages: string[], allSelected: boolean) => req<ExportResult | null>('POST', `/api/projects/${id}/export`, { pages, allSelected }),
  async upload(file: File, kind: 'background' | 'title', clinicId: number): Promise<string> {
    const fd = new FormData();
    fd.append('file', file); fd.append('kind', kind); fd.append('clinicId', String(clinicId));
    const res = await fetch('/api/uploads', { method: 'POST', body: fd });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !data.url) throw new ApiError(data.error || '이미지를 올리지 못했습니다');
    return data.url;
  },
};
