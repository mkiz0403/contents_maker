// 빈 상태 캡처: 작업이 없는 클리닉의 빈 보드 · 지우기 확인 대화상자 · 클리닉이 하나도 없는 상태. 빈 DATA_DIR로 켠 서버(5173)에 대고 돌린다.
import { chromium } from 'playwright';
const OUT = '.impeccable/review/home';
const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto('http://localhost:5173/');
await page.locator('.app[data-ready="true"]').waitFor();
await page.locator('#board .board-empty').waitFor();
await page.screenshot({ path: `${OUT}/09-empty-board.png` });
// 템플릿 탭 → 복사 → 복사본 지우기 확인
await page.locator('#tabTemplates').click();
await page.locator('#board article[data-tpl="블리비 겨울"]').getByRole('button', { name: '복사' }).click();
await page.locator('#board article[data-tpl="블리비 겨울 2"]').waitFor();
await page.locator('#board article[data-tpl="블리비 겨울 2"]').getByRole('button', { name: '지우기' }).click();
await page.locator('#confirmDlg').waitFor();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/10-confirm.png` });
await page.locator('#confirmRun').click();
await page.locator('#board article[data-tpl="블리비 겨울 2"]').waitFor({ state: 'detached' });
// 클리닉 둘 다 지우기 → 클리닉 없음
for (let i = 0; i < 2; i++) {
  await page.locator('#btnEditClinic').click();
  await page.locator('#btnDelClinic').click();
  await page.locator('#confirmRun').click();
  await page.waitForTimeout(400);
}
await page.locator('#tabWorks').click();
await page.locator('#board .board-empty').waitFor();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/11-no-clinic.png` });
console.log('errors:', JSON.stringify(errs));
await b.close();
