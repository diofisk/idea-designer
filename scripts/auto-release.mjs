// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// Claude Code Stop hook (.claude/settings.json): when Claude finishes a reply, rebuild the release if anything that goes
// into the app changed since the last build. `npm run dist` then `postdist` copies the portable exe to the project root,
// which is the copy the author launches. Silent when nothing changed.
//
// It never starts a second build, and never builds while Idea Designer is open (a running copy locks the exe and the
// build hangs on the portable target); it tells the person instead, and the next reply tries again.
//
// `node scripts/auto-release.mjs --dry-run` prints what it would do and builds nothing.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// package-lock.json: an `npm update` inside the version ranges brings a new SDK (and its bundled claude.exe) without
// touching package.json. tsconfig.json is not read by the build (esbuild bundles), but it is cheap to be safe.
const SOURCES = ['src', 'prompts', 'scripts/build.mjs', 'scripts/copy-portable.mjs', 'package.json', 'package-lock.json', 'tsconfig.json', 'build'];
// The installer's name carries the version. Hardcoded, the first version bump left the old installer as the oldest
// output for good: every reply rebuilt, and no build ever counted as fresh.
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const OUTPUTS = ['release/Idea Designer.exe', `release/Idea Designer Setup ${version}.exe`, 'Idea Designer.exe'];
const DRY = process.argv.includes('--dry-run');
const LOG = join(os.tmpdir(), 'idea-designer-dist.log');

let input = {};
try {
  // A dry run is started by hand, with a terminal on stdin: reading it would wait for typing.
  if (!DRY) input = JSON.parse(readFileSync(0, 'utf8') || '{}');
} catch {
  // no or bad stdin: treat as a first stop
}

const say = (obj) => {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
};

/** The newest file under `p`: its time and its path. */
function newest(p) {
  if (!existsSync(p)) return { time: 0, file: p };
  const st = statSync(p);
  if (!st.isDirectory()) return { time: st.mtimeMs, file: p };
  let best = { time: 0, file: p };
  for (const name of readdirSync(p)) {
    const n = newest(join(p, name));
    if (n.time > best.time) best = n;
  }
  return best;
}

const source = SOURCES.map((s) => newest(join(root, s))).reduce((a, b) => (b.time > a.time ? b : a));
const outputs = OUTPUTS.map((o) => ({ file: o, time: existsSync(join(root, o)) ? statSync(join(root, o)).mtimeMs : 0 }));
const oldest = outputs.reduce((a, b) => (b.time < a.time ? b : a));
const sourceTime = source.time;
const outputTime = oldest.time;
if (DRY) {
  const at = (t) => (t ? new Date(t).toLocaleString() : 'missing');
  console.log(`version ${version}`);
  for (const o of outputs) console.log(`output  ${o.file}: ${at(o.time)}`);
  console.log(`newest source: ${source.file.slice(root.length + 1)} (${at(source.time)})`);
  console.log(sourceTime <= outputTime ? 'up to date: nothing would be built' : `would rebuild: the newest source is newer than ${oldest.file}`);
  process.exit(0);
}
if (sourceTime <= outputTime) process.exit(0);

function ps(command) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { encoding: 'utf8', windowsHide: true });
  return (r.stdout ?? '').trim();
}

const builders = ps("@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'electron-builder' }).Count");
if (Number(builders) > 0) {
  say({ systemMessage: 'Release not rebuilt: another build is already running. The next reply will check again.' });
}
const open = ps("@(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -like 'Idea Designer*' }).Count");
if (Number(open) > 0) {
  say({ systemMessage: 'Release not rebuilt: Idea Designer is open, and a running copy blocks the build. Close it; the next reply rebuilds automatically.' });
}

const started = Date.now();
const r = spawnSync('npm run dist', { cwd: root, shell: true, encoding: 'utf8', windowsHide: true, timeout: 14 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
const output = `${r.stdout ?? ''}${r.stderr ?? ''}`;
writeFileSync(LOG, output);
const secs = Math.round((Date.now() - started) / 1000);
const fresh = OUTPUTS.every((o) => existsSync(join(root, o)) && statSync(join(root, o)).mtimeMs >= started);

if (r.status === 0 && fresh) {
  const at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  say({ systemMessage: `Release rebuilt automatically in ${secs}s (${at}): release/ and the root Idea Designer.exe are up to date.` });
}

const tail = output.trim().split(/\r?\n/).slice(-15).join('\n');
const why = r.error?.message ?? (r.status === 0 ? 'the build finished but not every exe got a new timestamp' : `exit code ${r.status}`);
if (!input.stop_hook_active) {
  say({ decision: 'block', reason: `The automatic release build failed (${why}). Full log: ${LOG}. Last lines:\n${tail}\nFix the cause, then finish again so the hook rebuilds.` });
}
say({ systemMessage: `Release build failed again (${why}). Log: ${LOG}` });
