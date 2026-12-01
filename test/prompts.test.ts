// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { dirPrompts, loadStep, parseFrontmatter, parseStarters, PROMPT_FILES, render } from '../src/main/prompts';
import { cleanup, tempDir, write } from './helpers';

after(cleanup);

test('parseFrontmatter splits the header from the body', () => {
  const { meta, body, found } = parseFrontmatter('---\ntitle: Explore\ntools: read-only\nmaxTurns: 80\n---\nBody line\n');
  assert.deepEqual(meta, { title: 'Explore', tools: 'read-only', maxTurns: '80' });
  assert.equal(body, 'Body line\n');
  assert.equal(found, true);
});

test('parseFrontmatter accepts CRLF and leaves a file without a header alone', () => {
  assert.equal(parseFrontmatter('---\r\ntools: none\r\n---\r\nBody').meta.tools, 'none');
  const plain = parseFrontmatter('Just a body');
  assert.deepEqual([plain.meta, plain.body, plain.found], [{}, 'Just a body', false]);
});

test('parseFrontmatter forgives a byte-order mark, quotes and a trailing note', () => {
  const { meta, body, found } = parseFrontmatter('﻿---\ntitle: "Explore the project"\ntools: \'read-only\'\nmaxTurns: 60 # more than before\neffort: medium\n---\nBody');
  assert.equal(found, true);
  assert.deepEqual(meta, { title: 'Explore the project', tools: 'read-only', maxTurns: '60', effort: 'medium' });
  assert.equal(body, 'Body');
  // A # inside a value, with no space before it, is part of the value.
  assert.equal(parseFrontmatter('---\ntitle: Issue#12 notes\n---\nB').meta.title, 'Issue#12 notes');
});

const HEADER = '---\ntitle: Explore\ntools: read-only\nmaxTurns: 80\neffort: medium\nbudgetUsd: 6\ntimeoutSec: 1200\n---\n';

async function stepOf(text: string) {
  const dir = tempDir();
  write(dir, 'explore.md', text);
  return loadStep(dirPrompts(dir), 'explore');
}

test('loadStep reads a well-formed file without warnings', async () => {
  const step = await stepOf(`${HEADER}Do the thing.`);
  assert.deepEqual([step.tools, step.maxTurns, step.effort, step.budgetUsd, step.timeoutSec, step.body], ['read-only', 80, 'medium', 6, 1200, 'Do the thing.']);
  assert.deepEqual(step.warnings, []);
});

test('loadStep reads a file saved with a byte-order mark as it was meant', async () => {
  const step = await stepOf(`﻿${HEADER}Do the thing.`);
  assert.deepEqual([step.tools, step.maxTurns, step.body], ['read-only', 80, 'Do the thing.']);
  assert.deepEqual(step.warnings, []);
});

test('loadStep says what is wrong with a setting and which value it uses instead', async () => {
  const step = await stepOf('---\ntools: readonly\nmaxTurns: lots\neffort: extreme\nbudgetUsd: -2\n---\nDo the thing.');
  assert.deepEqual([step.tools, step.maxTurns, step.effort, step.budgetUsd], ['none', 10, 'high', 3]);
  assert.equal(step.warnings.length, 4);
  assert.match(step.warnings.join('\n'), /tools is "readonly"/);
  assert.match(step.warnings.join('\n'), /maxTurns is "lots".*Using 10/);
  assert.match(step.warnings.join('\n'), /effort is "extreme"/);
  assert.match(step.warnings.join('\n'), /budgetUsd is "-2"/);
});

test('loadStep warns when the settings block is gone, and stays quiet about settings that are simply absent', async () => {
  const none = await stepOf('Do the thing.');
  assert.equal(none.warnings.length, 1);
  assert.match(none.warnings[0], /has no settings block/);
  const sparse = await stepOf('---\ntools: none\n---\nDo the thing.');
  assert.deepEqual(sparse.warnings, []);
});

test('every bundled prompt loads without a warning', async () => {
  const bundled = path.resolve('prompts');
  const steps = PROMPT_FILES.filter((f) => !['rubric.md', 'starters.md', 'hold.md'].includes(f)).map((f) => f.replace(/\.md$/, ''));
  assert.ok(readdirSync(bundled).length >= PROMPT_FILES.length);
  for (const file of steps) {
    const step = await loadStep(dirPrompts(bundled), 'explore', file);
    assert.deepEqual(step.warnings, [], file);
  }
});

test('render replaces known placeholders once and leaves the rest', () => {
  const out = render('{{idea}} / {{ brief }} / {{unknown}}', { idea: 'seed {{brief}}', brief: 'B $& {{idea}}' });
  assert.equal(out, 'seed {{brief}} / B $& {{idea}} / {{unknown}}');
});

test('parseStarters reads groups, hints and seeds', () => {
  const src = ['A note for editors.', '# Group one', '## First', '> A hint', '', 'Seed one,', 'second line.', '## Second', 'Seed two.', '# Group two', '## Third', 'Seed three.', '## Empty'].join('\n');
  assert.deepEqual(parseStarters(src), [
    { label: 'First', text: 'Seed one,\nsecond line.', group: 'Group one', hint: 'A hint' },
    { label: 'Second', text: 'Seed two.', group: 'Group one', hint: undefined },
    { label: 'Third', text: 'Seed three.', group: 'Group two', hint: undefined },
  ]);
});
