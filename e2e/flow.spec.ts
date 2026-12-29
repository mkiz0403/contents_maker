import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// 화면은 docs/prototype/index.html(화면 시안)을 옮긴 것이라, 시안과 같은 id·data-* 로 찾는다.
const pngSize = (file: string) => { const b = readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
/** 페이지 목록의 「2–6행」들 */
const pageRows = (p: Page) => p.locator('#strip button.pg .pg-meta > .num:first-child').evaluateAll((els) => els.map((e) => (e.textContent || '').replace('행', '')));
const ready = (p: Page) => expect(p.locator('.app[data-ready="true"]')).toBeVisible();
const saved = (p: Page) => expect(p.locator('.app')).toHaveAttribute('data-save', 'saved');
const toast = (p: Page) => p.locator('#toast');

/** 앱을 열면 작업 목록 화면이다(2026-12-10). 클리닉을 고른다 */
async function open(p: Page, clinic: string) {
  await p.goto('/');
  await ready(p);
  await expect(p.locator('#home')).toBeVisible();
  await p.locator('#clinicSel').selectOption({ label: clinic });
  await expect(p.locator('#clinicSel option:checked')).toHaveText(clinic);
}
/** 편집 화면 → 「작업 목록」 */
async function home(p: Page) {
  await p.locator('#btnWorks').click();
  await expect(p.locator('#home')).toBeVisible();
}
const tcard = (p: Page, template: string) => p.locator(`#newDlg label.tcard[data-tpl="${template}"]`);
const card = (p: Page, work: string) => p.locator(`#works article[data-work="${work}"]`);
/** 작업 목록 → 「새 작업」 → 이름·(지점)·템플릿 카드 고르고 만들기 → 1단계 빈 화면 */
async function newWork(p: Page, clinic: string, template: string, name: string, branch?: string) {
  await open(p, clinic);
  await p.locator('#btnNewWork').click();
  await p.locator('#newName').fill(name);
  if (branch) await p.locator('#newBranch').selectOption({ label: branch });
  await tcard(p, template).click();
  await p.locator('#newDlg').getByRole('button', { name: '만들기', exact: true }).click();
  await expect(toast(p)).toContainText(`새 작업 「${name}」`);
  await expect(p.locator('#newDlg')).toBeHidden();
  await expect(p.locator('#pasteBox')).toBeVisible();
  await expect(p.locator('#projLabel')).toContainText(`${name} · 템플릿 「${template}」`);
}
/** 새로 열면 작업 목록이 먼저 나오므로, 카드의 미리보기를 눌러 저장한 작업을 다시 연다 */
async function reopen(p: Page, work: string) {
  await p.goto('/');
  await ready(p);
  await expect(p.locator('#home')).toBeVisible();
  await card(p, work).locator('.wcard-pv').click();
  await expect(p.locator('.app[data-view="edit"]')).toBeVisible();
  await expect(p.locator('#projLabel')).toContainText(work);
}
/** 견본 시트 → 정리하고 가격 확인하기 → 만들기로 넘어가기 */
async function sampleToMake(p: Page) {
  await p.locator('#btnSample').click();
  await p.locator('#btnNormalize').click();
  await expect(p.locator('#gateText')).toContainText('모두 원본과 일치');
  await expect(p.locator('#cntBlock')).toHaveText('0');
  await p.locator('#btnToMake').click();
  await expect(p.locator('#strip button.pg').first()).toBeVisible();
}
/** PNG 저장 대화상자에서 저장을 누르고, 만들어진 파일의 실제 크기를 잰다 */
async function exportPngs(p: Page, n: number) {
  await p.locator('#btnExport').click();
  await expect(p.locator('#expCount')).toHaveText(`${n}장`);
  await p.locator('#expSave').click();
  await expect(p.locator('#expDir')).toBeVisible({ timeout: 60_000 });
  await expect(p.locator('#expNote')).toContainText(`PNG ${n}장을 저장했습니다`);
  const dir = (await p.locator('#expDir').innerText()).trim();
  const igCount = await p.locator('#exportDlg .exp-g').filter({ has: p.getByLabel('IG 전체 선택') }).locator('.exp-f a').count();
  const names = await p.locator('#exportDlg .exp-f a').evaluateAll(els => els.map(a => a.getAttribute('download') || ''));
  expect(names).toHaveLength(n);
  return names.map((name, index) => ({ name, dir, ig: index < igCount, ...pngSize(join(dir, index < igCount ? '' : 'LINE', name)) }));
}

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => { throw new Error('브라우저 기본 대화상자는 쓰지 않는다: ' + d.message()); });
  page.on('pageerror', (e) => { throw e; });
});

test('처음 열면 작업 목록 화면이다 (클리닉 · 지점 고르기 · 둘러보기가 윗줄, 작업·템플릿 탭과 「새 작업」이 그 아래)', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#step1')).toBeHidden();
  await expect(page.locator('#clinicSel option')).toHaveText(['블리비', 'THE CELL']);
  await expect(page.locator('#branchSel option')).toHaveText(['모든 지점', '江南駅店 · 강남역점', '明洞店 · 명동점', '弘大店 · 홍대점', '지점 없음']);
  await expect(page.locator('#btnTour')).toBeVisible();
  await expect(page.locator('#tabWorks')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#btnNewWork')).toBeEnabled();
  // 저장한 작업이 아직 없다 → 빈 안내와 「새 작업」
  await expect(page.locator('#board .board-empty')).toContainText('블리비에 저장한 작업이 아직 없습니다');
  await expect(page.locator('#works')).toHaveCount(0);
  // 「새 작업」: 이름 · 지점 · 종류별 템플릿 카드(메뉴판 3 · 운영시간은 추후)
  await page.locator('#btnNewWork').click();
  await expect(page.locator('#newDlg')).toBeVisible();
  await expect(page.locator('#newName')).toHaveValue(/월 가격표$/);
  await expect(page.locator('#newBranch option:checked')).toHaveText('지점 없음');
  await expect(page.locator('#newDlg .tpl-kind[data-kind="menu"] label.tcard .tcard-t')).toHaveText(['블리비 겨울카테고리 띠가 있는 템플릿틀 A · 기본', '블리비 가을항목마다 카드가 있는 템플릿틀 B · 기본', '더셀 12월2단 리스트 템플릿틀 C · 기본']);
  await expect(page.locator('#newDlg .tpl-kind[data-kind="hours"]')).toContainText('추후');
  await expect(page.locator('#newDlg .tpl-kind[data-kind="hours"] label.tcard')).toHaveCount(0);
  await expect(tcard(page, '블리비 겨울').locator('input')).toBeChecked(); // 첫 템플릿이 골라져 있다
  await page.locator('#newName').fill('첫 작업');
  await page.locator('#newDlg').getByRole('button', { name: '만들기', exact: true }).click();
  await expect(toast(page)).toContainText('새 작업 「첫 작업」');
  // 만들면 편집 화면 1단계(시트 붙여넣기)로 들어간다
  await expect(page.locator('.app[data-view="edit"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: '시트 붙여넣기' })).toBeVisible();
  await expect(page.locator('#pasteBox')).toBeVisible();
  await expect(page.locator('#step2')).toBeHidden();
  await expect(page.locator('#topActions')).toBeHidden();
  await expect(page.locator('#btnWorks')).toBeVisible();
  await expect(page.locator('#steps .stp[data-go="2"]')).toBeDisabled();
  await page.locator('#btnSample').click();
  await expect(page.locator('#detect .facts')).toContainText('19행');
  await page.locator('#btnNormalize').click();
  await expect(page.locator('#gateText')).toContainText('가격 19개 모두 원본과 일치');
  await expect(page.locator('#sim input[data-mis]:checked')).toHaveCount(0); // 시험용 실수는 평소 모두 꺼져 있다
  await saved(page);
  // 「작업 목록」으로 돌아가면 카드(미리보기 · 이름 · 템플릿 · 수정일)가 있고, 다시 열어도 목록에서 시작한다
  await home(page);
  await expect(card(page, '첫 작업')).toBeVisible();
  await expect(card(page, '첫 작업').locator('.wcard-m')).toHaveText('지점 없음 · 「블리비 겨울」 · 틀 A · 19개');
  await expect(card(page, '첫 작업').locator('.wcard-d time')).toHaveText(/\d+월 \d+일/);
  await expect(card(page, '첫 작업').locator('.pv[data-state="ok"] .pg-sc')).toBeAttached();
  await expect(page.locator('#boardCtx')).toContainText('작업 1개');
  await page.reload();
  await ready(page);
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#step1')).toBeHidden();
  // 카드를 누르면 저장한 작업이 열린다(막힘이 없으니 만들기 단계로)
  await card(page, '첫 작업').locator('.wcard-pv').click();
  await expect(page.locator('#strip button.pg')).toHaveCount(3);
  await expect(page.locator('#projLabel')).toHaveText('첫 작업 · 템플릿 「블리비 겨울」');
});

test('블리비 견본: 정답 나눔(IG 3장·LINE 5장), 넘침 경고 0', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '강남역점 12월');
  await sampleToMake(page);
  // 참고 이미지 강남역점 02–04와 같은 나눔: No 1–5 / 6–12 / 13–19 = 시트 2–6 / 7–13 / 14–20행
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–13', '14–20']);
  await expect(page.locator('#warnSum')).toContainText('넘친 글자 없음');
  await expect(page.locator('#warnSum .warn-t')).toHaveCount(0);
  await expect(page.locator('#stagePage .pc-notes p')).toHaveCount(2); // 주석은 첫 장에
  await page.locator('#strip button.pg').nth(1).click();
  await expect(page.locator('#stagePage .pc-notes')).toHaveCount(0);
  await expect(page.locator('#expTop')).toHaveText('IG 3 · LINE 5');
  await page.locator('[data-size="line"]').click();
  await expect(page.locator('#strip button.pg')).toHaveCount(5);
  await expect(page.locator('#warnSum .warn-t')).toHaveCount(0);
  await expect(page.locator('#strip .warn-t')).toHaveCount(0);
});

test('글자 크기 입력 → 템플릿으로 저장 → 그 템플릿으로 새 작업 → 다시 열어도 그대로', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '글자 크기 시험');
  await sampleToMake(page);
  await page.locator('#tabTheme').click();
  const name = page.getByLabel('시술명 글자 크기');
  await expect(name).toHaveValue('28');
  await name.fill('22'); await name.blur();
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-size', '22px');
  const price = page.getByLabel('가격 글자 크기', { exact: true });
  await price.fill('44'); await price.blur();
  await expect(page.locator('#stagePage .pc-price').first()).toHaveCSS('font-size', '44px');
  const badge = page.getByLabel('가격 구분 글자 크기');
  await badge.fill('18'); await badge.blur();
  await expect(page.locator('#stagePage .pc-badge').first()).toHaveCSS('font-size', '18px');
  const desc = page.getByLabel('시술 내용 글자 크기');
  await desc.fill('20'); await desc.blur();
  await expect(page.locator('#stagePage .pc-desc').first()).toHaveCSS('font-size', '20px');
  // 범위 밖은 가장 가까운 값으로 맞추고 알린다
  await desc.fill('99'); await desc.blur();
  await expect(desc).toHaveValue('60');
  await expect(toast(page)).toContainText('12–60px');
  await desc.fill('20'); await desc.blur();
  for (const [label, selector, value] of [['카테고리', '.pc-band', '32'], ['주석', '.pc-notes p', '19']]) {
    const field = page.getByLabel(`${label} 글자 크기`);
    await field.fill(value); await field.blur();
    await expect(page.locator(`#stagePage ${selector}`).first()).toHaveCSS('font-size', `${value}px`);
  }
  // LINE 값은 따로다
  await page.locator('[data-size="line"]').click();
  await expect(page.getByLabel('시술명 글자 크기')).toHaveValue('28');
  await page.locator('[data-size="ig"]').click();
  await expect(page.getByLabel('시술명 글자 크기')).toHaveValue('22');

  // 글자 크기를 고쳐 템플릿과 달라졌다 → 「선택한 템플릿」 칸에서 새 템플릿으로 저장(기본 템플릿이라 덮어쓰기는 없다)
  await expect(page.locator('#tplDiff')).toBeVisible();
  await page.locator('#btnSaveTpl').click();
  await expect(page.locator('#tplDlg label.chip')).toHaveText(['새 템플릿으로 저장']);
  await expect(page.locator('#tplNoOver')).toContainText('기본 템플릿이라 덮어쓸 수 없습니다');
  await page.locator('#tplName').fill('블리비 겨울 작은 글자');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('블리비 겨울 작은 글자');
  await expect(page.locator('#tplDlg')).toBeHidden();
  await expect(page.locator('#tplCardName')).toHaveText('블리비 겨울 작은 글자'); // 작업이 저장한 템플릿을 가리킨다
  await expect(page.locator('#tplDiff')).toHaveCount(0);
  await saved(page);

  // 다시 열어도 그대로
  await reopen(page, '글자 크기 시험');
  await page.locator('#tabTheme').click();
  await expect(page.getByLabel('시술명 글자 크기')).toHaveValue('22');
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-size', '22px');

  // 새 작업 대화상자의 템플릿 목록에 보이고, 그 템플릿으로 만든 새 작업에 값이 들어 있다
  await newWork(page, '블리비', '블리비 겨울 작은 글자', '1월');
  await sampleToMake(page);
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-size', '22px');
  await page.locator('#tabTheme').click();
  for (const [label, v] of [['시술명', '22'], ['가격 구분', '18'], ['가격', '44'], ['시술 내용', '20']]) await expect(page.getByLabel(`${label} 글자 크기`, { exact: true })).toHaveValue(v);
  // 「자동으로 줄이지 않기」를 켜면 「길면 ○px까지」 안내가 사라진다
  await expect(page.locator('#paneTheme')).toContainText('길면 18px까지');
  await page.locator('#paneTheme [data-th="noShrink"]').check();
  await expect(page.locator('#paneTheme')).not.toContainText('길면');
  // 「기본값으로」는 지금 크기(IG)의 글자 크기만 템플릿 틀의 기본값으로 돌린다
  await page.locator('#paneTheme .tf').filter({ has: page.getByText('맞춤', { exact: true }) }).getByRole('button', { name: '기본값으로', exact: true }).click();
  await expect(toast(page)).toContainText('IG 글자 크기를 틀 A의 기본값으로 되돌렸습니다');
  for (const [label, v] of [['시술명', '28'], ['가격 구분', '21'], ['가격', '36'], ['시술 내용', '24']]) await expect(page.getByLabel(`${label} 글자 크기`, { exact: true })).toHaveValue(v);
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-size', '28px');
  // 같은 틀의 내 템플릿에는 덮어쓸 수 있다 → 그 템플릿으로 만든 다음 작업은 덮어쓴 값으로 시작한다
  await expect(page.locator('#tplDiff')).toBeVisible();
  await page.locator('#btnSaveTpl').click();
  await expect(page.locator('#tplDlg label.chip')).toHaveText(['새 템플릿으로 저장', '「블리비 겨울 작은 글자」에 덮어쓰기']);
  await page.locator('#tplDlg label.chip').nth(1).click();
  await expect(page.locator('#tplName')).toHaveValue('블리비 겨울 작은 글자'); // 덮어쓰기를 고르면 지금 이름이 들어간다
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('템플릿 「블리비 겨울 작은 글자」에 덮어썼습니다');
  await expect(page.locator('#tplDiff')).toHaveCount(0);
  await newWork(page, '블리비', '블리비 겨울 작은 글자', '2월');
  await sampleToMake(page);
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-size', '28px');
  await page.locator('#tabTheme').click();
  await expect(page.locator('#paneTheme [data-th="noShrink"]')).toBeChecked();
  // 내 템플릿은 템플릿 탭의 메뉴판 종류에 보이고, 다른 클리닉에는 보이지 않는다
  await home(page);
  await page.locator('#tabTemplates').click();
  await expect(page.locator('#board article[data-tpl="블리비 겨울 작은 글자"]')).toBeVisible();
  await page.locator('#clinicSel').selectOption({ label: 'THE CELL' });
  await expect(page.locator('#home')).toBeVisible();
  await page.locator('#tabTemplates').click();
  await expect(page.locator('#board article[data-tpl]')).toHaveCount(3);
  await expect(page.locator('#board article[data-tpl="블리비 겨울 작은 글자"]')).toHaveCount(0);
  await page.locator('#btnNewWork').click();
  await expect(page.locator('#newDlg label.tcard')).toHaveCount(3);
  await expect(tcard(page, '블리비 겨울 작은 글자')).toHaveCount(0);
});

test('가격을 원본과 다르게 고치면 PNG 저장이 잠기고, 원본대로 고치면 풀린다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '가격 막힘 시험');
  await sampleToMake(page);
  const png = page.locator('#btnExport');
  await expect(png).toBeEnabled();
  const first = page.locator('#paneContent input[data-edit="price"]').first();
  await first.fill('29,000');
  await expect(png).toBeDisabled();
  await expect(png).toContainText('막힘 1건');
  await expect(page.locator('#paneContent .it.bad .it-err')).toContainText('원본 시트 가격은');
  // 가격 확인 단계에서도 막힘으로 보이고, 원본 값으로 고치면 풀린다
  await page.locator('#steps .stp[data-go="2"]').click();
  await expect(page.locator('#gateText')).toContainText('막힘 1건');
  await expect(page.locator('#btnToMake')).toBeDisabled();
  await page.locator('#rvBody tr.is-block [data-fix]').click();
  await expect(page.locator('#gateText')).toContainText('모두 원본과 일치');
  await page.locator('#btnToMake').click();
  await expect(png).toBeEnabled();
  // 내용 칸의 「원본 값으로」도 같은 일을 한다
  await page.locator('#paneContent input[data-edit="price"]').first().fill('1');
  await expect(png).toBeDisabled();
  await page.locator('#paneContent [data-fixc]').click();
  await expect(png).toBeEnabled();
  await expect(page.locator('#paneContent .it.bad')).toHaveCount(0);
});

test('카드를 다른 페이지로 옮기면 직접 배치가 되고, 자동 나눔으로 되돌릴 수 있다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '옮기기 시험');
  await sampleToMake(page);
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–13', '14–20']);
  // 2페이지 첫 카테고리를 1페이지로 옮긴다 → 1페이지가 늘고 카드가 줄어든다
  await page.locator('#paneContent section.cat', { has: page.locator('input[value="リフティング・弾力"]') }).locator('select.pg-sel').selectOption('0');
  await expect.poll(() => pageRows(page)).toEqual(['2–7', '8–13', '14–20']);
  await expect(page.locator('#strip button.pg').first()).toContainText(/\d+% 축소/);
  await expect(page.locator('#stageCard')).toHaveText(/카드 \d+%/);
  await expect(page.locator('#paneContent .manual-bar')).toContainText('직접 배치');
  await saved(page);
  // 다시 열어도 직접 배치가 남아 있다
  await reopen(page, '옮기기 시험');
  await expect.poll(() => pageRows(page)).toEqual(['2–7', '8–13', '14–20']);
  await page.locator('#paneContent [data-auto]').click();
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–13', '14–20']);
  await expect(page.locator('#paneContent .manual-bar')).toHaveCount(0);
  // 「꽉 채우기」를 켜고 끌 수 있다
  await page.locator('#btnFill').click();
  await expect(page.locator('#btnFill')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#strip button.pg').first()).toContainText('꽉 채움');
  await page.locator('#btnFill').click();
  await expect(page.locator('#btnFill')).toHaveAttribute('aria-pressed', 'false');
  // 손잡이를 끌어 왼쪽 페이지 목록에 놓아도 옮겨진다
  await page.locator('#paneContent section.cat', { has: page.locator('input[value="リフティング・弾力"]') }).locator('.grip').dragTo(page.locator('#strip button.pg').first());
  await expect.poll(() => pageRows(page)).toEqual(['2–7', '8–13', '14–20']);
  await expect(page.locator('#paneContent .manual-bar')).toBeVisible();
});

test('테마 칸: 주석을 페이지마다 켜고 끄고, 꽉 채우기도 페이지마다 켠다 · 다시 열어도 남는다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '주석 시험');
  await sampleToMake(page);
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–13', '14–20']);
  await page.locator('#tabTheme').click();
  const noteChip = (i: number) => page.locator(`#paneTheme [data-notes-page="${i}"]`);
  const fillChip = (i: number) => page.locator(`#paneTheme [data-fill-page="${i}"]`);
  const pg = (i: number) => page.locator('#strip button.pg').nth(i);
  // 테마(첫 페이지만)대로 시작한다
  await expect(noteChip(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(noteChip(2)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#paneTheme [data-th="notesReset"]')).toHaveCount(0);
  // 3페이지에 주석을 넣으면 그 장이 미리보기에 나오고 주석이 들어간다(카드는 넘치지 않는다)
  await noteChip(2).click();
  await expect(noteChip(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#stageDim')).toContainText('03 /');
  await expect(page.locator('#stagePage .pc-notes p')).toHaveCount(2);
  await expect(pg(2)).toContainText('주석 포함');
  await expect(page.locator('#warnSum .warn-t')).toHaveCount(0);
  // 1페이지 주석을 빼면 1페이지에는 주석이 없다
  await noteChip(0).click();
  await expect(noteChip(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(pg(0)).not.toContainText('주석 포함');
  await expect(page.locator('#paneTheme [data-th="notesReset"]')).toBeVisible();
  // 꽉 채우기: 테마 칸 칩과 미리보기 아래 버튼이 같은 상태다
  await fillChip(1).click();
  await expect(page.locator('#stageDim')).toContainText('02 /');
  await expect(page.locator('#btnFill')).toHaveAttribute('aria-pressed', 'true');
  await expect(pg(1)).toContainText('꽉 채움');
  await page.locator('#btnFill').click();
  await expect(fillChip(1)).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#paneTheme [data-th="fillAll"]').click();
  const n = await page.locator('#strip button.pg').count();
  for (let i = 0; i < n; i++) await expect(fillChip(i)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#paneTheme [data-th="fillAll"]')).toHaveText('모두 끄기');
  await saved(page);
  // 다시 열어도 남는다
  await reopen(page, '주석 시험');
  await page.locator('#tabTheme').click();
  await expect(noteChip(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(noteChip(2)).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < n; i++) await expect(fillChip(i)).toHaveAttribute('aria-pressed', 'true');
  // LINE은 따로: 테마대로 첫 페이지에만 있다
  await page.locator('[data-size="line"]').click();
  await expect(noteChip(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(noteChip(1)).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-size="ig"]').click();
  // 테마의 주석 위치를 다시 고르면 페이지마다 고른 것은 지우고 그 위치를 따른다
  await page.locator('#paneTheme input[name="notes"][value="all"]').check();
  await expect(toast(page)).toContainText('페이지마다 고른 주석을 지우고');
  const m = await page.locator('#strip button.pg').count();
  for (let i = 0; i < m; i++) await expect(noteChip(i)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#paneTheme [data-th="notesReset"]')).toHaveCount(0);
  // 주석을 다시 넣고 빼도 꽉 채우기는 같은 번호의 장에 남는다
  for (let i = 0; i < Math.min(n, m); i++) await expect(fillChip(i)).toHaveAttribute('aria-pressed', 'true');
  await saved(page);
});

test('테마 칸: 주석 위치만 바꿔 장이 다시 나뉘어도, 꽉 채운 장이 저장돼 다시 열면 화면과 같다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '채우기 저장 시험');
  await sampleToMake(page);
  await page.locator('#tabTheme').click();
  const fillChip = (i: number) => page.locator(`#paneTheme [data-fill-page="${i}"]`);
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–13', '14–20']);
  await fillChip(2).click();
  await expect(fillChip(2)).toHaveAttribute('aria-pressed', 'true');
  await saved(page);
  // 페이지마다 고른 주석 없이 라디오만 바꾼다 → 3페이지가 12행부터 시작해도 3페이지가 꽉 채운 채로 남는다
  await page.locator('#paneTheme input[name="notes"][value="all"]').check();
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–11', '12–17', '18–20']);
  await expect(fillChip(2)).toHaveAttribute('aria-pressed', 'true');
  await saved(page);
  await reopen(page, '채우기 저장 시험');
  await page.locator('#tabTheme').click();
  await expect.poll(() => pageRows(page)).toEqual(['2–6', '7–11', '12–17', '18–20']);
  await expect(fillChip(2)).toHaveAttribute('aria-pressed', 'true');
  for (const i of [0, 1, 3]) await expect(fillChip(i)).toHaveAttribute('aria-pressed', 'false');
});

test('PNG 저장: 정확한 크기의 파일이 나온다 (IG 1080×1350, LINE 1040×937)', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', 'PNG 시험', '江南駅店 · 강남역점');
  const sample = readFileSync(join('public', 'sample', 'velyb.tsv'), 'utf8');
  const gangnamRow = sample.split('\n')[1];
  await page.locator('#pasteBox').fill(sample.replaceAll('江南駅店', '弘大店') + '\n' + gangnamRow);
  await page.locator('#detect input[value="弘大店"]').check();
  await page.locator('#btnNormalize').click();
  await expect(page.locator('#gateText')).toContainText('모두 원본과 일치');
  await page.locator('#btnToMake').click();
  const files = await exportPngs(page, 8);
  expect(files.map(f => f.name)).toEqual([2, 3, 4, 2, 3, 4, 5, 6].map(n => `홍대점-0${n}.png`));
  expect(files[0].dir.endsWith('/홍대점')).toBe(true);
  for (const f of files) expect({ w: f.w, h: f.h }, f.name).toEqual(f.ig ? { w: 1080, h: 1350 } : { w: 1040, h: 937 });
  await expect(toast(page)).toContainText('PNG 8장을 저장했습니다');
  await page.getByLabel('IG 전체 선택').uncheck();
  await page.getByLabel('LINE 전체 선택').uncheck();
  await expect(page.locator('#expSave')).toBeDisabled();
  await page.getByLabel('IG 2장', { exact: true }).check();
  await expect(page.getByLabel('IG 전체 선택')).toHaveJSProperty('indeterminate', true);
  await page.getByLabel('LINE 3장', { exact: true }).check();
  await expect(page.locator('#expCount2')).toHaveText('2장');
  await expect(page.locator('#expNote')).toContainText('바로 저장');
  await expect(page.locator('#exportDlg li:has(input:checked) .exp-f')).toHaveText(['홍대점-03.png', '홍대점-04.png']);
  await page.locator('#expSave').click();
  await expect(page.locator('#expNote')).toContainText('PNG 2장을 저장했습니다');
  const folder = await page.locator('#expDir').innerText();
  expect(join(folder, '홍대점')).toBe(files[0].dir);
  expect(readFileSync(join(folder, '홍대점-03.png'))).toEqual(readFileSync(join(files[0].dir, '홍대점-03.png')));
  expect(readFileSync(join(folder, '홍대점-04.png'))).toEqual(readFileSync(join(files[0].dir, 'LINE', '홍대점-04.png')));
  // 1:1로 보기
  await page.locator('#exportDlg [data-full="ig:0"]').click();
  await expect(page.locator('#fullH')).toContainText('IG 1장');
  await page.locator('#fullClose').click();
  await page.locator('#expCancel').click();
  await expect(page.locator('#exportDlg')).toBeHidden();
  await home(page);
  await page.reload();
  await expect(card(page, 'PNG 시험').locator('.wcard-m')).toContainText('홍대점');
  const projectId = await card(page, 'PNG 시험').getAttribute('data-id');
  expect((await page.request.delete(`/api/projects/${projectId}`)).ok()).toBe(true);
});

test('더셀: 2단 틀 — 참고 2번 장과 같은 열 배치, 전체 폭 섹션, 가격 표기', async ({ page }) => {
  await newWork(page, 'THE CELL', '더셀 12월', '더셀 시험');
  await sampleToMake(page);
  const cols = () => page.locator('#stagePage .pc-col').evaluateAll((els) => els.map((c) => [...c.querySelectorAll('.pc-card')].map((s) => `${s.querySelector('.pc-band')?.textContent}=${s.querySelectorAll('.pc-item').length}`).join(',')));
  await expect.poll(cols).toEqual(['オンダリフト=13', 'サーマクール=9,シュリンクユニバース=4']);
  await expect(page.locator('#stagePage .pc-price').first()).toHaveText('800,000₩');
  await expect(page.locator('#stagePage .pc-badge')).toHaveCount(0);
  await expect(page.locator('#stagePage .pc-item').first()).toHaveCSS('padding-left', '16px');
  await expect(page.locator('#stagePage .pc-item').first()).toHaveCSS('padding-right', '16px');
  await expect(page.locator('#warnSum .warn-t')).toHaveCount(0);
  // 틀 C는 IG만, 끌기·꽉 채우기·페이지 고르기는 꺼져 있다(숨기지 않는다)
  await expect(page.locator('#tplCard')).toHaveAttribute('data-frame', 'c');
  await expect(page.locator('#tplCardName')).toHaveText('더셀 12월');
  await expect(page.locator('#tplCardDesc')).toHaveText('2단 리스트 템플릿');
  await expect(page.locator('[data-size="line"]')).toBeDisabled();
  await expect(page.locator('#btnFill')).toBeDisabled();
  await expect(page.locator('#paneContent select.pg-sel').first()).toBeDisabled();
  await expect(page.locator('#paneContent .grip[draggable]')).toHaveCount(0);
  await expect(page.locator('#expTop')).toHaveText('IG 2');
  await page.locator('#paneContent section.cat', { has: page.locator('input[value="1DAY パッケージ"]') }).locator('label.sw', { hasText: '전체 폭' }).click();
  await page.locator('#strip button.pg').nth(1).click();
  await expect.poll(() => page.locator('#stagePage .pc-split > div').evaluateAll((els) => els.map((d) => d.querySelectorAll('.pc-item').length))).toEqual([4, 2]);
  // 「다음 열에서 시작」: 두 번째 섹션을 오른쪽 열로 보낸다
  await page.locator('#strip button.pg').first().click();
  await page.locator('#paneContent section.cat', { has: page.locator('input[value="シュリンクユニバース"]') }).locator('label.sw', { hasText: '다음 열에서 시작' }).click();
  await expect.poll(async () => (await cols()).join(' | ')).not.toBe('オンダリフト=13 | サーマクール=9,シュリンクユニバース=4');
  await page.locator('#paneContent section.cat', { has: page.locator('input[value="シュリンクユニバース"]') }).locator('label.sw', { hasText: '다음 열에서 시작' }).click();
  await expect.poll(cols).toEqual(['オンダリフト=13', 'サーマクール=9,シュリンクユニバース=4']);
  // 글자 크기 입력은 틀 C에서도 동작한다
  await page.locator('#tabTheme').click();
  const f = page.getByLabel('가격 글자 크기', { exact: true });
  await expect(f).toHaveValue('22');
  await f.fill('26'); await f.blur();
  await expect(page.locator('#stagePage .pc-price').first()).toHaveCSS('font-size', '26px');
  await f.fill('22'); await f.blur();
  await saved(page);
  const files = await exportPngs(page, 2);
  for (const x of files) expect({ w: x.w, h: x.h }, x.name).toEqual({ w: 1080, h: 1350 });
});

test('틀 C(더셀 12월)에 블리비 시트를 넣으면, 기본 크기에서도 큰 글자(시술명 28·가격 36, 자동 줄이기 끔)에서도 글자가 가격 칸을 덮지 않는다', async ({ page }) => {
  // 2026-12-10 사용자 보고: 틀 C에서 긴 시술명·「/」로 이은 시술 내용이 뱃지·가격 위로 겹쳤다(기본 크기에서도 2곳)
  await newWork(page, '블리비', '더셀 12월', '틀 C 큰 글자');
  await page.locator('#fileIn').setInputFiles({ name: 'velyb.tsv', mimeType: 'text/tab-separated-values', buffer: readFileSync(join('public', 'sample', 'velyb.tsv')) });
  await expect(page.locator('#detect .facts')).toContainText('19행');
  await page.locator('#btnNormalize').click();
  await expect(page.locator('#gateText')).toContainText('가격 19개 모두 원본과 일치');
  await page.locator('#btnToMake').click();
  await expect(page.locator('#stagePage .pc-col').first()).toBeAttached();
  /** 글자가 왼쪽 칸 밖(가격 칸 쪽)이나 항목 아래로 나간 항목. 미리보기는 줄여 그리므로 허용 오차(실제 1px)도 그 비율로 잰다 */
  const spill = () => page.locator('#stagePage').evaluate((stage) => {
    const tol = new DOMMatrix(getComputedStyle(stage).transform).a || 1;
    return [...stage.querySelectorAll('.pc-item')].flatMap((it) => {
      const left = it.querySelector('.pc-left')!.getBoundingClientRect(), box = it.getBoundingClientRect();
      const rects = [...it.querySelectorAll('.pc-name,.pc-desc')].flatMap((el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()]; });
      return rects.some((r) => r.width && (r.right > left.right + tol || r.bottom > box.bottom + tol)) ? [it.querySelector('.pc-name')!.textContent] : [];
    });
  });
  const checkAll = async (label: string) => {
    const pgs = page.locator('#strip button.pg');
    const n = await pgs.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      await pgs.nth(i).click();
      await expect(pgs.nth(i)).toHaveAttribute('aria-current', 'page');
      expect(await spill(), `${label} ${i + 1}장`).toEqual([]);
    }
  };
  await checkAll('기본 크기');
  // 사용자 화면과 같은 크기
  await page.locator('#tabTheme').click();
  for (const [label, v] of [['시술명 글자 크기', '28'], ['가격 글자 크기', '36'], ['시술 내용 글자 크기', '18']]) {
    const f = page.getByLabel(label, { exact: true });
    await f.fill(v); await f.blur();
  }
  await page.locator('#paneTheme [data-th="noShrink"]').check();
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-size', '28px');
  await expect(page.locator('#stagePage .pc-price').first()).toHaveCSS('font-size', '36px');
  // 글자 크기는 바로 바뀌고 나눔·글자 맞춤은 잠시 뒤(scheduleRelayout) 다시 계산된다. 1장 시술명이 칸 안에서 줄을 바꾼 뒤(= 다시 계산된 뒤)에 잰다
  await page.locator('#strip button.pg').first().click();
  await expect(page.locator('#stagePage .pc-name.seg-break').first()).toBeAttached();
  // 「/」에서 줄을 바꾼다(덩어리 3개)
  await expect(page.locator('#stagePage .pc-item').first().locator('.pc-desc .seg')).toHaveCount(3);
  await checkAll('큰 글자');
});

test('새 클리닉을 만들어도 기본 템플릿으로 바로 작업을 시작할 수 있다 · 작업 복사 · 지우기', async ({ page }) => {
  await page.goto('/');
  await ready(page);
  await page.locator('#btnAddClinic').click();
  await page.locator('#clinicName').fill('새 클리닉');
  await page.locator('#clinicDlg').getByRole('button', { name: '추가', exact: true }).click();
  await expect(toast(page)).toContainText('클리닉 「새 클리닉」을 추가했습니다');
  await expect(page.locator('#clinicSel option:checked')).toHaveText('새 클리닉');
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#branchSel')).toHaveCount(0); // 지점이 없는 클리닉은 지점 고르기가 없다
  await expect(page.locator('#board .board-empty')).toContainText('새 클리닉에 저장한 작업이 아직 없습니다');
  await page.locator('#tabTemplates').click();
  await expect(page.locator('#board article[data-tpl] .tag')).toHaveText(['기본 · 모든 클리닉', '기본 · 모든 클리닉', '기본 · 모든 클리닉']);
  await page.locator('#tabWorks').click();
  await page.locator('#btnNewWork').click();
  await expect(page.locator('#newDlg label.tcard')).toHaveCount(3);
  await expect(page.locator('#newBranch')).toHaveCount(0);
  await page.locator('#newName').fill('첫 작업');
  await page.locator('#newDlg').getByRole('button', { name: '만들기', exact: true }).click();
  await expect(page.locator('#pasteBox')).toBeVisible();
  await sampleToMake(page);
  await expect(page.locator('#projLabel')).toContainText('첫 작업 · 템플릿 「블리비 겨울」');
  await saved(page);
  await home(page);
  await expect(page.locator('#works article[data-work]')).toHaveCount(1);
  await expect(card(page, '첫 작업').locator('.wcard-m')).toHaveText('지점 없음 · 「블리비 겨울」 · 틀 A · 19개');
  // 작업 복사 · 지우기
  await card(page, '첫 작업').getByRole('button', { name: '복사' }).click();
  await expect(toast(page)).toContainText('「첫 작업 사본」을 만들었습니다');
  await expect(page.locator('#works article[data-work]')).toHaveCount(2);
  await card(page, '첫 작업 사본').getByRole('button', { name: '작업명 수정' }).click();
  await page.getByRole('textbox', { name: '작업명' }).fill('새 작업명');
  await page.getByRole('textbox', { name: '작업명' }).press('Enter');
  await expect(card(page, '새 작업명')).toBeVisible();
  await page.reload();
  await ready(page);
  await card(page, '새 작업명').getByRole('button', { name: '지우기' }).click();
  await expect(page.locator('#confirmDlg')).toContainText('「새 작업명」 작업을 지울까요?');
  await page.locator('#confirmDlg').getByRole('button', { name: '취소' }).click(); // 취소하면 그대로
  await expect(page.locator('#works article[data-work]')).toHaveCount(2);
  await card(page, '새 작업명').getByRole('button', { name: '지우기' }).click();
  await page.locator('#confirmRun').click();
  await expect(toast(page)).toContainText('작업을 지웠습니다');
  await expect(page.locator('#works article[data-work]')).toHaveCount(1);
  // 작업이 남은 클리닉은 지울 수 없다
  await page.locator('#btnEditClinic').click();
  await expect(page.locator('#btnDelClinic')).toBeDisabled();
  await page.locator('#clinicEditName').fill('새 클리닉 2');
  await page.locator('#clinicEditDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('「새 클리닉 2」');
  await expect(page.locator('#clinicSel option:checked')).toHaveText('새 클리닉 2');
});

test('자동 저장: 여러 글자를 쳐도 한 번만 보내고, 이름을 비워도 요청이 반복되지 않는다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '저장 시험');
  await page.locator('#btnSample').click();
  let patches = 0;
  page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().includes('/api/projects/')) patches++; });
  const title = page.locator('#clinicIn');
  await expect(title).toHaveValue('저장 시험');
  await title.pressSequentially(' 0123456789', { delay: 30 });
  await expect(page.locator('.app')).toHaveAttribute('data-save', 'saving');
  await saved(page);
  expect(patches).toBe(1);
  await title.fill('');
  await page.waitForTimeout(2500);
  expect(patches).toBe(1); // 빈 이름은 보내지 않는다
  await expect(page.locator('#toast.on')).toHaveCount(0);
  await title.fill('다시 채움');
  await saved(page);
  await expect.poll(() => patches).toBe(2);
  await reopen(page, '다시 채움');
});

test('「작업 저장」과 ⌘S는 바로 저장하고 알린다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '저장 버튼 시험');
  await sampleToMake(page);
  await saved(page);
  let patches = 0;
  page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().includes('/api/projects/')) patches++; });
  await page.locator('#paneContent input[data-edit="name"]').first().fill('고친 시술명');
  await page.locator('#btnSave').click();
  await expect(toast(page)).toContainText('작업을 저장했습니다');
  await saved(page);
  expect(patches).toBe(1);
  await page.locator('#paneContent input[data-edit="desc"]').first().fill('고친 내용');
  await page.keyboard.press('ControlOrMeta+s');
  await expect.poll(() => patches).toBe(2);
  await reopen(page, '저장 버튼 시험');
  await expect(page.locator('#paneContent input[data-edit="name"]').first()).toHaveValue('고친 시술명');
  await expect(page.locator('#paneContent input[data-edit="desc"]').first()).toHaveValue('고친 내용');
});

test('틀 B(블리비 가을): 견본이 그려지고 PNG로 나온다 · 가격 칸에 쉼표를 쳐도 지워지지 않는다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 가을', '가을 시험');
  await sampleToMake(page);
  await expect(page.locator('#tplCard')).toHaveAttribute('data-frame', 'b');
  await expect(page.locator('#warnSum .warn-t')).toHaveCount(0);
  await page.locator('#stagePage [data-item]').first().click();
  await expect(page.locator('#paneContent .it.sel')).toHaveCount(1);
  const price = page.locator('#paneContent .it.sel input[data-edit="price"]');
  const before = await price.inputValue();
  await price.fill('290,0'); // 치는 중간 상태(쉼표 자리가 안 맞음)에서도 칸이 비워지지 않는다
  await expect(price).toHaveValue('290,0');
  await price.blur();
  await expect(price).toHaveValue('2,900');
  await price.fill(before); await price.blur();
  await expect(price).toHaveValue(before);
  await expect(page.locator('#btnExport')).toBeEnabled();
  const n = (await page.locator('#expTop').innerText()).match(/\d+/g)!.reduce((a, x) => a + Number(x), 0);
  const files = await exportPngs(page, n);
  for (const f of files) expect({ w: f.w, h: f.h }, f.name).toEqual(f.ig ? { w: 1080, h: 1350 } : { w: 1040, h: 937 });
});

test('고친 직후 바로 새로 고쳐도(1초 안) 저장된다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '닫기 시험');
  await sampleToMake(page);
  await saved(page);
  await page.locator('#steps .stp[data-go="1"]').click();
  await page.locator('#clinicIn').fill('닫기 직전 고침');
  await reopen(page, '닫기 직전 고침'); // 작업 목록의 카드 이름이 이미 새 이름이다
  await expect(page.locator('#clinicIn')).toHaveValue('닫기 직전 고침');
  // 작업명을 고친 뒤에도 PNG는 지점 폴더에 저장한다
  await page.locator('#steps .stp[data-go="3"]').click();
  const files = await exportPngs(page, 8);
  expect(files[0].dir.endsWith('/지점 없음')).toBe(true);
  expect(files[0].name).toMatch(/^지점 없음-02(?: \(\d+\))?\.png$/);
});

test('저장하지 못하면 PNG 저장·템플릿 저장으로 넘어가지 않고, 다시 되면 이어서 저장한다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '저장 실패 시험');
  await sampleToMake(page);
  await saved(page);
  let exports = 0, tpls = 0;
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/export')) exports++; if (r.method() === 'POST' && r.url().endsWith('/save-as-template')) tpls++; });
  await page.route('**/api/projects/*', (r) => (r.request().method() === 'PATCH' ? r.abort() : r.fallback()));
  await page.locator('#paneContent input[data-edit="name"]').first().fill('저장 안 되는 이름');
  await page.locator('#btnExport').click();
  await page.locator('#expSave').click();
  await expect(toast(page)).toContainText('저장하지 못했습니다');
  await expect(page.locator('.app')).toHaveAttribute('data-save', 'error');
  await expect(page.locator('#expSave')).toBeEnabled();
  await expect(page.locator('#expDir')).toHaveCount(0);
  expect(exports).toBe(0);
  await page.locator('#expCancel').click();
  await page.locator('#tabTheme').click();
  await page.locator('#btnSaveTpl').click();
  await page.locator('#tplName').fill('저장되면 안 되는 템플릿');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('저장하지 못했습니다');
  await expect(page.locator('#tplDlg')).toBeVisible();
  expect(tpls).toBe(0);
  await page.locator('#tplDlg').getByRole('button', { name: '취소' }).click();
  // 작업 목록으로도 나가지 않는다(고친 것을 잃지 않게)
  await page.locator('#btnWorks').click();
  await expect(toast(page)).toContainText('저장하지 못했습니다');
  await expect(page.locator('.app[data-view="edit"]')).toBeVisible();
  await expect(page.locator('#projLabel')).toContainText('저장 실패 시험');
  // 다시 되면 「작업 저장」이 밀린 것을 보낸다
  await page.unroute('**/api/projects/*');
  await page.locator('#btnSave').click();
  await expect(toast(page)).toContainText('작업을 저장했습니다');
  await saved(page);
  await reopen(page, '저장 실패 시험');
  await expect(page.locator('#paneContent input[data-edit="name"]').first()).toHaveValue('저장 안 되는 이름');
});

test('배경 이미지 올리기 · TSV 파일 열기', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', 'TSV 시험');
  const tsv = '施術名\t施術内容\t販売価格\nテストA\t内容A\t₩1,000\nテストB\t内容B\t₩2,000\n';
  await page.locator('#fileIn').setInputFiles({ name: 'sheet.tsv', mimeType: 'text/tab-separated-values', buffer: Buffer.from(tsv) });
  await expect(page.locator('#detect .facts')).toContainText('2행');
  await page.locator('#fileIn').setInputFiles({ name: 'sheet.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('x') });
  await expect(toast(page)).toContainText('XLSX는 아직 지원하지 않습니다');
  await page.locator('#btnNormalize').click();
  await expect(page.locator('#gateText')).toContainText('가격 2개 모두 원본과 일치');
  await page.locator('#btnToMake').click();
  await expect(page.locator('#strip button.pg')).toHaveCount(1);
  await page.locator('#tabTheme').click();
  // 1×1 PNG
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.locator('#paneTheme [data-th="bgFile"]').setInputFiles({ name: 'bg.png', mimeType: 'image/png', buffer: png });
  await expect(toast(page)).toContainText('배경을 바꿨습니다');
  await expect(page.locator('#paneTheme img.bg-th')).toHaveAttribute('src', /^\/uploads\//);
  await expect(page.locator('#stagePage .pc-bg img, #stagePage .pc-bg')).not.toHaveCount(0);
  const common = await page.locator('#paneTheme img.bg-th').getAttribute('src');
  await page.locator('[data-size="line"]').click();
  await expect(page.locator('#paneTheme img.bg-th')).toHaveAttribute('src', common!);
  const lineImage = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1040; canvas.height = 937;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'red'; ctx.fillRect(0, 0, 1040, 937);
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('#paneTheme [data-th="bgFile"]').setInputFiles({ name: 'line.png', mimeType: 'image/png', buffer: Buffer.from(lineImage, 'base64') });
  await expect(page.locator('[data-th="lineBgReset"]')).toBeVisible();
  const line = await page.locator('#paneTheme img.bg-th').getAttribute('src');
  expect(line).not.toBe(common);
  await expect(page.locator('#stagePage .pc-bg')).toHaveCSS('background-position', '0px 0px, 0% 0%');
  await page.locator('#btnSaveTpl').click();
  await page.locator('#tplName').fill('LINE 전용 배경 시험');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.locator('#tplDlg')).toBeHidden();
  await home(page);
  const clinicId = await page.locator('#clinicSel').inputValue();
  const templates = await (await page.request.get('/api/clinics/' + clinicId + '/templates')).json();
  expect(templates.find((t: { name: string }) => t.name === 'LINE 전용 배경 시험').theme.bg.line.src).toBe(line);
  const id = await card(page, 'TSV 시험').getAttribute('data-id');
  const render = await page.context().newPage();
  await render.goto('/#/render/' + id);
  await expect(render.locator('[data-export="line:1"] .pc-bg')).toHaveCSS('background-image', new RegExp(line!));
  await expect(render.locator('[data-export="ig:1"] .pc-bg')).toHaveCSS('background-image', new RegExp(common!));
  await render.close();
  await reopen(page, 'TSV 시험');
  await page.locator('[data-size="line"]').click();
  await page.locator('#tabTheme').click();
  await page.locator('[data-th="lineBgReset"]').click();
  await expect(page.locator('#paneTheme img.bg-th')).toHaveAttribute('src', common!);
  await expect(page.locator('#stagePage .pc-bg')).toHaveCSS('background-position', '0px -190px, 0% 0%');
  await page.locator('[data-size="ig"]').click();
  await saved(page);
  await page.locator('#paneTheme [data-th="bgReset"]').click();
  await expect(page.locator('#paneTheme img.bg-th')).toHaveAttribute('src', /bg-velyb-winter/);
  await expect(page.locator('#paneTheme [data-th="bgReset"]')).toHaveCount(0);
});

test('선택한 템플릿 칸: 틀 버튼 없이 이름·설명을 보여 주고, 고쳐서 새 템플릿으로 저장하거나 덮어쓴다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '템플릿 칸 시험');
  await sampleToMake(page);
  // 틀(A·B·C)을 바꾸는 버튼은 없다. 이 작업의 템플릿 이름·설명·틀만 보인다
  await expect(page.locator('#step3 .seg2.three')).toHaveCount(0);
  await expect(page.locator('#step3 [data-tpl]')).toHaveCount(0);
  await expect(page.locator('#hTpl')).toHaveText('선택한 템플릿');
  await expect(page.locator('#tplCard')).toHaveAttribute('data-frame', 'a');
  await expect(page.locator('#tplCardName')).toHaveText('블리비 겨울');
  await expect(page.locator('#tplCard .tag')).toHaveText(['기본']);
  await expect(page.locator('#tplCardDesc')).toHaveText('카테고리 띠가 있는 템플릿');
  await expect(page.locator('#tplCard')).toContainText('틀 A · 카테고리 띠');
  await expect(page.locator('#btnSaveTpl')).toHaveText('다른 템플릿으로 저장');
  await expect(page.locator('#tplDiff')).toHaveCount(0);
  await expect(page.locator('#steps .stp[data-go="3"] .stp-sub')).toContainText('틀 A');
  // 테마 칸에서 가격 색을 바꾸면 「템플릿과 달라짐」
  await page.locator('#tabTheme').click();
  await expect(page.locator('#paneTheme .pane-hint').first()).toContainText('템플릿 「블리비 겨울」 · 틀 A');
  await expect(page.locator('#btnSaveTpl')).toHaveCount(1); // 저장 단추는 테마 칸이 아니라 칸에 하나만 있다
  await page.locator('#paneTheme [data-th="price"]').fill('#112233');
  await expect(page.locator('#tplDiff')).toBeVisible();

  // 기본 템플릿에서 시작 → 새 템플릿으로만 저장. 설명은 틀 설명으로 채워져 있다
  await page.locator('#btnSaveTpl').click();
  await expect(page.locator('#tplDlg')).toBeVisible();
  await expect(page.locator('#tplName')).toHaveValue(/^블리비 겨울 \d+$/);
  await expect(page.locator('#tplDesc')).toHaveValue('카테고리 띠가 있는 템플릿');
  await expect(page.locator('#tplDlg label.chip')).toHaveText(['새 템플릿으로 저장']);
  await page.locator('#tplName').fill('블리비 템플릿1');
  await page.locator('#tplDesc').fill('카테고리 띠 · 가격 색 바꿈');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('새 템플릿 「블리비 템플릿1」으로 저장했습니다');
  await expect(page.locator('#tplDlg')).toBeHidden();
  await expect(page.locator('#tplCardName')).toHaveText('블리비 템플릿1');
  await expect(page.locator('#tplCardDesc')).toHaveText('카테고리 띠 · 가격 색 바꿈');
  await expect(page.locator('#tplCard .tag')).toHaveCount(0);
  await expect(page.locator('#btnSaveTpl')).toHaveText('이름·설명 고치기 / 저장');
  await expect(page.locator('#projLabel')).toContainText('템플릿 「블리비 템플릿1」');

  // 다시 고치고 덮어쓰기: 이름·설명·디자인이 바뀐다
  await page.locator('#paneTheme [data-th="price"]').fill('#445566');
  await expect(page.locator('#tplDiff')).toBeVisible();
  await page.locator('#btnSaveTpl').click();
  await expect(page.locator('#tplDlg label.chip')).toHaveText(['새 템플릿으로 저장', '「블리비 템플릿1」에 덮어쓰기']);
  await page.locator('#tplDlg label.chip').nth(1).click();
  await expect(page.locator('#tplName')).toHaveValue('블리비 템플릿1');
  await expect(page.locator('#tplDlg .dlg-f')).toContainText('다른 작업에도 바뀐 이름·설명이 보이고');
  await page.locator('#tplName').fill('블리비 템플릿1 고침');
  await page.locator('#tplDesc').fill('설명 고침');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('템플릿 「블리비 템플릿1 고침」에 덮어썼습니다');
  await expect(page.locator('#tplCardName')).toHaveText('블리비 템플릿1 고침');
  await expect(page.locator('#tplCardDesc')).toHaveText('설명 고침');
  await expect(page.locator('#tplDiff')).toHaveCount(0);
  // 다른 템플릿과 같은 이름으로 덮어쓰면 거절하고 창을 닫지 않는다
  await page.locator('#btnSaveTpl').click();
  await page.locator('#tplDlg label.chip').nth(1).click();
  await page.locator('#tplName').fill('블리비 가을');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('같은 이름의 템플릿이 이미 있습니다');
  await expect(page.locator('#tplDlg')).toBeVisible();
  await page.locator('#tplDlg').getByRole('button', { name: '취소' }).click();
  await expect(page.locator('#tplCardName')).toHaveText('블리비 템플릿1 고침');
  await saved(page);

  // 다시 열어도 칸과 디자인이 그대로다
  await reopen(page, '템플릿 칸 시험');
  await expect(page.locator('#tplCardName')).toHaveText('블리비 템플릿1 고침');
  await expect(page.locator('#tplCardDesc')).toHaveText('설명 고침');
  await expect(page.locator('#tplCard')).toHaveAttribute('data-frame', 'a');
  await expect(page.locator('#tplDiff')).toHaveCount(0);
  await page.locator('#tabTheme').click();
  await expect(page.locator('#paneTheme [data-th="price"]')).toHaveValue('#445566');
  // 템플릿 탭 · 새 작업에도 설명이 보인다
  await home(page);
  await expect(card(page, '템플릿 칸 시험').locator('.wcard-m')).toContainText('「블리비 템플릿1 고침」 · 틀 A');
  await page.locator('#tabTemplates').click();
  await expect(page.locator('#board article[data-tpl="블리비 템플릿1 고침"] .tpl-desc')).toHaveText('설명 고침');
  await page.locator('#btnNewWork').click();
  await expect(tcard(page, '블리비 템플릿1 고침').locator('.tcard-d')).toHaveText('설명 고침');
});

test('선택한 템플릿 칸: 템플릿을 지운 작업은 「템플릿 없음」으로 열리고 새 템플릿으로만 저장한다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '지운 템플릿 시험');
  await sampleToMake(page);
  await page.locator('#btnSaveTpl').click();
  await page.locator('#tplName').fill('곧 지울 템플릿');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.locator('#tplCardName')).toHaveText('곧 지울 템플릿');
  await saved(page);
  await home(page);
  await page.locator('#tabTemplates').click();
  await page.locator('#board article[data-tpl="곧 지울 템플릿"]').getByRole('button', { name: '지우기' }).click();
  await page.locator('#confirmRun').click();
  await expect(toast(page)).toContainText('템플릿을 지웠습니다');
  // 작업은 그대로 남고, 칸에는 틀 설명과 「템플릿이 지워짐」이 보인다
  await page.locator('#tabWorks').click();
  await reopen(page, '지운 템플릿 시험');
  await expect(page.locator('#tplCardName')).toHaveText('템플릿 없음');
  await expect(page.locator('#tplCardDesc')).toHaveText('카테고리 띠가 있는 템플릿');
  await expect(page.locator('#tplCard')).toContainText('틀 A · 카테고리 띠 · 템플릿이 지워짐');
  await expect(page.locator('#tplDiff')).toHaveCount(0);
  await expect(page.locator('#btnSaveTpl')).toHaveText('다른 템플릿으로 저장');
  await page.locator('#btnSaveTpl').click();
  await expect(page.locator('#tplDlg label.chip')).toHaveText(['새 템플릿으로 저장']);
  await expect(page.locator('#tplNoOver')).toContainText('템플릿이 지워져');
  await expect(page.locator('#tplName')).toHaveValue('새 템플릿');
  await page.locator('#tplName').fill('다시 만든 템플릿');
  await page.locator('#tplDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('새 템플릿 「다시 만든 템플릿」으로 저장했습니다');
  await expect(page.locator('#tplCardName')).toHaveText('다시 만든 템플릿');
  await expect(page.locator('#btnSaveTpl')).toHaveText('이름·설명 고치기 / 저장');
});

test('둘러보기: 열고, 단계를 넘기고, 닫으면 하던 작업으로 돌아온다 (아무것도 저장하지 않는다)', async ({ page }) => {
  await newWork(page, '블리비', '블리비 가을', '둘러보기 시험');
  await sampleToMake(page);
  await saved(page);
  const rows = await pageRows(page);
  let writes = 0;
  page.on('request', (r) => { if (r.method() !== 'GET' && r.url().includes('/api/')) writes++; });
  await page.locator('#btnTour').click();
  await expect(page.locator('#tour')).toBeVisible();
  await expect(page.locator('#tourN')).toHaveText('1 / 18');
  await expect(page.locator('#tourT')).toHaveText('1. 시트 붙여넣기');
  await expect(page.locator('#step1')).toBeVisible();
  await expect(page.locator('#tourPrev')).toBeDisabled();
  await expect(page.locator('#btnWorks')).toBeDisabled();
  await page.locator('#tourNext').click();
  await expect(page.locator('#tourN')).toHaveText('2 / 18');
  await page.locator('#tourPrev').click();
  await expect(page.locator('#tourN')).toHaveText('1 / 18');
  // 끝까지 넘긴다: 2단계에서 실수 3가지가 막힘으로 잡히고, 고친 뒤 3단계로 간다
  const titles: string[] = [];
  for (let i = 1; i < 18; i++) {
    await page.locator('#tourNext').click();
    await expect(page.locator('#tourN')).toHaveText(`${i + 1} / 18`);
    titles.push(await page.locator('#tourT').innerText());
    if (i === 4) { await expect(page.locator('#step2')).toBeVisible(); await expect(page.locator('#gateText')).toContainText('막힘'); await expect(page.locator('#sim input[data-mis]:checked')).toHaveCount(3); }
    if (i === 7) await expect(page.locator('#cntBlock')).toHaveText('0');
    if (i === 9) { await expect(page.locator('#step3')).toBeVisible(); await expect(page.locator('#tplCard')).toHaveAttribute('data-frame', 'a'); await expect(page.locator('#btnSaveTpl')).toBeDisabled(); }
    if (i === 13) await expect(page.locator('#strip')).toContainText('직접 넘김');
    if (i === 16) await expect(page.locator('#paneTheme')).toBeVisible();
  }
  expect(titles[3]).toBe('2. 가격 확인');
  expect(titles[16]).toBe('PNG 저장');
  await expect(page.locator('#tourNext')).toHaveText('마치기');
  // 둘러보기 중에는 PNG를 만들지 않는다
  await page.locator('#tourNext').click();
  await expect(page.locator('#tour')).toBeHidden();
  // 하던 작업(틀 B)으로 돌아왔다
  await expect(page.locator('#projLabel')).toContainText('둘러보기 시험 · 템플릿 「블리비 가을」');
  await expect(page.locator('#tplCard')).toHaveAttribute('data-frame', 'b');
  await expect(page.locator('#tplCardName')).toHaveText('블리비 가을');
  await expect(page.locator('#btnSaveTpl')).toBeEnabled();
  await expect.poll(() => pageRows(page)).toEqual(rows);
  await expect(page.locator('#btnWorks')).toBeEnabled();
  // Esc와 「그만 보기」로도 닫힌다
  await page.locator('#btnTour').click();
  await expect(page.locator('#tour')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#tourN')).toHaveText('2 / 18');
  await page.keyboard.press('Escape');
  await expect(page.locator('#tour')).toBeHidden();
  await page.locator('#btnTour').click();
  await page.locator('#tourEnd').click();
  await expect(page.locator('#tour')).toBeHidden();
  await expect(page.locator('#step3')).toBeVisible();
  expect(writes).toBe(0);
  await reopen(page, '둘러보기 시험');
  await expect.poll(() => pageRows(page)).toEqual(rows);
  // 작업 목록에서도 둘러보기를 열 수 있고, 닫으면 목록으로 돌아온다
  await home(page);
  await page.locator('#btnTour').click();
  await expect(page.locator('#tour')).toBeVisible();
  await expect(page.locator('#step1')).toBeVisible(); // 둘러보기는 편집 화면의 견본으로 보여 준다
  await expect(page.locator('#btnWorks')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#tour')).toBeHidden();
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#clinicSel')).toBeEnabled();
  expect(writes).toBe(0);
});

test('지점: 새 작업을 지점에 넣어 두고, 윗줄 지점 고르기로 거른다 · 지점 추가 · 작업이 있는 지점은 지울 수 없다', async ({ page }) => {
  await newWork(page, '블리비', '블리비 겨울', '강남 지점 시험', '江南駅店 · 강남역점');
  await expect(page.locator('#projLabel')).toContainText('강남 지점 시험');
  await sampleToMake(page);
  await saved(page);
  await home(page);
  // 모든 지점: 카드에 지점이 적힌다
  await expect(page.locator('#branchSel option:checked')).toHaveText('모든 지점');
  await expect(card(page, '강남 지점 시험').locator('.wcard-m')).toHaveText('강남역점 · 「블리비 겨울」 · 틀 A · 19개');
  await expect(page.locator('#branchSel option', { hasText: '江南駅店' })).toHaveText(/\(\d+\)$/); // 작업 수
  // 지점으로 거르면 그 지점의 작업만 보이고, 카드에도 한글 지점명이 보인다
  const gangnam = await page.locator('#branchSel option', { hasText: '江南駅店' }).getAttribute('value');
  await page.locator('#branchSel').selectOption(gangnam!);
  await expect(page.locator('#boardCtx')).toContainText('江南駅店');
  await expect(page.locator('#works article[data-work]')).toHaveCount(1);
  await expect(card(page, '강남 지점 시험').locator('.wcard-m')).toHaveText('강남역점 · 「블리비 겨울」 · 틀 A · 19개');
  const myeongdong = await page.locator('#branchSel option', { hasText: '明洞店' }).getAttribute('value');
  await page.locator('#branchSel').selectOption(myeongdong!);
  await expect(page.locator('#board .board-empty')).toContainText('明洞店에 저장한 작업이 아직 없습니다');
  // 거른 지점이 「새 작업」의 지점과 이름에 먼저 들어간다
  await page.locator('#btnNewWork').click();
  await expect(page.locator('#newBranch option:checked')).toHaveText('明洞店 · 명동점');
  await expect(page.locator('#newName')).toHaveValue(/^명동점 \d+월 가격표$/);
  await page.locator('#newDlg').getByRole('button', { name: '취소' }).click();
  // 다시 열어도 고른 지점이 남는다
  await page.reload();
  await ready(page);
  await expect(page.locator('#branchSel option:checked')).toHaveText(/^明洞店/);
  // 지점 없음
  await page.locator('#branchSel').selectOption('none');
  await expect(page.locator('#works article[data-work="강남 지점 시험"]')).toHaveCount(0);
  await expect(page.locator('#boardCtx')).toContainText('지점 없음');
  // 지점 추가 → 그 지점으로 걸러진다
  await page.locator('#btnAddBranch').click();
  await page.locator('#branchJa').fill('釜山店');
  await page.locator('#branchKo').fill('부산점');
  await page.locator('#branchDlg').getByRole('button', { name: '추가', exact: true }).click();
  await expect(toast(page)).toContainText('지점 「釜山店」을 추가했습니다');
  await expect(page.locator('#branchSel option:checked')).toHaveText('釜山店 · 부산점');
  await expect(page.locator('#board .board-empty')).toContainText('釜山店에 저장한 작업이 아직 없습니다');
  await expect(page.locator('#branchDlg')).toBeHidden();
  // 서버: 작업이 있는 지점은 지울 수 없고(409), 빈 지점은 지워진다
  const busan = await page.locator('#branchSel option', { hasText: '釜山店' }).getAttribute('value');
  const blocked = await page.request.delete(`/api/branches/${gangnam}`);
  expect(blocked.status()).toBe(409);
  expect((await blocked.json()).error).toContain('지울 수 없습니다');
  expect((await page.request.delete(`/api/branches/${busan}`)).status()).toBe(200);
  await page.reload();
  await ready(page);
  await expect(page.locator('#branchSel option', { hasText: '釜山店' })).toHaveCount(0);
  await expect(page.locator('#branchSel option:checked')).toHaveText('모든 지점'); // 지운 지점으로 거르고 있었으면 모든 지점으로
  await expect(card(page, '강남 지점 시험')).toBeVisible();
});

test('템플릿 탭: 종류별로 보이고(운영시간은 추후), 공용·복사 템플릿의 이름과 설명을 바꾸고 복사본을 지운다', async ({ page }) => {
  await open(page, '블리비');
  await page.locator('#tabTemplates').click();
  await expect(page.locator('#tabTemplates')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#boardCtx')).toContainText('종류는 코드가 정하고');
  await expect(page.locator('#board section.kind')).toHaveCount(2);
  const menu = page.locator('#board section.kind[data-kind="menu"]');
  const hours = page.locator('#board section.kind[data-kind="hours"]');
  await expect(menu.locator('.kind-h')).toContainText('템플릿');
  await expect(hours.locator('.kind-h')).toContainText('운영시간');
  await expect(hours.locator('.kind-h')).toContainText('추후');
  await expect(hours).toContainText('아직 이 종류의 디자인 틀이 없습니다');
  await expect(hours.locator('article[data-tpl]')).toHaveCount(0);
  // 기본 템플릿: 미리보기 · 틀 · 「기본 · 모든 클리닉」 · 복사만
  const winter = menu.locator('article[data-tpl="블리비 겨울"]');
  await expect(winter.locator('.wcard-m')).toHaveText(['카테고리 띠가 있는 템플릿', '틀 A · 카테고리 띠']);
  await expect(winter.locator('.tag')).toHaveText('기본 · 모든 클리닉');
  await expect(winter.locator('.pv[data-state="ok"] .pg-sc')).toBeAttached();
  await winter.getByRole('button', { name: '이름·설명 바꾸기' }).click();
  await page.locator('#renameTplName').fill('공용 겨울');
  await page.locator('#renameTplDesc').fill('모든 지점의 겨울 행사');
  await page.locator('#renameDlg').getByRole('button', { name: '저장', exact: true }).click();
  const shared = menu.locator('article[data-tpl="공용 겨울"]');
  await expect(shared.locator('.tpl-desc')).toHaveText('모든 지점의 겨울 행사');
  await shared.getByRole('button', { name: '이름·설명 바꾸기' }).click();
  await page.locator('#renameTplName').fill('블리비 겨울');
  await page.locator('#renameTplDesc').fill('카테고리 띠가 있는 템플릿');
  await page.locator('#renameDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(winter.getByRole('button', { name: '지우기' })).toHaveCount(0);
  const before = await menu.locator('article[data-tpl]').count();
  // 복사 → 내 템플릿(이름 바꾸기 · 지우기)
  await winter.getByRole('button', { name: '복사' }).click();
  await expect(toast(page)).toContainText('템플릿 「블리비 겨울 2」을 만들었습니다');
  const copy = menu.locator('article[data-tpl="블리비 겨울 2"]');
  await expect(copy).toBeVisible();
  await expect(copy.locator('.tag')).toHaveCount(0);
  await expect(copy.locator('.wcard-d time')).toBeVisible();
  await copy.getByRole('button', { name: '이름·설명 바꾸기' }).click();
  await expect(page.locator('#renameTplName')).toHaveValue('블리비 겨울 2');
  await expect(page.locator('#renameTplDesc')).toHaveValue('카테고리 띠가 있는 템플릿');
  await page.locator('#renameTplName').fill('겨울 복사본');
  await page.locator('#renameTplDesc').fill('겨울 색 그대로 복사한 템플릿');
  await page.locator('#renameDlg').getByRole('button', { name: '저장', exact: true }).click();
  await expect(toast(page)).toContainText('템플릿 「겨울 복사본」의 이름·설명을 저장했습니다');
  await expect(page.locator('#renameDlg')).toBeHidden();
  const renamed = menu.locator('article[data-tpl="겨울 복사본"]');
  await expect(renamed).toBeVisible();
  await expect(renamed.locator('.tpl-desc')).toHaveText('겨울 색 그대로 복사한 템플릿');
  await expect(menu.locator('article[data-tpl]')).toHaveCount(before + 1);
  // 「새 작업」의 메뉴판 종류에 내 템플릿으로 보인다
  await page.locator('#btnNewWork').click();
  await expect(tcard(page, '겨울 복사본')).toContainText('내 템플릿');
  await expect(tcard(page, '겨울 복사본').locator('.tcard-d')).toHaveText('겨울 색 그대로 복사한 템플릿');
  await expect(tcard(page, '블리비 겨울').locator('.tcard-d')).toHaveText('카테고리 띠가 있는 템플릿');
  await page.locator('#newDlg').getByRole('button', { name: '취소' }).click();
  // 지우기
  await renamed.getByRole('button', { name: '지우기' }).click();
  await expect(page.locator('#confirmDlg')).toContainText('템플릿 「겨울 복사본」을 지울까요?');
  await page.locator('#confirmRun').click();
  await expect(toast(page)).toContainText('템플릿을 지웠습니다');
  await expect(menu.locator('article[data-tpl]')).toHaveCount(before);
  await expect(page.locator('#tabTemplates')).toContainText(String(before));
});

test('글자별 글꼴: 시술명 글꼴을 고르면 미리보기·LINE·PNG 화면에 들어가고, 다시 열어도 남고, 「기본값으로」로 처음 글꼴이 된다', async ({ page, context }) => {
  await newWork(page, '블리비', '블리비 겨울', '글꼴 시험');
  await sampleToMake(page);
  await page.locator('#tabTheme').click();
  const sel = (f: string) => page.locator(`#paneTheme select[data-font="${f}"]`);
  const name = page.locator('#stagePage .pc-name').first();
  // 처음 글꼴 = 고르기 전과 같다
  await expect(sel('name')).toHaveValue('line-seed');
  await expect(sel('price')).toHaveValue('montserrat');
  await expect(page.locator('#paneTheme')).toContainText('₩는 Noto Sans JP');
  await expect(page.locator('#paneTheme')).not.toContainText('템플릿과 다름');
  await sel('name').selectOption('mincho');
  await expect(name).toHaveCSS('font-family', /Shippori Mincho B1/);
  await expect(sel('name')).toHaveClass(/changed/);
  await expect(page.locator('#paneTheme')).toContainText('템플릿과 다름');
  await expect.poll(() => page.evaluate(() => document.fonts.check('700 28px "Shippori Mincho B1"', 'トーンアップ'))).toBe(true);
  await expect(page.locator('#warnSum .warn-t')).toHaveCount(0);
  // 글꼴은 IG·LINE 공통
  await page.locator('[data-size="line"]').click();
  await expect(name).toHaveCSS('font-family', /Shippori Mincho B1/);
  await expect(sel('name')).toHaveValue('mincho');
  await page.locator('[data-size="ig"]').click();
  await sel('category').selectOption('noto');
  await expect(page.locator('#stagePage .pc-band').first()).toHaveCSS('font-family', /Noto Sans JP/);
  await saved(page);
  // PNG를 찍는 화면(#/render)도 같은 글꼴로 그린다
  const id = await page.evaluate(async () => {
    for (const c of await (await fetch('/api/clinics')).json() as { id: number }[]) {
      const p = (await (await fetch(`/api/clinics/${c.id}/projects`)).json() as { id: number; name: string }[]).find((x) => x.name === '글꼴 시험');
      if (p) return p.id;
    }
    return 0;
  });
  expect(id).toBeGreaterThan(0);
  const r = await context.newPage();
  await r.goto(`/#/render/${id}`);
  await r.waitForFunction(() => (window as unknown as { __renderReady?: boolean }).__renderReady === true);
  await expect(r.locator('[data-export="ig:1"] .pc-name').first()).toHaveCSS('font-family', /Shippori Mincho B1/);
  await expect(r.locator('[data-export="line:1"] .pc-band').first()).toHaveCSS('font-family', /Noto Sans JP/);
  await r.close();
  // 다시 열어도 남는다
  await reopen(page, '글꼴 시험');
  await page.locator('#tabTheme').click();
  await expect(sel('name')).toHaveValue('mincho');
  await expect(name).toHaveCSS('font-family', /Shippori Mincho B1/);
  // 「기본값으로」: 글자 크기와 함께 글꼴도 틀의 처음 글꼴로(IG·LINE 모두)
  await page.locator('#paneTheme .tf').filter({ has: page.getByText('맞춤', { exact: true }) }).getByRole('button', { name: '기본값으로', exact: true }).click();
  await expect(toast(page)).toContainText('글꼴도 처음 글꼴로 되돌렸습니다');
  await expect(sel('name')).toHaveValue('line-seed');
  await expect(name).toHaveCSS('font-family', /LINE Seed JP/);
  await expect(page.locator('#paneTheme')).not.toContainText('템플릿과 다름');
});

test('글자별 글꼴: 시술명을 Montserrat으로 바꿔도 PNG 화면이 일본어를 Noto Sans JP 굵게로 재서, 미리보기와 같은 줄·크기로 나눈다', async ({ page, browser }) => {
  await newWork(page, '블리비', '블리비 겨울', '몽세라 시험');
  await sampleToMake(page);
  await page.locator('#tabTheme').click();
  const size = page.getByLabel('시술명 글자 크기');
  // 가장 크게(60px) 해서 12–13자 시술명이 칸을 넘게 한다. Noto Sans JP로 재면 줄이고, 대신 글꼴(약 12% 좁음)로 재면 줄이지 않아 결과가 갈린다
  await size.fill('60'); await size.blur();
  await page.locator('#paneTheme select[data-font="name"]').selectOption('montserrat');
  await expect(page.locator('#paneTheme')).toContainText('일본어는 Noto Sans JP');
  await expect(page.locator('#stagePage .pc-name').first()).toHaveCSS('font-family', /^Montserrat, "Noto Sans JP"/);
  await saved(page);
  const id = await page.evaluate(async () => {
    for (const c of await (await fetch('/api/clinics')).json() as { id: number }[]) {
      const p = (await (await fetch(`/api/clinics/${c.id}/projects`)).json() as { id: number; name: string }[]).find((x) => x.name === '몽세라 시험');
      if (p) return p.id;
    }
    return 0;
  });
  // PNG를 찍는 화면을 새 브라우저 문맥에서 연다(서버의 Playwright처럼 글꼴을 아직 받지 않은 상태에서 시작)
  const fresh = await browser.newContext();
  const r = await fresh.newPage();
  await r.goto(new URL(`/#/render/${id}`, page.url()).href);
  await r.waitForFunction(() => (window as unknown as { __renderReady?: boolean }).__renderReady === true);
  const names = (p: Page, root: string) => p.locator(`${root} .pc-name`).evaluateAll((els) => els.map((e) => e.outerHTML));
  const igPages = await r.locator('[data-export^="ig:"]').count();
  const rendered: string[][] = [];
  for (let i = 1; i <= igPages; i++) rendered.push(await names(r, `[data-export="ig:${i}"]`));
  const firstName = (await r.locator('[data-export="ig:1"] .pc-name').first().textContent()) || '';
  expect(await r.evaluate((t) => document.fonts.check('700 60px "Noto Sans JP"', t), firstName)).toBe(true);
  await fresh.close();
  // 미리보기(글꼴을 다 받은 뒤 다시 나눈 결과)와 같아야 한다
  await expect.poll(() => page.evaluate((t) => document.fonts.check('700 60px "Noto Sans JP"', t), firstName)).toBe(true);
  await expect.poll(async () => {
    const out: string[][] = [];
    const n = await page.locator('#strip button.pg').count();
    for (let i = 0; i < n; i++) {
      await page.locator('#strip button.pg').nth(i).click();
      out.push(await names(page, '#stagePage'));
    }
    return out;
  }, { timeout: 15_000 }).toEqual(rendered);
});

test('IG 표지 배경과 공통 로고 설정이 작업에 저장되고 PNG 첫 장에 들어간다', async ({ page }) => {
  const name = '표지 확인';
  await newWork(page, '블리비', '블리비 겨울', name, '江南駅店 · 강남역점');
  await sampleToMake(page);
  await page.getByRole('button', { name: '표지', exact: true }).click();
  await page.getByLabel('표지 배경 이미지').setInputFiles('public/defaults/bg-velyb-winter.png');
  await expect(page.getByRole('button', { name: '표지 배경 삭제' })).toBeVisible();
  await page.getByLabel('로고 외곽선 두께').fill('3');
  await page.getByLabel('로고 색', { exact: true }).fill('#00ff44');
  await saved(page);
  await reopen(page, name);
  await page.getByRole('button', { name: '표지', exact: true }).click();
  await expect(page.getByLabel('로고 외곽선 두께')).toHaveValue('3');
  await expect(page.locator('#stage svg text')).toHaveText('江南駅店');
  await page.locator('[data-size="line"]').first().click();
  await page.getByRole('button', { name: '표지', exact: true }).click();
  await expect(page.getByLabel('로고 외곽선 두께')).toHaveValue('3');
  await expect(page.getByRole('button', { name: '표지 배경 삭제' })).toHaveCount(0);
  await page.getByLabel('표지 배경 이미지').setInputFiles('public/defaults/bg-thecell.png');
  await expect(page.getByRole('button', { name: '표지 배경 삭제' })).toBeVisible();
  const files = await exportPngs(page, 10);
  expect(files[4]).toMatchObject({ name: '강남역점-01.png', w: 1040, h: 937 });
  const firstCover = await page.locator('#exportDlg .exp-f a').first().getAttribute('href');
  const logoPixels = await page.evaluate(async url => {
    const image = new Image();
    image.src = url!;
    await image.decode();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(40, 30, 202, 80);
    let green = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === 0 && data[i + 1] === 255 && data[i + 2] === 68) green++;
    return green;
  }, firstCover);
  expect(logoPixels).toBeGreaterThan(1500);
  expect(files[0]).toMatchObject({ name: '강남역점-01.png', w: 1080, h: 1350 });
  await page.getByLabel('IG 전체 선택').uncheck();
  await page.getByLabel('LINE 전체 선택').uncheck();
  await page.getByLabel('IG 3장', { exact: true }).check();
  const chosen = page.locator('#exportDlg li:has(input:checked) .exp-f');
  await expect(chosen).toHaveText('강남역점-04.png');
  await page.locator('#expSave').click();
  await expect(chosen.locator('a')).toHaveAttribute('download', '강남역점-04.png');
});

test('더셀 카테고리 제목을 끌면 시술과 함께 이동하고 순서가 저장된다', async ({ page }) => {
  const work = '카테고리 순서';
  await newWork(page, 'THE CELL', '더셀 12월', work);
  await sampleToMake(page);
  const titles = page.locator('#paneContent .cat-in');
  const second = await titles.nth(1).inputValue();
  const rows = (title: string) => page.locator('#paneContent section.cat').filter({ has: page.locator(`input.cat-in[value="${title}"]`) }).locator('[data-row]').evaluateAll(els => els.map(el => el.getAttribute('data-row')));
  const before = await rows(second);
  await page.setViewportSize({ width: 1680, height: 1600 });
  const handles = page.locator('#paneContent .cat-title');
  await handles.nth(1).dragTo(handles.first(), { targetPosition: { x: 10, y: 2 } });
  await expect(titles.first()).toHaveValue(second);
  await expect(page.locator('#stagePage .pc-band').first()).toHaveText(second);
  await saved(page);
  await reopen(page, work);
  await expect(titles.first()).toHaveValue(second);
  expect(await rows(second)).toEqual(before);
});

test('더셀 전체 폭 1단 선택이 저장되고 출력에도 시술 순서대로 반영된다', async ({ page }) => {
  const name = '전체 폭 1단 시험';
  await newWork(page, 'THE CELL', '더셀 12월', name);
  await sampleToMake(page);
  const category = page.locator('#paneContent section.cat').first();
  const id = await category.getAttribute('data-cat');
  const rows = await category.locator('[data-row]').evaluateAll(els => els.map(el => el.getAttribute('data-row')));
  await category.getByRole('switch', { name: '전체 폭' }).check();
  const columns = category.getByLabel('전체 폭 단 수');
  await expect(columns).toHaveValue('full');
  await columns.selectOption('full-single');
  await expect(page.locator('#stagePage .pc-full .pc-card > .pc-item').first()).toBeVisible();
  await saved(page);
  await reopen(page, name);
  await expect(columns).toHaveValue('full-single');
  const count = await page.locator('#strip button.pg').count();
  await exportPngs(page, count);
  await page.keyboard.press('Escape');
  await home(page);
  const project = await card(page, name).getAttribute('data-id');
  const render = await page.context().newPage();
  await render.goto('/#/render/' + project);
  const items = render.locator(`.pc-full [data-cat="${id}"] > .pc-item`);
  await expect(items).toHaveCount(rows.length);
  expect(await items.evaluateAll(els => els.map(el => el.getAttribute('data-item')))).toEqual(rows);
});

test('순서 이동 메뉴로 맨 뒤, 맨 앞, 지정한 카테고리 다음으로 옮긴다', async ({ page }) => {
  const work = '메뉴로 순서 이동';
  await newWork(page, 'THE CELL', '더셀 12월', work);
  await sampleToMake(page);
  const titles = page.locator('#paneContent .cat-in');
  const first = await titles.first().inputValue();
  const next = await titles.nth(1).inputValue();
  const menu = page.getByRole('combobox', { name: first + ' 순서 이동', exact: true });
  await menu.selectOption({ label: '맨 뒤로' });
  await expect(titles.last()).toHaveValue(first);
  await menu.selectOption({ label: '맨 앞으로' });
  await expect(titles.first()).toHaveValue(first);
  await menu.selectOption({ label: '2. ' + next + ' 다음으로' });
  await expect(titles.first()).toHaveValue(next);
  await expect(titles.nth(1)).toHaveValue(first);
  await saved(page);
  await reopen(page, work);
  await expect(titles.nth(1)).toHaveValue(first);
});
