// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { designFiles, designSlug, designTokens, findDesignOutcomes, namesDesign, outcomesBlock } from '../src/main/outcomes';
import type { ProjectInfo, RunRecord } from '../src/main/types';
import { cleanup, commit, gitClock, gitIn, head, runRecord, saveRecord, scratchRepo, tempDir, write } from './helpers';

after(cleanup);

/** A design that names `existing` files in its mechanism and `planned` new files in Phase 1 of its build plan. */
function designDoc(title: string, existing: string[], planned: string[] = []): string {
  return [
    `# ${title}`,
    '',
    '## The pitch',
    'Something good.',
    '',
    '## Hidden mechanism',
    ...existing.map((f) => `It reuses \`${f}\`.`),
    '',
    '## Build plan',
    'Phase 1',
    ...planned.map((f, i) => `${i + 1}. Create \`${f}\`.`),
    'Phase 2',
    '1. Polish `src/never.ts`.',
    '',
    '## What stays the same',
    'Everything else.',
  ].join('\n');
}

const BASE_FILES = { 'src/a.ts': 'a', 'src/b.ts': 'b', 'src/c.ts': 'c', 'src/d.ts': 'd', 'README.md': 'readme' };
const THREE = ['src/a.ts', 'src/b.ts', 'src/c.ts'];
const TITLE = 'Rivals remember your last move';

/** A runs folder holding `run`, and a check that returns the outcomes for the run's project. */
function saved(repo: string, over: Partial<RunRecord>) {
  const runsDir = tempDir('idt-runs-');
  const project: ProjectInfo = { path: repo, name: 'scratch', kind: 'local', source: repo };
  saveRecord(runsDir, runRecord({ project, chosenId: '', ...over }));
  const all = async () => (await findDesignOutcomes(runsDir, project)).outcomes;
  return { all, check: async () => (await all())[0] };
}

/** A repo and one saved run whose design was written against the repo's first commit, at that moment. */
function setup(title: string, existing: string[], planned: string[] = []) {
  const repo = scratchRepo(BASE_FILES);
  return { repo, ...saved(repo, { designedHead: head(repo), designedAt: gitClock(), design: designDoc(title, existing, planned) }) };
}

test('designTokens takes backticked paths from the mechanism and Phase 1 only', () => {
  const { fromDesign } = designTokens(designDoc('T', ['src/a.ts', 'src/b.ts:12'], ['src/new/x.ts']));
  assert.deepEqual(fromDesign, ['src/a.ts', 'src/b.ts', 'src/new/x.ts']);
});

test('designFiles sorts tokens into present, created and missing', () => {
  const named = designFiles(designDoc('T', ['src/a.ts', 'b.ts'], ['src/new/x.ts', 'src/new/y.ts']), undefined, {
    baseFiles: ['src/a.ts', 'src/b.ts'],
    nowFiles: ['src/a.ts', 'src/b.ts', 'src/new/x.ts'],
    prefix: '',
  });
  assert.deepEqual(named, { atBase: ['src/a.ts', 'src/b.ts'], created: ['src/new/x.ts'], missing: ['src/new/y.ts'] });
});

test('designSlug is the slug of the design title', () => {
  assert.equal(designSlug('# Rivals remember your last move\n\ntext', 'fallback'), 'rivals-remember-your-last-move');
  assert.equal(designSlug('no title', 'The fallback'), 'the-fallback');
});

test('namesDesign wants the slug whole, and honours Design: at any length', () => {
  assert.ok(namesDesign('Add dark mode\n\nDesign: dark-mode', 'dark-mode'));
  assert.ok(namesDesign('design:dark-mode.', 'dark-mode'));
  assert.ok(!namesDesign('Tweak dark-mode colours', 'dark-mode'), 'a short slug alone is too easy to hit by accident');
  assert.ok(namesDesign('Build rivals-remember-your-last-move', 'rivals-remember-your-last-move'));
  assert.ok(!namesDesign('Design: resume-a-stopped-run-from-the-brief', 'resume-a-stopped-run'));
  assert.ok(!namesDesign('pre-resume-a-stopped-run', 'resume-a-stopped-run'));
  assert.ok(!namesDesign('Redesign: dark-mode', 'dark-mode'));
  assert.ok(!namesDesign('anything', ''));
});

// ---- the states

test('nothing changed since the design: Not touched', async () => {
  const { check } = setup(TITLE, THREE);
  const o = await check();
  assert.equal(o.state, 'untouched');
  assert.match(o.evidence, /0 of 3 files changed/);
});

test('one of three files changed: Started', async () => {
  const { repo, check } = setup(TITLE, THREE);
  commit(repo, 'tweak a', { 'src/a.ts': 'a2' });
  assert.equal((await check()).state, 'started');
});

test('the planned file exists and the other files changed: Probably built', async () => {
  const { repo, check } = setup(TITLE, ['src/a.ts', 'src/b.ts'], ['src/rivals/memory.ts']);
  commit(repo, 'rival memory', { 'src/rivals/memory.ts': 'new', 'src/a.ts': 'a2', 'src/b.ts': 'b2' });
  assert.equal((await check()).state, 'likely');
});

test('a commit that names the design: Built', async () => {
  const { repo, check } = setup(TITLE, THREE);
  const sha = commit(repo, 'Rival memory\n\nDesign: rivals-remember-your-last-move', { 'src/a.ts': 'a2' });
  const o = await check();
  assert.equal(o.state, 'built');
  assert.match(o.evidence, new RegExp(`Commit ${sha.slice(0, 7)}`));
});

test('a design that names no file of the project: Cannot tell', async () => {
  const { check } = setup(TITLE, []);
  assert.equal((await check()).state, 'unknown');
});

test('a project without git goes only as far as Started', async () => {
  const dir = tempDir('idt-plain-');
  write(dir, 'src/a.ts', 'a');
  const { check } = saved(dir, { createdAt: '2020-01-01T00:00:00.000Z', design: designDoc(TITLE, ['src/a.ts']) });
  assert.equal((await check()).state, 'started');
});

// ---- what used to go wrong

test('a short slug named with Design: reads Built, and a long commit body is not read as files', async () => {
  const { repo, check } = setup('Dark mode', THREE);
  commit(repo, 'Add a dark theme\n\nA longer body\nwith several lines\nthat are not files.\n\nDesign: dark-mode', { 'src/a.ts': 'a2' });
  const o = await check();
  assert.equal(o.state, 'built');
  assert.match(o.evidence, /1 of 3 files changed/);
});

test('a commit that names a longer design does not mark a shorter one Built', async () => {
  const { repo, check } = setup('Resume a stopped run', THREE);
  commit(repo, 'Resume from the brief\n\nDesign: resume-a-stopped-run-from-the-brief', { 'src/d.ts': 'd2' });
  assert.equal((await check()).state, 'untouched');
});

test('a commit that names the design but touches another part of the repository still counts', async () => {
  const { repo, check } = setup(TITLE, THREE);
  commit(repo, 'notes\n\nDesign: rivals-remember-your-last-move', { 'notes/log.md': 'done' });
  assert.equal((await check()).state, 'built');
});

test('a design built in four focused commits reads Probably built, not hidden by its own work', async () => {
  const { repo, check } = setup(TITLE, THREE, ['src/rivals/memory.ts']);
  for (let i = 1; i <= 4; i++) commit(repo, `step ${i}`, { 'src/a.ts': `a${i}`, 'src/b.ts': `b${i}`, 'src/c.ts': `c${i}`, 'src/rivals/memory.ts': `m${i}` });
  const o = await check();
  assert.equal(o.state, 'likely', o.evidence);
});

test('a file that changed in most commits before the design does not decide its state', async () => {
  const repo = scratchRepo(BASE_FILES);
  // Five ordinary commits before the design, every one touching a.ts: it is busy. b.ts and c.ts are not.
  for (let i = 1; i <= 5; i++) commit(repo, `work ${i}`, { 'src/a.ts': `a${i}`, ...(i === 1 ? { 'src/b.ts': 'b1' } : {}) });
  const { check } = saved(repo, { designedHead: head(repo), designedAt: gitClock(), design: designDoc(TITLE, THREE) });
  commit(repo, 'more work', { 'src/a.ts': 'a-again' });
  const o = await check();
  assert.equal(o.state, 'unknown', o.evidence);
  assert.match(o.evidence, /1 of them change in most commits/);
});

test('other work on the same files is not Probably built while the planned file is missing', async () => {
  const { repo, check } = setup(TITLE, THREE, ['src/rivals/memory.ts']);
  commit(repo, 'an unrelated feature', { 'src/a.ts': 'a2', 'src/b.ts': 'b2', 'src/c.ts': 'c2' });
  const o = await check();
  assert.equal(o.state, 'started', o.evidence);
  assert.match(o.evidence, /does not exist yet/);
});

test('renamed files count as changed', async () => {
  const { repo, check } = setup(TITLE, THREE);
  for (const f of ['a', 'b', 'c']) gitIn(repo, ['mv', `src/${f}.ts`, `src/${f}-moved.ts`]);
  gitIn(repo, ['commit', '-q', '-m', 'move things']);
  const o = await check();
  assert.notEqual(o.state, 'untouched', o.evidence);
  assert.match(o.evidence, /3 of 3 files changed/);
});

test('after an amend, work from before the design is not counted as done since', async () => {
  const repo = scratchRepo(BASE_FILES);
  commit(repo, 'before the design', { 'src/a.ts': 'a2', 'src/b.ts': 'b2' });
  const { check } = saved(repo, { designedHead: head(repo), designedAt: gitClock(), design: designDoc(TITLE, THREE) });
  // The commit the design was made against is rewritten: same content, new id, no longer an ancestor of anything.
  gitIn(repo, ['commit', '-q', '--amend', '-m', 'before the design, reworded']);
  const o = await check();
  assert.equal(o.state, 'untouched', o.evidence);
});

test('an extra design is measured from when it was written, not from the brief', async () => {
  const repo = scratchRepo(BASE_FILES);
  const briefHead = head(repo);
  // The first design is built, then the extra is designed against the result.
  commit(repo, 'build the first design', { 'src/a.ts': 'a2', 'src/b.ts': 'b2', 'src/c.ts': 'c2' });
  const { all } = saved(repo, {
    projectHead: briefHead,
    design: designDoc('The first design here', ['src/d.ts']),
    moreDesigns: [{ cardId: 'c2', design: designDoc('An extra design made later', THREE), designedHead: head(repo), designedAt: gitClock() }],
  });
  const extra = (await all()).find((o) => o.cardId === 'c2');
  assert.equal(extra?.state, 'untouched', extra?.evidence ?? 'the extra design was not checked');
});

test('an old record of a reconvened run is measured from its own time, not from the inherited commit', async () => {
  const repo = scratchRepo(BASE_FILES);
  const inherited = head(repo);
  commit(repo, 'work before the reconvene', { 'src/a.ts': 'a2', 'src/b.ts': 'b2', 'src/c.ts': 'c2' });
  const { check } = saved(repo, { projectHead: inherited, reconvenedFrom: 'older-run', createdAt: gitClock(), design: designDoc(TITLE, THREE) });
  const o = await check();
  assert.equal(o.state, 'untouched', o.evidence);
});

test('an old record without a design commit still uses the commit of its brief', async () => {
  const repo = scratchRepo(BASE_FILES);
  const { check } = saved(repo, { projectHead: `${head(repo)}+0123456789abcdef`, createdAt: gitClock(), design: designDoc(TITLE, THREE) });
  commit(repo, 'tweak a', { 'src/a.ts': 'a2' });
  assert.equal((await check()).state, 'started');
});

test('a planned path that is ignored build output is not a file still to create', async () => {
  const { repo, check } = setup(TITLE, THREE, ['out/bundle/app.js']);
  commit(repo, 'ignore build output', { '.gitignore': 'out/\n' });
  write(repo, 'out/bundle/app.js', 'built');
  commit(repo, 'the work', { 'src/a.ts': 'a2', 'src/b.ts': 'b2', 'src/c.ts': 'c2' });
  const o = await check();
  assert.equal(o.state, 'likely', o.evidence);
});

test('the block for diverge and judge blocks only Built outright', () => {
  const block = outcomesBlock([{ runId: 'r', cardId: 'c1', title: 'T', designedOn: '2026-01-01', state: 'likely', evidence: 'E.' }]);
  assert.match(block, /Never pitch a Built design again/);
  assert.match(block, /Probably built is a guess/);
  assert.equal(outcomesBlock([]), '');
});
