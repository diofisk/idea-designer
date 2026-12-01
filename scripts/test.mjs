// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// `npm test`: bundles test/*.test.ts with esbuild into a temp folder (never dist/, which the build wipes and the
// installer packages) and runs them with Node's own test runner. Tests may only import modules that are free of
// Electron and of the Agent SDK.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const testDir = join(root, 'test');
const only = process.argv.slice(2);
const files = readdirSync(testDir)
  .filter((n) => n.endsWith('.test.ts'))
  .filter((n) => !only.length || only.some((o) => n.includes(o)));
if (!files.length) {
  console.error('no test files matched');
  process.exit(1);
}

const out = mkdtempSync(join(os.tmpdir(), 'idea-designer-tests-'));
let code = 1;
try {
  await build({
    entryPoints: files.map((f) => join(testDir, f)),
    outdir: out,
    outExtension: { '.js': '.mjs' },
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: ['es2022'],
    sourcemap: 'inline',
    logLevel: 'warning',
    banner: { js: "import { createRequire as __idCreateRequire } from 'node:module'; const require = __idCreateRequire(import.meta.url);" },
  });
  const built = files.map((f) => join(out, f.replace(/\.ts$/, '.mjs')));
  const r = spawnSync(process.execPath, ['--enable-source-maps', '--test', ...built], { stdio: 'inherit', cwd: root });
  code = r.status ?? 1;
} finally {
  rmSync(out, { recursive: true, force: true });
}
process.exit(code);
