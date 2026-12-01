// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { preparePdfs } from '../src/main/documents';
import { cleanup, tempDir } from './helpers';

after(cleanup);

async function pdfBytes(pages: number, protect = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]).drawText(`Page ${i + 1}`, { x: 20, y: 100, size: 12 });
  // pdf-lib cannot encrypt; an /Encrypt entry in the trailer is what marks a protected file, and what it checks for.
  if (protect) doc.context.trailerInfo.Encrypt = doc.context.register(doc.context.obj({ Filter: 'Standard', V: 1, R: 2 }));
  return doc.save({ useObjectStreams: false });
}

const entries = (cache: string) => (existsSync(cache) ? readdirSync(cache).sort() : []);
const DAY = 24 * 60 * 60 * 1000;

test('a long PDF is split into parts of at most ten pages, outside the project', async () => {
  const root = tempDir('idt-pdf-');
  const cache = tempDir('idt-cache-');
  writeFileSync(path.join(root, 'rules.pdf'), await pdfBytes(23));
  const [doc] = await preparePdfs(root, cache);
  assert.equal(doc.pages, 23);
  assert.deepEqual(doc.parts.map((p) => [p.from, p.to]), [[1, 10], [11, 20], [21, 23]]);
  assert.ok(doc.parts.every((p) => p.file.startsWith(cache) && existsSync(p.file)));
  assert.deepEqual(readdirSync(root), ['rules.pdf']);
  const manifest = JSON.parse(readFileSync(path.join(cache, entries(cache)[0], 'manifest.json'), 'utf8'));
  assert.equal(manifest.source, path.resolve(root, 'rules.pdf'));
});

test('a short PDF is used as it is and takes no cache entry', async () => {
  const root = tempDir('idt-pdf-');
  const cache = tempDir('idt-cache-');
  writeFileSync(path.join(root, 'sheet.pdf'), await pdfBytes(3));
  const [doc] = await preparePdfs(root, cache);
  assert.deepEqual(doc.parts, [{ file: path.join(root, 'sheet.pdf'), from: 1, to: 3 }]);
  assert.deepEqual(entries(cache), []);
});

test('a protected PDF is reported and not split', async () => {
  const root = tempDir('idt-pdf-');
  const cache = tempDir('idt-cache-');
  writeFileSync(path.join(root, 'locked.pdf'), await pdfBytes(23, true));
  const [doc] = await preparePdfs(root, cache);
  assert.deepEqual(doc.parts, []);
  assert.match(doc.note ?? '', /password-protected/);
  assert.deepEqual(entries(cache), []);
});

test('when a PDF changes, the split of its earlier version is deleted', async () => {
  const root = tempDir('idt-pdf-');
  const cache = tempDir('idt-cache-');
  const file = path.join(root, 'rules.pdf');
  writeFileSync(file, await pdfBytes(12));
  await preparePdfs(root, cache);
  const before = entries(cache);
  assert.equal(before.length, 1);
  writeFileSync(file, await pdfBytes(14));
  const [doc] = await preparePdfs(root, cache);
  const afterEdit = entries(cache);
  assert.equal(afterEdit.length, 1);
  assert.notEqual(afterEdit[0], before[0]);
  assert.equal(doc.pages, 14);
  // A second look at the same file is a hit on the same entry.
  await preparePdfs(root, cache);
  assert.deepEqual(entries(cache), afterEdit);
});

test('entries of other documents are kept while they are in use, and deleted once stale', async () => {
  const root = tempDir('idt-pdf-');
  const other = tempDir('idt-pdf-');
  const cache = tempDir('idt-cache-');
  writeFileSync(path.join(root, 'rules.pdf'), await pdfBytes(12));
  writeFileSync(path.join(other, 'manual.pdf'), await pdfBytes(12));
  await preparePdfs(other, cache);
  const [otherEntry] = entries(cache);
  await preparePdfs(root, cache);
  assert.equal(entries(cache).length, 2, 'another project used recently keeps its entry');
  const old = new Date(Date.now() - 40 * DAY);
  utimesSync(path.join(cache, otherEntry, 'manifest.json'), old, old);
  await preparePdfs(root, cache);
  assert.ok(!entries(cache).includes(otherEntry), 'an entry not used for 40 days is gone');
  assert.equal(entries(cache).length, 1);
});

test('entries from before sources were recorded, and litter, are cleared; anything else in the folder is left alone', async () => {
  const root = tempDir('idt-pdf-');
  const cache = tempDir('idt-cache-');
  writeFileSync(path.join(root, 'rules.pdf'), await pdfBytes(12));
  const legacy = path.join(cache, '0123456789abcdef');
  mkdirSync(legacy);
  writeFileSync(path.join(legacy, 'manifest.json'), JSON.stringify({ rel: 'old.pdf', pages: 30, parts: [] }));
  writeFileSync(path.join(legacy, 'old.p001-010.pdf'), 'x');
  const unfinished = path.join(cache, 'fedcba9876543210');
  mkdirSync(unfinished);
  const notOurs = path.join(cache, 'keep-me');
  mkdirSync(notOurs);
  writeFileSync(path.join(notOurs, 'note.txt'), 'x');
  await preparePdfs(root, cache);
  assert.ok(!existsSync(legacy), 'an entry without a source is from an older split version');
  assert.ok(existsSync(unfinished), 'a fresh folder without a manifest may be a split in progress');
  assert.ok(existsSync(path.join(notOurs, 'note.txt')));
  const old = new Date(Date.now() - 40 * DAY);
  utimesSync(unfinished, old, old);
  await preparePdfs(root, cache);
  assert.ok(!existsSync(unfinished), 'an old folder without a manifest is litter');
});
