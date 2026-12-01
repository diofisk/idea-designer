// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { writeFileAtomic } from '../src/main/fsx';
import { loadRun, saveRun } from '../src/main/runs';
import { cleanup, runRecord, tempDir } from './helpers';

after(cleanup);

test('overlapping writes to one file all succeed and the last one wins', async () => {
  const dir = tempDir();
  const file = path.join(dir, 'nested', 'state.json');
  await Promise.all(Array.from({ length: 25 }, (_, i) => writeFileAtomic(file, JSON.stringify({ n: i, pad: 'x'.repeat(i * 500) }))));
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).n, 24);
  assert.deepEqual(readdirSync(path.dirname(file)), ['state.json']);
});

test('a function is called when its write starts, so a queued write carries the latest state', async () => {
  const dir = tempDir();
  const file = path.join(dir, 'state.txt');
  let value = 'first';
  const a = writeFileAtomic(file, () => value);
  const b = writeFileAtomic(file, () => value);
  value = 'latest';
  await Promise.all([a, b]);
  assert.equal(readFileSync(file, 'utf8'), 'latest');
});

test('a failed write does not block the next one', async () => {
  const dir = tempDir();
  const file = path.join(dir, 'state.txt');
  await assert.rejects(
    writeFileAtomic(file, () => {
      throw new Error('cannot serialise');
    }),
  );
  await writeFileAtomic(file, 'ok');
  assert.equal(readFileSync(file, 'utf8'), 'ok');
  assert.deepEqual(readdirSync(dir), ['state.txt']);
});

test('saveRun under a burst of saves leaves one whole record', async () => {
  const dir = tempDir();
  const run = runRecord({ id: 'burst' });
  const saves: Promise<void>[] = [];
  for (let i = 0; i < 20; i++) {
    run.brief = `brief ${i} ${'y'.repeat(i * 300)}`;
    saves.push(saveRun(dir, run));
  }
  await Promise.all(saves);
  assert.match((await loadRun(dir, 'burst'))?.brief ?? '', /^brief 19 /);
  assert.deepEqual(readdirSync(dir), ['burst.json']);
});
