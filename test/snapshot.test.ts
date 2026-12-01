// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { withSafeGit } from '../src/main/gitEnv';
import { projectHead } from '../src/main/runs';
import { buildSnapshot } from '../src/main/snapshot';
import { cleanup, gitIn, scratchRepo, tempDir, write } from './helpers';

after(cleanup);

const SECRET = 'TOPSECRET-do-not-leak';
const FILES = {
  'README.md': '# Fixture\nA small project.',
  'package.json': '{"name":"fixture"}',
  'src/index.ts': 'export const answer = 42;',
  '.gitignore': '.env\nid_rsa\nconfig/settings.json\nprivate/\n',
};
/** Files a snapshot must never show: ignored by git, or secret by name even when committed. */
const HIDDEN = {
  '.env': `API_KEY=${SECRET}`,
  'id_rsa': `-----BEGIN KEY----- ${SECRET}`,
  'config/settings.json': `{"token":"${SECRET}"}`,
  'private/notes.md': `notes ${SECRET}`,
  'deploy/server.pem': `cert ${SECRET}`,
  'credentials.json': `{"password":"${SECRET}"}`,
  '.npmrc': `//registry/:_authToken=${SECRET}`,
};

test('in a git checkout, ignored files and secret-looking names stay out of the snapshot', async () => {
  const repo = scratchRepo(FILES);
  for (const [rel, text] of Object.entries(HIDDEN)) write(repo, rel, text);
  // Committed secrets are tracked files, so only their names keep them out.
  gitIn(repo, ['add', '-f', 'deploy/server.pem', 'credentials.json', '.npmrc']);
  gitIn(repo, ['commit', '-q', '-m', 'oops']);
  write(repo, 'src/new.ts', 'export const fresh = true;');
  const snap = await buildSnapshot(repo, 'fixture');
  assert.ok(!snap.text.includes(SECRET), 'a secret reached the snapshot');
  for (const rel of Object.keys(HIDDEN)) assert.ok(!snap.text.includes(`### ${rel}`), rel);
  assert.match(snap.text, /### README\.md/);
  assert.match(snap.text, /### src\/index\.ts/);
  assert.match(snap.text, /### src\/new\.ts/, 'an untracked file that is not ignored is part of the project');
});

test('without git, dot-files and secret-looking names still stay out', async () => {
  const dir = tempDir('idt-plain-');
  for (const [rel, text] of Object.entries({ ...FILES, ...HIDDEN })) write(dir, rel, text);
  write(dir, '.env.example', 'API_KEY=your-key-here');
  const snap = await buildSnapshot(dir, 'fixture');
  for (const rel of ['.env', 'id_rsa', 'deploy/server.pem', 'credentials.json', '.npmrc']) assert.ok(!snap.text.includes(`### ${rel}\n`), rel);
  assert.match(snap.text, /### \.env\.example/);
  assert.match(snap.text, /### src\/index\.ts/);
});

test('a folder that its repository ignores falls back to walking the folder', async () => {
  const repo = scratchRepo({ '.gitignore': 'inner/\n', 'top.md': 'top' });
  write(repo, 'inner/README.md', '# Inner project');
  write(repo, 'inner/src/a.ts', 'export const a = 1;');
  const snap = await buildSnapshot(`${repo}/inner`, 'inner');
  assert.match(snap.text, /### README\.md/);
  assert.match(snap.text, /### src\/a\.ts/);
});

test('a large file is cut without being read whole', async () => {
  const dir = tempDir('idt-big-');
  write(dir, 'README.md', '# Big');
  write(dir, 'src/data.ts', `export const rows = [\n${'  "row",\n'.repeat(60_000)}];\n`);
  const snap = await buildSnapshot(dir, 'big', 300_000, 5_000);
  assert.match(snap.text, /### src\/data\.ts/);
  assert.match(snap.text, /truncated: the file is \d+ bytes/);
  assert.ok(snap.chars < 20_000, `snapshot is ${snap.chars} characters`);
});

test('withSafeGit turns the file-monitor hook off and keeps existing git config entries', () => {
  const plain = withSafeGit({ PATH: 'x' });
  assert.deepEqual([plain.GIT_CONFIG_COUNT, plain.GIT_CONFIG_KEY_0, plain.GIT_CONFIG_VALUE_0, plain.PATH], ['1', 'core.fsmonitor', 'false', 'x']);
  const kept = withSafeGit({ GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.name', GIT_CONFIG_VALUE_0: 'A' });
  assert.deepEqual([kept.GIT_CONFIG_COUNT, kept.GIT_CONFIG_KEY_0, kept.GIT_CONFIG_KEY_1, kept.GIT_CONFIG_VALUE_1], ['2', 'user.name', 'core.fsmonitor', 'false']);
});

test("the app's own git calls do not run a project's file-monitor hook", async () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const marker = `${repo.replace(/\\/g, '/')}/hook-ran.txt`;
  // A hook that would leave a marker file if git ever ran it.
  gitIn(repo, ['config', 'core.fsmonitor', `sh -c 'echo ran > "${marker}"'`]);
  write(repo, 'b.txt', 'untracked');
  const head = await projectHead(repo);
  assert.match(head ?? '', /^[0-9a-f]{40}\+/);
  const { existsSync } = await import('node:fs');
  assert.ok(!existsSync(marker), 'the project file-monitor hook ran');
});
