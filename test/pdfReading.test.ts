// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
// The light read of PDFs (documents.ts) and the limits a person can set (limits.ts).
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { cachedNotes, notesKey, pageRanges, saveNotes, textChunks } from '../src/main/documents';
import { normalizeLimits, withLimits } from '../src/main/limits';
import type { StepConfig } from '../src/main/prompts';

const page = (n: number) => `Rule ${n}: a page with enough words on it to count as text.`;

test('pages are grouped into reading sessions by size and count; pages without text are listed apart', () => {
  const pages = [page(1), '', '   7  ', page(4), page(5), page(6)];
  const { chunks, empty } = textChunks(pages, 10_000, 2);
  assert.deepEqual(empty, [2, 3]);
  assert.deepEqual(chunks.map((c) => [c.from, c.to, c.pages]), [[1, 4, 2], [5, 6, 2]]);
  assert.match(chunks[0].text, /#### Page 1\n\nRule 1/);
  assert.match(chunks[0].text, /#### Page 4\n\nRule 4/);
  assert.ok(!chunks[0].text.includes('Page 2'));
  // A session is also closed by size, and one page too long for any session is cut rather than dropped.
  const long = textChunks([page(1), 'x'.repeat(500), page(3)], 300, 40);
  assert.equal(long.chunks.length, 3);
  assert.match(long.chunks[1].text, /was cut/);
});

test('page numbers read as ranges', () => {
  assert.equal(pageRanges([1, 2, 3, 7, 9, 10]), '1-3, 7, 9-10');
  assert.equal(pageRanges([]), '');
});

test('notes are kept by what was read, how and by which model: the same key never pays twice', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'idea-notes-'));
  try {
    const key = notesKey({ mode: 'text', model: 'claude-haiku-5-5', effort: 'low', content: 'the pages' });
    assert.equal(await cachedNotes(dir, key), null);
    await saveNotes(dir, key, '#### Page 1\n\nnotes');
    assert.equal(await cachedNotes(dir, key), '#### Page 1\n\nnotes');
    assert.notEqual(notesKey({ mode: 'images', model: 'claude-haiku-5-5', effort: 'low', content: 'the pages' }), key);
    assert.notEqual(notesKey({ mode: 'text', model: 'claude-opus-5-5', effort: 'low', content: 'the pages' }), key);
    assert.notEqual(notesKey({ mode: 'text', model: 'claude-haiku-5-5', effort: 'low', content: 'other pages' }), key);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('limits keep only usable values, and replace the prompt file\'s where set', () => {
  assert.deepEqual(
    normalizeLimits({ budget: { read: 0.333, explore: -1, nope: 3 }, timeout: { judge: 900, expand: 'x' }, pdfMaxPages: 5, pdfParallel: 4 }),
    { budget: { read: 0.33 }, timeout: { judge: 900 }, pdfParallel: 4 },
  );
  assert.deepEqual(normalizeLimits('garbage'), {});
  const step = { id: 'explore', budgetUsd: 1.5, timeoutSec: 600 } as StepConfig;
  assert.deepEqual(withLimits(step, 'read', { budget: { read: 0.4 } }), { ...step, budgetUsd: 0.4 });
  assert.equal(withLimits(step, 'explore', { budget: { read: 0.4 } }).budgetUsd, 1.5);
  assert.equal(withLimits(step, undefined, { budget: { read: 0.4 } }), step);
});
