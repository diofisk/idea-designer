// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { forgetProject, listProjects, rememberProject, setProjectNote } from '../src/main/projects';
import type { ProjectInfo, RunSummary } from '../src/main/types';
import { cleanup, tempDir } from './helpers';

const info = (p: string, name = path.basename(p)): ProjectInfo => ({ path: p, name, kind: 'local', source: p });
const run = (id: string, p: string, createdAt: string, status: RunSummary['status'] = 'done', title?: string): RunSummary => ({
  id,
  createdAt,
  idea: `seed of ${id}`,
  status,
  project: info(p),
  backend: 'claude',
  model: 'm',
  title,
});

test('projects come from the runs, one per folder, last touched first', async () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'projects.json');
    const a = path.join(dir, 'alpha');
    const b = path.join(dir, 'beta');
    const runs = [run('1', a, '2026-11-01T10:00:00.000Z'), run('2', b, '2026-11-05T10:00:00.000Z', 'cancelled'), run('3', a, '2026-11-03T10:00:00.000Z', 'awaiting_choice', 'A title')];
    const list = await listProjects(file, runs);
    assert.deepEqual(list.map((p) => p.name), ['beta', 'alpha']);
    const alpha = list[1];
    assert.equal(alpha.ideas, 2);
    assert.equal(alpha.designed, 1);
    assert.equal(alpha.touchedAt, '2026-11-03T10:00:00.000Z');
    assert.deepEqual(alpha.last, { title: 'A title', status: 'awaiting_choice', at: '2026-11-03T10:00:00.000Z' });
    assert.equal(list[0].last?.title, 'seed of 2');
  } finally {
    cleanup();
  }
});

test('the same folder is the same project, whatever the case of its path on Windows', { skip: process.platform !== 'win32' }, async () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'projects.json');
    const a = path.join(dir, 'Alpha');
    const list = await listProjects(file, [run('1', a, '2026-11-01T10:00:00.000Z'), run('2', a.toUpperCase(), '2026-11-02T10:00:00.000Z')]);
    assert.equal(list.length, 1);
    assert.equal(list[0].ideas, 2);
  } finally {
    cleanup();
  }
});

test('opening a folder makes a project before its first idea, and says when it was there already', async () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'projects.json');
    const a = path.join(dir, 'alpha');
    const b = path.join(dir, 'beta');
    assert.deepEqual(await rememberProject(file, info(a), [], '2026-11-10T10:00:00.000Z'), { existed: false });
    let list = await listProjects(file, []);
    assert.equal(list.length, 1);
    assert.equal(list[0].ideas, 0);
    assert.equal(list[0].last, undefined);
    // Opened again: the same project, and opening is touching.
    assert.deepEqual(await rememberProject(file, info(a), [], '2026-11-11T10:00:00.000Z'), { existed: true });
    list = await listProjects(file, []);
    assert.equal(list.length, 1);
    assert.equal(list[0].touchedAt, '2026-11-11T10:00:00.000Z');
    // Never opened here, but an earlier run was made on it: it existed.
    assert.deepEqual(await rememberProject(file, info(b), [run('9', b, '2026-11-02T10:00:00.000Z')]), { existed: true });
    // Two folders with one name are two projects.
    const twin = path.join(dir, 'elsewhere', 'alpha');
    assert.deepEqual(await rememberProject(file, info(twin), []), { existed: false });
    assert.equal((await listProjects(file, [])).filter((p) => p.name === 'alpha').length, 2);
  } finally {
    cleanup();
  }
});

test('the note stays with the project, and forgetting a project drops it', async () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'projects.json');
    const a = path.join(dir, 'alpha');
    // A note on a project known only from its runs.
    await setProjectNote(file, info(a), 'It is for coaches.');
    const runs = [run('1', a, '2026-11-01T10:00:00.000Z')];
    let list = await listProjects(file, runs);
    assert.equal(list.length, 1);
    assert.equal(list[0].note, 'It is for coaches.');
    assert.equal(list[0].ideas, 1);
    await rememberProject(file, info(a), runs);
    assert.equal((await listProjects(file, runs))[0].note, 'It is for coaches.');
    await forgetProject(file, a);
    list = await listProjects(file, runs);
    assert.equal(list[0].note, '');
    assert.deepEqual(await listProjects(file, []), []);
  } finally {
    cleanup();
  }
});

test('a damaged list is an empty one, not a crash', async () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'projects.json');
    await fs.writeFile(file, '{"not": "a list"');
    assert.deepEqual(await listProjects(file, []), []);
    await fs.writeFile(file, JSON.stringify([null, 3, { path: 5 }, { path: path.join(dir, 'ok'), name: 'ok', source: 'x', kind: 'local', addedAt: '2026-11-01T00:00:00.000Z' }]));
    assert.deepEqual((await listProjects(file, [])).map((p) => p.name), ['ok']);
  } finally {
    cleanup();
  }
});
