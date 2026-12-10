# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 이 프로덕트

일본어 가격표 이미지 생성기(`price-card-generator`). 디자이너 한 명이 자기 Mac에서만 쓰는 로컬 웹앱이다. 구글 시트의 일본어 가격표를 붙여넣으면 정리하고, 가격을 원본 셀과 대조한 뒤 틀·사이즈(IG 1080×1350, LINE 1040×937)에 맞게 페이지를 자동으로 나눠 PNG로 뽑는다. 디자이너는 코드를 다루지 않으므로 모든 일이 화면 안에서 끝나야 한다. 실행은 `scripts/가격표 생성기.command`(= `npm start`)로 한다.

- 화면 문구와 코드 주석은 한국어로 쓴다. 가격표 출력 글자는 시트 데이터 그대로(일본어) 둔다.
- **먼저 `docs/HANDOFF.md`의 「한눈에 요약」을 읽는다.** 진행 중인 기획(사용자 승인 대기 포함)이 거기 적혀 있다.
- 문서 관계: `docs/intent/` 의도 → `SPEC.md` 기술 스펙 → `tasks/plan.md`·`tasks/todo.md` 구현 계획 → `docs/PRODUCT_SPEC.md` 비개발자용 기획서. UI 디자인 규칙은 `DESIGN.md`에 있다. `tasks/todo.md` 맨 위 「구현 상태」 표는 2026-12-09 기준이라 일부 낡았다(예: 둘러보기는 그 뒤에 옮겼다).
- **문서와 코드가 다르면 코드가 기준이다.** SPEC 5–7절의 명령·폴더 구조(`server-dist/`, `src/web/templates/`, `fixtures/` 등)와 14.5절 일부(라우팅, 배치 키)는 실제 코드와 다르다.

## 명령

Node 24가 필요하다(`.nvmrc`, `engines`). 이 PC에서는 `nvm use`로 맞춘다.

```bash
npm run dev          # 화면 Vite 5173 + API 서버 5174 (scripts/dev.mjs, 서버는 node --watch)
npm start            # vite build → 서버 하나(5174)가 dist/까지 열고 브라우저를 연다 (디자이너용)
npm run build        # 화면만 빌드 → dist/ (서버는 빌드하지 않는다)
npm run server       # API 서버만 (5174, --watch 없음)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint . --max-warnings 0
npm test             # vitest run (tests/*.test.ts)
npm run test:e2e     # playwright, 개발 모드
E2E_PROD=1 npm run test:e2e   # 빌드본(npm start와 같은 방식)으로 e2e

npx vitest run tests/sheet.test.ts         # 단위 시험 파일 하나
npx vitest run -t '시험 이름 일부'           # 이름으로 하나
npx playwright test -g '정답 나눔'           # e2e 하나 (시험 이름은 한국어)
```

- 환경 변수: `DATA_DIR`(저장 폴더, 기본 `data/`), `PORT`(서버 포트, 기본 5174).
- 서버는 켤 때마다 `DATA_DIR`의 DB에 남은 마이그레이션과 `seed()`를 적용한다. 실험할 때는 `DATA_DIR=<스크래치 폴더>`로 따로 켠다.
- 디자이너의 개발 서버가 켜져 있으면, `src/web/`을 고친 내용은 Vite가 디자이너의 화면에 바로 반영한다. 서버가 `npm run dev`(`node --watch`)로 켜져 있으면 서버·`src/shared/` 파일을 고칠 때마다 서버가 다시 켜진다. 이때 실제 `data/app.db`에 마이그레이션이 적용된다.
- 완료 기준은 `typecheck`·`lint`·`test` 통과이고, 화면을 바꿨으면 e2e도 통과해야 한다.

### e2e 포트 충돌

`playwright.config.ts`는 5173·5174를 고정으로 쓰고 `reuseExistingServer: false`다. 디자이너의 개발 서버가 그 포트에서 켜져 있으면 e2e가 뜨지 않는다. **그 서버를 끄지 말고**, 저장소 루트에 임시 `playwright.alt.config.ts`를 만들어 빌드본을 다른 포트에서 돌린 뒤 지운다.

- `testDir: 'e2e'`, `use.baseURL: 'http://localhost:5274'`
- `webServer.command`: `rm -rf <스크래치>/e2e-run/data <스크래치>/e2e-run/dist && npx vite build --outDir <스크래치>/e2e-run/dist --emptyOutDir && cd <스크래치>/e2e-run && DATA_DIR=<스크래치>/e2e-run/data PORT=5274 node <저장소>/src/server/index.ts --prod`
- 실행은 `npx playwright test -c playwright.alt.config.ts`다.
- `rm -rf`에는 반드시 절대 경로를 쓴다. 저장소의 `data/`는 디자이너의 실제 작업물이다.

## 구조

### 서버는 빌드 없이 돈다

`node src/server/index.ts`는 Node 24의 타입 스트리핑으로 직접 실행된다. 그래서 다음을 지킨다.

- import에 `.ts` 확장자를 붙인다.
- `erasableSyntaxOnly`가 켜져 있으므로 enum, namespace, 생성자 매개변수 속성을 쓰지 않는다.
- `verbatimModuleSyntax`가 켜져 있으므로 타입만 가져올 때는 `import type`을 쓴다.
- `src/shared/`는 서버도 런타임에 불러온다. DOM·React·Vite 전용 import를 넣지 않는다.

### 세 덩어리

- **`src/shared/`** 화면과 서버가 함께 쓰는 순수 코드다.
  - `sheet.ts`: 시트 읽기, `normalizeByColumns`, 가격 대조 `verify`, `parsePrice`
  - `paginate.ts`: 높이 숫자만 받는 순수 함수다. 페이지 나눔·세로 분배·틀 C 2열 배치를 하고, 단위 시험은 여기에 붙인다
  - `tokens.ts`: 틀별 렌더 수치와 글자 크기 기본값·범위. 렌더 수치는 여기에만 둔다
  - `schema.ts`: zod 스키마. 스키마 변경은 여기 한 곳에서 한다
- **`src/server/`**
  - `app.ts`의 `createApp(store, dataDir, exporter)`: Hono API. 저장소와 PNG 추출기를 주입받는다. `tests/api.test.ts`는 임시 폴더 DB와 가짜 exporter로 `app.request()`를 부른다.
  - `store/`: Node 내장 `node:sqlite`(`DatabaseSync`)를 쓴다. 설치할 것이 없다. `migrations/NNN_*.sql`은 `PRAGMA user_version`보다 큰 번호만 차례로 적용하고, 적용 전에 `data/backup/`에 사본을 남긴다. 저장 형식을 바꾸려면 새 번호의 마이그레이션 파일을 더한다.
  - `export.ts`: PNG를 만든다(아래 「렌더 경로」).
- **`src/web/`**
  - `engine/render.ts`: `pageHtml`. 가격표 한 장을 HTML 문자열로 그린다.
  - `engine/layout.ts`: `layoutSheet`. 숨긴 DOM에서 높이를 재고 글자를 맞춘 뒤(`fitItem`) `paginate.ts`로 나눈다.
  - `engine/pc.css`: 가격표 출력 스타일이다.
  - `proto/`: 앱 화면 전체(작업 목록 `Home.tsx`, 3단계 편집, 대화상자).
  - `pages/RenderPage.tsx`: PNG 저장 전용 화면이다.
  - `App.tsx`: `#/render/<id>`이면 RenderPage를, 아니면 `ProtoApp`을 연다. 라우터 의존성은 없다.

### 렌더 경로는 하나다

미리보기, 작업 카드 미리보기, PNG가 모두 같은 `layoutSheet` + `pageHtml`을 쓴다. PNG는 다음 순서로 만든다.

1. 서버의 Playwright Chromium이 `/#/render/<작업 id>`를 연다.
2. `window.__renderReady`를 기다린다(글꼴·배경 이미지를 받은 뒤 켜진다).
3. `[data-export="ig:1"]` 요소를 하나씩 스크린샷한다.

**잴 때의 마크업·class와 그릴 때의 마크업이 같아야 한다.** 높이 `_h`는 측정에서 오고, 글자 맞춤 결과(`Fit`)는 `itemInner`가 같은 class로 다시 그린다. 그래서 `render.ts`·`layout.ts`·`pc.css` 중 하나를 바꾸면 나머지 둘도 확인한다. 글꼴은 `@fontsource/*` 로컬 번들만 쓴다. 측정·추출 전에 `ensureFonts`와 `document.fonts.ready`를 기다린다.

### 화면 상태

- `src/web/proto/`는 동작 프로토타입 `docs/prototype/index.html`을 같은 DOM·class·id로 옮긴 것이다.
- 상태는 `store.ts`의 변경 가능한 싱글톤 `S` 하나다. 동작 함수가 `S`를 바꾸고 `emit()`을 부르면, 컴포넌트가 `useSyncExternalStore(subscribe, getVersion)`로 다시 그린다. 그리고 난 뒤의 DOM 작업은 `after()`에 넣는다.
- 자동 저장은 1초 디바운스이고, 요청은 한 번에 하나씩 순서대로 보낸다. `flush()`는 모두 저장됐는지를 돌려준다. 거짓이면 PNG 저장·템플릿 저장·화면 이동을 하지 않는다.
- **e2e는 id와 `data-*`로 요소를 찾는다**(`#works`, `#newDlg`, `#strip`, `.app[data-ready]`, `.app[data-save]` 등). 많은 이름이 프로토타입에서 왔다. 이 이름들을 바꾸지 않는다.
- 이미 사용자가 본 화면이 기준이다. 리팩터링이나 기술 전환에서 화면을 새로 설계하지 않는다.

### 데이터 모델

- 클리닉 → 지점, 템플릿, 작업(`projects`)으로 이어진다.
- **템플릿 = 이름 · 설명 한 줄 + 틀(a/b/c) + 테마 + 글자 크기 + 종류(`kind`).** 틀과 종류의 목록은 코드가 정한다(`kinds.ts`, `tokens.ts`). 사용자는 템플릿만 늘린다. 빈 설명은 틀의 기본 문장(`FRAME_INFO.desc`)으로 보인다.
- **작업은 만들 때 템플릿을 복사해 가진다(스냅샷).** 나중에 템플릿을 고쳐도 기존 작업은 바뀌지 않는다. 템플릿 이름·설명은 복사하지 않고 `template_id`로 읽는다.
- **작업의 틀은 템플릿이 정하고 바꾸지 않는다(2026-12-10).** 편집 화면에는 틀 버튼 대신 「선택한 템플릿」 칸이 있고, 서버는 다른 `frame` PATCH를 409로 거절한다. 칸의 저장 창(`save-as-template`)으로 새로 저장하거나 이 작업의 템플릿에 덮어쓰면 작업의 `template_id`가 그 템플릿으로 바뀐다.
- 기본 템플릿 3개(「블리비 겨울」 a, 「블리비 가을」 b, 「더셀 12월」 c)는 `clinic_id IS NULL`, `builtin = 1`인 공용 템플릿이다.
  - 서버를 켤 때마다 `seed()`가 코드의 기본값으로 덮어쓴다.
  - API는 이 템플릿을 고치기·지우기·덮어쓰기 하려 하면 409를 준다.
- 작업의 `layout`(직접 배치 `place`, 꽉 채우기 `fill`, 당기기 `pulls`, 페이지별 주석 `notes`)은 `'a:ig'`처럼 `틀:크기` 키마다 따로 둔다. 예전 크기만 쓴 키(`'ig'`)는 읽을 때만 받는다(`layoutReadSchema`).
- 꽉 채우기는 페이지 번호가 아니라 **그 장 맨 위 항목 id**로 기억한다. 배치가 바뀌어도 같은 카드를 따라가게 하려는 것이다.

### 가격 대조 (제품의 핵심 규칙)

- 항목마다 `sourceRow`(시트 행), 시트마다 `priceColumn`이 있다. 가격은 **그 셀 하나**와만 비교한다. 행 안의 아무 숫자와 비교하지 않는다.
- 빠짐·중복·가격 불일치·읽지 못한 가격 칸(숫자가 섞인 경우)은 막는다. 글자가 다르면 경고만 한다.
- 서버도 다시 확인한다. 원본 시트나 머리글을 확인하지 못하면 PNG 저장을 409로 막는다. 만드는 동안 내용이 바뀌면 만든 PNG를 지우고 409를 준다.
- AI 정리는 아직 없다. 지금은 열 이름으로 정리하는 `normalizeByColumns`가 그 자리를 대신한다. AI 정리(SPEC 4절의 `@anthropic-ai/sdk`)를 만들 때는 먼저 `claude-api` 스킬을 읽는다. AI 결과도 반드시 같은 가격 대조를 거친 뒤에만 렌더한다.

## 지켜야 할 것

- **먼저 묻는다(SPEC 9절):**
  - 새 의존성 추가
  - `tokens.ts` 기본값 변경(출력 디자인이 바뀐다)
  - 저장 형식 변경
  - AI 모델·effort 변경
  - 컨텍스트 50프로 이상 될 경우 새로운 세션에서 작업 이어서 진행
- **하지 않는다:**
  - API 키를 화면 코드나 저장소에 넣기
  - `data/`(디자이너 작업물)를 손으로 고치거나 지우기
  - 실패하는 시험 지우기
- **git 저장소다(2026-12-10부터).** 원격은 GitHub `mkiz0403/contents_maker`이고 **공개 저장소**다. 커밋·push는 사용자가 요청할 때만 한다.
  - 이 저장소만 개인 계정을 쓴다. 작성자 이메일은 로컬 설정 `mkiz0403@gmail.com`이고, push는 SSH 별칭 `github-mkiz0403`(`~/.ssh/config`)으로 한다. 전역 git 설정은 회사 계정이므로 바꾸지 않는다.
  - `data/`, `node_modules/`, `dist/`, `test-results/`는 `.gitignore`로 뺀다. `data/`를 강제로 추가하지 않는다.
  - 공개 저장소이므로 비밀 키·내부 링크·개인 정보를 커밋하기 전에 확인한다.
- **Dev note에 쓰지 않는다.** 이 프로덕트에서는 전역 devnote 규칙을 적용하지 않는다(사용자 결정).
- 기능을 더하거나 바꾸거나 없애면 로컬 문서를 갱신한다.
  - `docs/PRODUCT_SPEC.md`: 날짜를 적고, 없앤 것은 취소선으로 남긴다.
  - `docs/HANDOFF.md`: 최신 내용을 위에 쓴다.
  - SPEC 14.5절: 구현이 스펙과 달라졌으면 적는다.
  - `tasks/todo.md`: 「구현 상태」 표를 고친다.
- UI는 `DESIGN.md`의 규칙을 따른다. 출력 카드의 글꼴·색(LINE Seed JP, Montserrat, Shippori Mincho B1, 카드 색)은 UI 규칙 대상이 아니다. impeccable 디자인 검사 예외는 `.impeccable/config.json`에 값별로 적는다.
- 시험 기대값: 블리비 강남역점 견본(`public/sample/velyb.tsv`)의 IG 나눔은 시트 2–6 / 7–13 / 14–20행이고, 주석은 첫 장에만 들어간다. 이것은 참고 이미지 `docs/etc/강남역점` 02–04와 같은 나눔이다. 렌더·나눔을 바꾼 뒤에는 이 결과가 그대로인지 확인한다.