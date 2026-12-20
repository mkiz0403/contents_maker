import { execFile } from 'node:child_process';
import { constants, copyFileSync, lstatSync, mkdirSync, unlinkSync } from 'node:fs';
import { join, parse } from 'node:path';
import { promisify } from 'node:util';
import { exportPageName } from '../shared/export-names.ts';
import type { Branch, Cover } from '../shared/types.ts';
import type { ExportFile } from './app.ts';

export async function chooseExportFolder(): Promise<string | null> {
  const script = 'try\nreturn POSIX path of (choose folder with prompt "PNG를 저장할 폴더를 선택하세요")\non error number -128\nreturn ""\nend try';
  const { stdout } = await promisify(execFile)('/usr/bin/osascript', ['-e', 'tell current application to activate', '-e', script]);
  return stdout.replace(/\n$/, '') || null;
}

export function ensureExportDirectory(parent: string, name: string) {
  const dir = join(parent, name);
  try { mkdirSync(dir); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  if (!lstatSync(dir).isDirectory()) throw new Error(`「${name}」을 저장 폴더로 사용할 수 없습니다`);
  return dir;
}

export function saveSelectedFiles(files: ExportFile[], stage: string, folder: string, branch: Branch | null, allSelected: boolean, cover?: Cover) {
  const lineFolder = allSelected && files.some(f => f.size === 'line') ? ensureExportDirectory(folder, 'LINE') : folder;
  const written: string[] = [];
  try {
    return files.map(f => {
      const size = f.size === 'line' ? 'line' : 'ig';
      const target = exportPageName(branch, f.page - Number(!!cover?.[size]));
      const { name, ext } = parse(target);
      for (let n = 1; ; n++) {
        const file = n === 1 ? target : `${name} (${n})${ext}`;
        const path = join(f.size === 'line' ? lineFolder : folder, file);
        try {
          copyFileSync(join(stage, f.file), path, constants.COPYFILE_EXCL);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue;
          throw error;
        }
        written.push(path);
        return { ...f, file, url: '' };
      }
    });
  } catch (error) {
    for (const path of written) unlinkSync(path);
    throw error;
  }
}
