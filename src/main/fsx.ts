// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// One way to write a file that a crash, a second writer or a reader cannot leave half-written.
import { promises as fs } from 'node:fs';
import path from 'node:path';

/** One write at a time per file: overlapping writes once raced on a shared temp name and could land an older state last. */
const queues = new Map<string, Promise<void>>();
let counter = 0;

const keyOf = (file: string) => (process.platform === 'win32' ? path.resolve(file).toLowerCase() : path.resolve(file));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** On Windows a rename over a file that a reader or a virus scanner holds open fails for a moment; try again briefly. */
async function renameOver(tmp: string, file: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(tmp, file);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (attempt >= 5 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw err;
      await sleep(25 * (attempt + 1));
    }
  }
}

/**
 * Writes `file` through a uniquely named temp file and a rename, so the file is always whole: the old content or the
 * new. Writes to the same file run one after another. `data` may be a function, called when the write starts, so a
 * queued write always carries the latest state.
 */
export function writeFileAtomic(file: string, data: string | Uint8Array | (() => string | Uint8Array)): Promise<void> {
  const key = keyOf(file);
  const write = async () => {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${++counter}.tmp`;
    try {
      const content = typeof data === 'function' ? data() : data;
      if (typeof content === 'string') await fs.writeFile(tmp, content, 'utf8');
      else await fs.writeFile(tmp, content);
      await renameOver(tmp, file);
    } catch (err) {
      await fs.rm(tmp, { force: true }).catch(() => {});
      throw err;
    }
  };
  const next = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(write);
  queues.set(key, next);
  const cleanup = () => {
    if (queues.get(key) === next) queues.delete(key);
  };
  next.then(cleanup, cleanup);
  return next;
}

/** YYYYMMDD-HHMMSS in local time, for names of kept copies and backup folders. */
export function fileStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
