import { defineConfig } from '@playwright/test';

// 시험은 빈 저장 폴더(test-results/e2e-data)로 앱을 새로 켜서 돌린다. 디자이너의 data/는 건드리지 않는다.
// E2E_PROD=1이면 디자이너가 쓰는 방식(빌드한 화면을 로컬 서버 5174 하나로 여는 npm start)으로 시험한다
const prod = !!process.env.E2E_PROD;
const url = prod ? 'http://localhost:5174' : 'http://localhost:5173';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: url, viewport: { width: 1440, height: 900 } },
  webServer: {
    env: { E2E_PNG_FOLDER: 'test-results/e2e-data' },
    command: prod
      ? 'rm -rf test-results/e2e-data && npx vite build && DATA_DIR=test-results/e2e-data node src/server/index.ts --prod'
      : 'rm -rf test-results/e2e-data && DATA_DIR=test-results/e2e-data node scripts/dev.mjs',
    url,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
