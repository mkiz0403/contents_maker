// SQLite 저장소 (SPEC 14.1절). Node 내장 node:sqlite를 쓴다 — 설치할 것이 없다.
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

export type Db = DatabaseSync;

export function openDb(file: string, migrationsDir: string = MIGRATIONS): Db {
  const memory = file === ':memory:';
  if (!memory) mkdirSync(dirname(file), { recursive: true });
  const existed = !memory && existsSync(file);
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  if (!memory) db.exec('PRAGMA journal_mode = WAL');
  migrate(db, existed ? file : null, migrationsDir);
  return db;
}

function migrate(db: Db, backupFrom: string | null, dir0: string): void {
  const current = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  const files = readdirSync(dir0).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  const pending = files.filter((f) => Number(f.split('_')[0]) > current);
  if (!pending.length) return;
  if (backupFrom && current > 0) {
    // 적용 전에 백업한다. WAL 내용을 본 파일에 합친 뒤 복사한다.
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    const dir = join(dirname(backupFrom), 'backup');
    mkdirSync(dir, { recursive: true });
    copyFileSync(backupFrom, join(dir, `app-v${current}-${Date.now()}.db`));
  }
  for (const f of pending) {
    const v = Number(f.split('_')[0]);
    db.exec('BEGIN');
    try {
      db.exec(readFileSync(join(dir0, f), 'utf8'));
      db.exec(`PRAGMA user_version = ${v}`);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}

export function tx<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export const now = () => new Date().toISOString();
