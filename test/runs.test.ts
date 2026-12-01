// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import { changedSince, findPriorWinners, findReusableBrief, loadRun, projectHead, projectReading, sameProjectPath, smallChange, writeDocuments, projectDocumentsDir, folderName } from '../src/main/runs';
import type { ProjectInfo, RunRecord } from '../src/main/types';
import { cleanup, commit, runRecord, saveRecord, scratchRepo, tempDir, write } from './helpers';

after(cleanup);

/** A brief explore wrote for one seed, as it did before 2026-11-11: reused only for that seed, in the same state. */
const BRIEF = '## Kind\nSoftware\n\n## Identity\nA thing.\n\n## Vocabulary\n- run: one pass\n\n## Relevant to the seed\nNothing yet.';
/** A reading of the whole project, as explore writes it since: reused for any seed, and across a few changed files. */
const READING = '## Kind\nSoftware\n\n## Identity\nA thing.\n\n## Vocabulary\n- run: one pass';
const IDEA = 'make it better';

function projectOf(dir: string): ProjectInfo {
  return { path: dir, name: 'scratch', kind: 'local', source: dir };
}
/** A saved run of the standard seed on `project`; ids sort by `n`, so a higher `n` is the newer run. */
function save(runsDir: string, project: ProjectInfo, n: number, over: Partial<RunRecord>): RunRecord {
  const run = runRecord({ id: `2026010109000${n}-test`, createdAt: new Date().toISOString(), idea: IDEA, project, brief: BRIEF, ...over });
  saveRecord(runsDir, run);
  return run;
}

test('the fingerprint is the commit when nothing is uncommitted, and changes with uncommitted work', async () => {
  const repo = scratchRepo({ 'src/a.ts': 'a' });
  const clean = await projectHead(repo);
  assert.match(clean ?? '', /^[0-9a-f]{40}$/);
  write(repo, 'src/new.ts', 'new');
  const dirty = await projectHead(repo);
  assert.match(dirty ?? '', /^[0-9a-f]{40}\+[0-9a-f]{16}$/);
  assert.ok(dirty?.startsWith(`${clean}+`));
});

test('the documents go to their own folder, never into the project, and the same run keeps the same folder', async () => {
  const repo = scratchRepo({ 'src/a.ts': 'a' });
  const project = projectOf(repo);
  const runsDir = tempDir('idt-runs-');
  const root = tempDir('idt-docs-');
  const head = await projectHead(repo);
  const run = save(runsDir, project, 1, { projectHead: head, design: '# A: design?\n\ntext', handoff: 'do it', chosenId: '' });
  const dir = await writeDocuments(root, run, '# Cards');
  assert.ok(dir.startsWith(root), dir);
  // The title's colon and question mark are not allowed in a Windows folder name.
  assert.match(path.basename(dir), /^\d{4}-\d{2}-\d{2} A design$/);
  for (const f of ['Design.md', 'Brief.md', 'Cards.md', 'Coding prompt.md']) assert.ok(existsSync(path.join(dir, f)), f);
  // Nothing was written into the project, so its fingerprint and the reuse of its reading are untouched.
  assert.equal(await projectHead(repo), head);
  assert.ok(!existsSync(path.join(repo, 'docs')));
  assert.equal((await findReusableBrief(runsDir, project, IDEA, undefined, head))?.id, run.id);
  // Written again from the same run, it lands in the same folder; another kind of handoff replaces the old file.
  run.documentsDir = dir;
  run.handoffKind = 'play';
  assert.equal(await writeDocuments(root, run), dir);
  assert.ok(existsSync(path.join(dir, 'Playtest packet.md')) && !existsSync(path.join(dir, 'Coding prompt.md')));
  assert.ok(!existsSync(path.join(dir, 'Cards.md')), 'nothing given for the cards, so no stale file');
});

test('two projects of the same name get two documents folders', async () => {
  const root = tempDir('idt-docs-');
  const a = { path: tempDir('idt-a-'), name: 'Game' };
  const b = { path: tempDir('idt-b-'), name: 'Game' };
  assert.equal(await projectDocumentsDir(root, a, false), null);
  const da = await projectDocumentsDir(root, a, true);
  const db = await projectDocumentsDir(root, b, true);
  assert.equal(path.basename(da!), 'Game');
  assert.equal(path.basename(db!), 'Game (2)');
  assert.equal(await projectDocumentsDir(root, b, false), db);
  assert.equal(folderName('CON'), 'Idea');
  assert.equal(folderName('  a/b: c.  '), 'a b c');
});

test('the docs/ideas exclusion holds for a project that is a subfolder of its repository, in any case', async () => {
  const repo = scratchRepo({ 'game/rules.md': 'rules', 'other/x.md': 'x' });
  const sub = path.join(repo, 'game');
  const clean = await projectHead(sub);
  write(sub, 'docs/ideas/2026-01-01-x.design.md', 'design');
  write(sub, 'Docs/Ideas/2026-01-01-y.design.md', 'design');
  assert.equal(await projectHead(sub), clean);
  // Work elsewhere in the repository is not this project's uncommitted work.
  write(repo, 'other/new.md', 'new');
  assert.equal(await projectHead(sub), clean);
  write(sub, 'rules-draft.md', 'draft');
  assert.notEqual(await projectHead(sub), clean);
});

test('a project path in another case or with a trailing slash is the same project', async () => {
  assert.ok(sameProjectPath('/tmp/a/b', '/tmp/a/b/'));
  assert.ok(!sameProjectPath('/tmp/a/b', '/tmp/a/c'));
  if (process.platform !== 'win32') return;
  assert.ok(sameProjectPath('C:\\Games\\Foo', 'c:\\games\\foo\\'));
  const repo = scratchRepo({ 'a.txt': 'a' });
  const runsDir = tempDir('idt-runs-');
  const head = await projectHead(repo);
  const run = save(runsDir, projectOf(repo), 1, {
    projectHead: head,
    verdict: { winners: [{ id: 'c1', title: 'An idea', surface: 's', mechanism: 'm', leans_on: [], delight_moment: 'd', why_it_fits: 'w', risk: 'r', scores: {}, verdict: 'v', must_get_right: 'g' }], rejected: [] },
  });
  const typed = projectOf(repo.toUpperCase());
  assert.equal((await findReusableBrief(runsDir, typed, IDEA, undefined, head))?.id, run.id);
  assert.equal((await findPriorWinners(runsDir, typed, IDEA, undefined)).length, 1);
});

test('a reused brief is skipped unless the person corrected it, and the correction wins over its source', async () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const project = projectOf(repo);
  const runsDir = tempDir('idt-runs-');
  const head = await projectHead(repo);
  const first = save(runsDir, project, 1, { projectHead: head });
  save(runsDir, project, 2, { projectHead: head, briefFrom: first.id });
  assert.equal((await findReusableBrief(runsDir, project, IDEA, undefined, head))?.id, first.id);
  const corrected = save(runsDir, project, 3, { projectHead: head, briefFrom: first.id, briefEdited: true, brief: `${BRIEF}\n\n## Notes from the author\nIt is for children.` });
  assert.equal((await findReusableBrief(runsDir, project, IDEA, undefined, head))?.id, corrected.id);
});

test('Explore again sticks: a newer exploration wins over an older corrected brief', async () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const project = projectOf(repo);
  const runsDir = tempDir('idt-runs-');
  const head = await projectHead(repo);
  const first = save(runsDir, project, 1, { projectHead: head });
  save(runsDir, project, 2, { projectHead: head, briefFrom: first.id, briefEdited: true });
  const again = save(runsDir, project, 3, { projectHead: head, brief: `${BRIEF}\n- brief: what explore writes` });
  assert.equal((await findReusableBrief(runsDir, project, IDEA, undefined, head))?.id, again.id);
});

test('a brief is not reused for another seed, another note, another state of the project or an old format', async () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const project = projectOf(repo);
  const runsDir = tempDir('idt-runs-');
  const head = await projectHead(repo);
  save(runsDir, project, 1, { projectHead: head });
  assert.equal(await findReusableBrief(runsDir, project, 'another seed', undefined, head), null);
  assert.equal(await findReusableBrief(runsDir, project, IDEA, 'a note', head), null);
  assert.ok(await findReusableBrief(runsDir, project, `  ${IDEA.toUpperCase()}  `, undefined, head), 'case and spacing of the seed do not matter');
  commit(repo, 'more', { 'b.txt': 'b' });
  assert.equal(await findReusableBrief(runsDir, project, IDEA, undefined, await projectHead(repo)), null);
  const other = tempDir('idt-runs-');
  save(other, project, 1, { projectHead: head, brief: '## Kind\nSoftware\n\n## Identity\nNo vocabulary section.' });
  assert.equal(await findReusableBrief(other, project, IDEA, undefined, head), null);
});

test('a reading of the whole project is reused for any seed, but not with another note', async () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const project = projectOf(repo);
  const runsDir = tempDir('idt-runs-');
  const head = await projectHead(repo);
  const read = save(runsDir, project, 1, { projectHead: head, brief: READING });
  assert.equal((await findReusableBrief(runsDir, project, 'another seed', undefined, head))?.id, read.id);
  assert.equal((await findReusableBrief(runsDir, project, null, undefined, head))?.id, read.id);
  assert.equal(await findReusableBrief(runsDir, project, 'another seed', 'a note', head), null);
  // A brief written for one seed is not a reading of the whole project.
  const other = tempDir('idt-runs-');
  save(other, project, 1, { projectHead: head });
  assert.equal(await findReusableBrief(other, project, null, undefined, head), null);
});

test('a reading survives a few changed files, counted from the reading, and not a lot of them', async () => {
  const files = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`src/f${i}.ts`, `${i}`]));
  const repo = scratchRepo(files);
  const project = projectOf(repo);
  const runsDir = tempDir('idt-runs-');
  const readAt = await projectHead(repo);
  const read = save(runsDir, project, 1, { projectHead: readAt, brief: READING });
  commit(repo, 'small', { 'src/f1.ts': 'changed', 'src/new.ts': 'new' });
  write(repo, 'notes.md', 'uncommitted');
  write(repo, 'docs/ideas/2026-01-01-x.design.md', 'saved by the app');
  const now = await projectHead(repo);
  assert.equal((await findReusableBrief(runsDir, project, 'any seed', undefined, now))?.id, read.id);
  const changed = await changedSince(repo, readAt!);
  assert.deepEqual(changed?.files.sort(), ['notes.md', 'src/f1.ts', 'src/new.ts']);
  // A run that reused it and was checked carries the reading's own state, so changes keep counting from the reading.
  const checked = save(runsDir, project, 2, { projectHead: now, briefHead: readAt, briefFrom: read.id, briefChecked: true, brief: READING });
  assert.equal((await findReusableBrief(runsDir, project, 'any seed', undefined, now))?.id, checked.id);
  commit(repo, 'big', Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`src/f${i + 10}.ts`, 'rewritten'])));
  assert.equal(await findReusableBrief(runsDir, project, 'any seed', undefined, await projectHead(repo)), null);
  assert.ok(smallChange(3, 40) && !smallChange(13, 400) && smallChange(3, 5) && !smallChange(4, 10));
});

test('the project card says whether the next idea starts from the reading, and why not', async () => {
  const repo = scratchRepo({ 'a.txt': 'a' });
  const project = projectOf(repo);
  const head = await projectHead(repo);
  assert.equal(await projectReading(tempDir('idt-runs-'), project, '', head), null);

  const runsDir = tempDir('idt-runs-');
  const waiting = save(runsDir, project, 1, { projectHead: head, brief: READING, status: 'awaiting_brief' });
  let r = await projectReading(runsDir, project, '', head);
  assert.equal(r?.runId, waiting.id);
  assert.ok(r?.waiting && r.reused && !r.checked);
  assert.deepEqual(r?.changes?.files, []);

  const checked = save(runsDir, project, 2, { projectHead: head, brief: READING, briefFrom: waiting.id, briefChecked: true, status: 'done' });
  r = await projectReading(runsDir, project, '', head);
  assert.equal(r?.runId, checked.id);
  assert.ok(r?.checked && r.reused && !r.waiting);
  assert.equal(r?.readAt, waiting.createdAt, 'a reused reading was made when its source was');

  r = await projectReading(runsDir, project, 'a new note', head);
  assert.equal(r?.why, 'note');
  assert.ok(!r?.reused);

  const old = tempDir('idt-runs-');
  save(old, project, 1, { projectHead: head });
  r = await projectReading(old, project, '', head);
  assert.equal(r?.why, 'seed');
  assert.equal(r?.seed, IDEA);
});

test('a JSON file that is not a run record is ignored', async () => {
  const dir = tempDir();
  write(dir, 'package.json', '{"name":"not-a-run","version":"1.0.0"}');
  write(dir, 'broken.json', '{"id": "x", "idea": ');
  write(dir, 'list.json', '[1,2,3]');
  assert.equal(await loadRun(dir, 'package'), null);
  assert.equal(await loadRun(dir, 'broken'), null);
  assert.equal(await loadRun(dir, 'list'), null);
  assert.equal(await findReusableBrief(dir, projectOf(dir), IDEA, undefined, undefined), null);
});
