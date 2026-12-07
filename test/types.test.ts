// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { candidatesNamed, cardFor, chosenForExpand, resumePoint, setAsideCandidate } from '../src/main/types';
import type { Candidate, Winner } from '../src/main/types';
import { runRecord } from './helpers';

const candidate = (id: string, title = `Idea ${id}`): Candidate => ({
  id,
  title,
  surface: 's',
  mechanism: 'm',
  leans_on: [],
  delight_moment: 'd',
  why_it_fits: 'w',
  risk: 'r',
});
const winner = (id: string): Winner => ({ ...candidate(id), scores: {}, verdict: 'v', must_get_right: 'g' });

const judged = () =>
  runRecord({
    brief: '## Kind\nSoftware\n\n## Identity\nA thing.',
    candidates: ['c1', 'c2', 'c3', 'c4', 'c5'].map((id) => candidate(id)),
    verdict: {
      winners: [winner('c1'), winner('c2'), winner('c3')],
      rejected: [
        { id: 'c4', title: 'Idea c4', reason: 'too small' },
        { id: 'c5, c9', title: 'Twins', reason: 'same idea twice' },
        { id: 'c1', title: 'A winner listed as rejected', reason: 'odd' },
        { id: 'nothing', title: 'Unresolvable', reason: 'gone' },
      ],
    },
  });

test('setAsideCandidate resolves an exact id, then each cN of a merged id, never a winner', () => {
  const run = judged();
  const [exact, merged, isWinner, unknown] = run.verdict!.rejected;
  assert.equal(setAsideCandidate(run, exact)?.id, 'c4');
  assert.equal(setAsideCandidate(run, merged)?.id, 'c5');
  assert.equal(setAsideCandidate(run, isWinner), undefined);
  assert.equal(setAsideCandidate(run, unknown), undefined);
});

test('cardFor returns a judged card as it is, and builds one for a set-aside idea', () => {
  const run = judged();
  assert.equal(cardFor(run, 'c2'), run.verdict!.winners[1]);
  const built = cardFor(run, 'c4');
  assert.equal(built?.id, 'c4');
  assert.equal(built?.setAsideBecause, 'too small');
  assert.match(built?.must_get_right ?? '', /too small/);
  assert.equal(cardFor(run, 'c9'), undefined);
  assert.equal(cardFor(runRecord(), 'c1'), undefined);
});

test('resumePoint walks the steps before a pick', () => {
  assert.equal(resumePoint(runRecord()), 'explore');
  // A reading of the whole project still needs its look for the seed; a brief written for one seed carries its own.
  assert.equal(resumePoint(runRecord({ brief: 'b' })), 'focus');
  assert.equal(resumePoint(runRecord({ brief: 'b', seedFocus: '## Relevant to the seed\nx' })), 'diverge');
  assert.equal(resumePoint(runRecord({ brief: 'b\n\n## Relevant to the seed\nx' })), 'diverge');
  assert.equal(resumePoint(runRecord({ brief: 'b', candidates: [candidate('c1')] })), 'judge');
  const run = judged();
  assert.equal(resumePoint(run), 'cards');
  assert.equal(resumePoint({ ...run, language: 'Italian' }), 'translate_cards');
  assert.equal(resumePoint({ ...run, language: 'Italian', verdictTranslated: { winners: [], rejected: [] } }), 'cards');
});

test('resumePoint walks the steps after a pick, for a card and for a set-aside idea', () => {
  const run = judged();
  assert.equal(resumePoint({ ...run, chosenId: 'c1' }), 'expand');
  assert.equal(resumePoint({ ...run, chosenId: 'c4' }), 'expand');
  assert.equal(resumePoint({ ...run, chosenId: 'c1', design: '# D' }), 'handoff');
  assert.equal(resumePoint({ ...run, chosenId: 'c1', design: '# D', handoff: 'h' }), 'finished');
  assert.equal(resumePoint({ ...run, chosenId: 'c1', design: '# D', handoff: 'h', language: 'Italian' }), 'translate');
  assert.equal(resumePoint({ ...run, chosenId: 'c1', design: '# D', handoff: 'h', language: 'Italian', designTranslated: '# T' }), 'finished');
  // A chosen id that no longer resolves falls back to the steps before a pick.
  assert.equal(resumePoint({ ...run, chosenId: 'c99' }), 'cards');
});

test('a judge id names its candidates in order, merged twins included', () => {
  const pool = ['c1', 'c3', 'c9'].map((id) => candidate(id));
  assert.deepEqual(candidatesNamed(pool, 'c3').map((c) => c.id), ['c3']);
  assert.deepEqual(candidatesNamed(pool, 'c9, c3').map((c) => c.id), ['c9', 'c3']);
  assert.deepEqual(candidatesNamed(pool, ' c1 ').map((c) => c.id), ['c1']);
  assert.deepEqual(candidatesNamed(pool, 'c7'), []);
  assert.deepEqual(candidatesNamed(undefined, 'c1'), []);
});

test('expand reads the idea and what must be gotten right, not the judging or the bookkeeping', () => {
  const w: Winner = { ...winner('c1'), use: 'u', payoff: 'p', scores: { native: 5 }, recurs: true, sample: 2, priorRun: 'r', why_it_fits: 'w' };
  assert.deepEqual(Object.keys(chosenForExpand(w)).sort(), ['delight_moment', 'leans_on', 'mechanism', 'must_get_right', 'payoff', 'risk', 'surface', 'title', 'use']);
  assert.equal(chosenForExpand(w).must_get_right, 'g');
});
