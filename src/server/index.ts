// 로컬 서버 시작점. 개발: 5174(화면은 Vite 5173). --prod: 빌드한 화면(dist)도 함께 5174에서 연다.
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { exec } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createApp } from './app.ts';
import { closeBrowser, exportPngs } from './export.ts';
import { openDb } from './store/db.ts';
import { createStore } from './store/repo.ts';

const args = process.argv.slice(2);
const prod = args.includes('--prod');
const port = Number(process.env.PORT || 5174);
const dataDir = resolve(process.env.DATA_DIR || 'data');

const db = openDb(join(dataDir, 'app.db'));
const store = createStore(db);
store.seed();
const app = createApp(store, dataDir, exportPngs);

if (prod) {
  if (!existsSync('dist/index.html')) { console.error('dist/가 없습니다. 먼저 npm run build를 실행하세요.'); process.exit(1); }
  app.use('/*', serveStatic({ root: './dist' }));
  app.get('*', (c) => c.html(readFileSync('dist/index.html', 'utf8')));
}

const server = serve({ fetch: app.fetch, port, hostname: '127.0.0.1' }, () => {
  const url = `http://localhost:${port}`;
  console.log(prod ? `가격표 생성기: ${url}` : `로컬 서버(API): ${url}`);
  console.log(`저장 위치: ${join(dataDir, 'app.db')}`);
  if (args.includes('--open')) exec(`open ${url}`);
});
const stop = () => { void closeBrowser(); db.close(); server.close(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
