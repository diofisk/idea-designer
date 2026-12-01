// © 2026 Dionis Kolaj. Free software under the GNU AGPL, version 3 or later; see LICENSE.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addStats, NO_SPEND, runSpend, totalSpend } from '../src/main/stats';
import { runRecord } from './helpers';

test('addStats sums every number and leaves token counts absent when there are none', () => {
  assert.deepEqual(addStats({ costUsd: 1.5, durationMs: 1000, turns: 3, inputTokens: 10 }, { costUsd: 0.25, durationMs: 500, turns: 2, inputTokens: 5, outputTokens: 7 }), {
    costUsd: 1.75,
    durationMs: 1500,
    turns: 5,
    inputTokens: 15,
    outputTokens: 7,
  });
  assert.deepEqual(addStats(NO_SPEND, NO_SPEND), { costUsd: 0, durationMs: 0, turns: 0, inputTokens: undefined, outputTokens: undefined });
});

test('the total of a run counts finished steps and attempts that did not finish', () => {
  const run = runRecord({
    stats: { explore: { costUsd: 2, durationMs: 60_000, turns: 20 }, diverge: { costUsd: 1, durationMs: 30_000, turns: 4 } },
    unfinishedSpend: { costUsd: 6, durationMs: 90_000, turns: 80 },
  });
  assert.equal(runSpend(run).length, 3);
  assert.deepEqual([totalSpend(run).costUsd, totalSpend(run).durationMs, totalSpend(run).turns], [9, 180_000, 104]);
});

test('a run from before unfinished spend was kept totals its steps alone', () => {
  const run = runRecord({ stats: { explore: { costUsd: 2, durationMs: 1, turns: 1 } } });
  assert.equal(totalSpend(run).costUsd, 2);
  assert.equal(totalSpend(runRecord()).costUsd, 0);
});
