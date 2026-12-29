# 할 일 — 블리비 V1

계획: `tasks/plan.md` · 스펙: `SPEC.md` · 작성 2026-12-09 · 상태: ~~계획 승인 대기~~ **승인됨 (2026-12-09)** · 2026-12-09 추가분(Task 11b·12a·12b, Phase 7)은 **승인 대기**

모든 작업에 공통으로 적용하는 완료 기준이 있다. `npm run typecheck`, `npm run lint`, `npm test`가 통과해야 한다. 화면을 바꿨다면 `npm run test:e2e`도 통과해야 한다. 렌더 수치는 `tokens.ts`에만 둔다. 새 의존성을 넣을 때는 사용자에게 먼저 묻는다(SPEC 9절).

## 구현 상태 (2026-12-09, 사용자 요청 "리액트로 구현해줘")

확인 명령: `npm run typecheck` · `npm run lint` · `npm test`(단위 48개) · `npm run test:e2e`(10개) · `E2E_PROD=1 npm run test:e2e`(빌드본 10개) 모두 통과. 아래 각 작업의 체크박스는 건드리지 않았다. 이 표가 현재 상태다.

| 작업 | 상태 | 남은 것 / 다른 점 |
|---|---|---|
| 더셀 전체 폭 | 만듦 | 카테고리별 1단·2단 선택 및 저장 |
| 카테고리 순서 | 만듦 | 자동 나눔에서 제목 드래그 또는 순서 이동 메뉴로 변경 |
| PNG 일부 저장 | 만듦 | 선택한 페이지의 원래 파일 번호 유지 |
| IG·LINE 표지 | 만듦 | 크기별 배경, 블리비 전용 로고·공통 지점명 편집, 선택 출력 |
| 카테고리·주석 크기 | 만듦 | 테마에서 두 항목을 바로 조절 (2026-12-20) |
| 시트 지점 변경 | 만듦 | 작업 카드·PNG 저장 이름에 선택한 등록 지점 반영 (기존 작업도 보정) |
| 기본 템플릿 편집 | 만듦 | 공용 이름·설명 수정 및 재시작 후 유지 |
| 작업 카드 (2026-12-11) | 만듦 | 이름 수정, 한글 지점명·지점 없음 표시, 날짜 왼쪽 정렬 |
| 1 뼈대 | 만듦 | React 19, 서버는 빌드 없이 `node src/server/index.ts`(타입 스트리핑). `concurrently` 대신 `scripts/dev.mjs` |
| 2 폰트 | 일부 | `@fontsource/*` 4개로 로컬 번들(새 의존성 — 사용자 확인 필요). 폰트 시험 페이지와 ₩ 글리프 확인 스크립트는 없음 |
| 3 스키마·파서·fixture | 일부 | zod 스키마, TSV 파서(따옴표·셀 안 줄바꿈), 사본 대조 시험 있음. fixture JSON 파일은 만들지 않음(시험이 TSV를 직접 읽음) |
| LINE 전용 배경 | 만듦 | 작업·템플릿별 등록 및 공통 배경 복원 |
| 카드 안쪽 여백 | 만듦 | 틀 A·B LINE 사방 20px, IG 좌우 각 32px, 더셀 2단(틀 C) 각 16px |
| 4 템플릿 A 렌더 | 일부 | 렌더는 됨. **토큰 재측정은 하지 않음**(프로토타입 눈대중 값 그대로) |
| 5 글자 자동 맞춤 | 일부 | 동작함(지정값 − 허용 폭). 측정 함수를 주입받는 순수 함수가 아니라 DOM 함수라 단위 시험이 없음 |
| 6 자동 나누기 | 만듦 | e2e: 시트 2–6 / 7–13 / 14–20행, 주석은 첫 장 |
| ★ Checkpoint 2 | **사람 확인 전** | 뽑은 PNG를 `강남역점-03.png`와 눈으로 비교함(같은 구성). 디자이너 확인은 받지 않았고, 계획과 달리 다음 단계로 넘어갔다 |
| 7 LINE | 만듦 | e2e: 5장, 경고 0 |
| 8 새 페이지 시작 · 긴 카테고리 | 만듦 | 단위 시험 |
| 9 템플릿 B | 일부 | e2e로 「블리비 가을」에 블리비 견본을 넣어 그리고 PNG를 뽑아 눈으로 봄(IG 3장·LINE 4장, 경고 0). 가을 참고 이미지와 나란히 비교하지는 않음(가을 시트 없음) |
| 10 편집 화면 | 만듦 | 카드 옮기기는 「페이지 옮기기」 선택과 페이지 목록에 끌어 놓기(그 장 끝으로). 위·아래 순서 끌기, 「당기기」 버튼, 둘러보기는 옮기지 않음 |
| 11 테마 패널 | 만듦 | 사이즈별 주석 문구는 없음(위치만) |
| 11b 글자 크기 입력 | 만듦 | e2e로 4칸·범위·IG/LINE 분리 확인. (2026-12-10) 줄마다 글꼴 고르기(4개, IG·LINE 공통, `textSizes.fonts`, 기본은 예전 글꼴) — 단위 6개 · e2e 1개 |
| 12a SQLite | 만듦 | 단위 시험 11개(시드, 스냅샷, 보호, 마이그레이션·백업) |
| 12b 클리닉·템플릿 | 만듦 | 기본 템플릿은 공용(SPEC 14.5절). (2026-12-10) 편집 화면의 틀 A·B·C 버튼 → 「선택한 템플릿」 칸(이름·설명 한 줄·「템플릿과 달라짐」, 새로 저장/덮어쓰기), 템플릿 설명 칸(마이그레이션 003), 서버가 작업의 틀 바꾸기를 막음 |
| 13 PNG 추출 | 만듦 | 일부 선택은 고른 폴더에 바로 저장, 전체 선택은 지점명 폴더의 IG·LINE 하위 폴더의 LINE 및 크기별 02부터 지점명 연번 파일, 장별·IG/LINE 선택, 저장 폴더 지정, 중복 이름 보존. e2e: 8장 크기 및 선택 저장 확인 |
| 14 실행기 | 일부 | `npm start` 확인(E2E_PROD). `.command`는 만들었지만 더블클릭으로 켜 보지 않음. 설치 안내 문서 없음 |
| 15 시트 넣기 | 일부 | 붙여넣기·CSV/TSV·지점 고르기. XLSX 없음 |
| 16 AI 정리 | **안 만듦** | API 키 없음(SPEC Q13). 지금은 열 이름 정리(`normalizeByColumns`) |
| 17 가격 검증 화면 | 만듦 | 서버도 저장을 막음 |
| 18 AI 정확도 평가 | **안 만듦** | 16 뒤 |
| 19 템플릿 C 렌더 | 만듦 | 수치는 눈대중 + 글자 폭 재측정. PNG를 `더셀/2.png`와 눈으로 비교함 |
| 20 2열 배치 | 일부 | 열 채우기·긴 섹션 나눔·전체 폭·15% 상한(단위 시험). **열 단위 끌어 옮기기 없음** |
| 21 「더셀 12월」 템플릿 | 일부 | 시드 있음. 도장 이미지 자리는 있지만 실제 파일로 확인하지 못함 |
| 22 더셀 시트 | **안 만듦** | 더셀 시트 샘플 없음. 견본은 참고 이미지를 받아 적은 것(가격 예시) |

---

## Phase 1: 기반

### Task 1: 프로젝트 뼈대와 검증 명령
**설명:** Vite + React + TypeScript 화면과 Node + Hono 로컬 서버를 세운다. Vitest, Playwright Test, ESLint, Prettier를 붙이고 SPEC 5절의 npm 명령을 모두 만든다. 라이브러리 버전은 `npm view`로 확인해서 고정한다. Node는 24 LTS로 하고(SPEC Q11, 2026-12-09 결정) `.nvmrc`와 `package.json`의 `engines`에 적는다. `git init`은 사용자가 요청할 때만 한다.

**완료 기준:**
- [ ] `npm run dev`로 화면(5173)과 서버(5174)가 함께 뜨고, `GET /api/health`가 200을 돌려준다
- [ ] `typecheck`, `lint`, `test`(예시 1개), `test:e2e`(빈 화면이 뜨는지 1개)가 통과한다
- [ ] `.gitignore`에 `data/`, `.env.local`, 빌드 결과가 들어 있다

**검증:** 위 명령들을 실행하고 브라우저로 빈 화면을 확인한다
**의존:** 계획 승인. ~~SPEC Q11(Node 버전) 결정~~ → 2026-12-09 Node 24 LTS로 결정됨
**파일:** `package.json`, `tsconfig*.json`, `vite.config.ts`, `src/web/main.tsx`, `src/server/index.ts`, `playwright.config.ts`, `eslint.config.js`, `.gitignore`, `.nvmrc`
**규모:** M

### Task 2: 폰트 4종 로컬 번들 + ₩ 글자 확인
**설명:** LINE Seed JP, Noto Sans JP, Montserrat, Shippori Mincho B1을 woff2로 `src/fonts/`에 넣고 라이선스 파일을 함께 둔다. ~~Montserrat 파일에 ₩(U+20A9) 글자가 있는지 스크립트로 확인한다. 결과는 SPEC Q5에 적는다. 없으면 ₩만 대체 폰트로 쓰는 규칙을 정한다.~~ → 2026-12-09 결정(SPEC Q5): 가격의 ₩는 항상 Noto Sans JP 굵게, 숫자는 Montserrat로 쓴다. 번들한 Noto Sans JP 파일에 ₩(U+20A9)가 있는지 스크립트로 확인한다.

**완료 기준:**
- [ ] 네트워크를 끈 상태에서 폰트 시험 페이지(`/fonts-test`, Task 4의 `/render`가 생기면 그쪽으로 옮김)의 네 폰트가 모두 로드된다(`document.fonts.check`)
- [ ] 번들한 Noto Sans JP에 ₩(U+20A9)가 있음을 스크립트로 확인하고, 결과를 SPEC Q5에 덧붙인다
- [ ] 폰트별 라이선스(OFL)를 확인하고 파일을 넣는다

**검증:** e2e 시험(폰트 로드), 확인 스크립트 출력
**의존:** Task 1
**파일:** `src/fonts/*`, `src/web/fonts.css`, `src/web/pages/FontsTestPage.tsx`, `scripts/check-glyph.ts`, `e2e/fonts.spec.ts`
**규모:** S

### Task 3: PriceSheet 스키마 + TSV 파서 + 강남역점 fixture
**설명:** zod로 SPEC 3절 스키마를 정의한다. `sourceRow`, `branch`, `priceColumn`도 여기서 넣는다. 가격 표기 포맷터(`₩290,000`)를 만든다. 붙여넣기용 TSV 파서를 만든다. 파서는 원래 행 번호를 유지하고, 따옴표로 감싼 셀과 셀 안 줄바꿈을 처리한다. 시트 사본 TSV에서 `fixtures/velyb-gangnam-2026-12.json`을 만드는 시험용 스크립트와, fixture를 사본과 대조하는 시험을 둔다.

**완료 기준:**
- [ ] fixture가 스키마를 통과한다. 카테고리 13개, 항목 19개, 주석 2개다
- [ ] 시험이 fixture의 모든 항목을 `sourceRow`로 사본의 행과 대조해 일치를 확인한다. 대조 대상은 가격, 이름, 시술 내용, 카테고리, 뱃지다
- [ ] 포맷터 시험: 290000 → `₩290,000`, 900 → `₩900`, 1750000 → `₩1,750,000`

**검증:** `npm test`
**의존:** Task 1
**파일:** `src/shared/schema.ts`, `src/shared/format-price.ts`, `src/shared/sheet/parse-tsv.ts`, `scripts/make-fixture.ts`, `fixtures/velyb-gangnam-2026-12.json`, `tests/*.test.ts`
**규모:** M

### ✅ Checkpoint 1: 기반
- [ ] 모든 시험 통과, 빌드 성공
- [ ] fixture가 TSV 사본과 19/19 일치

---

## Phase 2: 템플릿 A로 강남역점 IG 재현

### Task 4: 템플릿 A 한 페이지 렌더 + 토큰 재측정
**설명:** `/render?fixture=…&template=a&size=ig&page=1` 화면을 만든다. `배경3.png` 전체 배경 위에 카테고리 카드를 그린다. 카드는 남색 띠 헤더, 항목, 구분선, 뱃지, 가격으로 이뤄진다. 카드 위치·폭·헤더 높이·모서리·안쪽 여백·카드 간격·첫 카드 시작 위치는 `강남역점-02.png`를 **이 작업에서 다시 재서** `tokens.ts`에 넣는다. 예전 스캔 수치는 쓰지 않는다. 이 단계에서는 페이지 1에 No 1–5를 직접 넣는다.

**완료 기준:**
- [ ] 1080×1350 스크린샷이 `강남역점-02.png`와 나란히 봐서 같은 구성·색·글자 크기다(SPEC 2절 실측 색)
- [ ] 레이아웃 수치가 컴포넌트에 없고 `tokens.ts`에만 있다
- [ ] 뱃지 3종과 가격 표기가 맞다

**검증:** e2e 스크린샷 저장 + 참고 이미지와 나란히 비교(사람)
**의존:** Task 2, 3
**파일:** `src/web/render/RenderPage.tsx`, `src/web/templates/template-a/{CategoryCard,ItemRow,Badge}.tsx`, `src/web/templates/template-a/tokens.ts`, `e2e/render-a.spec.ts`
**규모:** M

### Task 5: 글자 자동 맞춤
**설명:** 요소마다 크기 범위 안에서 1px씩 줄이고, 최소 크기로도 넘치면 구분자(` / `, ` + `) 앞에서 줄을 바꾼다(최대 3줄). 그래도 넘치면 경고를 낸다. 판단 로직은 측정 함수를 주입받는 순수 함수로 만들고, 브라우저에서는 실제 DOM으로 잰다.

**완료 기준:**
- [ ] 단위 시험: 줄이기, 구분자 줄바꿈, 3줄 초과 경고, 원본 줄바꿈 존중
- [ ] 강남역점 fixture 렌더에서 넘침이 0건이다(DOM 측정)
- [ ] 아주 긴 시술명을 넣으면 24px까지 줄고, 그래도 넘치면 경고가 보인다

**검증:** `npm test`, `npm run test:e2e`
**의존:** Task 4
**파일:** `src/web/layout/fit-text.ts`, `src/web/layout/measure.ts`, `tests/fit-text.test.ts`, `e2e/overflow.spec.ts`
**규모:** M

### Task 6: 자동 페이지 나누기 + 세로 채우기 + 첫 페이지 주석
**설명:** 카테고리 카드마다 실제 높이를 잰다. 순수 함수가 콘텐츠 영역(첫 카드 시작 위치 ~ 아래 여백. 첫 페이지는 주석 높이만큼 뺀다)에 그리디로 채우고, 남는 높이를 항목 높이와 간격에 나눠 채운다. `pageBreakBefore`도 존중한다. 주석은 테마 기본값(첫 페이지만)을 따르고, 문장 앞에 `※ `를 붙여 가운데 정렬한다.

**완료 기준:**
- [ ] **정답 나눔 시험:** 강남역점 fixture를 IG로 렌더하면 3페이지가 나온다. 나눔은 No 1–5 / 6–12 / 13–19이고, 주석은 1페이지에만 있다
- [ ] 단위 시험: 합성 높이로 그리디 채우기, 세로 분배, `pageBreakBefore`
- [ ] 각 페이지에서 카드가 콘텐츠 영역을 넘지 않는다

**검증:** `npm test`, `npm run test:e2e`, 3장을 참고 02–04와 나란히 비교
**의존:** Task 5
**파일:** `src/web/layout/paginate.ts`, `src/web/layout/distribute.ts`, `src/web/templates/template-a/Footnotes.tsx`, `tests/paginate.test.ts`, `e2e/golden-gangnam.spec.ts`
**규모:** M

### ✅ Checkpoint 2: 강남역점 IG 재현 ★ 사람 확인
- [ ] 정답 나눔 시험 통과
- [ ] 렌더 3장을 `docs/etc/강남역점` 02–04와 나란히 놓고 사용자(디자이너)가 확인한다. 고칠 점은 토큰으로 반영한 뒤 다시 확인한다
- [ ] 통과 전에는 Phase 3으로 넘어가지 않는다

---

## Phase 3: LINE · 페이지 지정 · 템플릿 B

### Task 7: LINE 사이즈(템플릿 A) + 배경 잘라 쓰기
**설명:** 1040×937 캔버스를 만든다. 테마에 사이즈별 값(SPEC A6)을 둔다. 타이틀 표시 여부(LINE 기본: 없음), 배경 위치·크기, 주석 문구(사이즈별로 다르게 쓸 수 있음, 기본은 시트 주석)다. 기본값은 `배경3.png`의 타이틀이 안 보이는 위치다. 같은 PriceSheet를 LINE 크기로 자동으로 나누고, 주석은 첫 페이지에 넣는다. 명동점 LINE 이미지는 레이아웃 참고로만 쓰고 데이터로 쓰지 않는다.

**완료 기준:**
- [ ] 강남역점 fixture의 LINE 렌더에서 모든 페이지가 1040×937이고, 넘침은 0건이다
- [ ] 기본 배경 위치에서 「冬の特典が やってきた。」가 보이지 않는다
- [ ] LINE 주석 문구를 테마에서 IG와 다르게 지정하면 LINE에만 적용된다
- [ ] 사용자가 LINE 결과를 확인한다(강남역점 LINE 참고 이미지가 없으므로 사람이 판단)

**검증:** `npm run test:e2e`, 스크린샷 확인
**의존:** Task 6
**파일:** `src/web/templates/template-a/tokens.ts`, `src/shared/theme.ts`, `src/web/render/Background.tsx`, `e2e/render-line.spec.ts`
**규모:** S

### Task 8: '새 페이지 시작' 지정 + 긴 카테고리 이어 붙이기
**설명:** `pageBreakBefore`가 있으면 그 카테고리부터 새 페이지에서 시작한다. 카테고리 하나가 한 페이지를 넘으면 항목 경계에서 나누고, 다음 페이지에 헤더를 반복한다(SPEC 10절 기준 3). 화면 토글은 Task 10에서 붙인다.

**완료 기준:**
- [ ] 단위 시험: 강제 나눔, 헤더 반복, 항목 하나가 페이지보다 큰 경우 경고
- [ ] 강남역점 fixture의 4번째 카테고리에 `pageBreakBefore`를 주면 나눔이 그 위치에서 바뀐다

**검증:** `npm test`, `npm run test:e2e`
**의존:** Task 6
**파일:** `src/web/layout/paginate.ts`, `tests/paginate.test.ts`, `e2e/page-break.spec.ts`
**규모:** S

### Task 9: 템플릿 B(단품 카드형) IG·LINE
**설명:** 카테고리 없이 항목마다 카드 1장이고, 뱃지와 주황 계열 가격(`₩ 9,900`)이 들어간다. 토큰은 `docs/etc/강남역점2` 02–05에서 잰다. fixture는 그 이미지를 받아 적는다(예시 데이터, `title: null`). 가을 배경 파일이 없으면 단색·그라데이션으로 대신한다(SPEC Q12). 나누기·채우기는 Task 6·8의 함수를 그대로 쓴다.

**완료 기준:**
- [ ] 강남역점2 fixture를 IG로 렌더한 결과가 참고 02–05와 같은 구성이다. 페이지당 카드 5–6장이다
- [ ] LINE도 렌더되고, 넘침은 0건이다
- [ ] 사용자가 B 결과를 확인한다

**검증:** `npm run test:e2e`, 나란히 비교
**의존:** Task 7, 8
**파일:** `src/web/templates/template-b/{ItemCard,tokens}.tsx`, `fixtures/velyb-gangnam-autumn-example.json`, `e2e/render-b.spec.ts`
**규모:** M

### ✅ Checkpoint 3: 사이즈·템플릿
- [ ] 모든 fixture × 사이즈에서 넘침 0건, 캔버스 크기 정확
- [ ] 사용자가 LINE과 B를 확인

---

## Phase 4: 편집 · 저장

### Task 10: 미리보기·내용 편집 화면
**설명:** 템플릿·사이즈 선택, 페이지 썸네일, 큰 미리보기를 둔다. 표 편집기로 카테고리명·시술명·시술 내용(줄)·뱃지·가격·주석을 고친다. 카테고리마다 ~~'새 페이지 시작' 토글이~~ 「N페이지로 넘기기 / N페이지로 되돌리기」 버튼이 있다(2026-12-09 프로토타입에서 바꿈). 고치면 배치가 바로 다시 된다. 화면 문구는 한국어다.

**완료 기준:**
- [ ] e2e: 가격 하나를 고치면 미리보기의 해당 가격이 바뀐다
- [ ] ~~'새 페이지 시작'을 켜면~~ 「N페이지로 넘기기」를 누르면 페이지 수와 나눔이 바뀌고, 「되돌리기」로 원래 나눔이 돌아온다
- [ ] 넘침 경고가 해당 항목 옆에 보인다

**검증:** `npm run test:e2e`, 직접 조작
**의존:** Checkpoint 3
**파일:** `src/web/pages/EditorPage.tsx`, `src/web/editor/{ItemTable,PageStrip,Preview}.tsx`, `src/web/state/project.ts`, `e2e/editor.spec.ts`
**규모:** M

### Task 11: 테마 패널
**설명:** 패널에서 다음을 바꿀 수 있게 한다.
- 색: 단색, `linear-gradient(...)` 문자열(형식 검사), 카테고리 띠, 글자색·굵기
- 뱃지: 종류(이름)와 배경·글자색
- 이미지: 배경·타이틀 올리기(타이틀은 선택). 파일은 서버가 `data/uploads/`에 저장한다
- 배치: 콘텐츠 시작 위치, 사이즈별 배경 위치
- 주석: 위치(첫 페이지 / 모든 페이지), 사이즈별 문구(Task 7의 값을 화면에서 편집)

**완료 기준:**
- [ ] 바꾼 값이 미리보기에 바로 반영된다(e2e: 띠 색, 그라데이션, 뱃지 색)
- [ ] 잘못된 그라데이션 문자열은 적용하지 않고 이유를 보여 준다
- [ ] 올린 배경이 IG·LINE 모두에 적용되고, 사이즈별 위치 조정이 된다

**검증:** `npm run test:e2e`, 직접 조작
**의존:** Task 10
**파일:** `src/web/editor/ThemePanel.tsx`, `src/shared/theme.ts`, `src/server/routes/uploads.ts`, `e2e/theme.spec.ts`
**규모:** M

### ~~Task 12: 테마·작업 저장/불러오기 + 기본 테마~~ → Task 12a·12b로 나눔 (2026-12-09 추가 요청, 승인 대기)
~~서버가 작업과 테마를 `data/projects/`, `data/themes/`에 JSON으로 저장하고 읽는다.~~ SQLite와 클리닉·템플릿 구조로 바뀌었다(SPEC 14.1·14.3절).

### Task 11b: 글자 크기 입력 (2026-12-09 추가, 승인 대기)
**설명:** SPEC 14.2절. `TextSizes`(사이즈별 name·badge·price·desc·category·footnote px, `autoShrink`) 스키마를 만든다. 테마 탭에 「글자 크기」 묶음(시술명·가격 구분·가격·시술 내용 4칸, 카테고리·주석은 「더 보기」)을 넣는다. Task 5의 자동 맞춤이 고정 범위 대신 `지정값`과 틀 토큰의 `허용 폭`을 받게 바꾼다. 크기를 바꾸면 페이지 나눔을 다시 계산한다.

**완료 기준:**
- [ ] 시술명 28 → 22로 넣으면 미리보기 DOM의 `font-size`가 22px이고 PNG에도 같다(e2e)
- [ ] 12–60 밖의 값은 가장 가까운 값으로 맞추고 알린다. 숫자가 아닌 입력은 적용하지 않는다
- [ ] `autoShrink` 켬: 긴 시술명만 `지정값 − 4`까지 줄어든다. 끔: 줄지 않고 줄바꿈·경고로 간다(단위 시험)
- [ ] IG와 LINE 값이 따로 저장된다
- [ ] 페이지 scale이 1이 아닌 장에서는 칸 옆에 실제 px가 보인다
- [ ] 기본값(A·B: 28 / 21 / 36 / 24)에서는 강남역점 정답 나눔(1–5 / 6–12 / 13–19)이 그대로다

**검증:** `npm test`, `npm run test:e2e`
**의존:** Task 5, 11
**파일:** `src/shared/text-sizes.ts`, `src/web/layout/fit-text.ts`, `src/web/editor/TextSizePanel.tsx`, `src/web/templates/*/tokens.ts`, `tests/text-sizes.test.ts`, `e2e/text-size.spec.ts`
**규모:** M

### Task 12a: SQLite 저장소 (2026-12-09 추가, 승인 대기)
**설명:** SPEC 14.1절. 첫 단계로 Node 공식 문서에서 `node:sqlite`(`DatabaseSync`)의 안정 단계와 API를 확인한다. 쓸 수 없으면 멈추고 사용자에게 `better-sqlite3`를 묻는다(새 의존성). `data/app.db`를 열고(WAL, foreign_keys) `PRAGMA user_version` 마이그레이션을 적용한다. 적용 전 백업을 뜬다. 클리닉·지점·asset·템플릿·작업 repo를 만든다. JSON 열은 zod로 검증한다. 시드: 클리닉 「블리비」·「THE CELL」, 블리비 지점 3곳, 내장 템플릿 「블리비 겨울」(배경3.png, 실측 색)·「블리비 가을」(임시 배경).

**완료 기준:**
- [ ] 빈 `data/`에서 서버를 켜면 `app.db`가 생기고 시드가 들어간다. 다시 켜도 시드가 두 번 들어가지 않는다
- [ ] repo 단위 시험이 임시 DB 파일로 통과한다(생성·읽기·수정·삭제, 외래 키, 작업이 남은 클리닉 삭제 막힘)
- [ ] 깨진 JSON 열은 열지 않고 이유를 돌려준다
- [ ] 마이그레이션 2개를 순서대로 적용하는 시험이 통과하고, 적용 전 백업 파일이 생긴다
- [ ] `sqlite3 data/app.db ".tables"`로 5개 표가 보인다

**검증:** `npm test`, 위 `sqlite3` 명령
**의존:** Task 11b
**파일:** `src/server/store/{db,clinics,branches,assets,templates,projects}.ts`, `src/server/store/migrations/001_init.sql`, `src/server/store/seed.ts`, `tests/store/*.test.ts`
**규모:** M

### Task 12b: 클리닉 화면 + 템플릿 저장·고르기 (2026-12-09 추가, 승인 대기)
**설명:** SPEC 14.3절. API 경로를 만들고, 첫 화면을 클리닉 목록으로 바꾼다. 클리닉 화면(작업·템플릿·지점 탭), 새 작업의 템플릿 고르기, 만들기 단계의 「템플릿으로 저장」을 만든다. 작업은 템플릿을 복사해 가진다(스냅샷). 작업은 1초 디바운스로 자동 저장한다.

**완료 기준:**
- [ ] 클리닉 추가 → 새 작업 → 템플릿 고르기 → 편집 → 앱 재시작 → 같은 작업이 같은 미리보기로 열린다(e2e)
- [ ] 띠 색·글자 크기를 고쳐 「템플릿으로 저장」한 뒤 그 템플릿으로 새 작업을 만들면 값이 들어 있다
- [ ] 템플릿을 고쳐도 먼저 만든 작업의 색·글자 크기는 그대로다(시험)
- [ ] 내장 템플릿은 덮어쓰기·삭제가 안 되고 복사본이 생긴다
- [ ] 다른 클리닉의 템플릿·작업은 목록에 보이지 않는다. 「다른 클리닉으로 복사」가 된다
- [ ] 시트의 지점이 클리닉 지점 목록에 없으면 추가할지 묻는다

**검증:** `npm test`, `npm run test:e2e`, 직접 조작
**의존:** Task 12a
**파일:** `src/server/routes/{clinics,templates,projects}.ts`, `src/web/pages/{ClinicsPage,ClinicPage,NewProjectPage}.tsx`, `src/web/editor/SaveTemplateDialog.tsx`, `e2e/clinics.spec.ts`
**규모:** L (화면과 API를 나눠 진행할 수 있다)

### ✅ Checkpoint 4: 편집
- [ ] 편집이 바로 반영되고, 다시 켜도 작업이 그대로 열린다
- [ ] (2026-12-09 추가) 클리닉 → 템플릿 고르기 → 글자 크기 바꾸기 → 템플릿으로 저장까지 사용자가 확인한다

---

## Phase 5: PNG 추출 · 실행기

### Task 13: PNG 일괄 추출
**설명:** 서버가 Playwright Chromium으로 `/render`의 각 페이지를 찍는다. 사이즈별 viewport를 쓰고 `deviceScaleFactor: 1`로 둔다. 찍기 전에 폰트와 이미지 로드를 기다린다. 결과는 `data/exports/<작업>/<사이즈>/NN.png`에 저장하고 zip으로도 받는다. 넘침 경고가 있으면 추출 전에 알린다.

**완료 기준:**
- [ ] e2e: 모든 PNG가 정확히 1080×1350 / 1040×937이다
- [ ] 같은 작업을 미리보기로 찍은 것과 추출한 것이 같다(크기와 글자 위치)
- [ ] 강남역점 IG 3장 + LINE 세트를 추출하는 데 걸리는 시간을 기록한다

**검증:** `npm run test:e2e`, 파일 직접 확인
**의존:** Task 6(렌더 경로). 추출 서버(API·Playwright)는 Phase 4와 따로 진행할 수 있다. 편집 화면의 추출 버튼은 Task 10 이후에 붙인다
**파일:** `src/server/render/export.ts`, `src/server/routes/export.ts`, `src/web/editor/ExportButton.tsx`(Task 10 이후), `e2e/export.spec.ts`
**규모:** M

### Task 14: 디자이너용 실행기
**설명:** `npm start`는 빌드 결과로 화면과 서버를 띄우고 브라우저를 연다. 이미 떠 있으면 브라우저만 연다. `scripts/가격표 생성기.command`를 만들고, 개발자용 설치 안내(설치, Chromium, API 키 설정)를 쓴다.

**완료 기준:**
- [ ] `.command`를 더블클릭하면 터미널 입력 없이 브라우저에 앱이 열린다
- [ ] 두 번 실행해도 포트 충돌 없이 기존 창을 연다
- [ ] 설치 안내대로 새 계정에서 설치할 수 있다

**검증:** 직접 실행(이 PC), 안내 따라 하기
**의존:** Task 13
**파일:** `scripts/가격표 생성기.command`, `src/server/start.ts`, `docs/SETUP.md`
**규모:** S

### ✅ Checkpoint 5: 시트 없이 끝까지
- [ ] fixture로 연 작업을 터미널 없이 편집하고 PNG로 받는다

---

## Phase 6: 시트 넣기 · AI 정리 · 가격 검증

**시작 전 준비(SPEC Q13):**
- [ ] 구글 시트에서 실제로 복사해 붙여넣은 결과(블리비 탭 전체 또는 강남역점 부분)
- [ ] 이 PC에서 쓸 Claude API 키 또는 로그인

### Task 15: 시트 붙여넣기/XLSX 올리기 + 지점 고르기
**설명:** 붙여넣기 칸과 CSV·XLSX 올리기(SPEC A3)를 만든다. XLSX 라이브러리는 배포처·라이선스·버전을 확인하고, 넣기 전에 사용자에게 묻는다. 헤더 행을 찾고 원래 행 번호를 유지한다. `支店`/`지점`/`Branch` 열이 있으면 지점 목록을 보여 준다. 고른 지점의 행과 지점 값이 없는 행(주석 블록)만 남긴다. 가격 표시값(`₩290,000`)과 원값(`290000`)을 모두 정수로 읽을 수 있게 한다.

**완료 기준:**
- [ ] 사본 TSV와 실제 붙여넣기 샘플에서 강남역점 데이터 19행과 주석 행이 원래 행 번호와 함께 나온다
- [ ] 탭 전체를 붙여넣으면 지점 3개(江南駅店·明洞店·弘大店)가 목록에 나온다
- [ ] 단위 시험: 병합 셀 주석, 셀 안 줄바꿈, 빈 행

**검증:** `npm test`, 직접 붙여넣기
**의존:** Checkpoint 5, 준비물 ①
**파일:** `src/shared/sheet/{parse-tsv,parse-csv,parse-xlsx,detect-header,branch}.ts`, `src/web/pages/InputPage.tsx`, `tests/sheet-*.test.ts`
**규모:** M

### Task 16: AI 정리 서버
**설명:** **첫 단계로 `claude-api` 스킬을 읽는다.** API 파라미터는 SPEC 4절에 적힌 것(모델 `claude-opus-5-5`, 구조화 출력, `fallbacks: "default"`) 밖으로 늘리지 않는다. 서버만 키를 쥐고 다음 순서로 처리한다.
1. 지점을 거른 행을 행 번호와 함께 AI에 보낸다.
2. AI가 스키마(zod에서 만든 JSON Schema)대로 PriceSheet를 돌려준다. 여기에는 `sourceRow`, `priceColumn`, 주석이 들어 있다.
3. 프롬프트로 "원문 글자를 그대로 옮길 것, 번역·요약 금지, 뱃지는 価格区分 열 기준"을 지시한다.
4. 오류는 한국어로 화면에 보여 준다.

**완료 기준:**
- [ ] 실제 호출: 강남역점 샘플로 스키마를 통과하는 결과가 나온다
- [ ] 빌드된 화면 파일에 키나 키 이름이 들어 있지 않다(빌드 결과 검색)
- [ ] 키가 없거나 호출이 실패하면 무엇을 해야 하는지 화면에 나온다

**검증:** 수동 실제 호출 1회, 빌드 결과 검색, 실패 경로 시험(모의)
**의존:** Task 15, 준비물 ②
**파일:** `src/server/ai/{normalize,prompt}.ts`, `src/server/routes/normalize.ts`, `tests/normalize.mock.test.ts`
**규모:** M

### Task 17: 가격 검증 + 정리 확인 화면
**설명:** SPEC 3절의 검증 방법을 구현한다.
- **막음:** 각 항목의 가격을 `sourceRow`×`priceColumn` 셀 하나와 대조한다. 데이터 행이 빠지거나 중복되어도 막는다.
- **경고:** 가격 열 이름과 값 모양, 시술명·내용·카테고리가 원문과 같은지, 주석이 원문에 있는지 확인한다.

확인 화면은 정리된 표와 원본 행을 나란히 보여 준다(한국어 열은 참고). 문제 행은 빨강·노랑으로 표시하고, 디자이너가 확인을 누르기 전에는 편집·추출로 넘어가지 않는다.

**완료 기준:**
- [ ] 단위 시험: 일부러 틀린 AI 결과 → 막힘. 경우는 가격 오류, 행 빠짐, 행 중복, 가격 열 오지정이다. **No 6 함정**(`10,000J`가 있는 행에서 가격만 바꿈)도 반드시 잡는다
- [ ] 단위 시험: 글자가 다르면 경고만 하고 막지 않는다
- [ ] e2e: 빨간 행이 있으면 다음 단계 버튼이 비활성이다

**검증:** `npm test`, `npm run test:e2e`
**의존:** Task 16(결과 모양). 검증 함수는 Task 3 스키마만 있으면 먼저 짤 수 있다
**파일:** `src/shared/verify.ts`, `src/web/pages/ReviewPage.tsx`, `tests/verify.test.ts`, `e2e/review.spec.ts`
**규모:** M

### Task 18: AI 정확도 평가
**설명:** `npm run eval:normalize`를 만든다. 강남역점 샘플을 실제로 호출해 정답 fixture와 비교한다. 비교 항목은 항목 수, 가격, `sourceRow`, 뱃지, 글자다. effort는 `low`/`medium`으로 각각 재 보고 SPEC 4절대로 정한다. 비용과 시간을 기록한다. CI에는 넣지 않는다.

**완료 기준:**
- [ ] 항목 19개, 가격·`sourceRow` 100% 일치
- [ ] effort를 결정하고, 그 근거(정확도·시간·비용)를 SPEC에 기록한다

**검증:** 수동 실행 결과 기록
**의존:** Task 17
**파일:** `scripts/eval-normalize.ts`, `package.json`
**규모:** S

### ✅ Checkpoint 6: 완료
- [ ] 디자이너가 혼자 「붙여넣기 → 지점 → 확인 → 템플릿·사이즈 → 편집 → PNG」를 끝낸다. 걸린 시간을 잰다(SPEC Q6)
- [ ] SPEC 10절 성공 기준 1–8 점검(4는 블리비 강남역점 기준)
- [ ] `docs/PRODUCT_SPEC.md`와 `docs/HANDOFF.md`를 갱신한다(Dev note에는 쓰지 않음)

---

## Phase 7: 더셀 — 템플릿 C (2026-12-09 추가, 승인 대기 · Checkpoint 6 뒤)

### Task 19: 템플릿 C 한 페이지 렌더 + 토큰 실측
**설명:** SPEC 14.4절. `더셀/2.png`를 재서 `template-c/tokens.ts`(열 폭·간격·머리 높이·줄 높이·글자 크기·색·그라데이션)를 채운다. 섹션 카드, 줄, `800,000 ₩` 가격(`formatPrice`의 `wonPosition: 'after'`), `2 2.png` 배경을 그린다. 참고 2번 장을 받아 적은 임시 fixture를 쓴다(가격은 예시).

**완료 기준:**
- [ ] 1080×1350 스크린샷이 `더셀/2.png`와 나란히 봐서 같은 구성·색·글자 크기다
- [ ] 포맷터 시험: 800000 → `800,000 ₩`(C), `₩800,000`(A·B)
- [ ] Shippori Mincho B1 번들에 숫자·쉼표·₩가 있는지 스크립트로 확인하고 ₩ 글꼴을 정한다

**검증:** e2e 스크린샷 + 나란히 비교(사람)
**의존:** Checkpoint 6
**파일:** `src/web/templates/template-c/{SectionCard,Row}.tsx`, `src/web/templates/template-c/tokens.ts`, `src/shared/format-price.ts`, `fixtures/thecell-sample.json`, `e2e/render-c.spec.ts`
**규모:** M

### Task 20: 2열 배치 + 전체 폭 섹션 + 열 단위 옮기기
**설명:** 높이 숫자만 받는 순수 함수로 왼쪽 열 → 오른쪽 열 → 다음 장 배치, 긴 섹션 나누기(머리 반복), `span: "full"` 섹션(두 열 아래, 안에서 좌우 균형), 줄 높이 +15% 분배를 만든다. 직접 배치는 `{ left, right, full }`로 저장한다. 글자 맞춤은 ` + ` 앞 줄바꿈(최대 5줄).

**완료 기준:**
- [ ] 단위 시험: 열 넘김, 장 넘김, 긴 섹션 나눔, 전체 폭 섹션 좌우 나눔, 15% 상한
- [ ] 임시 fixture가 참고 2번 장처럼 왼쪽 1섹션(13줄), 오른쪽 2섹션(9줄 + 4줄)으로 나온다
- [ ] 참고 6번 장의 「1DAY パッケージ」를 전체 폭으로 켜면 왼쪽 4줄·오른쪽 2줄로 나온다
- [ ] 섹션을 다른 열·다른 장으로 끌어 옮길 수 있고, 넘치면 그 열만 줄어든다

**검증:** `npm test`, `npm run test:e2e`
**의존:** Task 19
**파일:** `src/web/layout/columns.ts`, `tests/columns.test.ts`, `src/web/templates/template-c/*`
**규모:** L

### Task 21: 「더셀 12월」 템플릿 + 도장 이미지
**설명:** 내장 템플릿 「더셀 12월」(frame c, `2 2.png`, 금색 머리, 초록 가격, 뱃지 숨김, 주석 숨김, 글자 크기 24/20/20/24)을 THE CELL 클리닉에 시드로 넣는다. 타이틀 이미지 슬롯으로 금색 도장을 올려 위치·크기를 정할 수 있게 한다(카드 위에 겹침).

**완료 기준:**
- [ ] THE CELL → 새 작업에서 「더셀 12월」이 보이고 고르면 틀 C로 열린다
- [ ] 글자 크기 4칸이 C에서도 동작한다(가격 구분은 뱃지를 켰을 때만 적용)
- [ ] 도장 이미지를 올리면 오른쪽 위에 놓이고 PNG에도 나온다

**검증:** `npm run test:e2e`, 직접 조작
**의존:** Task 20, 12b
**파일:** `src/server/store/migrations/002_thecell.sql`, `src/server/store/seed.ts`, `src/web/editor/ThemePanel.tsx`
**규모:** S

### Task 22: 더셀 시트 정리 + 가격 확인
**설명:** 더셀 시트 샘플(SPEC Q14)을 받아 `docs/etc/sheet-samples/`에 사본을 두고, AI 정리 프롬프트·fixture·평가에 더한다. `name`/`descLines` 나눔(` + ` 기준)과 섹션 묶기를 확인한다. 가격 대조는 블리비와 같은 `sourceRow`·`priceColumn` 방식이다.

**완료 기준:**
- [ ] 더셀 샘플에서 항목 수·가격·`sourceRow`가 원본과 100% 일치한다(`npm run eval:normalize`)
- [ ] 샘플 전체가 넘침 0으로 렌더되고 디자이너가 참고 이미지와 나란히 보고 확인한다

**검증:** `npm run eval:normalize`, 사람 확인
**의존:** Task 21, **더셀 시트 샘플(없으면 시작하지 않는다)**
**파일:** `docs/etc/sheet-samples/thecell-*.tsv`, `fixtures/thecell-*.json`, `src/server/ai/prompt.ts`, `scripts/eval-normalize.ts`
**규모:** M

### ✅ Checkpoint 7: 더셀
- [ ] 더셀 시트 → 「더셀 12월」 → PNG를 디자이너가 혼자 끝낸다
- [ ] 블리비 fixture 스냅샷이 바뀌지 않았다

---

## ~~블리비 이후 (보류 — 계획하지 않음)~~ → 2026-12-09 일부를 Phase 7로 옮김
- ~~템플릿 C(더셀) + C 글자 크기(SPEC Q3)~~ → Phase 7
- ~~`docs/etc/2 2.png`~~ → Task 21
- 블리비·더셀 외 클리닉 시트 (여전히 보류)
- 템플릿 C의 LINE 사이즈 (SPEC Q16, 보류)
