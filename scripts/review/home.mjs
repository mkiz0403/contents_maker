// 작업 목록 화면 검토용 스크린샷. DATA_DIR을 따로 준 개발 서버(5173)에 대고 돌린다: `node scripts/review/home.mjs`
// (test-results/ 안은 Playwright가 시험 때마다 비우므로 여기에 둔다)
import { chromium } from 'playwright';
const OUT = '.impeccable/review/home';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const go = async () => { await page.goto('http://localhost:5173/'); await page.locator('.app[data-ready="true"]').waitFor(); };
const settled = async () => { await page.waitForFunction(() => !document.querySelector('.pv[data-state="loading"]')); await page.waitForTimeout(400); };
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: false });
await go();
// 작업 3개 만들기: 블리비 겨울(강남), 블리비 가을(명동), 지점 없음·시트 없음
async function make(tpl, name, branchLabel, sample = true) {
  if (!(await page.locator('#newDlg').isVisible())) await page.locator('#btnNewWork').click();
  await page.locator('#newName').fill(name);
  if (branchLabel != null) await page.locator('#newBranch').selectOption({ label: branchLabel });
  await page.locator(`#newDlg label.tcard[data-tpl="${tpl}"]`).click();
  await page.locator('#newDlg').getByRole('button', { name: '만들기', exact: true }).click();
  await page.locator('#pasteBox').waitFor();
  if (sample) {
    await page.locator('#btnSample').click();
    await page.locator('#btnNormalize').click();
    await page.locator('#btnToMake').click();
    await page.locator('#strip button.pg').first().waitFor();
  }
  await page.locator('.app[data-save="saved"]').waitFor();
  await page.locator('#btnWorks').click();
  await page.locator('#home').waitFor();
}
if (!(await page.locator('#works [data-work]').count())) {
  await make('블리비 겨울', '강남역점 12월', '江南駅店 · 강남역점');
  await make('블리비 가을', '명동점 가을 이벤트', '明洞店 · 명동점');
  await make('블리비 겨울', '시트 없는 작업', null, false);
}
await go();
await settled();
await shot('01-empty');
await page.locator('#btnNewWork').click();
await page.locator('#newDlg [data-tpl]').first().waitFor();
await settled();
await shot('02-new-dialog');
await page.keyboard.press('Escape');
await page.locator('#btnNewWork').hover();
await shot('03-works-all');
await page.locator('#branchSel').selectOption({ index: 1 });
await settled();
await shot('04-works-branch');
await page.locator('#tabTemplates').click();
await settled();
await shot('05-templates');
await page.locator('#tabWorks').click();
await page.locator('#branchSel').selectOption('all');
for (const w of [1180, 860, 390]) { await page.setViewportSize({ width: w, height: 900 }); await settled(); await shot(`06-works-${w}`); }
await page.setViewportSize({ width: 2560, height: 1440 }); await settled(); await shot('07-works-2560');
await page.setViewportSize({ width: 390, height: 844 });
await page.locator('#btnNewWork').click(); await page.locator('#newDlg [data-tpl]').first().waitFor(); await settled(); await shot('08-new-390');
console.log('errors:', JSON.stringify(errs));
await b.close();
