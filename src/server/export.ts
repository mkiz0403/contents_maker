// PNG 저장: 화면과 같은 /#/render 페이지를 같은 엔진(Chromium)으로 열어 페이지마다 정확한 크기로 찍는다
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';
import type { ExportFile, Exporter } from './app.ts';

let browser: Browser | null = null;
async function getBrowser(): Promise<Browser> {
  if (browser?.isConnected()) return browser;
  browser = await chromium.launch();
  return browser;
}
export async function closeBrowser(): Promise<void> { await browser?.close(); browser = null; }

export const exportPngs: Exporter = async (projectId, origin, outDir, baseName, pages) => {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 1500 }, deviceScaleFactor: 1 });
  try {
    const page = await ctx.newPage();
    await page.goto(`${origin}/#/render/${projectId}`);
    await page.waitForFunction(() => (window as unknown as { __renderReady?: boolean }).__renderReady === true, null, { timeout: 30000 });
    const err = await page.evaluate(() => (window as unknown as { __renderError?: string }).__renderError || null);
    if (err) throw new Error(err);
    mkdirSync(outDir, { recursive: true });
    for (const f of readdirSync(outDir)) if (f.endsWith('.png')) rmSync(join(outDir, f));
    const files: ExportFile[] = [];
    const els = await page.locator('[data-export]').all();
    for (const el of els) {
      const key = await el.getAttribute('data-export') || '';
      if (pages && !pages.includes(key)) continue;
      const [size, n] = key.split(':');
      const file = `${baseName}_${size.toUpperCase()}_${String(n).padStart(2, '0')}.png`;
      await el.screenshot({ path: join(outDir, file), animations: 'disabled' });
      const box = await el.boundingBox();
      files.push({ size, page: Number(n), file, url: `/exports/${projectId}/${encodeURIComponent(file)}`, width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0) });
    }
    return files;
  } finally {
    await ctx.close();
  }
};
