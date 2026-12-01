// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { findReturningIdeas, projectHead, returningBlock } from '../src/main/runs';
import { cardsTranslationSchema, verdictSchema } from '../src/main/schemas';
import type { Candidate, ProjectInfo, Rejected, RunRecord, Winner } from '../src/main/types';
import { cardFor, setAsideCandidate } from '../src/main/types';
import { cleanup, commit, runRecord, saveRecord, scratchRepo, tempDir } from './helpers';

after(cleanup);

const candidate = (id: string, title: string, leans_on: string[] = ['src/a.ts'], over: Partial<Candidate> = {}): Candidate => ({
  id,
  title,
  surface: `${title}, as the person sees it`,
  mechanism: 'm',
  leans_on,
  delight_moment: 'd',
  why_it_fits: 'w',
  risk: 'r',
  ...over,
});
const winner = (c: Candidate): Winner => ({ ...c, scores: {}, verdict: 'v', must_get_right: 'g' });
const rejected = (c: Candidate, reason: string, blocker?: string): Rejected => ({ id: c.id, title: c.title, summary: 's', reason, ...(blocker === undefined ? {} : { blocker }) });

function projectOf(dir: string): ProjectInfo {
  return { path: dir, name: 'scratch', kind: 'local', source: dir };
}

/** Saves a judged run: `won` are its three cards, `lost` its set-aside entries. A higher `n` is the newer run. */
function judged(runsDir: string, project: ProjectInfo, n: number, head: string | undefined, won: Candidate[], lost: [Candidate, string, string?][], over: Partial<RunRecord> = {}): RunRecord {
  const run = runRecord({
    id: `2026010109000${n}-test`,
    createdAt: `2026-01-0${n}T09:00:00.000Z`,
    idea: `seed number ${n}`,
    project,
    projectHead: head,
    brief: 'b',
    candidates: [...won, ...lost.map(([c]) => c)],
    verdict: { winners: won.map(winner), rejected: lost.map(([c, reason, blocker]) => rejected(c, reason, blocker)) },
    status: 'awaiting_choice',
    ...over,
  });
  saveRecord(runsDir, run);
  return run;
}

/** A repo with one commit, a runs folder, and the fingerprint at that commit. */
async function setup() {
  const repo = scratchRepo({ 'src/a.ts': 'a', 'src/b.ts': 'b' });
  return { repo, project: projectOf(repo), runsDir: tempDir('idt-runs-'), then: await projectHead(repo) };
}
const W = [candidate('c1', 'First card'), candidate('c2', 'Second card'), candidate('c3', 'Third card')];

test('an idea set aside for something the project lacked comes back once the project has changed', async () => {
  const { repo, project, runsDir, then } = await setup();
  const idea = candidate('c4', 'Streaks in the week view', ['src/a.ts']);
  const run = judged(runsDir, project, 1, then, W, [[idea, 'There is nowhere to keep a streak.', 'A store for streaks.']]);
  assert.deepEqual(await findReturningIdeas(runsDir, project, then, []), [], 'nothing has changed since it was set aside');
  commit(repo, 'add a streak store', { 'src/a.ts': 'a2' });
  const back = await findReturningIdeas(runsDir, project, await projectHead(repo), []);
  assert.equal(back.length, 1);
  assert.deepEqual([back[0].id, back[0].title, back[0].sample], ['r1', 'Streaks in the week view', 0]);
  assert.deepEqual(back[0].setAside, { runId: run.id, on: '2026-01-01', idea: 'seed number 1', reason: 'There is nowhere to keep a streak.', blocker: 'A store for streaks.' });
});

test('an empty blocker retires an idea, and every older rejection of it', async () => {
  const { repo, project, runsDir, then } = await setup();
  const idea = candidate('c4', 'A confetti animation');
  judged(runsDir, project, 1, then, W, [[idea, 'The project had no animation layer.', 'An animation layer.']]);
  judged(runsDir, project, 2, then, W, [[idea, 'A decoration nobody would miss.', '']]);
  commit(repo, 'work', { 'src/a.ts': 'a2' });
  assert.deepEqual(await findReturningIdeas(runsDir, project, await projectHead(repo), []), []);
});

test('the newest rejection decides: its reason and blocker are the ones carried', async () => {
  const { repo, project, runsDir, then } = await setup();
  const idea = candidate('c4', 'Streaks in the week view');
  judged(runsDir, project, 1, then, W, [[idea, 'An old reason.', '']]);
  const newer = judged(runsDir, project, 2, then, W, [[{ ...idea, id: 'c7' }, 'A newer reason.', 'A store for streaks.']]);
  commit(repo, 'work', { 'src/a.ts': 'a2' });
  const back = await findReturningIdeas(runsDir, project, await projectHead(repo), []);
  assert.equal(back.length, 1);
  assert.equal(back[0].setAside?.reason, 'A newer reason.');
  assert.equal(back[0].setAside?.runId, newer.id);
});

test('an idea that has since won, been designed, or is already in the pool as an earlier winner is skipped', async () => {
  const { repo, project, runsDir, then } = await setup();
  const won = candidate('c4', 'Later a winner');
  const designed = candidate('c5', 'Designed anyway');
  const extra = candidate('c6', 'Designed as an extra');
  const prior = candidate('c7', 'An earlier pick');
  const free = candidate('c8', 'Still waiting');
  const blocked: [Candidate, string, string][] = [won, designed, extra, prior, free].map((c) => [c, 'The project lacked it.', 'The thing it lacked.']);
  // The set-aside idea "Designed anyway" was chosen in this run; "Designed as an extra" was designed after the first.
  judged(runsDir, project, 1, then, W, blocked, { chosenId: 'c5', design: '# Designed anyway', handoff: 'h', moreDesigns: [{ cardId: 'c6', design: '# x' }], status: 'done' });
  judged(runsDir, project, 2, then, [won, W[1], W[2]], []);
  commit(repo, 'work', { 'src/a.ts': 'a2' });
  const back = await findReturningIdeas(runsDir, project, await projectHead(repo), [prior]);
  assert.deepEqual(back.map((c) => c.title), ['Still waiting']);
});

test('at most three come back: stated blockers first, then the ideas whose files changed most', async () => {
  const { repo, project, runsDir, then } = await setup();
  const lost: [Candidate, string, string?][] = [
    [candidate('c4', 'Legacy, one file changed', ['src/a.ts']), 'old reason'],
    [candidate('c5', 'Blocked, nothing changed', ['docs/none.md']), 'r', 'A thing.'],
    [candidate('c6', 'Blocked, two files changed', ['src/a.ts', 'src/b.ts']), 'r', 'A thing.'],
    [candidate('c7', 'Blocked, one file changed', ['the store in src/b.ts']), 'r', 'A thing.'],
    [candidate('c8', 'Legacy, no file changed', ['docs/none.md']), 'old reason'],
  ];
  judged(runsDir, project, 1, then, W, lost);
  commit(repo, 'work', { 'src/a.ts': 'a2', 'src/b.ts': 'b2' });
  const back = await findReturningIdeas(runsDir, project, await projectHead(repo), []);
  assert.deepEqual(back.map((c) => c.title), ['Blocked, two files changed', 'Blocked, one file changed', 'Blocked, nothing changed']);
  assert.deepEqual(back.map((c) => c.id), ['r1', 'r2', 'r3']);
});

test('an entry from before blockers existed comes back only on a changed file, and never without git', async () => {
  const { repo, project, runsDir, then } = await setup();
  const touched = candidate('c4', 'Leans on a file that changed', ['src/a.ts']);
  const untouched = candidate('c5', 'Leans on a file that did not', ['src/b.ts']);
  const oldWinner = candidate('c6', 'An earlier winner that lost', ['src/a.ts'], { sample: 0 });
  judged(runsDir, project, 1, then, W, [[touched, 'old'], [untouched, 'old'], [oldWinner, 'old']]);
  commit(repo, 'work', { 'src/a.ts': 'a2' });
  const back = await findReturningIdeas(runsDir, project, await projectHead(repo), []);
  assert.deepEqual(back.map((c) => c.title), ['Leans on a file that changed']);
  assert.equal(back[0].setAside?.blocker, undefined);

  // No git: nothing can show that a file changed, so a legacy entry stays set aside; a stated blocker still returns.
  const plain = tempDir('idt-plain-');
  const plainProject = projectOf(plain);
  const plainRuns = tempDir('idt-runs-');
  judged(plainRuns, plainProject, 1, undefined, W, [[touched, 'old'], [untouched, 'r', 'A thing.']]);
  const plainBack = await findReturningIdeas(plainRuns, plainProject, undefined, []);
  assert.deepEqual(plainBack.map((c) => c.title), ['Leans on a file that did not']);
});

test('a merged entry resolves to its candidate, and a run without a verdict is not searched', async () => {
  const { repo, project, runsDir, then } = await setup();
  const a = candidate('c4', 'One of two twins');
  const b = candidate('c9', 'The other twin');
  const run = judged(runsDir, project, 1, then, W, [[a, 'r', 'A thing.']]);
  run.candidates!.push(b);
  run.verdict!.rejected[0].id = 'c4, c9';
  saveRecord(runsDir, run);
  saveRecord(runsDir, runRecord({ id: '20260101090009-test', project, brief: 'b', status: 'cancelled' }));
  commit(repo, 'work', { 'src/a.ts': 'a2' });
  const back = await findReturningIdeas(runsDir, project, await projectHead(repo), []);
  assert.deepEqual(back.map((c) => c.title), ['One of two twins']);
});

test('a returning idea that wins or loses again still works as a card and as a set-aside entry', () => {
  const back = candidate('c7', 'Came back', ['src/a.ts'], { sample: 0, setAside: { runId: 'r', on: '2026-01-01', idea: 'old seed', reason: 'old reason', blocker: 'A thing.' } });
  const lostAgain = candidate('c8', 'Came back and lost', ['src/a.ts'], { sample: 0, setAside: { runId: 'r', on: '2026-01-01', idea: 'old seed', reason: 'old reason' } });
  const run = runRecord({
    candidates: [...W, back, lostAgain],
    verdict: { winners: [winner(W[0]), winner(W[1]), { ...winner(back), now_true: 'The brief lists a streak store.' }], rejected: [rejected(lostAgain, 'Still nowhere to keep it.', 'A store.')] },
  });
  assert.equal(cardFor(run, 'c7')?.now_true, 'The brief lists a streak store.');
  assert.equal(setAsideCandidate(run, run.verdict!.rejected[0])?.id, 'c8');
  assert.equal(cardFor(run, 'c8')?.setAsideBecause, 'Still nowhere to keep it.');
});

test('the verdict schema asks for now_true only when ideas came back, and for a blocker on every set-aside entry', () => {
  type Shape = { properties: Record<string, { items: { properties: Record<string, unknown>; required: string[] } }> };
  const plain = verdictSchema(false, false) as unknown as Shape;
  const returning = verdictSchema(false, true) as unknown as Shape;
  const held = verdictSchema(true, true) as unknown as Shape;
  assert.ok(!('now_true' in plain.properties.winners.items.properties));
  assert.ok('now_true' in returning.properties.winners.items.properties);
  assert.ok(returning.properties.winners.items.required.includes('now_true'));
  assert.ok('now_true' in held.properties.winners.items.properties);
  for (const s of [plain, returning, held]) assert.ok(s.properties.rejected.items.required.includes('blocker'));
  // The translated cards always carry now_true and never a blocker.
  const translated = cardsTranslationSchema() as unknown as Shape;
  assert.ok(translated.properties.winners.items.required.includes('now_true'));
  assert.ok(!translated.properties.rejected.items.required.includes('blocker'));
});

test('the block for the judge lists each returning idea with its old reason, and is empty when there are none', () => {
  assert.equal(returningBlock([]), '');
  const block = returningBlock([
    candidate('c13', 'Streaks in the week view', [], { setAside: { runId: 'r', on: '2026-01-01', idea: 'make Recent useful', reason: 'Nowhere to keep a streak.', blocker: 'A store for streaks.' } }),
    candidate('c14', 'An old idea', [], { setAside: { runId: 'r', on: '2025-12-30', idea: 'another seed', reason: 'The files it leaned on were stubs.' } }),
  ]);
  assert.match(block, /<returning_ideas>/);
  assert.match(block, /- c13 "Streaks in the week view": set aside on 2026-01-01 under the seed "make Recent useful"\. Reason then: "Nowhere to keep a streak\." What it was waiting for: "A store for streaks\."/);
  assert.match(block, /- c14 "An old idea": set aside on 2025-12-30 under the seed "another seed"\. Reason then: "The files it leaned on were stubs\."\n/);
  assert.match(block, /only if the brief or the outcomes show the claim is now false/);
  assert.match(block, /`now_true` as an empty string on every winner that does not carry `setAside`/);
});
