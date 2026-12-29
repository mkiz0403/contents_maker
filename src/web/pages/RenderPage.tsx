import { useEffect, useState } from 'react';
import { sizesFor } from '../../shared/tokens.ts';
import type { Project, SizeKey } from '../../shared/types.ts';
import { api } from '../api.ts';
import { CoverPage, coverLogo } from '../components/CoverPage.tsx';
import { PcPage } from '../components/PcPage.tsx';
import { ensureFonts, layoutSheet } from '../engine/layout.ts';
import type { LaidPage } from '../engine/render.ts';

declare global { interface Window { __renderReady?: boolean; __renderError?: string } }

/** PNG 저장용 화면. 편집 화면과 같은 렌더·같은 나눔으로 모든 페이지를 1:1 크기로 그린다. 서버의 Chromium이 이 화면을 찍는다. */
export function RenderPage({ projectId }: { projectId: number }) {
  const [state, setState] = useState<{ project: Project; pages: Partial<Record<SizeKey, LaidPage[]>> } | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const project = await api.project(projectId);
        if (!project.sheet) throw new Error('시트가 없습니다');
        await ensureFonts(project.sheet, project.theme, project.textSizes, project.frame);
        await document.fonts.ready;
        const pages: Partial<Record<SizeKey, LaidPage[]>> = {};
        for (const s of sizesFor(project.frame)) pages[s] = layoutSheet(project.sheet, project.theme, project.textSizes, project.frame, s, project.layout);
        if (alive) setState({ project, pages });
      } catch (e) {
        window.__renderError = (e as Error).message;
        window.__renderReady = true;
      }
    })();
    return () => { alive = false; };
  }, [projectId]);
  useEffect(() => {
    if (!state) return;
    // 배경·타이틀 이미지를 다 받은 뒤에 준비됐다고 알린다
    const urls = [state.project.theme.bg.src, state.project.theme.bg.line.src, state.project.theme.title.src].filter((u): u is string => !!u);
    const project = state.project;
    const covers = sizesFor(project.frame).map(size => project.layout.cover?.[size]).filter((url): url is string => !!url);
    const coverReady = covers.length ? Promise.all([
      document.fonts.load('700 48px "LINE Seed JP"', project.sheet?.branch ?? ''),
      ...(project.frame === 'c' ? covers : [...covers, coverLogo]).map(url => { const image = new Image(); image.src = url; return image.decode(); }),
    ]) : Promise.resolve();
    void Promise.all([coverReady, ...urls.map((u) => new Promise<void>((res) => { const im = new Image(); im.onload = im.onerror = () => res(); im.src = encodeURI(u); }))])
      .then(() => requestAnimationFrame(() => { window.__renderReady = true; })).catch(() => { window.__renderError = '표지 이미지를 읽지 못했습니다'; window.__renderReady = true; });
  }, [state]);
  if (!state) return null;
  const { project, pages } = state;
  return (
    <div className="render-all">
      {sizesFor(project.frame).map((s) => <div key={s}>
        {project.layout.cover?.[s] && <CoverPage frame={project.frame} size={s} branch={project.sheet?.branch} cover={project.layout.cover} exportKey={`${s}:1`} />}
        {(pages[s] || []).map((p, i) => (
        <PcPage key={`${s}:${i}`} exportKey={`${s}:${i + 1 + Number(!!project.layout.cover?.[s])}`} theme={project.theme} textSizes={project.textSizes} frame={project.frame} size={s} page={p} />
      ))}</div>)}
    </div>
  );
}
